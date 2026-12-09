import { useEffect, useState, type ReactNode } from 'react';
import { AlertCircle, RefreshCw, X } from 'lucide-react';
import { APP_STORE_URL, PLAY_STORE_URL, detectPlatform } from '../../lib/appLinks';
import {
  AppleIcon,
  GooglePlayIcon,
  StoreBadgeLabel,
  storeBadge,
} from '../../components/app/StoreBadges';
import { openExternal } from '../telegram';

/**
 * Pastdan chiqadigan oyna (bottom sheet). Fon bosilganda, Escape yoki "X" bilan yopiladi;
 * Telegram ichida "Orqaga" tugmasi ham yopadi (TgApp boshqaradi).
 */
export function Sheet({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onMouseDown={(event) => {
        if (event.currentTarget === event.target) onClose();
      }}
    >
      <div className="tg-card tg-sheet tg-safe-bottom relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Yopish"
          className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm"
        >
          <X className="h-5 w-5" />
        </button>
        {children}
      </div>
    </div>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-8 w-8 animate-spin rounded-full border-4 border-primary/25 border-t-primary ${className}`}
    />
  );
}

/** Ro'yxat yuklanayotganda skelet kartalar. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Yuklanmoqda">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="tg-card flex items-center gap-3 rounded-2xl p-3">
          <div className="tg-skeleton h-16 w-16 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <div className="tg-skeleton h-4 w-3/4 rounded" />
            <div className="tg-skeleton h-3 w-1/2 rounded" />
            <div className="tg-skeleton h-4 w-1/3 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorState({
  message = "Ma'lumotlarni yuklab bo'lmadi. Internet aloqasini tekshirib, qayta urinib ko'ring.",
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="tg-card flex flex-col items-center gap-3 rounded-2xl p-6 text-center">
      <AlertCircle className="h-10 w-10 text-red-500" />
      <p className="tg-text text-sm leading-6">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white"
      >
        <RefreshCw className="h-4 w-4" /> Qayta urinish
      </button>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="tg-card flex flex-col items-center gap-2 rounded-2xl p-6 text-center">
      <div className="tg-accent-soft tg-accent flex h-14 w-14 items-center justify-center rounded-full">
        {icon}
      </div>
      <p className="tg-text mt-1 font-semibold">{title}</p>
      {text && <p className="tg-hint text-sm leading-6">{text}</p>}
      {action && <div className="mt-2 w-full">{action}</div>}
    </div>
  );
}

/**
 * Google Play / App Store tugmalari (landing'dagi belgilar bilan bir xil ko'rinish).
 * Telegram ichida havola `openLink` orqali tizim brauzerida/do'konda ochiladi.
 */
export function StoreButtons() {
  const [appStoreSoon, setAppStoreSoon] = useState(false);
  const platform = detectPlatform();
  const showPlay = platform !== 'ios';
  const showAppStore = platform !== 'android';

  return (
    <div>
      <div className="grid gap-2.5">
        {showPlay && (
          <button
            type="button"
            className={`${storeBadge} min-h-12`}
            onClick={() => openExternal(PLAY_STORE_URL)}
          >
            <GooglePlayIcon className="h-7 w-7 shrink-0" />
            <StoreBadgeLabel caption="Yuklab oling" name="Google Play" />
          </button>
        )}
        {showAppStore && (
          <button
            type="button"
            className={`${storeBadge} min-h-12`}
            onClick={() => (APP_STORE_URL ? openExternal(APP_STORE_URL) : setAppStoreSoon(true))}
          >
            <AppleIcon className="h-7 w-7 shrink-0" />
            <StoreBadgeLabel caption="Yuklab oling" name="App Store" />
          </button>
        )}
      </div>
      {appStoreSoon && (
        <p
          role="status"
          className="mt-2.5 rounded-xl bg-amber-50 px-4 py-2.5 text-center text-sm font-medium text-amber-800"
        >
          Ilova tez kunda App Store'da chiqadi.
        </p>
      )}
    </div>
  );
}

/** Asosiy (yashil) tugma — 48px balandlik, butun kenglik. */
export function PrimaryButton({
  children,
  onClick,
  disabled = false,
  type = 'button',
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[15px] font-semibold text-white shadow-sm transition active:bg-primary-dark disabled:opacity-60"
    >
      {children}
    </button>
  );
}

/** Ikkinchi darajali tugma — chegarali. */
export function SecondaryButton({
  children,
  onClick,
}: {
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tg-accent inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-primary/40 px-5 text-[15px] font-semibold transition active:bg-primary/10"
    >
      {children}
    </button>
  );
}
