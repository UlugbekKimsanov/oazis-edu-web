import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Phone, UserRound } from 'lucide-react';
import { apiErrorMessage, registerWithTelegram, type AuthUser } from '../../lib/auth';
import { telegramWebAppAuth } from '../api';
import { canRequestContact, haptic, initData, requestContact } from '../telegram';
import { PrimaryButton, Sheet, Spinner } from './ui';

type Step = 'share' | 'waiting' | 'names';

const POLL_INTERVAL_MS = 1500;
const POLL_ATTEMPTS = 10; // ~15 soniya

const inputClass =
  'tg-text tg-border w-full rounded-xl border bg-transparent px-4 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60';

/**
 * Mini App ichida kirish / ro'yxatdan o'tish (Telegram akkaunti hali OAZIS hisobiga bog'lanmagan):
 *  - raqam botga allaqachon ulashilgan (`registrationToken` bor) → faqat ism-familiya;
 *  - aks holda «Raqamni ulashish» (`requestContact`) → backend raqamni qabul qilguncha
 *    `/auth/telegram-webapp` qayta so'raladi → kirish yoki ism-familiya formasi.
 * `requestContact` bo'lmasa yoki ishlamasa — "telefon + botdan kelgan kod" (AuthModal, faqat Telegram).
 * Mini App'da email orqali kirish yo'q.
 */
