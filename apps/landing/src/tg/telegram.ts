/**
 * Telegram Mini App (WebApp) API'si uchun minimal tiplar va xavfsiz yordamchilar.
 * Skript (telegram-web-app.js) oddiy brauzerda ham `window.Telegram.WebApp`ni
 * yaratadi, lekin `initData` bo'sh bo'ladi — shu bo'yicha Telegram ichidamizmi aniqlanadi.
 */

export interface TelegramWebAppUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface TelegramBottomButton {
  setParams(params: {
    text?: string;
    color?: string;
    text_color?: string;
    is_active?: boolean;
    is_visible?: boolean;
  }): void;
  show(): void;
  hide(): void;
  showProgress(leaveActive?: boolean): void;
  hideProgress(): void;
  onClick(callback: () => void): void;
  offClick(callback: () => void): void;
}

interface TelegramBackButton {
  show(): void;
  hide(): void;
  onClick(callback: () => void): void;
  offClick(callback: () => void): void;
}

/** `contactRequested` hodisasi: foydalanuvchi raqamini ulashdimi. */
export interface ContactRequestedEvent {
  status: 'sent' | 'cancelled';
}

export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: { user?: TelegramWebAppUser; start_param?: string };
  version: string;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string | undefined>;
  ready(): void;
  expand(): void;
  isVersionAtLeast(version: string): boolean;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  setBottomBarColor?(color: string): void;
  disableVerticalSwipes?(): void;
  onEvent(event: 'contactRequested', callback: (event: ContactRequestedEvent) => void): void;
  onEvent(event: string, callback: () => void): void;
  offEvent(event: 'contactRequested', callback: (event: ContactRequestedEvent) => void): void;
  offEvent(event: string, callback: () => void): void;
  /** Bot API 6.9+: foydalanuvchidan telefon raqamini botga ulashishni so'raydi. */
  requestContact?(callback?: (shared: boolean) => void): void;
  BackButton: TelegramBackButton;
  MainButton: TelegramBottomButton;
  HapticFeedback?: {
    impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(type: 'error' | 'success' | 'warning'): void;
    selectionChanged(): void;
  };
  openLink(url: string, options?: { try_instant_view?: boolean }): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

export const webApp: TelegramWebApp | null =
  typeof window !== 'undefined' ? (window.Telegram?.WebApp ?? null) : null;

/** Imzolangan initData — backend shu bilan foydalanuvchini aniqlaydi. Brauzerda ''. */
export const initData: string = webApp?.initData ?? '';

/** Haqiqatan Telegram ichida ochilganmi. */
export const inTelegram = initData.length > 0;

/** Telegram mijoz versiyasi kerakli API'ni qo'llaydimi. */
export function supports(version: string): boolean {
  if (!inTelegram || !webApp) return false;
  try {
    return webApp.isVersionAtLeast(version);
  } catch {
    return false;
  }
}

/** Mini App ichidan raqamni botga ulashish (`requestContact`) mavjudmi. */
export function canRequestContact(): boolean {
  return supports('6.9') && typeof webApp?.requestContact === 'function';
}

/**
 * Raqamni ulashishni so'raydi. `onResult(true)` — ulashildi, `false` — rad etildi.
 * Ba'zi mijozlar natijani callback orqali, ba'zilari `contactRequested` hodisasi orqali
 * beradi — ikkalasi ham tinglanadi, natija bir marta qaytadi.
 */
export function requestContact(onResult: (shared: boolean) => void): void {
  const app = webApp;
  if (!app || !canRequestContact()) {
    onResult(false);
    return;
  }
  let done = false;
  const finish = (shared: boolean) => {
    if (done) return;
    done = true;
    try {
      app.offEvent('contactRequested', onEvent);
    } catch {
      // e'tiborsiz
    }
    onResult(shared);
  };
  const onEvent = (event: ContactRequestedEvent) => finish(event?.status === 'sent');
  try {
    app.onEvent('contactRequested', onEvent);
    app.requestContact?.((shared) => finish(Boolean(shared)));
  } catch {
    finish(false);
  }
}

/** Telegram profilidan (imzosiz, faqat forma to'ldirish uchun) ism/familiya. */
export function unsafeTelegramUser(): TelegramWebAppUser | null {
  return inTelegram ? (webApp?.initDataUnsafe?.user ?? null) : null;
}

export type Haptic = 'select' | 'light' | 'success' | 'error' | 'warning';

export function haptic(kind: Haptic): void {
  if (!supports('6.1')) return;
  const h = webApp?.HapticFeedback;
  if (!h) return;
  try {
    if (kind === 'select') h.selectionChanged();
    else if (kind === 'light') h.impactOccurred('light');
    else h.notificationOccurred(kind);
  } catch {
    // eski mijoz — e'tiborsiz
  }
}

/** Tashqi havola: Telegram'da tizim brauzerida, oddiy brauzerda yangi oynada ochiladi. */
export function openExternal(url: string): void {
  if (inTelegram && webApp) {
    try {
      webApp.openLink(url);
      return;
    } catch {
      // pastdagi usulga o'tamiz
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

const BRAND_BG_LIGHT = '#E8F5EE';

/**
 * Telegram oynasini tayyorlaydi: ready/expand, sarlavha va fon ranglari,
 * vertikal "swipe bilan yopish"ni o'chirish (pastki oynalar aylantirilganda yopilib ketmasin).
 */
export function initTelegram(): void {
  if (!inTelegram || !webApp) return;
  try {
    webApp.ready();
    webApp.expand();
    if (supports('7.7')) webApp.disableVerticalSwipes?.();
  } catch {
    // e'tiborsiz
  }
  applyTelegramColors();
}

export function applyTelegramColors(): void {
  if (!inTelegram || !webApp) return;
  const dark = webApp.colorScheme === 'dark';
  try {
    if (supports('6.9')) {
      webApp.setHeaderColor?.(dark ? 'bg_color' : BRAND_BG_LIGHT);
      webApp.setBackgroundColor?.(dark ? 'bg_color' : BRAND_BG_LIGHT);
    }
    if (supports('7.10')) webApp.setBottomBarColor?.(dark ? 'secondary_bg_color' : '#ffffff');
  } catch {
    // e'tiborsiz
  }
}
