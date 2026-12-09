import { useState, type FormEvent } from 'react';
import { ExternalLink, Send } from 'lucide-react';
import { Button } from '../ui/Button';
import {
  apiErrorMessage,
  registerWithTelegram,
  toE164UzPhone,
  verifyTelegramCode,
  type AuthUser,
} from '../../lib/auth';
import { formatUzPhone, isCompleteUzPhone } from '../../lib/phone';

type Step = 'phone' | 'code' | 'names';

const CODE_LENGTH = 5;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const TELEGRAM_SHARE_HINT =
  "Botda «Raqamni ulashish» tugmasini bosing. Raqam Telegram akkauntingizdagi raqam bilan bir xil bo'lishi kerak.";

/**
 * Telegram bot orqali kirish / ro'yxatdan o'tish:
 * telefon (ro'yxatdan o'tishda ism-familiya ham) → bot havolasi → botdan kelgan 5 xonali kod.
 * Raqam hali ro'yxatdan o'tmagan bo'lsa: ro'yxatdan o'tish oynasida darhol hisob ochiladi,
 * kirish oynasida esa ism-familiya so'raladi.
 *
 * `context='miniapp'` — foydalanuvchi allaqachon bot ichida, havola ochilmaydi, kod shu chatga keladi.
 */
export function TelegramAuthForm({
  mode,
  context = 'web',
  deeplink,
  inputClass,
  initialFirstName = '',
  initialLastName = '',
  onAuthenticated,
}: {
  mode: 'login' | 'register';
  context?: 'web' | 'miniapp';
  deeplink: string;
  inputClass: string;
  initialFirstName?: string;
  initialLastName?: string;
  /** `existed=true` — ro'yxatdan o'tishda raqam bilan hisob allaqachon bor ekan. */
  onAuthenticated: (user: AuthUser, existed?: boolean) => void;
}) {
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('+998 ');
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [registrationToken, setRegistrationToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>, fallback: string) {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(apiErrorMessage(err, fallback));
    } finally {
      setLoading(false);
    }
  }

  function openBot() {
    if (context === 'web') window.open(deeplink, '_blank', 'noopener,noreferrer');
  }

  function handlePhoneSubmit(event: FormEvent) {
    event.preventDefault();
    if (mode === 'register' && (!firstName.trim() || !lastName.trim())) {
      setError('Ism va familiyangizni kiriting');
      return;
    }
    if (!isCompleteUzPhone(phone)) {
      setError("Telefon raqamini to'liq kiriting");
      return;
    }
    setError(null);
    // Yangi oyna faqat bosish ichida sinxron ochilsa bloklanmaydi.
    openBot();
    setCode('');
    setStep('code');
  }

  function handleCodeSubmit(event: FormEvent) {
    event.preventDefault();
    if (code.length !== CODE_LENGTH) {
      setError(`${CODE_LENGTH} xonali kodni kiriting`);
      return;
    }
    void run(async () => {
      try {
        const result = await verifyTelegramCode(toE164UzPhone(phone), code);
        if (result.registered) {
          onAuthenticated(result.user, mode === 'register');
          return;
        }
        if (mode === 'register') {
          const user = await registerWithTelegram({
            registrationToken: result.registrationToken,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
          });
          onAuthenticated(user);
          return;
        }
        setRegistrationToken(result.registrationToken);
        if (!firstName.trim() && result.firstName) setFirstName(result.firstName);
        if (!lastName.trim() && result.lastName) setLastName(result.lastName);
        setStep('names');
      } catch (err) {
        setCode('');
        throw err;
      }
    }, "Kod noto'g'ri. Qayta kiriting");
  }

  function handleNamesSubmit(event: FormEvent) {
    event.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setError('Ism va familiyangizni kiriting');
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail && !EMAIL_RE.test(normalizedEmail)) {
      setError("Email manzilini to'g'ri kiriting");
      return;
    }
    void run(async () => {
      const user = await registerWithTelegram({
        registrationToken,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: normalizedEmail || undefined,
      });
      onAuthenticated(user);
    }, "Ro'yxatdan o'tib bo'lmadi. Qayta urinib ko'ring.");
  }

  const nameFields = (autoFocus: boolean) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <label className="space-y-1.5">
        <span className="text-sm font-semibold text-gray-700">Ism</span>
        <input
          autoFocus={autoFocus}
          autoComplete="given-name"
          className={inputClass}
          value={firstName}
          maxLength={100}
          disabled={loading}
          onChange={(event) => setFirstName(event.target.value)}
        />
      </label>
      <label className="space-y-1.5">
        <span className="text-sm font-semibold text-gray-700">Familiya</span>
        <input
          autoComplete="family-name"
          className={inputClass}
          value={lastName}
          maxLength={100}
          disabled={loading}
          onChange={(event) => setLastName(event.target.value)}
        />
      </label>
    </div>
  );

  return (
    <div>
      {step === 'phone' && (
        <form onSubmit={handlePhoneSubmit} className="flex flex-col gap-4" noValidate>
          {mode === 'register' && nameFields(true)}
          <label className="space-y-1.5">
            <span className="text-sm font-semibold text-gray-700">Telefon raqam</span>
            <input
              autoFocus={mode === 'login'}
              inputMode="tel"
              autoComplete="tel"
              className={inputClass}
              value={phone}
              disabled={loading}
              onChange={(event) => {
                setPhone(formatUzPhone(event.target.value));
                setError(null);
              }}
              placeholder="+998 90 123 45 67"
            />
            <span className="block text-xs leading-5 text-gray-500">{TELEGRAM_SHARE_HINT}</span>
          </label>
          <Button type="submit" disabled={loading}>
            <Send className="h-4 w-4" /> Telegram'dan kod olish
          </Button>
        </form>
      )}

      {step === 'code' && (
        <form onSubmit={handleCodeSubmit} className="flex flex-col gap-4" noValidate>
          <div className="rounded-2xl bg-primary/5 px-4 py-3 text-sm leading-6 text-gray-700 ring-1 ring-primary/15">
            <p>
              {context === 'web'
                ? 'OAZIS boti yangi oynada ochildi. '
                : "Mini ilovani yig'ib, OAZIS bot chatiga o'ting. "}
              {TELEGRAM_SHARE_HINT}
            </p>
            <p className="mt-1.5">
              Bot <span className="font-semibold text-gray-900">{phone}</span> raqami uchun{' '}
              {CODE_LENGTH} xonali kod yuboradi (5 daqiqa amal qiladi).
            </p>
            {context === 'web' && (
              <a
                href={deeplink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 font-semibold text-primary hover:underline"
              >
                Botni ochish <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          <input
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Botdan kelgan kod"
            className={`${inputClass} text-center text-2xl font-bold tracking-[0.6em]`}
            value={code}
            maxLength={CODE_LENGTH}
            disabled={loading}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH));
              setError(null);
            }}
            placeholder={'•'.repeat(CODE_LENGTH)}
          />
          <Button type="submit" disabled={loading || code.length !== CODE_LENGTH}>
            {loading ? 'Tekshirilmoqda...' : 'Tasdiqlash'}
          </Button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setStep('phone');
              setError(null);
            }}
            className="self-center text-sm font-medium text-primary hover:underline disabled:text-gray-400"
          >
            Raqamni o'zgartirish
          </button>
        </form>
      )}

      {step === 'names' && (
        <form onSubmit={handleNamesSubmit} className="flex flex-col gap-4" noValidate>
          <p className="rounded-2xl bg-primary/5 px-4 py-3 text-sm leading-6 text-gray-700 ring-1 ring-primary/15">
            Raqamingiz tasdiqlandi. Bu raqam bilan hali hisob yo'q — ro'yxatdan o'tishni yakunlang.
          </p>
          {nameFields(true)}
          <label className="space-y-1.5">
            <span className="text-sm font-semibold text-gray-700">
              Email <span className="font-normal text-gray-400">(ixtiyoriy)</span>
            </span>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              className={inputClass}
              value={email}
              disabled={loading}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="email@example.com"
            />
          </label>
          <Button type="submit" disabled={loading}>
            {loading ? 'Yuklanmoqda...' : "Ro'yxatdan o'tish"}
          </Button>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