export function TgAuthSheet({
  reason,
  registrationToken: initialToken,
  phone: initialPhone,
  initialFirstName,
  initialLastName,
  onAuthenticated,
  onRegistrationToken,
  onUsePhoneCode,
  onClose,
}: {
  reason?: string;
  registrationToken?: string;
  phone?: string;
  initialFirstName: string;
  initialLastName: string;
  onAuthenticated: (user: AuthUser) => void;
  /** Ulashishdan keyin olingan token — sheet qayta ochilsa ham saqlanib qolsin. */
  onRegistrationToken: (token: string, phone?: string) => void;
  onUsePhoneCode: () => void;
  onClose: () => void;
}) {
  const [token, setToken] = useState(initialToken ?? '');
  const [phone, setPhone] = useState(initialPhone ?? '');
  const [step, setStep] = useState<Step>(initialToken ? 'names' : 'share');
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pollKey, setPollKey] = useState(0);

  // Raqam ulashilgach backend uni qabul qilguncha kutamiz.
  useEffect(() => {
    if (step !== 'waiting') return;
    let active = true;
    let attempt = 0;
    let timer: number | undefined;
    const poll = async () => {
      attempt += 1;
      try {
        const res = await telegramWebAppAuth(initData);
        if (!active) return;
        if (res.user) {
          haptic('success');
          onAuthenticated(res.user);
          return;
        }
        if (res.registrationToken) {
          haptic('success');
          setToken(res.registrationToken);
          setPhone(res.phone ?? '');
          onRegistrationToken(res.registrationToken, res.phone);
          setStep('names');
          return;
        }
      } catch {
        // vaqtinchalik xato — keyingi urinish
      }
      if (!active) return;
      if (attempt >= POLL_ATTEMPTS) {
        haptic('warning');
        setError(
          "Raqamingiz hali qabul qilinmadi. Bir oz kutib «Qayta tekshirish»ni bosing yoki raqamni qayta ulashing.",
        );
        setStep('share');
        return;
      }
      timer = window.setTimeout(() => void poll(), POLL_INTERVAL_MS);
    };
    timer = window.setTimeout(() => void poll(), POLL_INTERVAL_MS);
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
    // onAuthenticated/onRegistrationToken o'zgarsa so'rovni qayta boshlash shart emas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, pollKey]);

  function handleShare() {
    if (!canRequestContact()) {
      onUsePhoneCode();
      return;
    }
    haptic('light');
    setError(null);
    requestContact((shared) => {
      if (shared) {
        setStep('waiting');
        setPollKey((k) => k + 1);
      } else {
        haptic('warning');
        setError("Raqam ulashilmadi. Kirish uchun «Raqamni ulashish»ni bosib, ruxsat bering.");
      }
    });
  }

  function recheck() {
    setError(null);
    setStep('waiting');
    setPollKey((k) => k + 1);
  }

  function handleRegister(event: FormEvent) {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setError('Ism va familiyangizni kiriting');
      return;
    }
    if (loading) return;
    setLoading(true);
    setError(null);
    registerWithTelegram({
      registrationToken: token,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
    })
      .then(onAuthenticated)
      .catch((err: unknown) => {
        haptic('error');
        setError(apiErrorMessage(err, "Ro'yxatdan o'tib bo'lmadi. Qayta urinib ko'ring."));
      })
      .finally(() => setLoading(false));
  }

  const secondaryLinks =
    step === 'share' ? (
      <div className="mt-4 flex justify-center">
        <button
          type="button"
          onClick={onUsePhoneCode}
          className="tg-hint min-h-11 px-3 text-sm font-medium"
        >
          Telefon raqam va kod orqali
        </button>
      </div>
    ) : null;

  return (
    <Sheet label="Kirish" onClose={onClose}>
      <div className="px-5 pb-6 pt-6">
        <div className="tg-accent-soft tg-accent flex h-14 w-14 items-center justify-center rounded-full">
          {step === 'names' ? <UserRound className="h-7 w-7" /> : <Phone className="h-7 w-7" />}
        </div>

        {step === 'names' ? (
          <>
            <h2 className="tg-text mt-4 pr-10 text-xl font-bold">Ro'yxatdan o'tish</h2>
            <p className="tg-hint mt-1.5 text-sm leading-6">
              Raqamingiz{phone ? <> (<span className="tg-text font-semibold">{phone}</span>)</> : null}{' '}
              tasdiqlandi. Ism va familiyangizni kiriting — hisobingiz darhol ochiladi.
            </p>
            <form onSubmit={handleRegister} className="mt-5 flex flex-col gap-3" noValidate>
              <label className="space-y-1.5">
                <span className="tg-text text-sm font-semibold">Ism</span>
                <input
                  autoComplete="given-name"
                  className={inputClass}
                  value={firstName}
                  maxLength={100}
                  disabled={loading}
                  onChange={(event) => setFirstName(event.target.value)}
                />
              </label>
              <label className="space-y-1.5">
                <span className="tg-text text-sm font-semibold">Familiya</span>
                <input
                  autoComplete="family-name"
                  className={inputClass}
                  value={lastName}
                  maxLength={100}
                  disabled={loading}
                  onChange={(event) => setLastName(event.target.value)}
                />
              </label>
              <div className="mt-2">
                <PrimaryButton type="submit" disabled={loading}>
                  {loading ? 'Yuklanmoqda...' : "Ro'yxatdan o'tish"}
                </PrimaryButton>
              </div>
            </form>
          </>
        ) : (
          <>
            <h2 className="tg-text mt-4 pr-10 text-xl font-bold">Hisobingizga kiring</h2>
            <p className="tg-hint mt-1.5 text-sm leading-6">
              {reason ? `${reason} ` : ''}
              Telefon raqamingizni botga ulashing — hisobingiz topilsa darhol kirasiz, bo'lmasa
              bir qadamda ro'yxatdan o'tasiz.
            </p>
            <div className="mt-5">
              {step === 'waiting' ? (
                <div
                  role="status"
                  className="tg-accent-soft flex items-center gap-3 rounded-2xl px-4 py-3"
                >
                  <Spinner className="h-6 w-6 shrink-0 border-[3px]" />
                  <span className="tg-text text-sm">Raqamingiz tekshirilmoqda...</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <PrimaryButton onClick={handleShare}>📱 Raqamni ulashish</PrimaryButton>
                  {error && (
                    <button
                      type="button"
                      onClick={recheck}
                      className="tg-accent min-h-11 w-full text-sm font-semibold"
                    >
                      Qayta tekshirish
                    </button>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {error && (
          <p role="alert" className="mt-4 flex items-start gap-2 text-sm leading-6 text-red-500">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </p>
        )}

        {secondaryLinks}
      </div>
    </Sheet>
  );
}
