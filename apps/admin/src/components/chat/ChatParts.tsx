import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera, Circle, Download, ExternalLink, FileArchive, FileAudio, FileSpreadsheet, FileText, FileVideo, Loader2,
  MessageSquare, Mic, Paperclip, Pause, Play, RefreshCw, RotateCcw, Send, Square, Trash2, Upload, Video, WifiOff, X,
} from 'lucide-react';
import Modal from '../ui/Modal';
import api, { fileUrl } from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { formatDate, parseServerDate } from '../../lib/format';
import type { ChatMediaType, ChatMessage } from '../../lib/types';
import type { SocketStatus } from '../../lib/useChatSocket';
import { toast } from '../../stores/ui-store';
import { EmptyState, LoadingState } from '../ui/States';

// Shaxsiy va guruh chat sahifalari uchun umumiy qismlar.

/** Backend: ChatWebSocketHandler.MAX_TEXT_LENGTH */
const MAX_TEXT_LENGTH = 4000;

const pad = (n: number) => String(n).padStart(2, '0');

function timeOf(iso?: string): string {
  const d = parseServerDate(iso);
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '';
}

/** Kun ajratgichi kaliti va matni: "Bugun", "Kecha" yoki sana. */
function dayOf(iso?: string): { key: string; label: string } | null {
  const d = parseServerDate(iso);
  if (!d) return null;
  const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const today = new Date();
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((start(today) - start(d)) / 86400000);
  const label = diffDays === 0 ? 'Bugun' : diffDays === 1 ? 'Kecha' : formatDate(iso);
  return { key, label };
}

/** Ulanish uzilganda chat ustida ko'rinadigan ogohlantirish. */
export function ConnectionBanner({ status, onRetry }: { status: SocketStatus; onRetry: () => void }) {
  if (status === 'open' || status === 'connecting') return null;
  if (status === 'reconnecting') {
    return (
      <div role="status" className="flex items-center gap-2 border-b border-amber-100 bg-amber-50 px-4 py-2 text-xs text-amber-800">
        <Loader2 size={14} className="animate-spin" />
        Aloqa uzildi. Qayta ulanilmoqda...
      </div>
    );
  }
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">
      <WifiOff size={14} />
      <span className="flex-1">Chatga ulanib bo'lmadi. Internetni tekshiring.</span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 font-medium hover:bg-red-50"
      >
        <RefreshCw size={12} /> Qayta ulanish
      </button>
    </div>
  );
}

interface MessageListProps {
  messages: ChatMessage[];
  myId?: number;
  status: SocketStatus;
  historyLoaded: boolean;
  /** Guruh chatida xabar ustida yozuvchining ismi ko'rsatiladi */
  showSenderName?: boolean;
  emptyTitle: string;
  emptyDescription?: string;
  /** Maxsus xabarlar (masalan, konferensiya kartasi). null qaytsa — oddiy pufak. */
  renderSpecial?: (msg: ChatMessage) => React.ReactNode | null;
  /** Fon rasmi ustida — pufaklar va yozuvlar o'qilishi uchun oq, soyali ko'rinish */
  onWallpaper?: boolean;
}

