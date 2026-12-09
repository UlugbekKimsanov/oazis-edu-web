import { useCallback, useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import {
  SessionExpiredError,
  apiErrorMessage,
  getTelegramLinkStatus,
  unlinkTelegram,
} from '../../lib/auth';

/**
 * Kirgan foydalanuvchi uchun "Telegram ulash" boshqaruvi (Navbar'dagi profil menyusida).
 * Holat `GET /telegram/link` dan olinadi; ulash — bot havolasi yangi oynada ochiladi,
 * uzish — `DELETE /telegram/link` (tasdiq bilan). Sahifaga qaytilganda holat yangilanadi.
 */
export function TelegramLinkControl({
  token,
  onSessionExpired,
}: {
  token: string;
  onSessionExpired: () => void;
}) {
  const [linked, setLinked] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);

  const handleError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof SessionExpiredError) {
        onSessionExpired();
        return;
      }
      setError(apiErrorMessage(err, fallback));
    },
    [onSessionExpired],
  );

  const refresh = useCallback(() => {
    return getTelegramLinkStatus(token)
      .then((status) => {
        setLinked(status.linked);
        if (status.linked) setWaiting(false);
      })
      .catch((err: unknown) => handleError(err, "Telegram holatini olib bo'lmadi"));
  }, [token, handleError]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Botdan qaytganda (oyna fokusga qaytsa) ulanganini tekshiramiz.
  useEffect(() => {
    if (!waiting) return;
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [waiting, refresh]);

  function handleLink() {
    if (busy) return;
    // Popup bloklanmasligi uchun oyna bosish paytida ochiladi, havola keyin beriladi.
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    setBusy(true);
    setError(null);
    getTelegramLinkStatus(token)
      .then((status) => {
        if (status.linked) {
          tab?.close();
          setLinked(true);
          return;
        }
        if (!status.deeplink) throw new Error("Ulash havolasi olinmadi");
        if (tab) tab.location.href = status.deeplink;
        else window.location.href = status.deeplink;
        setWaiting(true);
      })
      .catch((err: unknown) => {
        tab?.close();
        handleError(err, "Telegram'ni ulab bo'lmadi. Qayta urinib ko'ring.");
      })
      .finally(() => setBusy(false));
  }

  function handleUnlink() {
    if (busy) return;
    if (!window.confirm("Telegram akkauntini hisobingizdan uzasizmi?")) return;
    setBusy(true);
    setError(null);
    unlinkTelegram(token)
      .then(() => setLinked(false))
      .catch((err: unknown) => handleError(err, "Telegram'ni uzib bo'lmadi. Qayta urinib ko'ring."))
      .finally(() => setBusy(false));
  }

  return (
    <div className="text-sm">
      {linked === null && !error && <p className="text-gray-400">Telegram holati tekshirilmoqda...</p>}
      {linked === true && (
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium text-gray-700">Telegram ulangan ✅</span>
          <button
            type="button"
            onClick={handleUnlink}
            disabled={busy}
            className="font-semibold text-red-600 hover:underline disabled:opacity-60"
          >
            Uzish
          </button>
        </div>
      )}
      {linked === false && (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={handleLink}
            disabled={busy}
            className="inline-flex items-center gap-2 font-semibold text-primary hover:underline disabled:opacity-60"
          >
            <Send className="h-4 w-4" /> Telegram ulash
          </button>
          {waiting && (
            <p className="text-xs leading-5 text-gray-500">
              Botda «Start» tugmasini bosing, so'ng shu sahifaga qayting.{' '}
              <button
                type="button"
                onClick={() => void refresh()}
                className="font-semibold text-primary hover:underline"
              >
                Tekshirish
              </button>
            </p>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
