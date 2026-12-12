import { useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, RotateCcw } from 'lucide-react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import Flag from '../../components/ui/Flag';
import PhoneFrame from '../../components/ui/PhoneFrame';
import api from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { toast } from '../../stores/ui-store';
import type { Course, Language } from '../../lib/types';
import {
  DEFAULT_ACCENT, HEX_RE, PHONE_H, PHONE_W, hexToRgb, hsvToRgb, normalizeHex, rgbToHex, rgbToHsv,
  themeGradient, type Hsv,
} from './languagePreviewUtils';

// в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// Til mavzu rangi modali вЂ” asosiy ranglar, HSV palitra (qo'shimcha kutubxonasiz),
// HEX/RGB va mobil "Kursni tanlang" sahifasining jonli ko'rinishi.
// в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ

const THEME_SWATCHES: { hex: string; name: string }[] = [
  { hex: '#2E9E6E', name: 'Oazis yashil' },
  { hex: '#1B8A5C', name: "To'q yashil" },
  { hex: '#43A047', name: 'Yashil' },
  { hex: '#7CB342', name: 'Och yashil' },
  { hex: '#00897B', name: 'Feruza' },
  { hex: '#00ACC1', name: 'Moviy (cyan)' },
  { hex: '#039BE5', name: 'Osmon' },
  { hex: '#1E88E5', name: "Ko'k" },
  { hex: '#1565C0', name: "To'q ko'k" },
  { hex: '#3949AB', name: 'Indigo' },
  { hex: '#5E35B1', name: 'Binafsha' },
  { hex: '#8E24AA', name: 'Siyohrang' },
  { hex: '#D81B60', name: 'Pushti' },
  { hex: '#E53935', name: 'Qizil' },
  { hex: '#C62828', name: "To'q qizil" },
  { hex: '#F4511E', name: "To'q to'q sariq" },
  { hex: '#FB8C00', name: "To'q sariq" },
  { hex: '#FFB300', name: 'Qahrabo' },
  { hex: '#C0A000', name: 'Oltin' },
  { hex: '#6D4C41', name: 'Jigarrang' },
  { hex: '#546E7A', name: 'Ko\'k-kulrang' },
  { hex: '#37474F', name: "To'q kulrang" },
  { hex: '#0F2A20', name: "To'q siyoh" },
  { hex: '#212121', name: 'Qora' },
];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export default function LanguageThemeColorModal({
  lang, courses, onClose, onUpdated,
}: {
  lang: Language;
  courses: Course[];
  onClose: () => void;
  onUpdated: (langId: number, themeColor: string | null) => void;
}) {
  const initial = lang.themeColor && HEX_RE.test(lang.themeColor) ? lang.themeColor.toUpperCase() : DEFAULT_ACCENT;
  const [hsv, setHsv] = useState<Hsv>(() => rgbToHsv(hexToRgb(initial)));
  const [hexInput, setHexInput] = useState(initial);
  const [busy, setBusy] = useState<'save' | 'reset' | null>(null);

  const color = rgbToHex(hsvToRgb(hsv));
  const rgb = hexToRgb(color);
  const saved = lang.themeColor ? lang.themeColor.toUpperCase() : null;

  // HSV o'zgarganda HEX maydoni ham yangilanadi (foydalanuvchi yozayotgan bo'lsa вЂ” yozilgani qoladi)
  const applyHsv = (next: Hsv) => {
    setHsv(next);
    setHexInput(rgbToHex(hsvToRgb(next)));
  };

  const applyHex = (hex: string) => {
    const n = normalizeHex(hex);
    if (!n) return;
    const next = rgbToHsv(hexToRgb(n));
    // Kulrang/qora rangda tus (hue) aniqlanmaydi вЂ” avvalgisi saqlanadi
    if (next.s === 0 || next.v === 0) next.h = hsv.h;
    setHsv(next);
    setHexInput(n);
  };

  const onHexChange = (v: string) => {
    setHexInput(v);
    const n = normalizeHex(v);
    if (n && v.trim().replace('#', '').length === 6) {
      const next = rgbToHsv(hexToRgb(n));
      if (next.s === 0 || next.v === 0) next.h = hsv.h;
      setHsv(next);
    }
  };

  const save = async (value: string | null) => {
    if (busy) return;
    setBusy(value ? 'save' : 'reset');
    try {
      const res = await api.patch(`/admin/languages/${lang.id}/theme-color`, { themeColor: value });
      const updated: Language | undefined = res.data?.data ?? res.data;
      const next = updated && 'themeColor' in updated ? (updated.themeColor ?? null) : value;
      onUpdated(lang.id, next);
      toast.success(next ? `В«${lang.name}В» rangi saqlandi` : `В«${lang.name}В» standart rangga qaytarildi`);
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Rangni saqlab bo'lmadi."));
    } finally {
      setBusy(null);
    }
  };

  const hexValid = !!normalizeHex(hexInput);

  return (
    <Modal
      open
      onClose={() => { if (!busy) onClose(); }}
      title={`Til rangi вЂ” ${lang.name}`}
      maxWidth="max-w-4xl"
      closeDisabled={!!busy}
    >
      <div className="flex flex-col gap-6 md:flex-row">
        {/* в”Ђв”Ђ Chap: tanlash в”Ђв”Ђ */}
        <div className="min-w-0 flex-1 space-y-5">
          <section>
            <p className="mb-2 text-sm font-medium text-gray-700">Asosiy ranglar</p>
            <div className="grid grid-cols-8 gap-2" role="radiogroup" aria-label="Asosiy ranglar">
              {THEME_SWATCHES.map((s) => {
                const active = s.hex === color;
                return (
                  <button
                    key={s.hex}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={`${s.name} ${s.hex}`}
                    title={`${s.name} В· ${s.hex}`}
                    onClick={() => applyHex(s.hex)}
                    className={
                      'relative flex aspect-square w-full items-center justify-center rounded-full transition ' +
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/50 focus-visible:ring-offset-2 ' +
                      (active ? 'ring-2 ring-gray-900 ring-offset-2' : 'hover:scale-110')
                    }
                    style={{ background: s.hex }}
                  >
                    {active && <Check size={14} className="text-white drop-shadow" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="border-t border-gray-100 pt-4">
            <p className="mb-2 text-sm font-medium text-gray-700">Palitra</p>
            <SvSquare hsv={hsv} onChange={applyHsv} />
            <HueSlider hue={hsv.h} onChange={(h) => applyHsv({ ...hsv, h })} />

            <div className="mt-4 flex flex-wrap items-end gap-3">
              <span
                className="h-10 w-10 shrink-0 rounded-full ring-1 ring-black/10"
                style={{ background: color }}
                aria-hidden
              />
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-gray-500">HEX</span>
                <input
                  value={hexInput}
                  onChange={(e) => onHexChange(e.target.value)}
                  onBlur={() => (hexValid ? applyHex(hexInput) : setHexInput(color))}
                  onKeyDown={(e) => { if (e.key === 'Enter' && hexValid) applyHex(hexInput); }}
                  maxLength={7}
                  spellCheck={false}
                  aria-invalid={!hexValid}
                  className={
                    'w-28 rounded-lg border px-3 py-2 font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/40 ' +
                    (hexValid ? 'border-gray-300' : 'border-red-400')
                  }
                />
              </label>
              {(['r', 'g', 'b'] as const).map((k) => (
                <div key={k}>
                  <span className="mb-1 block text-xs font-medium uppercase text-gray-500">{k}</span>
                  <span className="block w-14 rounded-lg bg-gray-50 px-3 py-2 text-center font-mono text-sm tabular-nums text-gray-700">
                    {rgb[k]}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* в”Ђв”Ђ O'ng: jonli ko'rinish в”Ђв”Ђ */}
        <div className="shrink-0">
          <p className="mb-2 text-sm font-medium text-gray-700">Mobil ilovada ko'rinishi</p>
          <ThemePhonePreview lang={lang} courses={courses} color={color} />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
        <p className="text-xs text-gray-400">
          Hozirgi: {saved ? <span className="font-mono text-gray-600">{saved}</span> : 'Standart'}
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={onClose} disabled={!!busy}>Bekor qilish</Button>
          <Button
            variant="secondary"
            onClick={() => void save(null)}
            loading={busy === 'reset'}
            disabled={!saved || (!!busy && busy !== 'reset')}
          >
            {busy !== 'reset' && <RotateCcw size={14} />} Standartga qaytarish
          </Button>
          <Button
            onClick={() => void save(color)}
            loading={busy === 'save'}
            disabled={!hexValid || color === saved || (!!busy && busy !== 'save')}
          >
            {busy === 'save' ? 'SaqlanmoqdaвЂ¦' : 'Saqlash'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// Saturation/Value kvadrati: gorizontal oq в†’ tus, vertikal shaffof в†’ qora.
// в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function SvSquare({ hsv, onChange }: { hsv: Hsv; onChange: (next: Hsv) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const hueHex = rgbToHex(hsvToRgb({ h: hsv.h, s: 1, v: 1 }));

  const update = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    onChange({ h: hsv.h, s: clamp01((e.clientX - r.left) / r.width), v: clamp01(1 - (e.clientY - r.top) / r.height) });
  };

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.02;
    const map: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step],
    };
    const d = map[e.key];
    if (!d) return;
    e.preventDefault();
    onChange({ h: hsv.h, s: clamp01(hsv.s + d[0]), v: clamp01(hsv.v + d[1]) });
  };

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="To'yinganlik va yorqinlik"
      aria-valuetext={`To'yinganlik ${Math.round(hsv.s * 100)}%, yorqinlik ${Math.round(hsv.v * 100)}%`}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); update(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) update(e); }}
      onKeyDown={onKey}
      className="relative h-44 w-full cursor-crosshair select-none rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/50"
      style={{
        touchAction: 'none',
        background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hueHex})`,
      }}
    >
      <span
        className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.3),0_2px_6px_rgba(0,0,0,0.35)]"
        style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: rgbToHex(hsvToRgb(hsv)) }}
      />
    </div>
  );
}

// в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// Tus (hue) slayderi вЂ” kamalak gradienti.
// в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
function HueSlider({ hue, onChange }: { hue: number; onChange: (h: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);

  const update = (e: React.PointerEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    onChange(Math.min(359.9, clamp01((e.clientX - r.left) / r.width) * 360));
  };

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 15 : 2;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); onChange(Math.max(0, hue - step)); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); onChange(Math.min(359.9, hue + step)); }
  };

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label="Tus"
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={Math.round(hue)}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); update(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) update(e); }}
      onKeyDown={onKey}
      className="relative mt-3 h-4 w-full cursor-pointer select-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/50"
      style={{
        touchAction: 'none',
        background: 'linear-gradient(to right, #f00 0%, #ff0 16.66%, #0f0 33.33%, #0ff 50%, #00f 66.66%, #f0f 83.33%, #f00 100%)',
      }}
    >
      <span
        className="pointer-events-none absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,0.25),0_2px_6px_rgba(0,0,0,0.3)]"
        style={{ left: `${(hue / 360) * 100}%`, background: rgbToHex(hsvToRgb({ h: hue, s: 1, v: 1 })) }}
      />
    </div>
  );
}

// в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
// Mini telefon: mobil "Kursni tanlang" sahifasi (course_selection_screen.dart) вЂ”
// oq bubble "вЂ№ Tillar" tugmasi til rangida, kurs kartalari och tus в†’ rang gradientida.
// в”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђв”Ђ
const MINI_ZOOM = 0.6;

function ThemePhonePreview({ lang, courses, color }: { lang: Language; courses: Course[]; color: string }) {
  const [from, to] = themeGradient(color, lang.name);
  const sample = courses.slice(0, 2);
  const cards = sample.length > 0
    ? sample.map((c) => ({ id: c.id, name: c.name, goal: c.goal, flag: c.flagEmoji || lang.flagEmoji, lessons: c.lessonCount ?? 0 }))
    : [
      { id: -1, name: `${lang.name} вЂ” boshlang'ich`, goal: "Noldan boshlab asosiy grammatika va so'zlar", flag: lang.flagEmoji, lessons: 24 },
      { id: -2, name: `${lang.name} вЂ” o'rta daraja`, goal: 'Erkin muloqot va tinglab tushunish', flag: lang.flagEmoji, lessons: 18 },
    ];

  return (
    <div className="relative mx-auto" style={{ width: PHONE_W * MINI_ZOOM, height: PHONE_H * MINI_ZOOM }}>
      <div className="absolute left-0 top-0" style={{ transform: `scale(${MINI_ZOOM})`, transformOrigin: 'top left' }}>
        <PhoneFrame>
          <div className="absolute inset-0 flex flex-col pt-11">
            <div className="px-4 pb-1 pt-2.5">
              <span className="inline-flex items-center gap-0.5 rounded-full bg-white py-[7px] pl-2 pr-4 shadow-[0_3px_12px_rgba(0,0,0,0.12)]">
                <ChevronLeft size={26} strokeWidth={2.75} style={{ color }} />
                <span className="text-[16px] font-bold tracking-[-0.2px]" style={{ color }}>Tillar</span>
              </span>
            </div>
            <div className="flex-1 overflow-hidden px-[18px] pt-3">
              {cards.map((c) => (
                <div
                  key={c.id}
                  className="mb-3.5 overflow-hidden rounded-[20px] bg-white"
                  style={{ boxShadow: '0 1px 0 rgba(31,122,85,0.04), 0 8px 24px -12px rgba(31,122,85,0.18)' }}
                >
                  <div
                    className="flex aspect-video w-full items-center justify-center"
                    style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
                  >
                    <Flag emoji={c.flag || 'рџЋ“'} height={44} />
                  </div>
                  <div className="px-4 pb-3.5 pt-3">
                    <p className="line-clamp-2 text-[16.5px] font-extrabold leading-snug text-[#0F2A20]">{c.name}</p>
                    {c.goal && <p className="mt-1 line-clamp-2 text-[12.5px] leading-[1.35] text-[#6E827A]">{c.goal}</p>}
                    <div className="mt-3 flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[#6E827A]">
                        {c.lessons > 0 ? `${c.lessons} ta dars` : ''}
                      </span>
                      <span className="flex h-9 items-center gap-2 rounded-full bg-white py-1 pl-[15px] pr-1 shadow-[0_2px_9px_rgba(0,0,0,0.10)]">
                        <span className="text-[13px] font-bold" style={{ color: to }}>Kursga o'tish</span>
                        <span className="flex h-7 w-7 items-center justify-center rounded-full" style={{ background: to }}>
                          <ArrowRight size={15} className="text-white" />
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </PhoneFrame>
      </div>
    </div>
  );
}