export function MessageList({
  messages, myId, status, historyLoaded, showSenderName, emptyTitle, emptyDescription, renderSpecial, onWallpaper,
}: MessageListProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const count = messages.length;
  const [lightbox, setLightbox] = useState<{ url: string; name?: string | null } | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [count]);

  if (!historyLoaded) {
    if (status === 'closed') return <div className="min-h-0 flex-1" />;
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={onWallpaper ? 'm-4 rounded-xl bg-white/90 shadow-sm' : ''}>
          <LoadingState label="Xabarlar yuklanmoqda..." />
        </div>
      </div>
    );
  }
  if (count === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={onWallpaper ? 'm-4 rounded-xl bg-white/90 shadow-sm' : ''}>
          <EmptyState icon={MessageSquare} title={emptyTitle} description={emptyDescription} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
      {messages.map((msg, idx) => {
        const day = dayOf(msg.createdAt);
        const prevDay = idx > 0 ? dayOf(messages[idx - 1].createdAt) : null;
        const showDay = !!day && day.key !== prevDay?.key;
        const key = msg.id ?? `i${idx}`;
        const special = renderSpecial?.(msg);
        const isMe = msg.senderId === myId;
        const otherTeacher = !isMe && msg.senderRole === 'teacher';
        const fromAdmin = !isMe && msg.senderRole === 'admin';
        // Guruhda — yozuvchining ismi; shaxsiy chatda — faqat boshqa ustoz/admin yozgan bo'lsa belgi
        const senderLabel = isMe
          ? ''
          : showSenderName
            ? msg.senderName || (otherTeacher ? 'Ustoz' : fromAdmin ? 'Admin' : '')
            : otherTeacher ? 'Boshqa ustoz' : fromAdmin ? 'Admin' : '';
        const media = msg.mediaUrl ? fileUrl(msg.mediaUrl) : '';

        return (
          <div key={key} className="space-y-3">
            {showDay && (
              <div className="flex justify-center">
                <span
                  className={`rounded-full px-3 py-0.5 text-[11px] font-medium ${
                    onWallpaper ? 'bg-white/90 text-gray-600 shadow-sm' : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {day?.label}
                </span>
              </div>
            )}
            {special ?? (
              <div className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm sm:max-w-[70%] ${
                    isMe
                      ? `rounded-br-md bg-[var(--primary)] text-white${onWallpaper ? ' shadow-sm' : ''}`
                      : `rounded-bl-md text-gray-900 ${onWallpaper ? 'bg-white shadow-sm' : 'bg-gray-100'}`
                  }`}
                >
                  {senderLabel && (
                    <div className="mb-0.5 text-[11px] font-semibold text-[var(--primary)]">
                      {senderLabel}
                      {showSenderName && otherTeacher && <span className="ml-1 font-normal text-gray-500">· ustoz</span>}
                      {fromAdmin && msg.senderName && showSenderName && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-px align-middle text-[10px] font-semibold text-amber-700">
                          Admin
                        </span>
                      )}
                    </div>
                  )}
                  {media && (
                    <MediaContent
                      url={media}
                      type={msg.mediaType}
                      name={msg.mediaName}
                      isMe={isMe}
                      onOpenImage={() => setLightbox({ url: media, name: msg.mediaName })}
                    />
                  )}
                  {msg.text && <div className="whitespace-pre-wrap break-words">{msg.text}</div>}
                  <div className={`mt-1 text-right text-[10px] ${isMe ? 'text-white/70' : 'text-gray-400'}`}>{timeOf(msg.createdAt)}</div>
                </div>
              </div>
            )}
          </div>
        );
      })}
      <div ref={endRef} />
      {lightbox && <ImageLightbox url={lightbox.url} name={lightbox.name} onClose={() => setLightbox(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Media: ko'rsatish
// ---------------------------------------------------------------------------

const KB = 1024;
const MB = 1024 * 1024;

function formatSize(bytes: number): string {
  if (bytes >= MB) return `${(bytes / MB).toFixed(bytes >= 10 * MB ? 0 : 1)} MB`;
  if (bytes >= KB) return `${Math.round(bytes / KB)} KB`;
  return `${bytes} B`;
}

function extOf(name?: string | null): string {
  const m = /\.([a-z0-9]+)$/i.exec(name ?? '');
  return m ? m[1].toLowerCase() : '';
}

/** Hujjat turi bo'yicha ikonka */
function FileIcon({ name, type, size = 20 }: { name?: string | null; type?: string | null; size?: number }) {
  if (type === 'video') return <FileVideo size={size} />;
  if (type === 'audio') return <FileAudio size={size} />;
  const ext = extOf(name);
  if (ext === 'xls' || ext === 'xlsx') return <FileSpreadsheet size={size} />;
  if (ext === 'zip') return <FileArchive size={size} />;
  return <FileText size={size} />;
}

/** Yuklab olinadigan nom: berilgan nom yoki URL oxiri */
function nameFromUrl(url: string): string {
  try {
    return decodeURIComponent(new URL(url).pathname.split('/').pop() || '') || 'Fayl';
  } catch {
    return 'Fayl';
  }
}

interface MediaContentProps {
  url: string;
  type?: string | null;
  name?: string | null;
  isMe: boolean;
  onOpenImage: () => void;
}

function MediaContent({ url, type, name, isMe, onOpenImage }: MediaContentProps) {
  if (type === 'image') {
    return (
      <button
        type="button"
        onClick={onOpenImage}
        aria-label="Rasmni kattalashtirish"
        className="mb-1 block overflow-hidden rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40"
      >
        <img src={url} alt={name || 'Yuborilgan rasm'} loading="lazy" className="max-h-64 max-w-full rounded-lg object-cover" />
      </button>
    );
  }
  if (type === 'video') {
    return (
      <video
        src={url}
        controls
        preload="metadata"
        className="mb-1 block max-h-80 w-full max-w-sm rounded-lg bg-black"
      />
    );
  }
  if (type === 'audio') {
    return <VoicePlayer url={url} name={name} isMe={isMe} />;
  }
  // Hujjat (yoki noma'lum tur)
  const display = name || nameFromUrl(url);
  const ext = extOf(display);
  const viewable = ext === 'pdf' || ext === 'txt';
  return (
    <div
      className={`mb-1 flex min-w-[200px] items-center gap-3 rounded-lg px-3 py-2 ${
        isMe ? 'bg-white/15' : 'border border-gray-200 bg-white'
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          isMe ? 'bg-white/20 text-white' : 'bg-[var(--primary-light)] text-[var(--primary)]'
        }`}
      >
        <FileIcon name={display} type={type} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={display}>{display}</p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          download={viewable ? undefined : display}
          className={`inline-flex items-center gap-1 text-xs font-medium underline-offset-2 hover:underline ${
            isMe ? 'text-white/90' : 'text-[var(--primary)]'
          }`}
        >
          {viewable ? <ExternalLink size={12} /> : <Download size={12} />}
          {viewable ? 'Ochish' : 'Yuklab olish'}
        </a>
      </div>
    </div>
  );
}

/** mm:ss */
function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

/** Bir vaqtda faqat bitta ovozli xabar ijro etiladi */
let activeAudio: HTMLAudioElement | null = null;

/** Telegram uslubidagi ixcham ovozli xabar pleyeri; xato bo'lsa oddiy <audio> ga qaytadi. */
function VoicePlayer({ url, name, isMe }: { url: string; name?: string | null; isMe: boolean }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const fixingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => () => {
    const a = audioRef.current;
    if (a) a.pause();
    if (activeAudio === a) activeAudio = null;
  }, []);

  if (failed) {
    return (
      <div className="mb-1 space-y-1">
        <audio src={url} controls preload="metadata" className="block w-64 max-w-full" />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          download={name || undefined}
          className={`inline-flex items-center gap-1 text-xs font-medium hover:underline ${isMe ? 'text-white/90' : 'text-[var(--primary)]'}`}
        >
          <Download size={12} /> Yuklab olish
        </a>
      </div>
    );
  }

  // Brauzerda yozilgan webm faylda davomiylik Infinity bo'ladi — oxiriga sakrab aniqlaymiz.
  const applyDuration = (a: HTMLAudioElement) => {
    if (Number.isFinite(a.duration) && a.duration > 0) {
      setDuration(a.duration);
      if (fixingRef.current) {
        fixingRef.current = false;
        a.currentTime = 0;
      }
    }
  };

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => setFailed(true));
    else a.pause();
  };

  const seekTo = (ratio: number) => {
    const a = audioRef.current;
    if (!a || !duration) return;
    a.currentTime = Math.min(duration, Math.max(0, ratio * duration));
    setCurrent(a.currentTime);
  };

  const pct = duration ? Math.min(100, (current / duration) * 100) : 0;
  const shown = playing || current > 0 ? current : duration;

  return (
    <div className="mb-1 flex w-60 max-w-full items-center gap-3 py-0.5">
      <audio
        ref={audioRef}
        src={url}
        preload="metadata"
        className="hidden"
        onLoadedMetadata={(e) => {
          const a = e.currentTarget;
          if (!Number.isFinite(a.duration)) {
            fixingRef.current = true;
            a.currentTime = 1e7;
          } else {
            applyDuration(a);
          }
        }}
        onDurationChange={(e) => applyDuration(e.currentTarget)}
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          if (fixingRef.current) {
            applyDuration(a);
            return;
          }
          setCurrent(a.currentTime);
        }}
        onPlay={(e) => {
          const a = e.currentTarget;
          if (activeAudio && activeAudio !== a) activeAudio.pause();
          activeAudio = a;
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrent(0);
        }}
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "To'xtatish" : 'Tinglash'}
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
          isMe ? 'bg-white text-[var(--primary)] hover:bg-white/90' : 'bg-[var(--primary)] text-white hover:bg-[var(--primary-dark)]'
        }`}
      >
        {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div
          role="slider"
          tabIndex={0}
          aria-label="Ovozli xabar holati"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(current)}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            seekTo((e.clientX - rect.left) / rect.width);
          }}
          onKeyDown={(e) => {
            if (!duration) return;
            if (e.key === 'ArrowRight') { e.preventDefault(); seekTo((current + 5) / duration); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); seekTo((current - 5) / duration); }
          }}
          className="flex h-4 cursor-pointer items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <div className={`h-1.5 w-full overflow-hidden rounded-full ${isMe ? 'bg-white/30' : 'bg-gray-300'}`}>
            <div className={`h-full rounded-full ${isMe ? 'bg-white' : 'bg-[var(--primary)]'}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className={`mt-0.5 flex items-center gap-1 text-[11px] tabular-nums ${isMe ? 'text-white/80' : 'text-gray-500'}`}>
          <Mic size={11} /> {duration || current ? clock(shown) : '--:--'}
        </div>
      </div>
    </div>
  );
}

