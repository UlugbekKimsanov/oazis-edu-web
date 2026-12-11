import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, ExternalLink, ImageIcon, Search, Settings2, Trash2, Upload, Users, Video, VideoOff } from 'lucide-react';
import { Composer, ConnectionBanner, MessageList } from '../../components/chat/ChatParts';
import Button from '../../components/ui/Button';
import Flag from '../../components/ui/Flag';
import Modal from '../../components/ui/Modal';
import PageHeader from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState, Skeleton } from '../../components/ui/States';
import api, { fileUrl, WS_ORIGIN } from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { parseServerDate } from '../../lib/format';
import { useChatSocket, type ChatSocketEvent } from '../../lib/useChatSocket';
import { useAuthStore } from '../../stores/auth-store';
import { confirmDialog, toast } from '../../stores/ui-store';
import type { ChatMessage, ConferenceParticipants } from '../../lib/types';

/** Backend: GroupChatWebSocketHandler izohni 300 belgigacha qisqartiradi (sarlavha matni bilan birga). */
const NOTE_MAX = 200;

/** Ro'yxat shuncha vaqtda bir yangilanadi — boshqa guruhlardagi yangi xabarlar ko'rinsin. */
const LIST_REFRESH_MS = 30000;

/** Guruh rasmi va fon uchun ruxsat etilgan fayllar */
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const IMAGE_ACCEPT = IMAGE_TYPES.join(',');
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** GET /chat/list elementi (biz faqat type === "group" larini ko'rsatamiz). */
interface ChatListItem {
  type: 'group' | 'teacher';
  courseId: number;
  courseName: string;
  flagEmoji?: string | null;
  avatarUrl?: string | null;
  backgroundUrl?: string | null;
  lastMessage?: string | null;
  lastSenderName?: string | null;
  lastSenderRole?: string | null;
  lastTime?: string | null;
  canEdit?: boolean;
}

/** GET/POST/DELETE /chat/group/{courseId}/... javobi */
interface GroupSettings {
  courseId: number;
  avatarUrl?: string | null;
  backgroundUrl?: string | null;
  canEdit?: boolean;
}

type SettingsPatch = Pick<GroupSettings, 'avatarUrl' | 'backgroundUrl'> & { canEdit?: boolean };

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Konferensiya boshlanish vaqti — o'quvchi ilovasi bilan kelishilgan format:
 * zonasiz "devordagi soat" (YYYY-MM-DDTHH:mm), har ikki tomonda MAHALLIY vaqt deb o'qiladi.
 * (Xabar yuborilgan vaqt — createdAt — esa UTC; uni parseServerDate o'qiydi.)
 */
function conferenceStart(m: ChatMessage): Date | null {
  if (!m.conferenceStartAt) return null;
  // «Hozir» boshlangan konferensiyada server o'z soatini (UTC, zonasiz) yozadi — u xabar
  // yaratilgan vaqtga (createdAt, UTC) deyarli teng bo'ladi. Shu holatda UTC deb o'qiymiz,
  // aks holda (rejalashtirilgan) — mahalliy "devordagi soat".
  const asUtc = parseServerDate(m.conferenceStartAt);
  const created = parseServerDate(m.createdAt);
  if (asUtc && created && Math.abs(asUtc.getTime() - created.getTime()) <= 2 * 60000) return asUtc;
  const d = new Date(m.conferenceStartAt);
  return isNaN(d.getTime()) ? null : d;
}

/** Tugash vaqti — server soati (UTC, zonasiz). */
function conferenceEnd(m: ChatMessage): Date | null {
  return parseServerDate(m.conferenceEndedAt);
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Bugun — "HH:mm", aks holda "dd.MM HH:mm" */
function clockLabel(d: Date): string {
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return isSameDay(d, new Date()) ? hm : `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${hm}`;
}

/** 72 -> "1 soat 12 daqiqa" */
function durationLabel(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 1) return '1 daqiqadan kam';
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest} daqiqa`;
  return rest === 0 ? `${h} soat` : `${h} soat ${rest} daqiqa`;
}

function minutesBetween(start: Date | null, end: Date | null): number | null {
  if (!start || !end) return null;
  const diff = end.getTime() - start.getTime();
  return diff >= 0 ? diff / 60000 : null;
}

/** Tugagan konferensiya kartasi va modal uchun umumiy ma'lumot */
function endedInfo(m: ChatMessage) {
  const start = conferenceStart(m);
  const end = conferenceEnd(m);
  return { start, end, minutes: minutesBetween(start, end) };
}

function unwrap<T>(res: { data?: unknown }): T | null {
  const body = res.data as { data?: unknown } | undefined;
  const data = (body && typeof body === 'object' && 'data' in body ? body.data : body) as T | undefined;
  return data && typeof data === 'object' ? data : null;
}

function startLabel(d: Date): string {
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** datetime-local uchun joriy mahalliy vaqt: "2026-11-23T14:05" */
function localNowInput(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Ro'yxatdagi vaqt (Telegram kabi): bugun — HH:mm, aks holda dd.MM */
function listTime(iso?: string | null): string {
  const d = parseServerDate(iso);
  if (!d) return '';
  const now = new Date();
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  return sameDay ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
}

function previewOf(msg: ChatMessage): string {
  if (msg.text?.trim()) return msg.text.trim();
  if (msg.mediaUrl) {
    if (msg.mediaType === 'image') return '📷 Rasm';
    if (msg.mediaType === 'video') return '🎬 Video';
    if (msg.mediaType === 'audio') return '🎵 Audio';
    return `📎 ${msg.mediaName || 'Fayl'}`;
  }
  return '';
}

/** Eng yangi yozishma tepada (backend bilan bir xil), xabarsizlar oxirida. */
function sortItems(items: ChatListItem[]): ChatListItem[] {
  return [...items].sort((a, b) => {
    const ta = parseServerDate(a.lastTime)?.getTime() ?? -1;
    const tb = parseServerDate(b.lastTime)?.getTime() ?? -1;
    if (ta !== tb) return tb - ta;
    return a.courseName.localeCompare(b.courseName, 'uz');
  });
}

function settingsOf(res: { data?: unknown }): GroupSettings | null {
  const body = res.data as { data?: unknown } | undefined;
  const data = (body && typeof body === 'object' && 'data' in body ? body.data : body) as GroupSettings | undefined;
  return data && typeof data === 'object' ? data : null;
}

function validateImage(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'Faqat JPG, PNG yoki WebP rasm yuklash mumkin.';
  if (file.size > IMAGE_MAX_BYTES) return `Rasm hajmi ${(file.size / 1024 / 1024).toFixed(1)} MB — 5 MB dan oshmasligi kerak.`;
  return null;
}

const cssUrl = (url: string) => `url(${JSON.stringify(url)})`;

const AVATAR_GRADIENTS = [
  'from-emerald-400 to-teal-600',
  'from-sky-400 to-indigo-600',
  'from-amber-400 to-orange-600',
  'from-rose-400 to-pink-600',
  'from-violet-400 to-purple-600',
  'from-lime-400 to-green-600',
];

/** Guruh rasmi: yuklangan rasm yoki gradient fonda bayroq. */
function GroupAvatar({
  courseId, courseName, flagEmoji, avatarUrl, size = 44,
}: { courseId: number; courseName: string; flagEmoji?: string | null; avatarUrl?: string | null; size?: number }) {
  const src = avatarUrl ? fileUrl(avatarUrl) : '';
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (src && failedSrc !== src) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setFailedSrc(src)}
        className="shrink-0 rounded-full bg-gray-100 object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${AVATAR_GRADIENTS[Math.abs(courseId) % AVATAR_GRADIENTS.length]}`}
      style={{ width: size, height: size }}
    >
      {flagEmoji ? (
        <Flag emoji={flagEmoji} height={Math.round(size * 0.4)} />
      ) : (
        <span className="font-bold text-white" style={{ fontSize: Math.round(size * 0.4) }}>
          {courseName?.[0]?.toUpperCase() || '?'}
        </span>
      )}
    </div>
  );
}

