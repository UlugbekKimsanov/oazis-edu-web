// ─────────────────────────────────────────────────────────────
// Tillar sahifasi va "Tillar sahifasi foni" kartasi uchun umumiy
// (komponent bo'lmagan) yordamchilar — languagePreview.tsx bilan birga ishlatiladi.
// ─────────────────────────────────────────────────────────────

export const PHONE_W = 390;
export const PHONE_H = 844;

export function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

/**
 * Telefon (390×844) modalga scroll'siz sig'adigan masshtab.
 * `chromePx` — modal (max-h 90vh) ichida telefondan boshqa narsalar egallaydigan balandlik.
 */
export function fitPhoneZoom(chromePx: number, min = 0.4, max = 1): number {
  if (typeof window === 'undefined') return 0.75;
  const avail = window.innerHeight * 0.9 - chromePx;
  const z = Math.floor((avail / PHONE_H) * 100) / 100;
  return Math.min(max, Math.max(min, z));
}

// ─────────────────────────────────────────────────────────────
// Til rangi — mobil ilovadagi LanguageUtils.gradientColors() nusxasi
// (lib/core/utils/language_utils.dart). Tartib muhim: aniqroq kalit so'zlar oldin.
// Mobilda ro'yxat o'zgarsa — bu yer ham yangilansin.
// ─────────────────────────────────────────────────────────────
export const LANG_GRADIENTS: [string, string, string[]][] = [
  ['#64B5F6', '#1E88E5', ['american english', 'us english', 'amerikancha ingliz']],
  ['#4FC3F7', '#1565C0', ['english', 'ingliz', 'british', 'britaniya']],
  ['#EF5350', '#6A0000', ['russian', 'ruscha', 'rus tili', 'russkiy', 'rus ']],
  ['#F2994A', '#6D4C41', ['german', 'deutsch', 'nemis', 'allemand']],
  ['#A770EF', '#4A148C', ['korean', 'koreys', 'hangul', 'hangugeo', 'кореец']],
  ['#388E3C', '#26A69A', ['turkmen', 'türkmen', 'turkmeni', 'turkmancha']],
  ['#E44D26', '#6D0000', ['turkish', 'türkçe', 'turkcha', 'türkiye', 'turk tili', 'turk']],
  ['#26A69A', '#00695C', ['arabic', 'arabcha', 'arab tili', 'arabiy', 'arab ']],
  ['#5C6BC0', '#1A237E', ['french', 'fransuz', 'français', 'francais']],
  ['#EF5350', '#7F0000', ['chinese', 'xitoy', 'mandarin', 'zhongwen', '中文', 'putonghua']],
  ['#66BB6A', '#1B5E20', ["o'zbek", 'uzbek', "o'zbekcha"]],
  ['#FF7043', '#BF360C', ['spanish', 'ispan', 'español', 'espanol', 'castellano']],
  ['#388E3C', '#B71C1C', ['italian', 'italyan', 'italiano']],
  ['#EF5350', '#AD1457', ['japanese', 'yapon', 'nihongo', '日本語']],
  ['#388E3C', '#1B5E20', ['portuguese', 'português', 'portugues', 'brasil', 'braziliya']],
  ['#FF7043', '#6D4C41', ['hindi', 'hindcha', 'hindiston', 'हिन्दी']],
  ['#388E3C', '#006064', ['persian', 'farsi', 'forscha', 'fors tili', 'فارسی', 'eron']],
  ['#26C6DA', '#006064', ['tajik', 'tojik']],
  ['#26A69A', '#004D40', ['kazakh', 'qozoq', 'қазақ', 'kazaxcha']],
  ['#EF5350', '#E65100', ["qirg'iz", 'kyrgyz', 'kirg', 'кыргыз']],
  ['#42A5F5', '#FDD835', ['ukrainian', 'ukrain', 'україн']],
  ['#EF5350', '#6A0000', ['polish', 'polyak', 'polski']],
  ['#1565C0', '#E53935', ['dutch', 'golland', 'niderland', 'nederlands']],
  ['#1565C0', '#E65100', ['swedish', 'shved', 'svenska', 'sverige']],
  ['#1565C0', '#B71C1C', ['norwegian', 'norveg', 'norsk', 'norge']],
  ['#EF5350', '#6A0000', ['danish', 'daniya', 'dansk', 'danmark']],
  ['#1565C0', '#0D47A1', ['finnish', 'fincha', 'suomi', 'finlyandiya']],
  ['#1565C0', '#0D47A1', ['greek', 'yunon', 'gretsiya', 'ελληνικά']],
  ['#1565C0', '#EF5350', ['thai', 'tailand', 'ภาษาไทย']],
  ['#EF5350', '#6A0000', ['vietnamese', 'vyetnam', 'vietnam', 'tiếng việt']],
  ['#EF5350', '#8D1C1C', ['indonesian', 'indoneziya', 'bahasa indonesia']],
  ['#1565C0', '#EF5350', ['malay', 'malayziya', 'bahasa melayu', 'malaysia']],
  ['#1565C0', '#0D47A1', ['hebrew', 'ibraniy', 'yevrey', 'עברית', 'isroil']],
  ['#26C6DA', '#1B5E20', ['azerbaijani', 'ozarbayjon', 'azeri', 'azerbaycan', 'azərbaycanca']],
  ['#EF5350', '#880E4F', ['georgian', 'gruzin', 'gruziya', 'ქართული']],
  ['#EF5350', '#1565C0', ['armenian', 'arman', 'armeniya', 'հայերեն']],
  ['#1565C0', '#E65100', ['romanian', 'ruminiya', 'română', 'roman tili']],
  ['#EF5350', '#388E3C', ['hungarian', 'vengr', 'vengriya', 'magyar']],
  ['#1565C0', '#EF5350', ['czech', 'chex', 'čeština', 'chexiya']],
  ['#388E3C', '#EF5350', ['bulgarian', 'bolgar', 'bolgariya', 'български']],
  ['#1565C0', '#EF5350', ['slovak', 'slovakiya', 'slovenčina']],
  ['#1565C0', '#EF5350', ['croatian', 'xorvat', 'xorvatiya', 'hrvatski']],
  ['#388E3C', '#EF5350', ['belarusian', 'belarus', 'беларускі']],
  ['#42A5F5', '#1B5E20', ['estonian', 'estoniya', 'eesti']],
  ['#6D1515', '#78909C', ['latvian', 'latviya', 'latviešu']],
  ['#388E3C', '#E65100', ['lithuanian', 'litva', 'lietuvių']],
  ['#EF5350', '#1565C0', ["mo'g'ul", 'mongolian', 'mongoliya', 'монгол']],
];