function ImageLightbox({ url, name, onClose }: { url: string; name?: string | null; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rasm"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/85 p-4"
      onClick={onClose}
    >
      <div className="absolute right-3 top-3 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          download={name || undefined}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 text-sm font-medium text-white hover:bg-white/25"
        >
          <Download size={16} /> Yuklab olish
        </a>
        <button
          type="button"
          onClick={onClose}
          aria-label="Yopish"
          title="Yopish (Esc)"
          className="rounded-lg bg-white/15 p-2 text-white hover:bg-white/25"
        >
          <X size={18} />
        </button>
      </div>
      <img
        src={url}
        alt={name || 'Rasm'}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] max-w-[95vw] rounded-lg object-contain shadow-2xl"
      />
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------------------
// Media: yuborish
// ---------------------------------------------------------------------------

/** Backend cheklovlari bilan bir xil (POST /chat/media). */
const MEDIA_RULES: { type: ChatMediaType; exts: string[]; max: number; label: string }[] = [
  { type: 'image', exts: ['jpg', 'jpeg', 'png', 'webp', 'gif'], max: 10 * MB, label: 'Rasm' },
  { type: 'video', exts: ['mp4', 'mov', 'webm'], max: 100 * MB, label: 'Video' },
  { type: 'audio', exts: ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'opus'], max: 25 * MB, label: 'Audio' },
  { type: 'file', exts: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'zip'], max: 25 * MB, label: 'Fayl' },
];

const ACCEPT = MEDIA_RULES.flatMap((r) => r.exts.map((e) => `.${e}`)).join(',');

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
};