interface SettingsModalProps {
  item: ChatListItem;
  open: boolean;
  onClose: () => void;
  onChange: (courseId: number, patch: SettingsPatch) => void;
}

/** Guruh rasmi va chat fonini sozlash (faqat canEdit bo'lsa). */
function GroupSettingsModal({ item, open, onClose, onChange }: SettingsModalProps) {
  const [busy, setBusy] = useState<'avatar' | 'background' | null>(null);
  const avatarInput = useRef<HTMLInputElement>(null);
  const backgroundInput = useRef<HTMLInputElement>(null);
  const { courseId } = item;

  // Ochilganda eng so'nggi holatni serverdan olamiz (boshqa qurilmada o'zgargan bo'lishi mumkin)
  useEffect(() => {
    if (!open) return;
    let active = true;
    api.get(`/chat/group/${courseId}/settings`)
      .then((r) => {
        const s = settingsOf(r);
        if (active && s) onChange(courseId, { avatarUrl: s.avatarUrl ?? null, backgroundUrl: s.backgroundUrl ?? null, canEdit: s.canEdit });
      })
      .catch(() => { /* ro'yxatdagi qiymatlar bilan ishlayveramiz */ });
    return () => { active = false; };
  }, [open, courseId, onChange]);

  const apply = (s: GroupSettings | null) => {
    if (s) onChange(courseId, { avatarUrl: s.avatarUrl ?? null, backgroundUrl: s.backgroundUrl ?? null, canEdit: s.canEdit });
  };

  const upload = async (kind: 'avatar' | 'background', file: File | undefined) => {
    if (!file) return;
    const error = validateImage(file);
    if (error) {
      toast.error(error);
      return;
    }
    setBusy(kind);
    try {
      const form = new FormData();
      form.append('file', file);
      const r = await api.post(`/chat/group/${courseId}/${kind}`, form);
      apply(settingsOf(r));
      toast.success(kind === 'avatar' ? 'Guruh rasmi yangilandi' : 'Chat foni yangilandi');
    } catch (err) {
      toast.error(apiErrorMessage(err, "Rasmni yuklab bo'lmadi."));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (kind: 'avatar' | 'background') => {
    const ok = await confirmDialog({
      title: kind === 'avatar' ? "Guruh rasmi o'chirilsinmi?" : "Chat foni o'chirilsinmi?",
      message: kind === 'avatar'
        ? "Rasm o'rniga kurs bayrog'i ko'rsatiladi."
        : "Chat oddiy oq fonda ko'rsatiladi.",
      confirmText: "O'chirish",
      danger: true,
    });
    if (!ok) return;
    setBusy(kind);
    try {
      const r = await api.delete(`/chat/group/${courseId}/${kind}`);
      apply(settingsOf(r) ?? { courseId, ...(kind === 'avatar' ? { avatarUrl: null, backgroundUrl: item.backgroundUrl } : { avatarUrl: item.avatarUrl, backgroundUrl: null }) });
      toast.success(kind === 'avatar' ? "Guruh rasmi o'chirildi" : "Chat foni o'chirildi");
    } catch (err) {
      toast.error(apiErrorMessage(err, "O'chirib bo'lmadi."));
    } finally {
      setBusy(null);
    }
  };

  const bgSrc = item.backgroundUrl ? fileUrl(item.backgroundUrl) : '';

  return (
    <Modal open={open} onClose={onClose} title="Guruh sozlamalari" closeDisabled={busy !== null}>
      <div className="space-y-6">
        {/* Guruh rasmi */}
        <section>
          <h3 className="mb-2 text-sm font-semibold text-gray-900">Guruh rasmi</h3>
          <div className="flex items-center gap-4">
            <GroupAvatar
              courseId={item.courseId}
              courseName={item.courseName}
              flagEmoji={item.flagEmoji}
              avatarUrl={item.avatarUrl}
              size={72}
            />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs text-gray-500">JPG, PNG yoki WebP, 5 MB gacha. Kvadrat rasm yaxshi ko'rinadi.</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" loading={busy === 'avatar'} disabled={busy !== null} onClick={() => avatarInput.current?.click()}>
                  <Upload size={14} /> {item.avatarUrl ? 'Almashtirish' : 'Yuklash'}
                </Button>
                {item.avatarUrl && (
                  <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void remove('avatar')}>
                    <Trash2 size={14} /> O'chirish
                  </Button>
                )}
              </div>
            </div>
          </div>
          <input
            ref={avatarInput}
            type="file"
            accept={IMAGE_ACCEPT}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              void upload('avatar', file);
            }}
          />
        </section>

        {/* Chat foni */}
        <section>
          <h3 className="mb-2 text-sm font-semibold text-gray-900">Chat foni</h3>
          <div
            className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50 bg-cover bg-center"
            style={bgSrc ? { backgroundImage: cssUrl(bgSrc) } : undefined}
          >
            {bgSrc ? (
              <div className="flex w-full flex-col gap-1.5 px-4">
                <span className="max-w-[70%] self-start rounded-2xl rounded-bl-md bg-white px-3 py-1.5 text-xs text-gray-900 shadow-sm">
                  Assalomu alaykum!
                </span>
                <span className="max-w-[70%] self-end rounded-2xl rounded-br-md bg-[var(--primary)] px-3 py-1.5 text-xs text-white shadow-sm">
                  Va alaykum assalom
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 text-xs text-gray-400">
                <ImageIcon size={22} />
                Fon o'rnatilmagan
              </div>
            )}
          </div>
          <p className="mt-2 text-xs text-gray-500">JPG, PNG yoki WebP, 5 MB gacha. Guruhdagi barcha a'zolarga ko'rinadi.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" loading={busy === 'background'} disabled={busy !== null} onClick={() => backgroundInput.current?.click()}>
              <Upload size={14} /> {item.backgroundUrl ? 'Almashtirish' : 'Yuklash'}
            </Button>
            {item.backgroundUrl && (
              <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void remove('background')}>
                <Trash2 size={14} /> O'chirish
              </Button>
            )}
          </div>
          <input
            ref={backgroundInput}
            type="file"
            accept={IMAGE_ACCEPT}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              void upload('background', file);
            }}
          />
        </section>
      </div>
    </Modal>
  );
}

