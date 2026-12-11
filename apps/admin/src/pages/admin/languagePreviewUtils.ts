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