/** Fayl turini aniqlaydi va tekshiradi; xato bo'lsa matn qaytaradi. */
function classifyFile(file: File): { type: ChatMediaType } | { error: string } {
  const ext = extOf(file.name) || MIME_EXT[file.type] || '';
  const rule = MEDIA_RULES.find((r) => r.exts.includes(ext));
  if (!rule) {
    return { error: `"${file.name || 'Fayl'}" turi qo'llab-quvvatlanmaydi. Rasm, video, audio yoki hujjat (PDF, Word, Excel, PowerPoint, TXT, ZIP) yuboring.` };
  }
  if (file.size === 0) return { error: `"${file.name}" bo'sh fayl.` };
  if (file.size > rule.max) {
    return { error: `${rule.label} hajmi ${formatSize(rule.max)} dan oshmasligi kerak (tanlangan: ${formatSize(file.size)}).` };
  }
  return { type: rule.type };
}

/** POST /chat/media javobi */
interface UploadedMedia {
  mediaPath: string;
  mediaUrl?: string;
  mediaType: ChatMediaType;
  fileName?: string;
  size?: number;
}

interface PendingAttachment {
  file: File;
  type: ChatMediaType;
  name: string;
  /** Rasm uchun lokal ko'rinish (blob:) */
  preview?: string;
  /** Yuklangan, lekin WS orqali hali yuborilmagan — qayta yuklamaslik uchun */
  uploaded?: UploadedMedia;
  /** Mikrofondan yozilgan ovozli xabar — har doim mediaType 'audio' bilan yuboriladi */
  voice?: boolean;
}

// ---------------------------------------------------------------------------
// Mikrofon va kamera
// ---------------------------------------------------------------------------

interface RecFormat { mime: string; ext: string }

/** Ovozli xabar: avval ogg/opus, keyin webm/opus, so'ng mp4 (Safari). */
const VOICE_FORMATS: RecFormat[] = [
  { mime: 'audio/ogg;codecs=opus', ext: 'ogg' },
  { mime: 'audio/webm;codecs=opus', ext: 'webm' },
  { mime: 'audio/mp4', ext: 'm4a' },
];

const VIDEO_FORMATS: RecFormat[] = [
  { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
  { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
  { mime: 'video/webm', ext: 'webm' },
  { mime: 'video/mp4', ext: 'mp4' },
];

const VOICE_MAX_SECONDS = 5 * 60;
const VIDEO_MAX_SECONDS = 3 * 60;

function pickFormat(list: RecFormat[]): RecFormat | null {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return null;
  return list.find((f) => MediaRecorder.isTypeSupported(f.mime)) ?? null;
}

/** Yozilgan mime turidan asosiy tur va kengaytma (kodek parametrisiz). */
function recordedType(mime: string, kind: 'audio' | 'video'): { base: string; ext: string } {
  const base = (mime.split(';')[0] || '').trim().toLowerCase();
  if (kind === 'audio') {
    if (base.includes('ogg')) return { base: 'audio/ogg', ext: 'ogg' };
    if (base.includes('mp4') || base.includes('aac') || base.includes('m4a')) return { base: 'audio/mp4', ext: 'm4a' };
    return { base: 'audio/webm', ext: 'webm' };
  }
  if (base.includes('mp4')) return { base: 'video/mp4', ext: 'mp4' };
  return { base: 'video/webm', ext: 'webm' };
}

function canCapture(needRecorder: boolean): boolean {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return false;
  return !needRecorder || typeof MediaRecorder !== 'undefined';
}

function stopStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((t) => t.stop());
}

/** getUserMedia / MediaRecorder xatosi uchun o'zbekcha matn. */
function mediaErrorText(err: unknown, kind: 'mic' | 'camera'): string {
  const device = kind === 'mic' ? 'Mikrofon' : 'Kamera';
  const name = (err as { name?: string } | null)?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return `${device}dan foydalanishga ruxsat berilmadi. Brauzer manzil satridagi qulf belgisi orqali ruxsat bering.`;
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return `${device} topilmadi. Qurilma ulanganini tekshiring.`;
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return `${device} boshqa dastur tomonidan band. Uni yopib, qayta urinib ko'ring.`;
  }
  return `${device}ni ishga tushirib bo'lmadi. Qayta urinib ko'ring.`;
}

function unsupportedText(kind: 'mic' | 'camera'): string {
  return kind === 'mic'
    ? "Brauzeringiz ovoz yozishni qo'llab-quvvatlamaydi (HTTPS va zamonaviy brauzer kerak)."
    : "Brauzeringiz kameradan foydalanishni qo'llab-quvvatlamaydi (HTTPS va zamonaviy brauzer kerak).";
}

type CameraMode = 'photo' | 'video';

const MENU_ITEM_CLASS =
  'flex w-full items-center gap-3 px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 hover:text-[var(--primary)]';