export function langGradient(name?: string): [string, string] {
  const n = (name ?? '').toLowerCase().trim();
  for (const [from, to, keywords] of LANG_GRADIENTS) {
    if (keywords.some((k) => n.includes(k))) return [from, to];
  }
  return ['#3DDC6A', '#1B8A5C'];
}

// ─────────────────────────────────────────────────────────────
// Til mavzu rangi (themeColor, "#RRGGBB") — rang tanlagich va preview uchun.
// ─────────────────────────────────────────────────────────────
export const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

/** Mobil ilovaning standart (yashil) rangi — BubbleBackButton va h.k. */
export const DEFAULT_ACCENT = '#2E9E6E';

export interface Rgb { r: number; g: number; b: number }
export interface Hsv { h: number; s: number; v: number } // h: 0–360, s/v: 0–1

export function normalizeHex(input: string): string | null {
  let s = input.trim();
  if (!s.startsWith('#')) s = '#' + s;
  if (/^#[0-9A-Fa-f]{3}$/.test(s)) s = '#' + s.slice(1).split('').map((c) => c + c).join('');
  return HEX_RE.test(s) ? s.toUpperCase() : null;
}

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const p = (x: number) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0');
  return ('#' + p(r) + p(g) + p(b)).toUpperCase();
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const c = v * s;
  const hh = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  const [r1, g1, b1] =
    hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x]
      : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
  const m = v - c;
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 };
}

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
  }
  return { h: (h + 360) % 360, s: max === 0 ? 0 : d / max, v: max };
}

/** Rangni oq bilan aralashtiradi (amount: 0 — o'zi, 1 — oq). */
export function tint(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex({ r: r + (255 - r) * amount, g: g + (255 - g) * amount, b: b + (255 - b) * amount });
}

/** Kurs kartasi gradienti: themeColor bo'lsa och tus → rangning o'zi, bo'lmasa til nomi bo'yicha. */
export function themeGradient(themeColor: string | null | undefined, langName?: string): [string, string] {
  if (themeColor && HEX_RE.test(themeColor)) return [tint(themeColor, 0.35), themeColor];
  return langGradient(langName);
}
