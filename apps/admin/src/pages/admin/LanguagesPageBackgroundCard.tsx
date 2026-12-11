import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Image as ImageIcon, Pencil, Plus, Search, Trash2, UploadCloud, X } from 'lucide-react';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import PhoneFrame from '../../components/ui/PhoneFrame';
import api, { fileUrl } from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import type { Language } from '../../lib/types';
import { confirmDialog, toast } from '../../stores/ui-store';
import { LanguageCardPreview } from './languagePreview';
import { PHONE_H, PHONE_W, fitPhoneZoom, formatBytes } from './languagePreviewUtils';

// Backend faqat kengaytmani tekshiradi — turi/hajmi shu yerda cheklanadi.
const BG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const BG_MAX_BYTES = 5 * 1024 * 1024;
const BG_RECOMMENDED_BYTES = 500 * 1024;
const PREVIEW_LANG_LIMIT = 5;

// Modal ichida telefondan tashqari egallanadigan balandlik: sarlavha + padding.
// Tor ekranda boshqaruv bloki telefon ostiga tushadi — unda ko'proq joy olinadi.
const MODAL_CHROME_WIDE_PX = 140;
const MODAL_CHROME_NARROW_PX = 420;

function previewZoom(): number {
  const narrow = typeof window !== 'undefined' && window.innerWidth < 768;
  return fitPhoneZoom(narrow ? MODAL_CHROME_NARROW_PX : MODAL_CHROME_WIDE_PX, 0.35, 0.85);
}

interface UiSettings {
  languagesBackground?: string | null;
}

/**
 * Mobil ilovadagi "Tillar" sahifasining (barcha tillar ro'yxati) fon rasmi.
 * Sahifada ixcham xulosa kartasi, sozlash — jonli telefon preview'li modalda.
 * Bo'sh bo'lsa ilova odatiy och fonni ko'rsatadi.
 */
