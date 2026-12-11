import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleStop,
  ExternalLink,
  Link as LinkIcon,
  Pencil,
  Play,
  Plus,
  Presentation,
  RefreshCw,
  Trash2,
  Upload,
  Users,
  Video,
} from 'lucide-react';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import PageHeader from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState, Skeleton } from '../../components/ui/States';
import { MasterclassCard, TeacherAvatar } from '../../components/masterclass/MasterclassShared';
import SubscriptionsPanel from '../../components/masterclass/SubscriptionsPanel';
import {
  MASTERCLASS_FILTERS,
  MASTERCLASS_REFRESH_MS,
  formatMasterclassDate,
  joinMasterclass,
  recordingHref,
  toLocalInputValue,
  unwrapItem,
  unwrapList,
  type MasterclassFilter,
} from '../../lib/masterclass';
import api, { fileUrl } from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { formatDateTime } from '../../lib/format';
import { confirmDialog, toast } from '../../stores/ui-store';
import type { Language, Masterclass, MasterclassParticipant, User } from '../../lib/types';

interface McForm {
  title: string;
  description: string;
  languageId: number;
  teacherId: number;
  teacherName: string;
  teacherBio: string;
  scheduledAt: string; // datetime-local qiymati
  durationMinutes: string;
}
type FormErrors = Partial<Record<'title' | 'scheduledAt' | 'durationMinutes', string>>;

const EMPTY_FORM: McForm = {
  title: '',
  description: '',
  languageId: 0,
  teacherId: 0,
  teacherName: '',
  teacherBio: '',
  scheduledAt: '',
  durationMinutes: '60',
};

const inputCls = (invalid?: boolean) =>
  'w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ' +
  (invalid
    ? 'border-red-300 focus:ring-red-200 focus:border-red-400'
    : 'border-gray-200 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]');

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const userName = (t: User) =>
  [t.firstName, t.lastName].filter(Boolean).join(' ').trim() || t.email || `#${t.id}`;

