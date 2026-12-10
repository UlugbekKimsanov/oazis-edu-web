import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Trash2 } from 'lucide-react';
import Button from '../../components/ui/Button';
import api, { fileUrl } from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { confirmDialog, toast } from '../../stores/ui-store';

// Backend faqat kengaytmani tekshiradi — turi/hajmi shu yerda cheklanadi.
const BG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const BG_MAX_BYTES = 5 * 1024 * 1024;

interface UiSettings {
  languagesBackground?: string | null;
}

/**
 * Mobil ilovadagi "Tillar" sahifasining (barcha tillar ro'yxati) fon rasmi.
 * Bo'sh bo'lsa ilova odatiy och fonni ko'rsatadi.
 */
export default function LanguagesPageBackgroundCard() {
  const [bg, setBg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    api
      .get('/ui-settings')
      .then((res) => {
        const data: UiSettings | undefined = res.data?.data ?? res.data;
        if (alive) setBg(data?.languagesBackground ?? null);
      })
      .catch(() => {
        // Sozlama o'qilmasa karta bo'sh holatda qoladi — yuklash baribir ishlaydi.
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const onPick = async (file: File | undefined) => {
    if (!file || busy) return;
    if (!BG_TYPES.includes(file.type)) {
      toast.error('Faqat JPG, PNG yoki WEBP rasm tanlang.');
      return;
    }
    if (file.size > BG_MAX_BYTES) {
      toast.error('Rasm hajmi 5 MB dan oshmasin.');
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/admin/ui-settings/languages-background', fd);
      const data: UiSettings | undefined = res.data?.data ?? res.data;
      setBg(data?.languagesBackground ?? null);
      toast.success('Tillar sahifasi foni saqlandi');
    } catch (err) {
      toast.error(apiErrorMessage(err, "Fonni yuklab bo'lmadi."));
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async () => {
    if (!bg || busy) return;
    if (!(await confirmDialog({ title: "Tillar sahifasi foni o'chirilsinmi?", danger: true }))) return;
    setBusy(true);
    try {
      await api.delete('/admin/ui-settings/languages-background');
      setBg(null);
      toast.success("Fon o'chirildi");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Fonni o'chirib bo'lmadi."));
    } finally {
      setBusy(false);
    }
  };

  const url = fileUrl(bg ?? undefined);

  return (
    <div className="mb-5 flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 sm:flex-row sm:items-center">
      <div className="h-36 w-20 shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-[#F4FAF6]">
        {url ? (
          <img src={url} alt="Tillar sahifasi foni" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-gray-300">
            <ImageIcon size={22} />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold text-gray-900">Tillar sahifasi foni</h3>
        <p className="mt-1 text-sm text-gray-500">
          Mobil ilovadagi «Tillar» bo'limi (barcha tillar ro'yxati) orqasidagi rasm. Tavsiya: vertikal 1080×1920,
          JPG/PNG/WEBP, 5 MB gacha. Bo'sh bo'lsa odatiy och fon ko'rinadi.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={BG_TYPES.join(',')}
            className="hidden"
            onChange={(e) => {
              void onPick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <Button size="sm" onClick={() => inputRef.current?.click()} loading={busy} disabled={loading}>
            {!busy && <ImageIcon size={14} />} {url ? 'Fonni almashtirish' : 'Fon yuklash'}
          </Button>
          {url && (
            <Button size="sm" variant="danger" onClick={() => void onRemove()} disabled={busy}>
              <Trash2 size={14} /> O'chirish
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