export default function LanguagesPageBackgroundCard({ languages }: { languages: Language[] }) {
  const [bg, setBg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [open, setOpen] = useState(false);
  const [thumbFailed, setThumbFailed] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await api.get('/ui-settings');
      const data: UiSettings | undefined = res.data?.data ?? res.data;
      setBg(data?.languagesBackground ?? null);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- birinchi yuklash
    void load();
  }, [load]);

  const url = fileUrl(bg ?? undefined);
  const isSet = !!url;

  return (
    <>
      <div className="mb-5 flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
        {/* 9:16 miniatyura — bosilsa sozlash oynasi ochiladi */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={loading}
          title={isSet ? "Fonni o'zgartirish" : "Fon qo'shish"}
          aria-label={isSet ? "Tillar sahifasi fonini o'zgartirish" : "Tillar sahifasiga fon qo'shish"}
          className={
            'group relative h-16 w-9 shrink-0 overflow-hidden rounded-md transition disabled:cursor-wait ' +
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/50 ' +
            (isSet
              ? 'bg-gray-100 ring-1 ring-black/10 hover:ring-2 hover:ring-[var(--primary)]'
              : 'border border-dashed border-gray-300 bg-gray-50 text-gray-400 hover:border-[var(--primary)] hover:text-[var(--primary)]')
          }
        >
          {isSet ? (
            <>
              {thumbFailed !== url ? (
                <img src={url} alt="" onError={() => setThumbFailed(url)} className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-gray-400"><ImageIcon size={14} /></span>
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                <Pencil size={12} className="text-white" />
              </span>
            </>
          ) : (
            <span className="flex h-full w-full items-center justify-center"><Plus size={16} /></span>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-gray-900">Tillar sahifasi foni</h3>
            {loading ? (
              <span className="h-5 w-24 animate-pulse rounded-full bg-gray-100" aria-hidden />
            ) : loadError ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                <AlertTriangle size={12} /> Yuklanmadi
              </span>
            ) : (
              <span
                className={
                  'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ' +
                  (isSet ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500')
                }
              >
                {isSet ? "O'rnatilgan" : "O'rnatilmagan"}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-gray-500">
            {loadError ? (
              <>
                Sozlamani o'qib bo'lmadi.{' '}
                <button type="button" onClick={() => void load()} className="font-medium text-[var(--primary)] hover:underline">
                  Qayta urinish
                </button>
              </>
            ) : (
              "Mobil ilovadagi tillar ro'yxati orqasidagi rasm. Bo'sh bo'lsa odatiy och fon ko'rinadi."
            )}
          </p>
        </div>

        <Button
          size="sm"
          variant={isSet ? 'secondary' : 'primary'}
          onClick={() => setOpen(true)}
          disabled={loading}
          className="shrink-0"
        >
          {isSet ? <><Pencil size={14} /> O'zgartirish</> : <><ImageIcon size={14} /> Sozlash</>}
        </Button>
      </div>

      {open && (
        <LanguagesBackgroundModal
          savedUrl={url}
          languages={languages}
          onClose={() => setOpen(false)}
          onSaved={(next) => setBg(next)}
        />
      )}
    </>
  );
}

// ─────────────────────────────────────────────────────────────
// Sozlash modali: chapda telefon (jonli preview), o'ngda rasm tanlash va amallar.
// ─────────────────────────────────────────────────────────────
function LanguagesBackgroundModal({
  savedUrl, languages, onClose, onSaved,
}: {
  savedUrl?: string;
  languages: Language[];
  onClose: () => void;
  onSaved: (bg: string | null) => void;
}) {
  const [zoom] = useState(previewZoom);
  const [file, setFile] = useState<File | null>(null);
  const [fileUrlLocal, setFileUrlLocal] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeAskingRef = useRef(false);
  const busy = saving || removing;

  // Tanlangan rasmning object URL'i almashganda yoki modal yopilganda bo'shatiladi.
  useEffect(() => {
    if (!fileUrlLocal) return;
    return () => URL.revokeObjectURL(fileUrlLocal);
  }, [fileUrlLocal]);

  const pick = (f: File | undefined) => {
    if (!f || busy) return;
    if (!BG_TYPES.includes(f.type)) {
      toast.error('Faqat JPG, PNG yoki WebP rasm tanlang.');
      return;
    }
    if (f.size > BG_MAX_BYTES) {
      toast.error(`Rasm hajmi juda katta (${formatBytes(f.size)}). Eng ko'pi ${formatBytes(BG_MAX_BYTES)}.`);
      return;
    }
    setFile(f);
    setFileUrlLocal(URL.createObjectURL(f));
  };

  const clearPick = () => {
    setFile(null);
    setFileUrlLocal(null);
  };

  const requestClose = async () => {
    if (busy || closeAskingRef.current) return;
    if (file) {
      closeAskingRef.current = true;
      const ok = await confirmDialog({
        title: 'Tanlangan rasm saqlanmagan',
        message: 'Oyna yopilsa, tanlangan fon saqlanmaydi. Yopilsinmi?',
        confirmText: 'Yopish',
        danger: true,
      });
      closeAskingRef.current = false;
      if (!ok) return;
    }
    onClose();
  };

  const save = async () => {
    if (!file || busy) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/admin/ui-settings/languages-background', fd);
      const data: UiSettings | undefined = res.data?.data ?? res.data;
      onSaved(data?.languagesBackground ?? null);
      toast.success('Tillar sahifasi foni saqlandi');
      clearPick();
      onClose();
    } catch (err) {
      // Tanlangan rasm joyida qoladi — qayta urinish mumkin
      toast.error(apiErrorMessage(err, "Fonni yuklab bo'lmadi."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!savedUrl || busy) return;
    const ok = await confirmDialog({
      title: 'Tillar sahifasi foni olib tashlansinmi?',
      message: "Fon rasmi serverdan o'chiriladi va mobil ilovadagi tillar ro'yxatida odatiy och fon ko'rinadi.",
      confirmText: 'Olib tashlash',
      danger: true,
    });
    if (!ok) return;
    setRemoving(true);
    try {
      await api.delete('/admin/ui-settings/languages-background');
      onSaved(null);
      toast.success('Fon olib tashlandi');
    } catch (err) {
      toast.error(apiErrorMessage(err, "Fonni olib tashlab bo'lmadi. Qayta urinib ko'ring."));
    } finally {
      setRemoving(false);
    }
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    pick(e.dataTransfer.files?.[0]);
  };

  const previewBg = fileUrlLocal || savedUrl;
  const enabled = languages.filter((l) => l.enabled);
  const tooBig = !!file && file.size > BG_RECOMMENDED_BYTES;

  return (
    <Modal open onClose={() => void requestClose()} title="Tillar sahifasi foni" maxWidth="max-w-3xl" closeDisabled={busy}>
      <div className="flex flex-col items-center gap-6 md:flex-row md:items-stretch">
        {/* Telefon — scroll'siz sig'adigan masshtabda */}
        <div className="shrink-0">
          <div className="relative" style={{ width: PHONE_W * zoom, height: PHONE_H * zoom }}>
            <div className="absolute left-0 top-0" style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
              <PhoneFrame>
                <AllLanguagesPreview bgUrl={previewBg} languages={enabled} />
              </PhoneFrame>
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-gray-400">
            {file ? 'Ko\'rinish — tanlangan rasm (hali saqlanmagan)' : savedUrl ? 'Ko\'rinish — hozirgi fon' : 'Ko\'rinish — odatiy och fon'}
          </p>
        </div>

        {/* Boshqaruv */}
        <div className="flex w-full min-w-0 flex-1 flex-col">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-gray-700">Hozirgi holat</span>
            <span
              className={
                'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ' +
                (savedUrl ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500')
              }
            >
              {savedUrl ? "O'rnatilgan" : "O'rnatilmagan"}
            </span>
          </div>

          {/* Drop zone: bosish yoki sudrab tashlash */}
          <div
            role="button"
            tabIndex={busy ? -1 : 0}
            aria-label="Fon rasmini tanlash yoki shu yerga sudrab tashlash"
            aria-disabled={busy || undefined}
            onClick={() => !busy && inputRef.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !busy) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (!busy) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={
              'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ' +
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 ' +
              (busy ? 'cursor-not-allowed opacity-60 ' : '') +
              (dragOver
                ? 'border-[var(--primary)] bg-[var(--primary)]/5'
                : 'border-gray-300 bg-gray-50 hover:border-[var(--primary)] hover:bg-[var(--primary)]/5')
            }
          >
            <UploadCloud size={28} className={dragOver ? 'text-[var(--primary)]' : 'text-gray-400'} />
            <p className="mt-2 text-sm font-medium text-gray-700">
              {dragOver ? 'Rasmni qo\'yib yuboring' : (
                <>Rasmni shu yerga tashlang yoki <span className="text-[var(--primary)]">tanlash uchun bosing</span></>
              )}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              JPG, PNG yoki WebP · 1080×1920 (9:16) · eng ko'pi {formatBytes(BG_MAX_BYTES)}
            </p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept={BG_TYPES.join(',')}
            className="hidden"
            aria-label="Fon rasmi"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          {/* Tanlangan (hali saqlanmagan) fayl */}
          {file && (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2">
              <ImageIcon size={18} className="shrink-0 text-gray-400" />
              <div className="min-w-0 flex-1 text-xs">
                <p className="truncate font-medium text-gray-700" title={file.name}>{file.name}</p>
                <p className={tooBig ? 'flex items-center gap-1 text-amber-600' : 'text-gray-400'}>
                  {tooBig && <AlertTriangle size={12} className="shrink-0" />}
                  {formatBytes(file.size)}
                  {tooBig
                    ? ` — tavsiya etilgan ${formatBytes(BG_RECOMMENDED_BYTES)}dan katta, ilovada sekin ochilishi mumkin`
                    : ' — hali saqlanmagan'}
                </p>
              </div>
              <button
                type="button"
                onClick={clearPick}
                disabled={busy}
                aria-label="Tanlangan rasmni bekor qilish"
                title="Tanlovni bekor qilish"
                className="shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-40"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <p className="mt-3 text-xs text-gray-400">
            Rasm butun ekranni to'ldiradi (cover) — muhim qismlarini markazga joylashtiring. Kartalar rasm ustida ko'rinadi.
          </p>

          {/* Amallar */}
          <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4">
            {savedUrl && (
              <Button variant="danger" onClick={() => void remove()} loading={removing} disabled={busy && !removing}>
                {!removing && <Trash2 size={15} />} Fonni olib tashlash
              </Button>
            )}
            <div className="ml-auto flex items-center gap-2">
              <Button variant="secondary" onClick={() => void requestClose()} disabled={busy}>Bekor qilish</Button>
              <Button onClick={() => void save()} loading={saving} disabled={!file || (busy && !saving)}>
                {saving ? 'Saqlanmoqda…' : 'Saqlash'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────
// Mobil "Tillar" (Kurslar tab) sahifasi ko'rinishi
// (lib/presentation/screens/course/all_languages_screen.dart, isTab):
// fon rasmi (cover) orqasida sarlavha, "N til" belgisi, qidiruv va ixcham til kartalari.
// ─────────────────────────────────────────────────────────────
function AllLanguagesPreview({ bgUrl, languages }: { bgUrl?: string; languages: Language[] }) {
  const [failedBg, setFailedBg] = useState<string | null>(null);
  const shown = languages.slice(0, PREVIEW_LANG_LIMIT);

  return (
    <>
      {bgUrl && failedBg !== bgUrl && (
        <img
          src={bgUrl}
          alt=""
          onError={() => setFailedBg(bgUrl)}
          className="absolute inset-0 z-0 h-full w-full object-cover"
        />
      )}

      <div className="absolute inset-0 z-10 flex flex-col pt-9">
        <div className="shrink-0 px-4 pb-3 pt-6">
          <div className="flex items-center">
            <div className="min-w-0 flex-1">
              <p className="text-[28px] font-black leading-tight tracking-[-0.5px] text-black/85">Kurslar</p>
              <p className="mt-0.5 text-[13px] text-black/40">O'rganmoqchi bo'lgan tilni tanlang</p>
            </div>
            <span className="rounded-[20px] bg-[#2E9E6E] px-3.5 py-[7px] text-[13px] font-bold text-white">
              {languages.length} til
            </span>
          </div>
          <div
            className="mt-4 flex h-12 items-center gap-2.5 rounded-[14px] border border-[#E3EEE8] bg-white px-3.5"
            style={{ boxShadow: '0 3px 10px rgba(0,0,0,0.06)' }}
          >
            <Search size={20} className="text-[#2E9E6E]" />
            <span className="text-[14px] text-black/30">Til qidiring...</span>
          </div>
        </div>

        {shown.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-black/45">
            Yoqilgan til yo'q
          </div>
        ) : (
          <div className="flex-1 overflow-hidden px-4 pt-1">
            {shown.map((l) => (
              <div key={l.id} className="mb-2.5">
                <LanguageCardPreview
                  name={l.name}
                  flagEmoji={l.flagEmoji}
                  description={l.description?.trim() || undefined}
                  coverUrl={fileUrl(l.coverImage ?? undefined)}
                  courseCount={l.courseCount ?? 0}
                  lessonCount={l.lessonCount ?? 0}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