export default function MasterclassesPage() {
  const [items, setItems] = useState<Masterclass[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'subscriptions'>('list');
  const [filter, setFilter] = useState<MasterclassFilter>('all');
  const [languages, setLanguages] = useState<Language[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Yaratish / tahrirlash
  const [formOpen, setFormOpen] = useState(false);
  const [editItem, setEditItem] = useState<Masterclass | null>(null);
  const [form, setForm] = useState<McForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  // Ustoz rasmi: yangi tanlangan fayl (+ lokal preview) yoki olib tashlash so'rovi
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoRemove, setPhotoRemove] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Yozuv havolasi
  const [recItem, setRecItem] = useState<Masterclass | null>(null);
  const [recUrl, setRecUrl] = useState('');
  const [recError, setRecError] = useState<string | null>(null);
  const [recSaving, setRecSaving] = useState(false);

  // Qatnashchilar
  const [partItem, setPartItem] = useState<Masterclass | null>(null);
  const [participants, setParticipants] = useState<MasterclassParticipant[] | null>(null);
  const [partError, setPartError] = useState<string | null>(null);

  const loadReq = useRef(0);

  /** `silent` — fon yangilanishi: ro'yxat joyida qoladi, xato faqat birinchi yuklashda ko'rsatiladi */
  const load = useCallback(async (silent = false) => {
    const id = ++loadReq.current;
    if (!silent) {
      setLoading(true);
      setLoadError(null);
    }
    try {
      const r = await api.get('/admin/masterclasses');
      if (id !== loadReq.current) return;
      setItems(unwrapList<Masterclass>(r.data));
      setLoadError(null);
    } catch (err) {
      if (id !== loadReq.current) return;
      if (!silent) setLoadError(apiErrorMessage(err, "Masterklasslarni yuklab bo'lmadi."));
    } finally {
      if (id === loadReq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- birinchi yuklash
    void load();
    const t = window.setInterval(() => {
      if (!document.hidden) void load(true);
    }, MASTERCLASS_REFRESH_MS);
    return () => window.clearInterval(t);
  }, [load]);

  useEffect(() => {
    let alive = true;
    void Promise.allSettled([api.get('/admin/languages'), api.get('/admin/users?role=TEACHER')]).then(([l, t]) => {
      if (!alive) return;
      if (l.status === 'fulfilled') setLanguages(unwrapList<Language>(l.value.data));
      if (t.status === 'fulfilled') setTeachers(unwrapList<User>(t.value.data));
    });
    return () => { alive = false; };
  }, []);

  const counts = useMemo(() => {
    const c: Record<MasterclassFilter, number> = { all: items.length, LIVE: 0, SCHEDULED: 0, ENDED: 0 };
    for (const m of items) if (m.status in c) c[m.status as MasterclassFilter] += 1;
    return c;
  }, [items]);

  const visible = useMemo(
    () => (filter === 'all' ? items : items.filter((m) => m.status === filter)),
    [items, filter],
  );

  // Lokal preview URL'ini almashtirilganda/yopilganda bo'shatish
  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  const resetPhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    setPhotoRemove(false);
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const pickPhoto = (file: File | null | undefined) => {
    if (photoInputRef.current) photoInputRef.current.value = '';
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      toast.error('Faqat JPG, PNG yoki WebP rasm tanlang');
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      toast.error('Rasm hajmi 5 MB dan oshmasligi kerak');
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setPhotoRemove(false);
  };

  const removePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    if (photoInputRef.current) photoInputRef.current.value = '';
    // Serverdagi rasm faqat saqlashda o'chiriladi
    setPhotoRemove(!!editItem?.teacherAvatarUrl);
  };

  /** Bitta masterklassni javobdagi yangi holat bilan almashtiradi */
  const replaceItem = (data: unknown) => {
    const mc = unwrapItem<Masterclass>(data);
    if (mc?.id) setItems((prev) => prev.map((m) => (m.id === mc.id ? { ...m, ...mc } : m)));
  };

  // ---------- Form ----------
  const openCreate = () => {
    setEditItem(null);
    setForm(EMPTY_FORM);
    setErrors({});
    resetPhoto();
    setFormOpen(true);
  };

  const openEdit = (mc: Masterclass) => {
    setEditItem(mc);
    setForm({
      title: mc.title ?? '',
      description: mc.description ?? '',
      languageId: mc.languageId ?? 0,
      teacherId: mc.teacherId ?? 0,
      teacherName: mc.teacherId ? '' : mc.teacherName ?? '',
      teacherBio: mc.teacherBio ?? '',
      scheduledAt: toLocalInputValue(mc.scheduledAt),
      durationMinutes: String(mc.durationMinutes ?? 60),
    });
    setErrors({});
    resetPhoto();
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    resetPhoto();
  };

  const patchForm = (p: Partial<McForm>) => setForm((f) => ({ ...f, ...p }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: FormErrors = {};
    const title = form.title.trim();
    if (title.length < 3) errs.title = "Nomi kamida 3 ta belgidan iborat bo'lsin";
    const date = form.scheduledAt ? new Date(form.scheduledAt) : null;
    if (!date || isNaN(date.getTime())) errs.scheduledAt = 'Sana va vaqtni kiriting';
    const duration = Number(form.durationMinutes);
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) errs.durationMinutes = '1 dan 1440 daqiqagacha';
    setErrors(errs);
    if (Object.keys(errs).length > 0 || !date) return;

    const body = {
      title,
      description: form.description.trim() || null,
      languageId: form.languageId || null,
      teacherId: form.teacherId || null,
      teacherName: form.teacherId ? null : form.teacherName.trim() || null,
      teacherBio: form.teacherBio.trim() || null,
      scheduledAt: date.toISOString(),
      durationMinutes: duration,
    };

    setSaving(true);
    let savedId: number | null;
    try {
      if (editItem) {
        const r = await api.put(`/admin/masterclasses/${editItem.id}`, body);
        replaceItem(r.data);
        savedId = editItem.id;
      } else {
        const r = await api.post('/admin/masterclasses', body);
        savedId = unwrapItem<Masterclass>(r.data)?.id ?? null;
      }
    } catch (err) {
      toast.error(apiErrorMessage(err, "Saqlab bo'lmadi."));
      setSaving(false);
      return;
    }

    // Asosiy ma'lumot saqlandi — endi ustoz rasmi (xato bo'lsa masterklass baribir saqlangan)
    let photoError: string | null = null;
    if (savedId && (photoFile || photoRemove)) {
      try {
        if (photoFile) {
          const fd = new FormData();
          fd.append('file', photoFile);
          const r = await api.post(`/admin/masterclasses/${savedId}/photo`, fd);
          replaceItem(r.data);
        } else {
          const r = await api.delete(`/admin/masterclasses/${savedId}/photo`);
          replaceItem(r.data);
        }
      } catch (err) {
        photoError = apiErrorMessage(err, "Ustoz rasmini saqlab bo'lmadi.");
      }
    }

    const savedMsg = editItem ? 'Masterklass saqlandi' : 'Masterklass yaratildi';
    if (photoError) toast.error(`${savedMsg}, lekin rasm saqlanmadi: ${photoError}`);
    else toast.success(savedMsg);
    setSaving(false);
    setFormOpen(false);
    resetPhoto();
    void load(true);
  };

  // ---------- Amallar ----------
  const runAction = async (mc: Masterclass, fn: () => Promise<void>) => {
    setBusyId(mc.id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  const handleStart = async (mc: Masterclass) => {
    const ok = await confirmDialog({
      title: 'Masterklass boshlansinmi?',
      message: `«${mc.title}» jonli efirga chiqadi va eslatma qo'ygan foydalanuvchilarga bildirishnoma yuboriladi.`,
      confirmText: 'Boshlash',
    });
    if (!ok) return;
    await runAction(mc, async () => {
      try {
        const r = await api.post(`/admin/masterclasses/${mc.id}/start`);
        replaceItem(r.data);
        toast.success('Masterklass boshlandi');
        void load(true);
      } catch (err) {
        toast.error(apiErrorMessage(err, "Boshlab bo'lmadi."));
      }
    });
  };

  const handleEnd = async (mc: Masterclass) => {
    const ok = await confirmDialog({
      title: 'Masterklass tugatilsinmi?',
      message: "Efir yopiladi, foydalanuvchilar boshqa kira olmaydi.",
      confirmText: 'Tugatish',
      danger: true,
    });
    if (!ok) return;
    await runAction(mc, async () => {
      try {
        const r = await api.post(`/admin/masterclasses/${mc.id}/end`);
        replaceItem(r.data);
        toast.success('Masterklass tugatildi');
        void load(true);
      } catch (err) {
        toast.error(apiErrorMessage(err, "Tugatib bo'lmadi."));
      }
    });
  };

  const handleDelete = async (mc: Masterclass) => {
    const scheduled = mc.status === 'SCHEDULED';
    const ok = await confirmDialog({
      title: scheduled ? 'Masterklass bekor qilinsinmi?' : "Masterklass o'chirilsinmi?",
      message: scheduled
        ? `«${mc.title}» foydalanuvchilar ro'yxatidan olib tashlanadi.`
        : `«${mc.title}», uning qatnashchilari va eslatmalari butunlay o'chiriladi.`,
      confirmText: scheduled ? 'Bekor qilish' : "O'chirish",
      cancelText: 'Yopish',
      danger: true,
    });
    if (!ok) return;
    await runAction(mc, async () => {
      try {
        await api.delete(`/admin/masterclasses/${mc.id}`);
        setItems((prev) => prev.filter((m) => m.id !== mc.id));
        toast.success(scheduled ? 'Masterklass bekor qilindi' : "Masterklass o'chirildi");
      } catch (err) {
        toast.error(apiErrorMessage(err, "Amalni bajarib bo'lmadi."));
      }
    });
  };

  const handleJoin = (mc: Masterclass) => runAction(mc, () => joinMasterclass(mc.id));

  // ---------- Yozuv havolasi ----------
  const openRecording = (mc: Masterclass) => {
    setRecItem(mc);
    setRecUrl(mc.recordingUrl ?? '');
    setRecError(null);
  };

  const saveRecording = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recItem) return;
    const url = recUrl.trim();
    if (url && !/^(https?:\/\/|\/)\S+$/i.test(url)) {
      setRecError("Havola http://, https:// yoki / bilan boshlanishi kerak");
      return;
    }
    setRecSaving(true);
    try {
      const r = await api.patch(`/admin/masterclasses/${recItem.id}/recording`, { recordingUrl: url || null });
      replaceItem(r.data);
      toast.success(url ? 'Yozuv havolasi saqlandi' : "Yozuv havolasi olib tashlandi");
      setRecItem(null);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Saqlab bo'lmadi."));
    } finally {
      setRecSaving(false);
    }
  };

  // ---------- Qatnashchilar ----------
  const openParticipants = async (mc: Masterclass) => {
    setPartItem(mc);
    setParticipants(null);
    setPartError(null);
    try {
      const r = await api.get(`/admin/masterclasses/${mc.id}/participants`);
      setParticipants(unwrapList<MasterclassParticipant>(r.data));
    } catch (err) {
      setPartError(apiErrorMessage(err, "Qatnashchilarni yuklab bo'lmadi."));
    }
  };

  const selectedTeacher = teachers.find((t) => t.id === form.teacherId);
  const currentPhoto = photoPreview ?? (photoRemove ? null : editItem?.teacherAvatarUrl ? fileUrl(editItem.teacherAvatarUrl) : null);
  const photoInitial = ((selectedTeacher ? userName(selectedTeacher) : form.teacherName).trim().charAt(0) || '?').toUpperCase();

  return (
    <div>
      <PageHeader
        title="Masterklasslar"
        description="Jonli efirlarni rejalashtiring, boshlang va yozuvlarini joylang"
        actions={view === 'list' && (
          <>
            <Button variant="secondary" onClick={() => void load()} disabled={loading}>
              <RefreshCw size={14} /> Yangilash
            </Button>
            <Button onClick={openCreate}>
              <Plus size={16} /> Yangi masterklass
            </Button>
          </>
        )}
      />

      <div className="mb-5 flex gap-1 border-b border-gray-200" role="tablist" aria-label="Bo'lim">
        {([['list', 'Masterklasslar'], ['subscriptions', 'Obunalar']] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              view === key
                ? 'border-[var(--primary)] text-[var(--primary)]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {view === 'subscriptions' ? (
        <SubscriptionsPanel />
      ) : (
      <>

      {/* Holat bo'yicha filtr */}
      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Holat bo'yicha">
        {MASTERCLASS_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
              filter === f.key
                ? 'bg-[var(--primary)] text-white'
                : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            {f.label}
            <span className={`rounded-full px-1.5 text-xs ${filter === f.key ? 'bg-white/20' : 'bg-gray-100 text-gray-500'}`}>
              {counts[f.key]}
            </span>
          </button>
        ))}
      </div>

      {loading && items.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-gray-200 bg-white p-5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-4 h-5 w-48" />
              <Skeleton className="mt-3 h-4 w-32" />
              <Skeleton className="mt-4 h-8 w-full" />
            </div>
          ))}
        </div>
      ) : loadError && items.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white">
          <ErrorState message={loadError} onRetry={() => void load()} />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white">
          <EmptyState
            icon={Presentation}
            title={filter === 'all' ? "Hali masterklass yo'q" : "Bu holatda masterklass yo'q"}
            description={filter === 'all' ? "Birinchi masterklassni rejalashtiring — u mobil ilovada ko'rinadi." : undefined}
            action={filter === 'all' ? <Button onClick={openCreate}><Plus size={16} /> Yangi masterklass</Button> : undefined}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((mc) => {
            const busy = busyId === mc.id;
            return (
              <MasterclassCard key={mc.id} mc={mc}>
                {mc.status === 'SCHEDULED' && (
                  <Button size="sm" onClick={() => void handleStart(mc)} disabled={busy}>
                    <Play size={13} /> Boshlash
                  </Button>
                )}
                {mc.status === 'LIVE' && (
                  <>
                    <Button size="sm" onClick={() => void handleJoin(mc)} disabled={busy}>
                      <ExternalLink size={13} /> Kirish
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => void handleEnd(mc)} disabled={busy}>
                      <CircleStop size={13} /> Tugatish
                    </Button>
                  </>
                )}
                {mc.status === 'ENDED' && (
                  <Button size="sm" variant="secondary" onClick={() => openRecording(mc)} disabled={busy}>
                    <Video size={13} /> {mc.recordingUrl ? 'Yozuvni tahrirlash' : 'Yozuv havolasi'}
                  </Button>
                )}
                <Button size="sm" variant="secondary" onClick={() => void openParticipants(mc)} disabled={busy}>
                  <Users size={13} /> Qatnashchilar
                </Button>
                {mc.status !== 'ENDED' && (
                  <Button size="sm" variant="ghost" onClick={() => openEdit(mc)} disabled={busy} aria-label="Tahrirlash" title="Tahrirlash">
                    <Pencil size={13} /> Tahrirlash
                  </Button>
                )}
                {mc.status !== 'LIVE' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleDelete(mc)}
                    disabled={busy}
                    className="text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={13} /> {mc.status === 'SCHEDULED' ? 'Bekor qilish' : "O'chirish"}
                  </Button>
                )}
                {mc.status === 'ENDED' && mc.recordingUrl && (
                  <a
                    href={recordingHref(mc.recordingUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--primary)] hover:bg-[var(--primary-light)]"
                  >
                    <LinkIcon size={13} /> Yozuvni ochish
                  </a>
                )}
              </MasterclassCard>
            );
          })}
        </div>
      )}

      </>
      )}

      {/* Yaratish / tahrirlash */}
      <Modal
        open={formOpen}
        onClose={closeForm}
        closeDisabled={saving}
        maxWidth="max-w-xl"
        title={editItem ? 'Masterklassni tahrirlash' : 'Yangi masterklass'}
      >
        <form onSubmit={handleSave} noValidate className="space-y-4">
          <div>
            <label htmlFor="mc-title" className="mb-1 block text-sm font-medium text-gray-700">
              Nomi <span className="text-red-500">*</span>
            </label>
            <input
              id="mc-title"
              value={form.title}
              maxLength={200}
              onChange={(e) => {
                patchForm({ title: e.target.value });
                if (errors.title) setErrors((p) => ({ ...p, title: undefined }));
              }}
              aria-invalid={!!errors.title}
              className={inputCls(!!errors.title)}
              placeholder="Masalan: IELTS Speaking: Part 2 sirlari"
            />
            {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
          </div>

          <div>
            <label htmlFor="mc-desc" className="mb-1 block text-sm font-medium text-gray-700">Tavsif</label>
            <textarea
              id="mc-desc"
              value={form.description}
              rows={3}
              maxLength={2000}
              onChange={(e) => patchForm({ description: e.target.value })}
              className={inputCls() + ' resize-y'}
              placeholder="Masterklass nima haqida bo'lishini qisqacha yozing"
            />
          </div>

          <div>
            <label htmlFor="mc-lang" className="mb-1 block text-sm font-medium text-gray-700">Til</label>
            <select
              id="mc-lang"
              value={form.languageId || ''}
              onChange={(e) => patchForm({ languageId: Number(e.target.value) || 0 })}
              className={inputCls() + ' bg-white'}
            >
              <option value="">— Tanlanmagan —</option>
              {languages.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mc-teacher" className="mb-1 block text-sm font-medium text-gray-700">Ustoz</label>
              <select
                id="mc-teacher"
                value={form.teacherId || ''}
                onChange={(e) => patchForm({ teacherId: Number(e.target.value) || 0 })}
                className={inputCls() + ' bg-white'}
              >
                <option value="">— Ro'yxatdan tanlanmagan —</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{userName(t)}</option>
                ))}
              </select>
              {selectedTeacher && (
                <p className="mt-1 text-xs text-gray-500">Ustoz o'z panelidan efirga kira oladi.</p>
              )}
            </div>
            <div>
              <label htmlFor="mc-teacher-name" className="mb-1 block text-sm font-medium text-gray-700">
                Ustoz ismi (qo'lda)
              </label>
              <input
                id="mc-teacher-name"
                value={form.teacherId ? '' : form.teacherName}
                maxLength={150}
                disabled={!!form.teacherId}
                onChange={(e) => patchForm({ teacherName: e.target.value })}
                className={inputCls() + ' disabled:bg-gray-50 disabled:text-gray-400'}
                placeholder={form.teacherId ? 'Ro\'yxatdan tanlangan' : 'Masalan: Madina Karimova'}
              />
            </div>
          </div>

          <div>
            <span className="mb-1 block text-sm font-medium text-gray-700">Ustoz rasmi</span>
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-gray-200 bg-[var(--primary-light)] text-xl font-semibold text-[var(--primary)]">
                {currentPhoto ? (
                  <img src={currentPhoto} alt="Ustoz rasmi" className="h-full w-full object-cover" />
                ) : (
                  <span aria-hidden>{photoInitial}</span>
                )}
              </div>
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={photoInputRef}
                    id="mc-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => pickPhoto(e.target.files?.[0])}
                  />
                  <Button size="sm" variant="secondary" onClick={() => photoInputRef.current?.click()} disabled={saving}>
                    <Upload size={13} /> {currentPhoto ? 'Almashtirish' : 'Rasm tanlash'}
                  </Button>
                  {currentPhoto && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={removePhoto}
                      disabled={saving}
                      className="text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={13} /> Olib tashlash
                    </Button>
                  )}
                </div>
                <p className="text-xs text-gray-500">
                  {photoFile
                    ? `${photoFile.name} — saqlashda yuklanadi`
                    : photoRemove
                      ? "Rasm saqlashda olib tashlanadi"
                      : 'JPG, PNG yoki WebP, 5 MB gacha. Ustoz akkauntining avataridan ustun turadi.'}
                </p>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="mc-teacher-bio" className="mb-1 block text-sm font-medium text-gray-700">
              Ustoz haqida qisqacha
            </label>
            <textarea
              id="mc-teacher-bio"
              value={form.teacherBio}
              rows={3}
              maxLength={2000}
              onChange={(e) => patchForm({ teacherBio: e.target.value })}
              className={inputCls() + ' resize-y'}
              placeholder="Masalan: IELTS 8.0, 6 yillik tajriba, 500+ o'quvchi tayyorlagan"
            />
            <p className="mt-1 text-xs text-gray-500">Ilovada masterklass sahifasining pastida ko'rsatiladi.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mc-date" className="mb-1 block text-sm font-medium text-gray-700">
                Sana va vaqt <span className="text-red-500">*</span>
              </label>
              <input
                id="mc-date"
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => {
                  patchForm({ scheduledAt: e.target.value });
                  if (errors.scheduledAt) setErrors((p) => ({ ...p, scheduledAt: undefined }));
                }}
                aria-invalid={!!errors.scheduledAt}
                className={inputCls(!!errors.scheduledAt)}
              />
              {errors.scheduledAt && <p className="mt-1 text-xs text-red-600">{errors.scheduledAt}</p>}
            </div>
            <div>
              <label htmlFor="mc-duration" className="mb-1 block text-sm font-medium text-gray-700">
                Davomiyligi (daqiqa)
              </label>
              <input
                id="mc-duration"
                type="number"
                min={1}
                max={1440}
                step={1}
                value={form.durationMinutes}
                onChange={(e) => {
                  patchForm({ durationMinutes: e.target.value });
                  if (errors.durationMinutes) setErrors((p) => ({ ...p, durationMinutes: undefined }));
                }}
                aria-invalid={!!errors.durationMinutes}
                className={inputCls(!!errors.durationMinutes)}
              />
              {errors.durationMinutes && <p className="mt-1 text-xs text-red-600">{errors.durationMinutes}</p>}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-4">
            <Button variant="secondary" onClick={closeForm} disabled={saving}>Bekor qilish</Button>
            <Button type="submit" loading={saving}>{editItem ? 'Saqlash' : 'Yaratish'}</Button>
          </div>
        </form>
      </Modal>

      {/* Yozuv havolasi */}
      <Modal
        open={!!recItem}
        onClose={() => { if (!recSaving) setRecItem(null); }}
        closeDisabled={recSaving}
        title="Yozuv havolasi"
      >
        <form onSubmit={saveRecording} noValidate className="space-y-4">
          <p className="text-sm text-gray-500">
            «{recItem?.title}» yozuvi (YouTube, Google Drive va h.k.) havolasini kiriting. Bo'sh qoldirilsa havola olib tashlanadi.
          </p>
          <div>
            <label htmlFor="mc-rec" className="mb-1 block text-sm font-medium text-gray-700">Havola</label>
            <input
              id="mc-rec"
              type="text"
              inputMode="url"
              value={recUrl}
              maxLength={1000}
              onChange={(e) => { setRecUrl(e.target.value); setRecError(null); }}
              aria-invalid={!!recError}
              className={inputCls(!!recError)}
              placeholder="https://..."
            />
            {recError && <p className="mt-1 text-xs text-red-600">{recError}</p>}
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <Button variant="secondary" onClick={() => setRecItem(null)} disabled={recSaving}>Bekor qilish</Button>
            <Button type="submit" loading={recSaving}>Saqlash</Button>
          </div>
        </form>
      </Modal>

      {/* Qatnashchilar */}
      <Modal
        open={!!partItem}
        onClose={() => setPartItem(null)}
        title={partItem ? `Qatnashchilar — ${partItem.title}` : 'Qatnashchilar'}
      >
        {partError ? (
          <ErrorState message={partError} onRetry={() => partItem && void openParticipants(partItem)} />
        ) : participants === null ? (
          <LoadingState />
        ) : participants.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Hali qatnashchi yo'q"
            description={partItem ? `Rejalashtirilgan vaqt: ${formatMasterclassDate(partItem.scheduledAt)}` : undefined}
          />
        ) : (
          <>
            <p className="mb-3 text-sm text-gray-500">Jami: {participants.length} ta</p>
            <ul className="divide-y divide-gray-100">
              {participants.map((p) => (
                <li key={p.userId} className="flex items-center gap-3 py-2.5">
                  <TeacherAvatar name={p.name} url={p.avatarUrl} size={32} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-800">{p.name}</span>
                  <span className="shrink-0 text-xs text-gray-400">{formatDateTime(p.joinedAt, '')}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Modal>
    </div>
  );
}
