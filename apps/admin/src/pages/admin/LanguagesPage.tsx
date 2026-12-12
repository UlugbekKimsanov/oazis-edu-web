import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Pencil, Plus, Image as ImageIcon, ZoomIn, ZoomOut, ChevronLeft, ArrowRight, Lock, RefreshCw, AlertTriangle,
  Trash2,
} from 'lucide-react';
import DataTable from '../../components/ui/DataTable';
import Modal from '../../components/ui/Modal';
import PageHeader from '../../components/ui/PageHeader';
import PhoneFrame from '../../components/ui/PhoneFrame';
import Button from '../../components/ui/Button';
import Flag from '../../components/ui/Flag';
import api, { fileUrl } from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { confirmDialog, toast } from '../../stores/ui-store';
import type { Language, Course } from '../../lib/types';
import LanguagesPageBackgroundCard from './LanguagesPageBackgroundCard';
import { LanguageCardPreview } from './languagePreview';
import LanguageThemeColorModal from './LanguageThemeColorModal';
import { HEX_RE, PHONE_H, PHONE_W, formatBytes, langGradient } from './languagePreviewUtils';

type StatusFilter = 'all' | 'enabled' | 'disabled';

// Backend background faylini tekshirmaydi (turi/hajmi) — himoya shu yerda.
const BG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const BG_MAX_BYTES = 5 * 1024 * 1024;
const BG_RECOMMENDED_BYTES = 500 * 1024;

const ZOOM_MIN = 0.4;
const ZOOM_MAX = 1.5;

// Modal (max-h 90vh) ichida telefondan boshqa hamma narsa egallaydigan taxminiy balandlik:
// sarlavha + padding + zoom paneli + pastki fon boshqaruvi.
const MODAL_CHROME_PX = 290;

/** Telefon modalga scroll'siz to'liq sig'adigan masshtab. */
function fitZoom(extraPx = 0): number {
  if (typeof window === 'undefined') return 0.75;
  const avail = window.innerHeight * 0.9 - MODAL_CHROME_PX - extraPx;
  const z = Math.floor((avail / PHONE_H) * 100) / 100;
  return Math.min(1, Math.max(ZOOM_MIN, z));
}

function sortLanguages(list: Language[]): Language[] {
  return [...list].sort((a, b) => {
    if (!!a.enabled !== !!b.enabled) return a.enabled ? -1 : 1;
    return a.id - b.id;
  });
}