/** Kameradan rasm yoki video olish (Modal ichida). Yopilganda oqim to'xtatiladi. */
function CameraCapture({ mode, onDone, onClose }: { mode: CameraMode; onDone: (file: File) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const onCloseRef = useRef(onClose);
  const [ready, setReady] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<{ file: File; url: string } | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const video = { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } };
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video, audio: mode === 'video' });
      } catch (err) {
        // Video uchun mikrofon yo'q/ruxsat berilmagan bo'lsa — ovozsiz davom etamiz
        if (mode !== 'video') {
          if (!cancelled) { toast.error(mediaErrorText(err, 'camera')); onCloseRef.current(); }
          return;
        }
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video });
          if (!cancelled) toast.info("Mikrofon ishlamadi — video ovozsiz yoziladi.");
        } catch (err2) {
          if (!cancelled) { toast.error(mediaErrorText(err2, 'camera')); onCloseRef.current(); }
          return;
        }
      }
      if (cancelled) { stopStream(stream); return; }
      streamRef.current = stream;
      const el = videoRef.current;
      if (el) {
        el.srcObject = stream;
        el.play().catch(() => undefined);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
      const rec = recRef.current;
      if (rec) {
        rec.ondataavailable = null;
        rec.onstop = null;
        if (rec.state !== 'inactive') rec.stop();
        recRef.current = null;
      }
      stopStream(streamRef.current);
      streamRef.current = null;
    };
  }, [mode]);

  // Natija ko'rinishining blob URL'ini bo'shatamiz
  const resultUrl = result?.url;
  useEffect(() => () => {
    if (resultUrl) URL.revokeObjectURL(resultUrl);
  }, [resultUrl]);

  const stopRecording = useCallback(() => {
    const rec = recRef.current;
    if (rec && rec.state !== 'inactive') rec.stop();
  }, []);

  useEffect(() => {
    if (startedAt == null) return;
    const id = window.setInterval(() => {
      const sec = (Date.now() - startedAt) / 1000;
      setElapsed(sec);
      if (sec >= VIDEO_MAX_SECONDS) stopRecording();
    }, 250);
    return () => window.clearInterval(id);
  }, [startedAt, stopRecording]);

  const takePhoto = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        toast.error("Rasmni saqlab bo'lmadi. Qayta urinib ko'ring.");
        return;
      }
      const file = new File([blob], `camera_${Date.now()}.jpg`, { type: 'image/jpeg' });
      setResult({ file, url: URL.createObjectURL(blob) });
    }, 'image/jpeg', 0.9);
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream) return;
    const fmt = pickFormat(VIDEO_FORMATS);
    let rec: MediaRecorder;
    try {
      rec = fmt
        ? new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: 1_500_000 })
        : new MediaRecorder(stream);
    } catch (err) {
      toast.error(mediaErrorText(err, 'camera'));
      return;
    }
    chunksRef.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunksRef.current.push(e.data);
    };
    rec.onstop = () => {
      setStartedAt(null);
      recRef.current = null;
      const { base, ext } = recordedType(rec.mimeType || fmt?.mime || 'video/webm', 'video');
      const blob = new Blob(chunksRef.current, { type: base });
      chunksRef.current = [];
      if (!blob.size) {
        toast.error("Video yozilmadi. Qayta urinib ko'ring.");
        return;
      }
      const file = new File([blob], `video_${Date.now()}.${ext}`, { type: base });
      setResult({ file, url: URL.createObjectURL(blob) });
    };
    recRef.current = rec;
    rec.start(500);
    setElapsed(0);
    setStartedAt(Date.now());
  };

  const recording = startedAt != null;

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-xl bg-black">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`aspect-video w-full object-contain ${result ? 'hidden' : ''}`}
        />
        {result && (mode === 'photo' ? (
          <img src={result.url} alt="Olingan rasm" className="aspect-video w-full object-contain" />
        ) : (
          <video src={result.url} controls playsInline className="aspect-video w-full object-contain" />
        ))}
        {!ready && !result && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-white/80">
            <Loader2 size={18} className="animate-spin" /> Kamera ishga tushirilmoqda...
          </div>
        )}
        {recording && (
          <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/60 px-3 py-1 text-xs font-medium tabular-nums text-white">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
            {clock(elapsed)} / {clock(VIDEO_MAX_SECONDS)}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {result ? (
          <>
            <span className="mr-auto text-xs text-gray-500">{formatSize(result.file.size)}</span>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <RotateCcw size={15} /> {mode === 'photo' ? 'Qayta olish' : 'Qayta yozish'}
            </button>
            <button
              type="button"
              onClick={() => onDone(result.file)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--primary-dark)]"
            >
              <Paperclip size={15} /> Biriktirish
            </button>
          </>
        ) : mode === 'photo' ? (
          <button
            type="button"
            onClick={takePhoto}
            disabled={!ready}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--primary-dark)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Camera size={16} /> Suratga olish
          </button>
        ) : recording ? (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            <Square size={14} fill="currentColor" /> To'xtatish
          </button>
        ) : (
          <button
            type="button"
            onClick={startRecording}
            disabled={!ready}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--primary-dark)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Circle size={14} fill="currentColor" className="text-red-400" /> Yozishni boshlash
          </button>
        )}
      </div>
      {mode === 'video' && !result && (
        <p className="text-xs text-gray-500">Video {clock(VIDEO_MAX_SECONDS)} daqiqagacha yoziladi, so'ng avtomatik to'xtaydi.</p>
      )}
    </div>
  );
}

/** WebSocket orqali yuboriladigan xabar. */
export interface ChatSendPayload {
  text?: string;
  mediaPath?: string;
  mediaType?: ChatMediaType;
  mediaName?: string;
}