/** Tugagan konferensiyaga qo'shilgan o'quvchilar ro'yxati. */
function ParticipantsModal({ conference, onClose }: { conference: ChatMessage | null; onClose: () => void }) {
  const messageId = conference?.id;
  const [data, setData] = useState<ConferenceParticipants | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (messageId == null) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- so'rov boshlanishi holatini ko'rsatish
    setLoading(true);
    setError(null);
    setData(null);
    api.get(`/teacher/conference/${messageId}/participants`)
      .then((r) => {
        if (!active) return;
        const d = unwrap<ConferenceParticipants>(r);
        if (!d) throw new Error('unexpected payload');
        setData(d);
      })
      .catch((err) => {
        if (active) setError(apiErrorMessage(err, "Qatnashchilar ro'yxatini yuklab bo'lmadi."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [messageId, attempt]);

  const info = conference ? endedInfo(conference) : null;
  const start = info?.start ?? (data?.startAt ? parseServerDate(data.startAt) : null);
  const end = info?.end ?? (data?.endedAt ? parseServerDate(data.endedAt) : null);
  const minutes = info?.minutes ?? (typeof data?.durationMinutes === 'number' ? data.durationMinutes : null);
  const participants = data?.participants ?? [];
  const count = typeof data?.count === 'number' ? data.count : data ? participants.length : conference?.participantCount ?? null;
  const joinedLabel = (iso?: string | null) => {
    const d = parseServerDate(iso);
    return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '—';
  };

  return (
    <Modal open={conference !== null} onClose={onClose} title="Qatnashchilar">
      <div className="space-y-4">
        <div className="space-y-1 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
          {start && (
            <p>
              <span className="text-gray-500">Sana:</span>{' '}
              {pad(start.getDate())}.{pad(start.getMonth() + 1)}.{start.getFullYear()}
            </p>
          )}
          <p>
            <span className="text-gray-500">Vaqt:</span>{' '}
            {start ? `${pad(start.getHours())}:${pad(start.getMinutes())}` : '—'}
            {' – '}
            {end ? clockLabel(end) : '—'}
          </p>
          <p>
            <span className="text-gray-500">Davomiyligi:</span> {minutes != null ? durationLabel(minutes) : 'Tugatilgan'}
          </p>
          <p>
            <span className="text-gray-500">Qatnashchilar:</span> {count != null ? `${count} ta` : '—'}
          </p>
        </div>

        {loading ? (
          <LoadingState label="Qatnashchilar yuklanmoqda..." className="py-10" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} className="py-10" />
        ) : participants.length === 0 ? (
          <EmptyState icon={Users} title="Hech kim qatnashmagan" className="py-10" />
        ) : (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {participants.map((p, i) => (
              <li key={`${p.userId}-${i}`} className="flex items-center gap-3 px-4 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary-light)] text-xs font-semibold text-[var(--primary)]">
                  {p.name?.trim()?.[0]?.toUpperCase() || '?'}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-gray-900">{p.name?.trim() || `O'quvchi #${p.userId}`}</span>
                <span className="shrink-0 text-xs text-gray-500">{joinedLabel(p.joinedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

interface RoomProps {
  item: ChatListItem;
  token: string;
  myId?: number;
  isAdmin: boolean;
  onBack: () => void;
  onActivity: (courseId: number, last: ChatMessage) => void;
  onSettings: (courseId: number, patch: SettingsPatch) => void;
}

/** Bitta kursning guruh chati. Kurs almashganda `key` orqali qayta yaratiladi. */
function GroupRoom({ item, token, myId, isAdmin, onBack, onActivity, onSettings }: RoomProps) {
  const courseId = item.courseId;
  const url = `${WS_ORIGIN}/ws/course-chat?token=${encodeURIComponent(token)}&courseId=${courseId}`;
  const handleEvent = useCallback((event: ChatSocketEvent) => {
    if (event.type !== 'settings') return;
    const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
    onSettings(courseId, { avatarUrl: str(event.avatarUrl), backgroundUrl: str(event.backgroundUrl) });
  }, [courseId, onSettings]);
  const { messages, status, historyLoaded, send, reconnect } = useChatSocket(url, handleEvent);
  const [showAnnounce, setShowAnnounce] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [note, setNote] = useState('');
  const [mode, setMode] = useState<'now' | 'scheduled'>('now');
  const [when, setWhen] = useState('');
  const [whenError, setWhenError] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const [participantsOf, setParticipantsOf] = useState<ChatMessage | null>(null);

  // Ro'yxatdagi "oxirgi xabar" jonli yangilanib tursin
  const last = messages.length > 0 ? messages[messages.length - 1] : null;
  useEffect(() => {
    if (last) onActivity(courseId, last);
  }, [last, courseId, onActivity]);

  // "Boshlanadi" -> "Qo'shilish" o'tishi uchun soat
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // Eng oxirgi konferensiya xabari — faqat u faol bo'lishi mumkin
  const latestConference = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].messageType === 'conference') return messages[i];
    }
    return null;
  }, [messages]);

  // Tugagan: tugatilgan, tugash vaqti bor yoki undan keyin yangi konferensiya ochilgan
  const isEnded = (m: ChatMessage) =>
    !m.conferenceActive || !!m.conferenceEndedAt || (latestConference !== null && m !== latestConference);

  const activeConference = latestConference && !isEnded(latestConference) ? latestConference : null;

  const ready = status === 'open';
  // Konferensiyani faqat ustoz boshqaradi; admin faqat qo'shila oladi
  const canManageConference = !isAdmin;
  const isStarted = (m: ChatMessage) => {
    const start = conferenceStart(m);
    // `now` 30 soniyada bir yangilanadi va server soati biroz oldinda bo'lishi mumkin —
    // "Hozir" e'lon qilingan konferensiya "boshlanadi" bo'lib ko'rinmasligi uchun 1 daqiqa zaxira
    return !start || start.getTime() <= now + 60000;
  };

  const closeAnnounce = () => {
    setShowAnnounce(false);
    setNote('');
    setMode('now');
    setWhen('');
    setWhenError(null);
  };

  const announce = () => {
    let scheduledAt: string | undefined;
    let base = '📹 Video konferensiya hozir boshlandi';
    if (mode === 'scheduled') {
      const start = when ? new Date(when) : null;
      if (!start || isNaN(start.getTime())) {
        setWhenError('Sana va vaqtni tanlang.');
        return;
      }
      if (start.getTime() <= Date.now()) {
        setWhenError("Vaqt o'tib ketgan. Kelajakdagi vaqtni tanlang yoki «Hozir»ni belgilang.");
        return;
      }
      scheduledAt = when;
      base = `📹 Video konferensiya ${startLabel(start)} da boshlanadi`;
    }
    const topic = note.trim();
    if (!send({ action: 'conference_start', note: topic ? `${base} — ${topic}` : base, scheduledAt })) {
      toast.error("Ulanish yo'q. Konferensiya e'lon qilinmadi — qayta urinib ko'ring.");
      return;
    }
    toast.success(mode === 'now' ? 'Konferensiya boshlandi' : "Konferensiya e'lon qilindi");
    closeAnnounce();
  };

  const endConference = async () => {
    const ok = await confirmDialog({
      title: 'Konferensiya tugatilsinmi?',
      message: "O'quvchilar uchun «Qo'shilish» tugmasi yo'qoladi. Qayta ochish uchun yangi konferensiya e'lon qilinadi.",
      confirmText: 'Tugatish',
      danger: true,
    });
    if (!ok) return;
    if (!send({ action: 'conference_end' })) {
      toast.error("Ulanish yo'q. Konferensiya tugatilmadi — qayta urinib ko'ring.");
    }
  };

  // Konferensiyaga kirish: backend ustozga moderator tokenli shaxsiy havola beradi
  // (JaaS rejimida Jitsi ustozni moderator deb taniydi). Popup bloklanmasligi uchun
  // oyna bosish paytida darhol ochiladi, havola kelgach unga yo'naltiriladi.
  // Admin umumiy havola bilan kiradi (shaxsiy havola faqat ustoz uchun).
  const join = async (msg: ChatMessage) => {
    const win = window.open('about:blank', '_blank');
    let url = msg.conferenceUrl;
    if (msg.id != null && !isAdmin) {
      try {
        const res = await api.get(`/chat/conference/${msg.id}/join`);
        const personal = res.data?.data?.url as string | undefined;
        if (personal) url = personal;
      } catch {
        // Server javob bermadi — umumiy havola bilan ochamiz.
      }
    }
    if (!url) {
      win?.close();
      toast.error("Konferensiya havolasi topilmadi");
      return;
    }
    if (win) {
      win.opener = null;
      win.location.href = url;
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const renderEndedConference = (msg: ChatMessage) => {
    const { start, end, minutes } = endedInfo(msg);
    const count = typeof msg.participantCount === 'number' ? msg.participantCount : null;
    const canOpen = msg.id != null;
    return (
      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => canOpen && setParticipantsOf(msg)}
          disabled={!canOpen}
          aria-label="Konferensiya qatnashchilarini ko'rish"
          className="group w-full max-w-[80%] rounded-xl border border-gray-200 bg-white px-4 py-3 text-left shadow-sm transition-colors hover:border-gray-300 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/30 disabled:cursor-default sm:max-w-[60%]"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500">
              <VideoOff size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-800">Konferensiya tugadi</p>
              {(start || end) && (
                <p className="text-xs text-gray-500">
                  {start && `Boshlandi ${clockLabel(start)}`}
                  {start && end && ' · '}
                  {end && `Tugadi ${clockLabel(end)}`}
                </p>
              )}
            </div>
            {canOpen && <ChevronRight size={16} className="shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5" />}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-gray-100 pt-2 text-xs text-gray-600">
            <span>{minutes != null ? `Davomiyligi: ${durationLabel(minutes)}` : 'Tugatilgan'}</span>
            {count != null && <span>Qatnashchilar: {count} ta</span>}
          </div>
        </button>
      </div>
    );
  };

  const renderConference = (msg: ChatMessage) => {
    if (msg.messageType !== 'conference') return null;
    if (isEnded(msg)) return renderEndedConference(msg);
    const start = conferenceStart(msg);
    return (
      <div className="flex justify-center">
        <div className="w-full max-w-[80%] rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-center shadow-sm">
          <div className="flex items-center justify-center gap-2 text-sm font-medium text-green-800">
            <Video size={16} className="shrink-0" />
            <span className="break-words">
              {/* Matn boshidagi emoji o'rniga yonidagi ikonka ko'rsatiladi */}
              {msg.text?.replace(/^\u{1F4F9}\s*/u, '') || 'Video konferensiya boshlandi'}
            </span>
          </div>
          {isStarted(msg) ? (
            <button
              type="button"
              onClick={() => void join(msg)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-green-700"
            >
              <ExternalLink size={14} /> Qo'shilish
            </button>
          ) : (
            start && <div className="mt-2 text-xs text-green-700">{startLabel(start)} da boshlanadi</div>
          )}
        </div>
      </div>
    );
  };

  const activeStart = activeConference ? conferenceStart(activeConference) : null;
  const bgSrc = item.backgroundUrl ? fileUrl(item.backgroundUrl) : '';

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 p-3 sm:p-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Guruhlar ro'yxatiga qaytish"
          className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 md:hidden"
        >
          <ArrowLeft size={18} />
        </button>
        <GroupAvatar
          courseId={item.courseId}
          courseName={item.courseName}
          flagEmoji={item.flagEmoji}
          avatarUrl={item.avatarUrl}
          size={40}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-gray-900">{item.courseName}</p>
          <p className="text-xs text-gray-500">
            {status === 'open' ? 'Guruh chati' : status === 'closed' ? 'Ulanmagan' : 'Ulanmoqda...'}
          </p>
        </div>
        {item.canEdit && (
          <Button size="sm" variant="secondary" onClick={() => setShowSettings(true)}>
            <Settings2 size={14} /> Sozlash
          </Button>
        )}
        {canManageConference && !activeConference && !showAnnounce && (
          <Button size="sm" onClick={() => setShowAnnounce(true)} disabled={!ready}>
            <Video size={14} /> Konferensiya e'lon qilish
          </Button>
        )}
      </div>

      <ConnectionBanner status={status} onRetry={reconnect} />

      {/* E'lon qilish formasi */}
      {canManageConference && !activeConference && showAnnounce && (
        <div className="shrink-0 space-y-3 border-b border-gray-100 bg-gray-50 px-4 py-4">
          <div>
            <label htmlFor="conf-note" className="mb-1 block text-xs font-medium text-gray-600">
              Mavzu yoki izoh (ixtiyoriy)
            </label>
            <input
              id="conf-note"
              type="text"
              value={note}
              maxLength={NOTE_MAX}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Masalan: Grammatika bo'yicha jonli dars"
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
            />
          </div>
          <fieldset>
            <legend className="mb-1 block text-xs font-medium text-gray-600">Boshlanish vaqti</legend>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-1.5 text-sm text-gray-700">
                <input type="radio" name="conf-mode" checked={mode === 'now'} onChange={() => { setMode('now'); setWhenError(null); }} />
                Hozir
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 text-sm text-gray-700">
                <input type="radio" name="conf-mode" checked={mode === 'scheduled'} onChange={() => setMode('scheduled')} />
                Vaqtni belgilash
              </label>
              {mode === 'scheduled' && (
                <input
                  type="datetime-local"
                  value={when}
                  min={localNowInput()}
                  onChange={(e) => { setWhen(e.target.value); setWhenError(null); }}
                  aria-label="Boshlanish sanasi va vaqti"
                  aria-invalid={!!whenError}
                  className={`rounded-lg border px-3 py-1.5 text-sm focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 ${
                    whenError ? 'border-red-300' : 'border-gray-200'
                  }`}
                />
              )}
            </div>
            {whenError && <p role="alert" className="mt-1 text-xs text-red-600">{whenError}</p>}
          </fieldset>
          <p className="text-xs text-gray-500">
            Havola (Jitsi Meet) avtomatik yaratiladi va guruhdagi barcha o'quvchilarga ko'rinadi.
          </p>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={announce} disabled={!ready}>
              <Video size={14} /> E'lon qilish
            </Button>
            <Button size="sm" variant="secondary" onClick={closeAnnounce}>Bekor qilish</Button>
          </div>
        </div>
      )}

      {/* Faol konferensiya */}
      {activeConference && (
        <div className="flex flex-wrap items-center gap-3 border-b border-green-100 bg-green-50 px-4 py-3">
          <p className="min-w-0 flex-1 break-words text-sm font-medium text-green-800">
            {activeConference.text || '📹 Video konferensiya davom etmoqda'}
          </p>
          {isStarted(activeConference) ? (
            <button
              type="button"
              onClick={() => void join(activeConference)}
              className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-green-700"
            >
              <ExternalLink size={14} /> Qo'shilish
            </button>
          ) : (
            activeStart && (
              <span className="rounded-lg bg-green-100 px-3 py-1.5 text-sm font-medium text-green-700">
                {startLabel(activeStart)} da boshlanadi
              </span>
            )
          )}
          {canManageConference && (
            <button
              type="button"
              onClick={() => void endConference()}
              disabled={!ready}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isStarted(activeConference) ? 'Tugatish' : 'Bekor qilish'}
            </button>
          )}
        </div>
      )}

      {/* Xabarlar — guruh foni (bo'lsa) ustida */}
      <div
        className={`flex min-h-0 flex-1 flex-col ${bgSrc ? 'bg-gray-100 bg-cover bg-center' : ''}`}
        style={bgSrc ? { backgroundImage: cssUrl(bgSrc) } : undefined}
      >
        <MessageList
          messages={messages}
          myId={myId}
          status={status}
          historyLoaded={historyLoaded}
          showSenderName
          onWallpaper={!!bgSrc}
          emptyTitle="Guruhda hali xabar yo'q"
          emptyDescription={canManageConference ? 'Birinchi xabarni yozing yoki konferensiya e\'lon qiling.' : 'Birinchi xabarni yozing.'}
          renderSpecial={renderConference}
        />
      </div>

      <Composer status={status} courseId={courseId} onSend={(payload) => send({ ...payload })} />

      <ParticipantsModal conference={participantsOf} onClose={() => setParticipantsOf(null)} />

      {item.canEdit && (
        <GroupSettingsModal item={item} open={showSettings} onClose={() => setShowSettings(false)} onChange={onSettings} />
      )}
    </>
  );
}

export default function GroupChatPage() {
  const { user, token, role } = useAuthStore();
  const isAdmin = role === 'ADMIN';
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<ChatListItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const r = await api.get('/chat/list');
      if (id !== requestId.current) return; // eskirgan javob
      const data = r.data?.data ?? r.data;
      if (!Array.isArray(data)) throw new Error('unexpected payload');
      setItems(sortItems((data as ChatListItem[]).filter((c) => c.type === 'group')));
      setLoadError(null);
    } catch (err) {
      if (id !== requestId.current) return;
      setLoadError(apiErrorMessage(err, "Guruhlar ro'yxatini yuklab bo'lmadi."));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- birinchi yuklash; setState faqat javob kelgach chaqiriladi
    void load();
    const timer = setInterval(() => void load(), LIST_REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const courseParam = Number(params.get('courseId')) || null;
  const selected = useMemo(
    () => (items && courseParam ? items.find((c) => c.courseId === courseParam) ?? null : null),
    [items, courseParam],
  );
  const select = (item: ChatListItem | null) => {
    setParams(item ? { courseId: String(item.courseId) } : {}, { replace: true });
  };

  // Ochiq guruhdagi yangi xabar — ro'yxatdagi qatorni yangilab, tepaga ko'taramiz
  const onActivity = useCallback((courseId: number, last: ChatMessage) => {
    setItems((current) => {
      if (!current) return current;
      const target = current.find((c) => c.courseId === courseId);
      const preview = previewOf(last);
      if (!target || (target.lastTime === last.createdAt && target.lastMessage === preview)) return current;
      // Tarixdagi oxirgi xabar ro'yxatdagidan eski bo'lsa (masalan, tozalangan) — tegmaymiz
      const prevTime = parseServerDate(target.lastTime)?.getTime() ?? -1;
      const nextTime = parseServerDate(last.createdAt)?.getTime() ?? -1;
      if (nextTime < prevTime) return current;
      return sortItems(current.map((c) => (c === target
        ? {
            ...c,
            lastMessage: preview,
            lastTime: last.createdAt,
            lastSenderName: last.senderName ?? null,
            lastSenderRole: last.senderRole,
          }
        : c)));
    });
  }, []);

  // Guruh rasmi/foni o'zgardi (o'zimiz yoki WS "settings" hodisasi orqali)
  const onSettings = useCallback((courseId: number, patch: SettingsPatch) => {
    setItems((current) => {
      if (!current) return current;
      return current.map((c) => (c.courseId === courseId
        ? {
            ...c,
            avatarUrl: patch.avatarUrl ?? null,
            backgroundUrl: patch.backgroundUrl ?? null,
            ...(patch.canEdit !== undefined ? { canEdit: patch.canEdit } : {}),
          }
        : c));
    });
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('uz');
    if (!q) return items ?? [];
    return (items ?? []).filter((c) => c.courseName.toLocaleLowerCase('uz').includes(q));
  }, [items, search]);

  const senderPrefix = (c: ChatListItem): string => {
    if (c.lastSenderName) return `${c.lastSenderName}: `;
    if (c.lastSenderRole === 'admin') return 'Admin: ';
    if (c.lastSenderRole === 'teacher') return 'Ustoz: ';
    return '';
  };

  return (
    <div>
      <PageHeader
        title={isAdmin ? 'Chatlar' : 'Guruh chat'}
        description={isAdmin ? 'Barcha kurs guruhlari yozishmalari' : 'Kurs guruhi bilan yozishma va video konferensiya'}
      />

      <div className="flex h-[calc(100dvh-190px)] min-h-[420px] overflow-hidden rounded-xl border border-gray-200 bg-white">
        {/* Guruhlar ro'yxati — tor ekranda chat ochilganda yashiriladi */}
        <div className={`${selected ? 'hidden md:flex' : 'flex'} w-full flex-col border-r border-gray-200 md:w-80`}>
          <div className="border-b border-gray-100 p-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Guruh qidirish..."
                aria-label="Guruhlarni qidirish"
                className="w-full rounded-lg border-0 bg-gray-50 py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {items === null && !loadError ? (
              <div className="space-y-3 p-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="h-11 w-11 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-36" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                  </div>
                ))}
              </div>
            ) : items === null ? (
              <ErrorState message={loadError ?? undefined} onRetry={() => void load()} />
            ) : items.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Guruhlar yo'q"
                description={isAdmin ? 'Hali birorta kurs yaratilmagan.' : 'Sizga hali kurs biriktirilmagan. Administratorga murojaat qiling.'}
              />
            ) : filtered.length === 0 ? (
              <EmptyState icon={Search} title="Hech narsa topilmadi" description={`"${search}" bo'yicha guruh yo'q.`} />
            ) : (
              filtered.map((item) => {
                const active = selected?.courseId === item.courseId;
                const time = listTime(item.lastTime);
                return (
                  <button
                    key={item.courseId}
                    type="button"
                    onClick={() => select(item)}
                    aria-current={active || undefined}
                    className={`w-full px-3 py-2.5 text-left transition-colors hover:bg-gray-50 ${
                      active ? 'bg-[var(--primary-light)] hover:bg-[var(--primary-light)]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <GroupAvatar
                        courseId={item.courseId}
                        courseName={item.courseName}
                        flagEmoji={item.flagEmoji}
                        avatarUrl={item.avatarUrl}
                        size={44}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900">{item.courseName}</p>
                          {time && <span className="shrink-0 text-[11px] text-gray-400">{time}</span>}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-gray-500">
                          {item.lastMessage ? (
                            <>
                              <span className="text-gray-700">{senderPrefix(item)}</span>
                              {item.lastMessage}
                            </>
                          ) : (
                            <span className="italic text-gray-400">Hali xabar yo'q</span>
                          )}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
          {items !== null && loadError && (
            <p role="alert" className="border-t border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Ro'yxat yangilanmadi: {loadError}
            </p>
          )}
        </div>

        {/* Guruh yozishmasi */}
        <div className={`${selected ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col`}>
          {selected && token ? (
            <GroupRoom
              key={selected.courseId}
              item={selected}
              token={token}
              myId={user?.id}
              isAdmin={isAdmin}
              onBack={() => select(null)}
              onActivity={onActivity}
              onSettings={onSettings}
            />
          ) : (
            <EmptyState
              className="flex-1"
              icon={Users}
              title="Guruhni tanlang"
              description="Chapdagi ro'yxatdan kurs guruhini tanlang."
            />
          )}
        </div>
      </div>
    </div>
  );
}