export default function LanguagesPage() {
  const [languages, setLanguages] = useState<Language[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const navigate = useNavigate();
  const requestId = useRef(0);

  // Holati o'zgartirilayotgan tillar — har qator alohida bloklanadi.
  // Ref — ketma-ket tez bosishda (state yangilanmasdan oldin) ikkinchi so'rov ketmasligi uchun.
  const pendingRef = useRef<Set<number>>(new Set());
  const [pendingIds, setPendingIds] = useState<ReadonlySet<number>>(new Set());

  // Tahrirlash (qalamcha) modali — background + preview bir joyda
  const [editId, setEditId] = useState<number | null>(null);
  const [zoom, setZoom] = useState(() => fitZoom());
  const [showCards, setShowCards] = useState(true);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingUrl, setPendingUrl] = useState<string | null>(null); // tanlangan (hali saqlanmagan) rasm
  const [bgBusy, setBgBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const closeAskingRef = useRef(false);

  // Til kartasi (muqova + tavsif) modali
  const [cardId, setCardId] = useState<number | null>(null);

  // Til mavzu rangi modali
  const [colorId, setColorId] = useState<number | null>(null);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);

    // Kurslar faqat preview uchun kerak — ular yuklanmasa ham tillar ro'yxati ko'rsatiladi.
    const [lRes, cRes] = await Promise.allSettled([
      api.get('/admin/languages'),
      api.get('/admin/courses'),
    ]);
    if (id !== requestId.current) return; // eskirgan javob yoki sahifa yopilgan

    if (lRes.status === 'fulfilled') {
      const raw = lRes.value.data?.data ?? lRes.value.data;
      setLanguages(sortLanguages(Array.isArray(raw) ? raw : []));
    } else {
      setError(apiErrorMessage(lRes.reason, "Tillar ro'yxatini yuklab bo'lmadi."));
    }

    if (cRes.status === 'fulfilled') {
      const raw = cRes.value.data?.data ?? cRes.value.data;
      setCourses(Array.isArray(raw) ? raw : []);
      setCoursesError(null);
    } else {
      setCoursesError(apiErrorMessage(cRes.reason, "Kurslar ro'yxatini yuklab bo'lmadi."));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- birinchi yuklash
    void load();
    const pending = pendingRef.current;
    return () => {
      requestId.current += 1; // sahifa yopilgach kelgan javob e'tiborga olinmaydi
      pending.clear();
    };
  }, [load]);

  // Tanlangan rasmning object URL'i almashganda yoki sahifa yopilganda bo'shatiladi.
  useEffect(() => {
    if (!pendingUrl) return;
    return () => URL.revokeObjectURL(pendingUrl);
  }, [pendingUrl]);

  const setPending = (id: number, on: boolean) => {
    if (on) pendingRef.current.add(id);
    else pendingRef.current.delete(id);
    setPendingIds(new Set(pendingRef.current));
  };

  const toggleStatus = async (lang: Language) => {
    if (pendingRef.current.has(lang.id)) return;
    const next = !lang.enabled;
    setPending(lang.id, true);
    try {
      const courseCount = lang.courseCount ?? 0;
      const studentCount = lang.studentCount ?? 0;
      if (!next && (courseCount > 0 || studentCount > 0)) {
        const ok = await confirmDialog({
          title: `"${lang.name}" tili o'chirilsinmi?`,
          message:
            `Bu tilda ${formatNumber(courseCount)} ta kurs va ${formatNumber(studentCount)} ta o'quvchi bor. ` +
            "O'chirilsa, til mobil ilovadagi tillar ro'yxatida ko'rinmay qoladi. " +
            "Kurslar va o'quvchilar ma'lumoti o'chmaydi — tilni istalgan payt qayta yoqish mumkin.",
          confirmText: "O'chirish",
          danger: true,
        });
        if (!ok) return;
      }

      // Optimistik yangilash — xato bo'lsa orqaga qaytariladi
      setLanguages((prev) => prev.map((l) => (l.id === lang.id ? { ...l, enabled: next } : l)));
      try {
        await api.patch(`/admin/languages/${lang.id}/status`, null, { params: { enabled: next } });
        toast.success(next ? `"${lang.name}" tili yoqildi` : `"${lang.name}" tili o'chirildi`);
      } catch (err) {
        setLanguages((prev) => prev.map((l) => (l.id === lang.id ? { ...l, enabled: !next } : l)));
        toast.error(apiErrorMessage(err, `"${lang.name}" tili holatini o'zgartirib bo'lmadi.`));
      }
    } finally {
      setPending(lang.id, false);
    }
  };

  const openEdit = (lang: Language) => {
    // O'chirilgan til uchun telefon ustida qo'shimcha ogohlantirish qatori chiqadi.
    setZoom(fitZoom(lang.enabled ? 0 : 48));
    setShowCards(true);
    setPendingFile(null);
    setPendingUrl(null);
    setEditId(lang.id);
  };

  const closeEdit = async () => {
    // Tasdiqlash oynasi ochiqligida Esc qayta bosilsa — ikkinchi tasdiq ochilmaydi
    if (bgBusy || closeAskingRef.current) return;
    if (pendingFile) {
      closeAskingRef.current = true;
      const ok = await confirmDialog({
        title: 'Tanlangan rasm saqlanmagan',
        message: 'Oyna yopilsa, tanlangan background saqlanmaydi. Yopilsinmi?',
        confirmText: 'Yopish',
        danger: true,
      });
      closeAskingRef.current = false;
      if (!ok) return;
    }
    setPendingFile(null);
    setPendingUrl(null);
    setEditId(null);
  };

  // Rasm tanlash — hali yuklamaymiz, faqat preview
  const onPickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!BG_TYPES.includes(f.type)) {
      toast.error('Faqat JPG, PNG yoki WebP rasm tanlang.');
      return;
    }
    if (f.size > BG_MAX_BYTES) {
      toast.error(`Rasm hajmi juda katta (${formatBytes(f.size)}). Eng ko'pi ${formatBytes(BG_MAX_BYTES)}.`);
      return;
    }
    setPendingFile(f);
    setPendingUrl(URL.createObjectURL(f));
  };

  const cancelBg = () => {
    setPendingFile(null);
    setPendingUrl(null);
  };

  // "Saqlash" — tanlangan rasmni backend'ga yuklash
  const saveBg = async () => {
    if (editId == null || !pendingFile || bgBusy) return;
    const langId = editId;
    setBgBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', pendingFile);
      const res = await api.post(`/admin/languages/${langId}/upload-background`, fd);
      // Javobda courseCount/studentCount hisoblanmagan — faqat rasm yo'lini olamiz
      const updated: Language | undefined = res.data?.data ?? res.data;
      setLanguages((prev) => prev.map((l) => (l.id === langId ? { ...l, backgroundImage: updated?.backgroundImage } : l)));
      setPendingFile(null);
      setPendingUrl(null);
      toast.success('Background saqlandi');
    } catch (err) {
      // Tanlangan rasm joyida qoladi — qayta urinish mumkin
      toast.error(apiErrorMessage(err, "Background'ni yuklab bo'lmadi."));
    } finally {
      setBgBusy(false);
    }
  };

  const enabledCount = languages.filter((l) => l.enabled).length;
  const disabledCount = languages.length - enabledCount;
  const editLang = editId == null ? null : languages.find((l) => l.id === editId) ?? null;
  const editCourses = editLang ? courses.filter((c) => c.languageId === editLang.id) : [];
  const cardLang = cardId == null ? null : languages.find((l) => l.id === cardId) ?? null;
  const colorLang = colorId == null ? null : languages.find((l) => l.id === colorId) ?? null;

  const applyThemeColor = (langId: number, themeColor: string | null) => {
    setLanguages((prev) => prev.map((l) => (l.id === langId ? { ...l, themeColor } : l)));
  };

  // Karta modalidagi o'zgarish — faqat muqova va tavsif olinadi
  // (javobda courseCount/studentCount hisoblanmagan bo'lishi mumkin).
  const applyCardUpdate = (langId: number, patch: Pick<Language, 'coverImage' | 'description'>) => {
    setLanguages((prev) => prev.map((l) => (l.id === langId ? { ...l, ...patch } : l)));
  };

  const query = search.trim().toLowerCase();
  const visible = languages.filter((l) => {
    if (statusFilter === 'enabled' && !l.enabled) return false;
    if (statusFilter === 'disabled' && l.enabled) return false;
    return !query || (l.name ?? '').toLowerCase().includes(query);
  });

  const filters: { key: StatusFilter; label: string; count: number }[] = [
    { key: 'all', label: 'Hammasi', count: languages.length },
    { key: 'enabled', label: 'Yoqilgan', count: enabledCount },
    { key: 'disabled', label: "O'chirilgan", count: disabledCount },
  ];

  return (
    <div>
      <PageHeader
        title="Tillar"
        description="Tillarni yoqish/o'chirish, til kartasi (muqova, tavsif) va til sahifasi fonini sozlash. Mobil ilovada faqat yoqilgan tillar ko'rinadi."
        actions={
          <>
            {!error && languages.length > 0 && (
              <span className="text-sm font-medium text-gray-500">
                {enabledCount} / {languages.length} yoqilgan
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={() => void load()} loading={loading}>
              {!loading && <RefreshCw size={14} />} Yangilash
            </Button>
          </>
        }
      />

      <LanguagesPageBackgroundCard languages={languages} />

      <DataTable
        columns={[
          { key: 'name', label: 'Til', render: (l: Language) => (
            <div className="flex min-w-[13rem] items-center gap-3">
              {/* Bayroq uchun qat'iy o'lchamli joy — hech qachon qisilmaydi */}
              <span className="flex h-7 w-10 shrink-0 items-center justify-center" aria-hidden>
                <Flag emoji={l.flagEmoji} height={20} />
              </span>
              <div className="min-w-0">
                <p className={'max-w-[16rem] truncate font-semibold ' + (l.enabled ? 'text-gray-900' : 'text-gray-500')} title={l.name}>
                  {l.name}
                </p>
                <p className="whitespace-nowrap text-xs text-gray-400">
                  {formatNumber(l.courseCount ?? 0)} kurs · {formatNumber(l.lessonCount ?? 0)} dars
                </p>
              </div>
            </div>
          )},
          { key: 'cover', label: 'Karta', width: '84px', render: (l: Language) => (
            <MediaCell
              kind="card"
              url={fileUrl(l.coverImage ?? undefined)}
              onClick={() => setCardId(l.id)}
              title={l.coverImage ? "Til kartasini o'zgartirish" : 'Karta sozlash'}
              ariaLabel={`${l.name} — ${l.coverImage ? "til kartasini o'zgartirish" : 'til kartasini sozlash'}`}
            />
          )},
          { key: 'background', label: 'Fon', width: '72px', render: (l: Language) => (
            <MediaCell
              kind="background"
              url={fileUrl(l.backgroundImage)}
              onClick={() => openEdit(l)}
              title={l.backgroundImage ? "Fonni o'zgartirish" : "Fon qo'shish"}
              ariaLabel={`${l.name} — ${l.backgroundImage ? "fonni o'zgartirish" : "fon qo'shish"}`}
            />
          )},
          { key: 'themeColor', label: 'Rang', width: '96px', render: (l: Language) => (
            <ColorCell
              color={l.themeColor}
              onClick={() => setColorId(l.id)}
              ariaLabel={`${l.name} — til rangini ${l.themeColor ? "o'zgartirish" : 'sozlash'}`}
            />
          )},
          { key: 'courseCount', label: 'Kurslar', width: '110px', render: (l: Language) => (
            <button
              type="button"
              onClick={() => navigate(`/admin/courses?languageId=${l.id}`)}
              className="whitespace-nowrap rounded font-medium tabular-nums text-[var(--primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40"
              title="Shu tildagi kurslarni ko'rish"
              aria-label={`${l.name} — kurslarni ko'rish (${formatNumber(l.courseCount ?? 0)} ta)`}
            >
              {formatNumber(l.courseCount ?? 0)} ta
            </button>
          )},
          { key: 'studentCount', label: "O'quvchilar", width: '120px', render: (l: Language) => (
            <span className="whitespace-nowrap tabular-nums text-gray-700">{formatNumber(l.studentCount ?? 0)} ta</span>
          )},
          { key: 'status', label: 'Holat', width: '160px', render: (l: Language) => {
            const pending = pendingIds.has(l.id);
            return (
              <div className="flex items-center gap-2.5 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => void toggleStatus(l)}
                  disabled={pending}
                  role="switch"
                  aria-checked={!!l.enabled}
                  aria-busy={pending || undefined}
                  aria-label={`${l.name} — ${l.enabled ? "o'chirish" : 'yoqish'}`}
                  className={
                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 disabled:cursor-wait ' +
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 ' +
                    (l.enabled ? 'bg-green-500' : 'bg-gray-300')
                  }
                  title={l.enabled ? "O'chirish" : 'Yoqish'}
                >
                  <span
                    className={
                      'inline-block h-4 w-4 transform rounded-full bg-white transition-transform ' +
                      (l.enabled ? 'translate-x-6' : 'translate-x-1')
                    }
                  />
                </button>
                <span className={'text-xs font-medium ' + (l.enabled ? 'text-green-700' : 'text-gray-500')}>
                  {l.enabled ? 'Yoqilgan' : "O'chirilgan"}
                </span>
              </div>
            );
          }},
        ]}
        data={visible}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Til nomi bo'yicha qidirish..."
        loading={loading}
        error={error}
        onRetry={() => void load()}
        emptyTitle={
          statusFilter === 'enabled' ? "Yoqilgan til yo'q"
            : statusFilter === 'disabled' ? "O'chirilgan til yo'q"
            : 'Tillar topilmadi'
        }
        emptyDescription={
          statusFilter === 'enabled' ? "Mobil ilovada hech bir til ko'rinmayapti. Kerakli tilni \"O'chirilgan\" bo'limidan yoqing."
            : statusFilter === 'disabled' ? 'Barcha tillar yoqilgan.'
            : "Tillar ro'yxati tizimda oldindan belgilangan — bu yerda ular faqat yoqiladi yoki o'chiriladi."
        }
        headerRight={
          <div className="flex flex-wrap gap-2" role="group" aria-label="Holat bo'yicha filtr">
            {filters.map((f) => {
              const active = statusFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  aria-pressed={active}
                  className={
                    'cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ' +
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 active:scale-[0.97] ' +
                    (active
                      ? 'bg-[var(--primary)] text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-900')
                  }
                >
                  {f.label}
                  <span className={'ml-1.5 text-xs ' + (active ? 'text-white/80' : 'text-gray-400')}>{f.count}</span>
                </button>
              );
            })}
          </div>
        }
      />

      {/* ── Tahrirlash modali: background + preview bir joyda ── */}
      <Modal
        open={!!editLang}
        onClose={() => void closeEdit()}
        title={`Fonni sozlash — ${editLang?.name || ''}`}
        maxWidth="max-w-lg"
        closeDisabled={bgBusy}
      >
        {editLang && (
          <div>
            {/* Boshqaruv: zoom (butun qurilma) + kartalar switch */}
            <div className="flex items-center justify-center gap-5 mb-4 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(ZOOM_MIN, +(z - 0.1).toFixed(2)))}
                  disabled={zoom <= ZOOM_MIN}
                  aria-label="Kichraytirish"
                  title="Kichraytirish"
                  className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ZoomOut size={16} />
                </button>
                <span className="text-sm text-gray-600 w-12 text-center">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(ZOOM_MAX, +(z + 0.1).toFixed(2)))}
                  disabled={zoom >= ZOOM_MAX}
                  aria-label="Kattalashtirish"
                  title="Kattalashtirish"
                  className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ZoomIn size={16} />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Kartalar</span>
                <button
                  type="button"
                  onClick={() => setShowCards((s) => !s)}
                  role="switch"
                  aria-checked={showCards}
                  aria-label="Kurs kartalarini ko'rsatish"
                  title={showCards ? "Kartalarni o'chirish" : 'Kartalarni yoqish'}
                  className={
                    'relative inline-flex h-6 w-11 items-center rounded-full transition-colors ' +
                    (showCards ? 'bg-[var(--primary)]' : 'bg-gray-300')
                  }
                >
                  <span
                    className={
                      'inline-block h-4 w-4 transform rounded-full bg-white transition-transform ' +
                      (showCards ? 'translate-x-6' : 'translate-x-1')
                    }
                  />
                </button>
              </div>
            </div>

            {!editLang.enabled && (
              <p className="mb-3 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
                Bu til hozir o'chirilgan — mobil ilovada ko'rinmaydi. Fon til yoqilgach ishlatiladi.
              </p>
            )}
            {coursesError && (
              <div className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                <span>{coursesError} Preview'da kurs kartalari ko'rsatilmayapti.</span>
                <button
                  type="button"
                  onClick={() => void load()}
                  disabled={loading}
                  className="shrink-0 font-semibold underline disabled:opacity-50"
                >
                  Qayta urinish
                </button>
              </div>
            )}

            {/* iPhone 12 Pro (390 × 844) — ochilganda ekranga to'liq sig'adigan masshtab (fitZoom).
                Tashqi blok masshtablangan haqiqiy o'lchamni egallaydi; faqat qo'lda kattalashtirilsa scroll chiqadi. */}
            <div className="overflow-auto">
              <div className="relative mx-auto" style={{ width: PHONE_W * zoom, height: PHONE_H * zoom }}>
                <div className="absolute left-0 top-0" style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
                  <PhoneFrame>
                    <LanguagePagePreview
                      lang={editLang}
                      courses={coursesError ? [] : editCourses}
                      showCards={showCards && !coursesError}
                      bgOverride={pendingUrl || undefined}
                    />
                  </PhoneFrame>
                </div>
              </div>
            </div>

            {/* Background boshqaruvi */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
              {pendingFile ? (
                <div className="min-w-0 text-xs">
                  <p className="truncate font-medium text-gray-700" title={pendingFile.name}>{pendingFile.name}</p>
                  <p className={pendingFile.size > BG_RECOMMENDED_BYTES ? 'flex items-center gap-1 text-amber-600' : 'text-gray-400'}>
                    {pendingFile.size > BG_RECOMMENDED_BYTES && <AlertTriangle size={12} className="shrink-0" />}
                    {formatBytes(pendingFile.size)}
                    {pendingFile.size > BG_RECOMMENDED_BYTES
                      ? ` — tavsiya etilgan ${formatBytes(BG_RECOMMENDED_BYTES)}dan katta, ilovada sekin ochilishi mumkin`
                      : ' — hali saqlanmagan'}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-gray-400">
                  JPG, PNG yoki WebP · 1080×1920 (9:16) · tavsiya &lt; {formatBytes(BG_RECOMMENDED_BYTES)}, eng ko'pi {formatBytes(BG_MAX_BYTES)}
                </p>
              )}
              {pendingFile ? (
                <div className="ml-auto flex items-center gap-2">
                  <Button variant="secondary" onClick={cancelBg} disabled={bgBusy}>Bekor qilish</Button>
                  <Button onClick={() => void saveBg()} loading={bgBusy}>{bgBusy ? 'Saqlanmoqda…' : 'Saqlash'}</Button>
                </div>
              ) : (
                <Button className="ml-auto" onClick={() => fileInputRef.current?.click()}>
                  <ImageIcon size={15} /> {editLang.backgroundImage ? 'Fonni almashtirish' : 'Fon tanlash'}
                </Button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept={BG_TYPES.join(',')}
                className="hidden"
                aria-label="Background rasmi"
                onChange={onPickImage}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* ── Til kartasi modali: muqova + tavsif + jonli ko'rinish ── */}
      {cardLang && (
        <LanguageCardModal
          key={cardLang.id}
          lang={cardLang}
          onClose={() => setCardId(null)}
          onUpdated={applyCardUpdate}
        />
      )}

      {/* ── Til rangi modali ── */}
      {colorLang && (
        <LanguageThemeColorModal
          key={colorLang.id}
          lang={colorLang}
          courses={courses.filter((c) => c.languageId === colorLang.id)}
          onClose={() => setColorId(null)}
          onUpdated={applyThemeColor}
        />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Jadvaldagi "Karta" (16:9) va "Fon" (9:16) ustunlari — har doim bosiladigan tugma.
// O'rnatilgan bo'lsa miniatyura + hover'da qalamcha; bo'lmasa shtrixli "+" joy.
// ─────────────────────────────────────────────────────────────
function MediaCell({
  kind, url, onClick, title, ariaLabel,
}: {
  kind: 'card' | 'background';
  url?: string;
  onClick: () => void;
  title: string;
  ariaLabel: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const size = kind === 'card' ? 'h-[27px] w-12' : 'h-12 w-[27px]';
  const showImg = !!url && failed !== url;
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
      className={
        `group relative block ${size} shrink-0 overflow-hidden rounded-md transition ` +
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/50 ' +
        (url
          ? 'bg-gray-100 ring-1 ring-black/10 hover:ring-2 hover:ring-[var(--primary)]'
          : 'border border-dashed border-gray-300 bg-gray-50 text-gray-400 hover:border-[var(--primary)] hover:bg-[var(--primary)]/5 hover:text-[var(--primary)]')
      }
    >
      {url ? (
        <>
          {showImg ? (
            <img src={url} alt="" loading="lazy" onError={() => setFailed(url)} className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-gray-400">
              <ImageIcon size={12} />
            </span>
          )}
          <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Pencil size={12} className="text-white" />
          </span>
        </>
      ) : (
        <span className="flex h-full w-full items-center justify-center">
          <Plus size={14} />
        </span>
      )}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────
// Jadvaldagi "Rang" ustuni — dumaloq rang namunasi yoki shtrixli "Standart" chip.
// ─────────────────────────────────────────────────────────────
function ColorCell({ color, onClick, ariaLabel }: { color?: string | null; onClick: () => void; ariaLabel: string }) {
  const valid = !!color && HEX_RE.test(color);
  return (
    <button
      type="button"
      onClick={onClick}
      title={valid ? `${color!.toUpperCase()} — o'zgartirish` : 'Rang tanlash'}
      aria-label={ariaLabel}
      className="group flex items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/50"
    >
      {valid ? (
        <span
          className="block h-7 w-7 rounded-full ring-1 ring-black/10 transition group-hover:ring-2 group-hover:ring-[var(--primary)]"
          style={{ background: color! }}
        />
      ) : (
        <span className="whitespace-nowrap rounded-full border border-dashed border-gray-300 bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-500 transition group-hover:border-[var(--primary)] group-hover:text-[var(--primary)]">
          Standart
        </span>
      )}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────
// Mobil "Kursni tanlang" sahifasi ko'rinishi
// (lib/presentation/screens/course/course_selection_screen.dart) —
// til foni aynan shu sahifa orqasida ko'rinadi.
// ─────────────────────────────────────────────────────────────
function LanguagePagePreview({
  lang, courses, showCards, bgOverride,
}: {
  lang: Language;
  courses: Course[];
  showCards: boolean;
  bgOverride?: string;
}) {
  const bg = bgOverride || fileUrl(lang.backgroundImage);
  const [failedBg, setFailedBg] = useState<string | null>(null);
  const [from, to] = langGradient(lang.name);

  return (
    <>
      {/* Til foni — butun sahifa orqasida, tiniq (mobildagi kabi parda yo'q).
          Rasm yuklanmasa mobildagi kabi oddiy fon rangi qoladi. */}
      {bg && failedBg !== bg && (
        <img
          src={bg}
          alt=""
          onError={() => setFailedBg(bg)}
          className="absolute inset-0 z-0 h-full w-full object-cover"
        />
      )}

      <div className="absolute inset-0 z-10 flex flex-col pt-9">
        {/* Orqaga + sarlavha */}
        <div className="flex shrink-0 items-center pl-1.5 pr-[18px] pt-2">
          <span className="flex h-12 w-12 items-center justify-center">
            <ChevronLeft size={20} strokeWidth={2.5} className="text-[#1F7A55]" />
          </span>
          <span className="text-[17px] font-bold text-[#0F2A20]">Kursni tanlang</span>
        </div>

        {/* Kurs kartalari */}
        {!showCards ? null : courses.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-sm text-[#6E827A]">
            Kurslar topilmadi
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-[18px] pb-8 pt-3">
            {courses.map((c) => {
              const cover = fileUrl(c.coverImage) || fileUrl(c.backgroundImage);
              const lessonCount = c.lessonCount ?? 0;
              const hasLessons = lessonCount > 0;
              // Mobilda isPremium bo'sh bo'lsa premium hisoblanadi
              const isFree = c.isPremium === false;
              return (
                <div
                  key={c.id}
                  className="mb-3.5 overflow-hidden rounded-[20px] bg-white"
                  style={{ boxShadow: '0 1px 0 rgba(31,122,85,0.04), 0 8px 24px -12px rgba(31,122,85,0.18)' }}
                >
                  {/* Muqova: to'liq enli 16:9 */}
                  <div className="relative aspect-video w-full">
                    {cover ? (
                      <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    ) : (
                      <div
                        className="absolute inset-0 flex items-center justify-center"
                        style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
                      >
                        <Flag emoji={c.flagEmoji || lang.flagEmoji || '🎓'} height={44} />
                      </div>
                    )}
                  </div>

                  {/* Pastki qism: nom, tavsif, meta va tugma */}
                  <div className="px-4 pb-3.5 pt-3">
                    <p className="line-clamp-2 text-[16.5px] font-extrabold leading-snug text-[#0F2A20]">{c.name}</p>
                    {c.goal && (
                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-[1.35] text-[#6E827A]">{c.goal}</p>
                    )}
                    <div className="mt-3 flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[#6E827A]">
                        {hasLessons ? `${lessonCount} ta dars` : ''}
                      </span>
                      {!hasLessons ? (
                        <span className="flex h-9 min-w-[110px] items-center justify-center rounded-full bg-white/90 px-[22px] text-[13px] font-bold text-[#8A958F] shadow-[0_2px_8px_rgba(0,0,0,0.08)]">
                          Tez kunda
                        </span>
                      ) : isFree ? (
                        <span className="flex h-9 items-center gap-2 rounded-full bg-white py-1 pl-[15px] pr-1 shadow-[0_2px_9px_rgba(0,0,0,0.10)]">
                          <span className="text-[13px] font-bold" style={{ color: to }}>Kursga o'tish</span>
                          <span className="flex h-7 w-7 items-center justify-center rounded-full" style={{ background: to }}>
                            <ArrowRight size={15} className="text-white" />
                          </span>
                        </span>
                      ) : (
                        <span className="flex h-9 items-center gap-1.5 rounded-3xl bg-[#FFC939] px-4">
                          <Lock size={14} className="text-[#E5A800]" />
                          <span className="text-[13px] font-extrabold text-[#E5A800]">{c.priceLabel || 'Sotib olish'}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// Til kartasi modali — mobil ilovadagi til kartasining 16:9 muqovasi va qisqa tavsifi.
// Kurs kartasidagi muqova UX'i (CoursesPage) bilan bir xil: tanlash → preview → Saqlash.
// ─────────────────────────────────────────────────────────────
const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const COVER_MAX_BYTES = 5 * 1024 * 1024;
const DESC_MAX = 300;

function LanguageCardModal({
  lang, onClose, onUpdated,
}: {
  lang: Language;
  onClose: () => void;
  onUpdated: (langId: number, patch: Pick<Language, 'coverImage' | 'description'>) => void;
}) {
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null); // tanlangan (hali saqlanmagan) rasm
  const [coverBusy, setCoverBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [desc, setDesc] = useState(lang.description ?? '');
  const [descBusy, setDescBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeAskingRef = useRef(false);

  useEffect(() => {
    if (!coverUrl) return;
    return () => URL.revokeObjectURL(coverUrl);
  }, [coverUrl]);

  const busy = coverBusy || removing || descBusy;
  const savedDesc = lang.description ?? '';
  const descDirty = desc.trim() !== savedDesc.trim();

  const requestClose = async () => {
    if (busy || closeAskingRef.current) return;
    if (coverFile || descDirty) {
      closeAskingRef.current = true;
      const ok = await confirmDialog({
        title: "O'zgarishlar saqlanmagan",
        message: coverFile && descDirty
          ? 'Tanlangan muqova va tavsifdagi o\'zgarishlar saqlanmaydi. Yopilsinmi?'
          : coverFile
            ? 'Tanlangan muqova rasmi saqlanmaydi. Yopilsinmi?'
            : 'Tavsifdagi o\'zgarishlar saqlanmaydi. Yopilsinmi?',
        confirmText: 'Yopish',
        danger: true,
      });
      closeAskingRef.current = false;
      if (!ok) return;
    }
    onClose();
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!COVER_TYPES.includes(f.type)) {
      toast.error('Faqat JPG, PNG yoki WebP rasm tanlang.');
      return;
    }
    if (f.size > COVER_MAX_BYTES) {
      toast.error(`Rasm hajmi juda katta (${formatBytes(f.size)}). Eng ko'pi ${formatBytes(COVER_MAX_BYTES)}.`);
      return;
    }
    setCoverFile(f);
    setCoverUrl(URL.createObjectURL(f));
  };

  const cancelCover = () => {
    setCoverFile(null);
    setCoverUrl(null);
  };

  const saveCover = async () => {
    if (!coverFile || busy) return;
    setCoverBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', coverFile);
      const res = await api.post(`/admin/languages/${lang.id}/upload-cover`, fd);
      const updated: Language | undefined = res.data?.data ?? res.data;
      onUpdated(lang.id, { coverImage: updated?.coverImage ?? null, description: lang.description });
      setCoverFile(null);
      setCoverUrl(null);
      toast.success('Muqova saqlandi');
    } catch (err) {
      // Tanlangan rasm joyida qoladi — qayta urinish mumkin
      toast.error(apiErrorMessage(err, "Muqovani yuklab bo'lmadi."));
    } finally {
      setCoverBusy(false);
    }
  };

  const removeCover = async () => {
    if (!lang.coverImage || busy) return;
    const ok = await confirmDialog({
      title: 'Muqova rasmi olib tashlansinmi?',
      message: `«${lang.name}» tilining muqova rasmi serverdan o'chiriladi va til kartasida til rangidagi fon va bayroq ko'rsatiladi.`,
      confirmText: 'Olib tashlash',
      danger: true,
    });
    if (!ok) return;
    setRemoving(true);
    try {
      await api.delete(`/admin/languages/${lang.id}/cover`);
      onUpdated(lang.id, { coverImage: null, description: lang.description });
      toast.success('Muqova rasmi olib tashlandi');
    } catch (err) {
      toast.error(apiErrorMessage(err, "Muqovani olib tashlab bo'lmadi. Qayta urinib ko'ring."));
    } finally {
      setRemoving(false);
    }
  };

  const saveDesc = async () => {
    if (!descDirty || busy) return;
    setDescBusy(true);
    try {
      const res = await api.patch(`/admin/languages/${lang.id}/description`, { description: desc.trim() });
      const updated: Language | undefined = res.data?.data ?? res.data;
      const next = updated && 'description' in updated ? (updated.description ?? null) : (desc.trim() || null);
      onUpdated(lang.id, { coverImage: lang.coverImage, description: next });
      setDesc(next ?? '');
      toast.success(next ? 'Tavsif saqlandi' : 'Tavsif olib tashlandi');
    } catch (err) {
      toast.error(apiErrorMessage(err, "Tavsifni saqlab bo'lmadi."));
    } finally {
      setDescBusy(false);
    }
  };

  const previewCover = coverUrl || fileUrl(lang.coverImage ?? undefined);

  return (
    <Modal
      open
      onClose={() => void requestClose()}
      title={`Til kartasi — ${lang.name}`}
      maxWidth="max-w-lg"
      closeDisabled={busy}
    >
      <div className="space-y-5">
        {!lang.enabled && (
          <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
            Bu til hozir o'chirilgan — mobil ilovada ko'rinmaydi. Karta til yoqilgach ishlatiladi.
          </p>
        )}

        {/* Mobil ilovadagi til kartasi — jonli ko'rinish */}
        <div>
          <p className="mb-2 text-sm font-medium text-gray-700">Mobil ilovada ko'rinishi</p>
          <div className="rounded-2xl bg-[#E8F5EE] p-[18px]">
            <LanguageCardPreview
              name={lang.name}
              flagEmoji={lang.flagEmoji}
              description={desc.trim()}
              coverUrl={previewCover}
              courseCount={lang.courseCount ?? 0}
              lessonCount={lang.lessonCount ?? 0}
            />
          </div>
          <p className="mt-2 text-xs text-gray-400">Muqova bo'lmasa — til rangidagi fon va bayroq ko'rsatiladi.</p>
        </div>

        {/* Muqova boshqaruvi */}
        <div className="border-t border-gray-100 pt-4">
          <p className="mb-2 text-sm font-medium text-gray-700">Muqova rasmi</p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {coverFile ? (
              <div className="min-w-0 text-xs">
                <p className="truncate font-medium text-gray-700" title={coverFile.name}>{coverFile.name}</p>
                <p className="text-gray-400">{formatBytes(coverFile.size)} — hali saqlanmagan</p>
              </div>
            ) : (
              <p className="text-xs text-gray-400">
                JPG, PNG yoki WebP · 1280×720 (16:9) · eng ko'pi {formatBytes(COVER_MAX_BYTES)}
              </p>
            )}
            {coverFile ? (
              <div className="ml-auto flex items-center gap-2">
                <Button variant="secondary" onClick={cancelCover} disabled={coverBusy}>Bekor qilish</Button>
                <Button onClick={() => void saveCover()} loading={coverBusy} disabled={busy && !coverBusy}>
                  {coverBusy ? 'Saqlanmoqda…' : 'Saqlash'}
                </Button>
              </div>
            ) : (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {lang.coverImage && (
                  <Button variant="danger" onClick={() => void removeCover()} loading={removing} disabled={busy && !removing}>
                    {!removing && <Trash2 size={15} />} Muqovani olib tashlash
                  </Button>
                )}
                <Button onClick={() => inputRef.current?.click()} disabled={busy}>
                  <ImageIcon size={15} /> {lang.coverImage ? 'Muqovani almashtirish' : 'Muqova tanlash'}
                </Button>
              </div>
            )}
            <input
              ref={inputRef}
              type="file"
              accept={COVER_TYPES.join(',')}
              className="hidden"
              aria-label="Muqova rasmi"
              onChange={onPick}
            />
          </div>
        </div>

        {/* Tavsif */}
        <div className="border-t border-gray-100 pt-4">
          <label htmlFor="lang-card-desc" className="mb-2 block text-sm font-medium text-gray-700">Qisqa tavsif</label>
          <textarea
            id="lang-card-desc"
            value={desc}
            onChange={(e) => setDesc(e.target.value.slice(0, DESC_MAX))}
            maxLength={DESC_MAX}
            rows={3}
            disabled={descBusy}
            placeholder="Masalan: Noldan boshlab erkin muloqotgacha — grammatika, so'z boyligi va talaffuz."
            className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/40 disabled:bg-gray-50"
          />
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <span className={'text-xs ' + (desc.length >= DESC_MAX ? 'text-amber-600' : 'text-gray-400')}>
              {desc.length} / {DESC_MAX} · bo'sh qoldirilsa tavsif ko'rsatilmaydi
            </span>
            <div className="ml-auto flex items-center gap-2">
              {descDirty && (
                <Button variant="secondary" onClick={() => setDesc(savedDesc)} disabled={descBusy}>Bekor qilish</Button>
              )}
              <Button onClick={() => void saveDesc()} loading={descBusy} disabled={!descDirty || (busy && !descBusy)}>
                {descBusy ? 'Saqlanmoqda…' : 'Tavsifni saqlash'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