interface ComposerProps {
  /** Yuborildi — true; ulanish yo'q — false (matn va ilova saqlanib qoladi) */
  onSend: (payload: ChatSendPayload) => boolean;
  status: SocketStatus;
  /** Media yuklash uchun kurs (POST /chat/media?courseId=). Berilmasa — ilova tugmasi ko'rinmaydi. */
  courseId?: number;
}

export function Composer({ onSend, status, courseId }: ComposerProps) {
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dropZone, setDropZone] = useState<HTMLElement | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const ready = status === 'open';
  const uploading = progress !== null;
  const canAttach = courseId != null;
  const trimmed = text.trim();
  const canSend = ready && !uploading && (!!trimmed || !!attachment);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode | null>(null);

  // --- Ovozli xabar holati ---
  const [recStartedAt, setRecStartedAt] = useState<number | null>(null);
  const [recElapsed, setRecElapsed] = useState(0);
  const [recStarting, setRecStarting] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recording = recStartedAt != null;
  const showMic = canAttach && !trimmed && !attachment && !recording;

  // Ilova menyusi: tashqariga bosilganda yoki Esc — yopiladi
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  // Komponent yopilsa — yozuvni bekor qilib, mikrofonni bo'shatamiz
  useEffect(() => () => {
    const rec = recorderRef.current;
    if (rec) {
      rec.ondataavailable = null;
      rec.onstop = null;
      if (rec.state !== 'inactive') rec.stop();
      recorderRef.current = null;
    }
    stopStream(recStreamRef.current);
    recStreamRef.current = null;
  }, []);

  // Rasm ko'rinishi uchun blob URL'ni bo'shatamiz
  const previewUrl = attachment?.preview;
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const pick = useCallback((file: File | null | undefined) => {
    if (!file || !canAttach) return;
    if (progress !== null) {
      toast.info('Fayl yuklanmoqda, biroz kuting.');
      return;
    }
    const result = classifyFile(file);
    if ('error' in result) {
      toast.error(result.error);
      return;
    }
    const name = file.name || `rasm.${MIME_EXT[file.type] || 'png'}`;
    setAttachment({
      file,
      type: result.type,
      name,
      preview: result.type === 'image' ? URL.createObjectURL(file) : undefined,
    });
    textRef.current?.focus();
  }, [canAttach, progress]);

  // Butun yozishma maydoniga (Composer'ning ota elementi) fayl tashlash
  useEffect(() => {
    if (!canAttach) return;
    const zone = rootRef.current?.parentElement;
    if (!zone) return;
    setDropZone(zone);
    if (getComputedStyle(zone).position === 'static') zone.style.position = 'relative';
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth += 1;
      setDragging(true);
    };
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const files = e.dataTransfer?.files;
      if (files && files.length > 1) toast.info('Bir vaqtda bitta fayl yuboriladi — birinchisi tanlandi.');
      pick(files?.[0]);
    };
    zone.addEventListener('dragenter', onEnter);
    zone.addEventListener('dragover', onOver);
    zone.addEventListener('dragleave', onLeave);
    zone.addEventListener('drop', onDrop);
    return () => {
      zone.removeEventListener('dragenter', onEnter);
      zone.removeEventListener('dragover', onOver);
      zone.removeEventListener('dragleave', onLeave);
      zone.removeEventListener('drop', onDrop);
    };
  }, [canAttach, pick]);

  /** POST /chat/media — yuklash jarayoni `progress` da ko'rinadi. */
  const uploadMedia = async (file: File, name: string): Promise<UploadedMedia> => {
    const form = new FormData();
    form.append('file', file, name);
    setProgress(0);
    try {
      const r = await api.post(`/chat/media?courseId=${courseId}`, form, {
        timeout: 0, // katta video — umumiy 60s timeout'ga tushmasin
        onUploadProgress: (e) => {
          if (e.total) setProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
        },
      });
      const data = (r.data?.data ?? r.data) as UploadedMedia | undefined;
      if (!data?.mediaPath) throw new Error('unexpected payload');
      return data;
    } finally {
      setProgress(null);
    }
  };

  // --- Ovozli xabar ---
  const startVoice = async () => {
    if (recording || recStarting || !canAttach) return;
    if (!ready) {
      toast.info("Ulanish yo'q. Ulanish tiklangach qayta urinib ko'ring.");
      return;
    }
    if (!canCapture(true)) {
      toast.error(unsupportedText('mic'));
      return;
    }
    setRecStarting(true);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setRecStarting(false);
      toast.error(mediaErrorText(err, 'mic'));
      return;
    }
    const fmt = pickFormat(VOICE_FORMATS);
    let rec: MediaRecorder;
    try {
      rec = fmt ? new MediaRecorder(stream, { mimeType: fmt.mime }) : new MediaRecorder(stream);
    } catch (err) {
      stopStream(stream);
      setRecStarting(false);
      toast.error(mediaErrorText(err, 'mic'));
      return;
    }
    recChunksRef.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) recChunksRef.current.push(e.data);
    };
    recStreamRef.current = stream;
    recorderRef.current = rec;
    rec.start(250);
    setRecElapsed(0);
    setRecStartedAt(Date.now());
    setRecStarting(false);
  };

  /** Yozuvni to'xtatadi; send=false bo'lsa bekor qilinadi. Natija — Blob yoki null. */
  const stopVoice = (send: boolean): Promise<{ blob: Blob; seconds: number } | null> => {
    const rec = recorderRef.current;
    const seconds = recStartedAt != null ? (Date.now() - recStartedAt) / 1000 : 0;
    recorderRef.current = null;
    setRecStartedAt(null);
    setRecElapsed(0);
    if (!rec) {
      stopStream(recStreamRef.current);
      recStreamRef.current = null;
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      const finish = () => {
        stopStream(recStreamRef.current);
        recStreamRef.current = null;
        const chunks = recChunksRef.current;
        recChunksRef.current = [];
        if (!send) return resolve(null);
        const { base } = recordedType(rec.mimeType || chunks[0]?.type || 'audio/webm', 'audio');
        resolve({ blob: new Blob(chunks, { type: base }), seconds });
      };
      if (rec.state === 'inactive') finish();
      else {
        rec.onstop = finish;
        rec.stop();
      }
    });
  };

  const sendVoice = async () => {
    const res = await stopVoice(true);
    if (!res) return;
    if (res.seconds < 1 || res.blob.size === 0) {
      toast.info("Ovozli xabar juda qisqa. Yozish uchun mikrofon tugmasini bosing.");
      return;
    }
    const { base, ext } = recordedType(res.blob.type, 'audio');
    const name = `voice_${Date.now()}.${ext}`;
    const file = new File([res.blob], name, { type: base });
    const pending: PendingAttachment = { file, type: 'audio', name, voice: true };
    let uploaded: UploadedMedia;
    try {
      uploaded = await uploadMedia(file, name);
    } catch (err) {
      // Yozuv yo'qolmasin — yuborish tugmasi bilan qayta urinish mumkin
      setAttachment(pending);
      toast.error(apiErrorMessage(err, "Ovozli xabarni yuklab bo'lmadi. Qayta yuborish uchun yuborish tugmasini bosing."));
      return;
    }
    const sent = onSend({ mediaPath: uploaded.mediaPath, mediaType: 'audio', mediaName: uploaded.fileName || name });
    if (!sent) {
      setAttachment({ ...pending, uploaded });
      toast.error("Ulanish yo'q. Ovozli xabar saqlab qolindi — ulanish tiklangach qayta yuboring.");
    }
  };

  // Taymer va 5 daqiqalik chegara
  const sendVoiceRef = useRef(sendVoice);
  useEffect(() => {
    sendVoiceRef.current = sendVoice;
  });
  useEffect(() => {
    if (recStartedAt == null) return;
    const id = window.setInterval(() => {
      const sec = (Date.now() - recStartedAt) / 1000;
      setRecElapsed(sec);
      if (sec >= VOICE_MAX_SECONDS) {
        toast.info("Ovozli xabar 5 daqiqadan oshmasligi kerak — yuborilmoqda.");
        void sendVoiceRef.current();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [recStartedAt]);

  const openFilePicker = () => {
    setMenuOpen(false);
    inputRef.current?.click();
  };

  const openCamera = (mode: CameraMode) => {
    setMenuOpen(false);
    if (!canCapture(mode === 'video')) {
      toast.error(unsupportedText('camera'));
      return;
    }
    setCameraMode(mode);
  };

  const submit = async () => {
    if (!canSend) return;
    if (!attachment) {
      if (onSend({ text: trimmed })) setText('');
      return;
    }
    let uploaded = attachment.uploaded;
    if (!uploaded) {
      try {
        const data = await uploadMedia(attachment.file, attachment.name);
        uploaded = data;
        setAttachment((cur) => (cur && cur.file === attachment.file ? { ...cur, uploaded: data } : cur));
      } catch (err) {
        toast.error(apiErrorMessage(err, "Faylni yuklab bo'lmadi. Qayta urinib ko'ring."));
        return;
      }
    }
    const sent = onSend({
      text: trimmed,
      mediaPath: uploaded.mediaPath,
      mediaType: attachment.voice ? 'audio' : uploaded.mediaType || attachment.type,
      mediaName: uploaded.fileName || attachment.name,
    });
    if (sent) {
      setText('');
      setAttachment(null);
    } else {
      toast.error("Ulanish yo'q. Fayl saqlab qolindi — ulanish tiklangach qayta yuboring.");
    }
  };

  return (
    <div ref={rootRef} className="shrink-0 border-t border-gray-100 p-3 sm:p-4">
      {attachment && (
        <div className="mb-2 flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-2">
          {attachment.preview ? (
            <img src={attachment.preview} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-light)] text-[var(--primary)]">
              <FileIcon name={attachment.name} type={attachment.type} size={22} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-gray-900" title={attachment.name}>{attachment.name}</p>
            {uploading ? (
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuenow={progress ?? 0} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full rounded-full bg-[var(--primary)] transition-[width]" style={{ width: `${progress ?? 0}%` }} />
                </div>
                <span className="w-9 text-right text-xs tabular-nums text-gray-500">{progress ?? 0}%</span>
              </div>
            ) : (
              <p className="text-xs text-gray-500">
                {formatSize(attachment.file.size)}
                {attachment.uploaded && ' · yuklandi'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            disabled={uploading}
            aria-label="Ilovani olib tashlash"
            title="Olib tashlash"
            className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {uploading && !attachment && (
        <div className="mb-2 flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
          <Mic size={16} className="shrink-0 text-[var(--primary)]" />
          <span className="text-xs text-gray-600">Ovozli xabar yuborilmoqda...</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuenow={progress ?? 0} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-[var(--primary)] transition-[width]" style={{ width: `${progress ?? 0}%` }} />
          </div>
          <span className="w-9 text-right text-xs tabular-nums text-gray-500">{progress ?? 0}%</span>
        </div>
      )}
      {recording ? (
        <div className="flex items-center gap-2" role="status" aria-live="polite">
          <button
            type="button"
            onClick={() => void stopVoice(false)}
            aria-label="Ovozli xabarni bekor qilish"
            title="Bekor qilish"
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-gray-200 text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={18} />
          </button>
          <div className="flex h-[42px] flex-1 items-center gap-3 rounded-xl border border-red-100 bg-red-50/60 px-4">
            <span className="relative flex h-3 w-3 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
            </span>
            <span className="text-sm font-medium tabular-nums text-gray-900">{clock(recElapsed)}</span>
            <span className="truncate text-xs text-gray-500">Ovoz yozilmoqda... (maks. {clock(VOICE_MAX_SECONDS)})</span>
          </div>
          <button
            type="button"
            onClick={() => void sendVoice()}
            aria-label="Ovozli xabarni yuborish"
            title="Yuborish"
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-white transition-colors hover:bg-[var(--primary-dark)]"
          >
            <Send size={16} />
          </button>
        </div>
      ) : (
      <div className="flex items-end gap-2">
        {canAttach && (
          <div ref={menuRef} className="relative shrink-0">
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = ''; // o'sha faylni qayta tanlash mumkin bo'lsin
              }}
            />
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              disabled={uploading}
              aria-label="Biriktirish"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              title="Fayl biriktirish yoki kameradan olish"
              className={`flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 hover:text-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50 ${
                menuOpen ? 'bg-gray-50 text-[var(--primary)]' : ''
              }`}
            >
              <Paperclip size={18} />
            </button>
            {menuOpen && (
              <div role="menu" className="absolute bottom-full left-0 z-40 mb-2 w-52 overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-lg">
                <button type="button" role="menuitem" onClick={openFilePicker} className={MENU_ITEM_CLASS}>
                  <Paperclip size={16} /> Fayl biriktirish
                </button>
                <button type="button" role="menuitem" onClick={() => openCamera('photo')} className={MENU_ITEM_CLASS}>
                  <Camera size={16} /> Kamera: rasm
                </button>
                <button type="button" role="menuitem" onClick={() => openCamera('video')} className={MENU_ITEM_CLASS}>
                  <Video size={16} /> Kamera: video
                </button>
              </div>
            )}
          </div>
        )}
        <textarea
          ref={textRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter — yuborish, Shift+Enter — yangi qator. IME kiritishida yubormaymiz.
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
          onPaste={(e) => {
            if (!canAttach) return;
            const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith('image/'));
            if (file) {
              e.preventDefault();
              pick(file);
            }
          }}
          rows={1}
          maxLength={MAX_TEXT_LENGTH}
          placeholder={!ready ? 'Ulanish kutilmoqda...' : attachment ? 'Izoh qo\'shing (ixtiyoriy)...' : 'Xabar yozing...'}
          aria-label="Xabar matni"
          className="max-h-32 min-h-[42px] flex-1 resize-y rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20"
        />
        {showMic && !uploading ? (
          <button
            type="button"
            onClick={() => void startVoice()}
            disabled={!ready || recStarting}
            aria-label="Ovozli xabar yozish"
            title={!ready ? "Ulanish yo'q" : 'Ovozli xabar yozish'}
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-white transition-colors hover:bg-[var(--primary-dark)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {recStarting ? <Loader2 size={16} className="animate-spin" /> : <Mic size={18} />}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!canSend}
            aria-label="Yuborish"
            title={!ready ? "Ulanish yo'q" : uploading ? 'Yuklanmoqda...' : 'Yuborish (Enter)'}
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-[var(--primary)] text-white transition-colors hover:bg-[var(--primary-dark)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        )}
      </div>
      )}
      {cameraMode && (
        <Modal
          open
          onClose={() => setCameraMode(null)}
          title={cameraMode === 'photo' ? 'Kamera: rasm' : 'Kamera: video'}
          maxWidth="max-w-2xl"
        >
          <CameraCapture
            mode={cameraMode}
            onClose={() => setCameraMode(null)}
            onDone={(file) => {
              setCameraMode(null);
              pick(file);
            }}
          />
        </Modal>
      )}
      {dragging && dropZone && createPortal(
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[var(--primary)]/10 p-4 backdrop-blur-[1px]">
          <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[var(--primary)] bg-white/95 px-8 py-6 text-center shadow-lg">
            <Upload size={28} className="text-[var(--primary)]" />
            <p className="text-sm font-semibold text-gray-900">Faylni shu yerga tashlang</p>
            <p className="text-xs text-gray-500">Rasm 10 MB, video 100 MB, audio va hujjat 25 MB gacha</p>
          </div>
        </div>,
        dropZone,
      )}
    </div>
  );
}
