import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, Menu, UserRound, X } from 'lucide-react';
import { TelegramLinkControl } from '../auth/TelegramLinkControl';
import type { LandingContent } from '../../data/landing';
import { displayName, type AuthUser } from '../../lib/auth';
import { Container } from '../ui/Container';
import { Button } from '../ui/Button';

export function Navbar({
  navbar,
  user,
  onLogin,
  onRegister,
  onLogout,
}: {
  navbar: LandingContent['navbar'];
  user: AuthUser | null;
  onLogin: () => void;
  /** "Ro'yxatdan o'tish" tugmasi — ro'yxatdan o'tish oynasini ochadi. */
  onRegister: () => void;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement | null>(null);
  const { logo, links, ctaLabel, menuLabel } = navbar;

  // Profil menyusi tashqarida bosilganda yoki Escape bilan yopiladi.
  useEffect(() => {
    if (!accountOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [accountOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-gray-100 bg-white/90 backdrop-blur">
      <Container className="flex h-16 items-center justify-between">
        <a href="#top" className="text-xl font-extrabold tracking-tight text-primary">
          {logo}
        </a>

        <nav className="hidden items-center gap-6 md:flex lg:gap-8">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="text-sm font-medium text-gray-600 hover:text-primary">
              {l.label}
            </a>
          ))}
          {user ? (
            <div className="flex items-center gap-2">
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((v) => !v)}
                  aria-expanded={accountOpen}
                  aria-haspopup="true"
                  className="inline-flex max-w-48 items-center gap-2 rounded-xl bg-primary-light px-3 py-2 text-sm font-semibold text-primary"
                  title={user.email}
                >
                  <UserRound className="h-4 w-4 shrink-0" />
                  <span className="truncate">{displayName(user)}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition ${accountOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {accountOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-gray-100 bg-white p-4 shadow-xl">
                    <p className="truncate font-semibold text-gray-900">{displayName(user)}</p>
                    {(user.email || user.phone) && (
                      <p className="truncate text-xs text-gray-500">{user.email || user.phone}</p>
                    )}
                    <div className="mt-3 border-t border-gray-100 pt-3">
                      <TelegramLinkControl token={user.token} onSessionExpired={onLogout} />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onLogout();
                      }}
                      className="mt-3 inline-flex w-full items-center gap-2 border-t border-gray-100 pt-3 text-sm font-medium text-gray-600 hover:text-gray-900"
                    >
                      <LogOut className="h-4 w-4" /> Chiqish
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="rounded-xl p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-800"
                aria-label="Chiqish"
                title="Chiqish"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <Button variant="outline" className="px-5 py-2.5" onClick={onLogin} attention>
              Kirish
            </Button>
          )}
          {/* Kirgan foydalanuvchiga ro'yxatdan o'tish tugmasi kerak emas. */}
          {!user && (
            <Button attention onClick={onRegister}>
              {ctaLabel}
            </Button>
          )}
        </nav>

        <button
          className="text-gray-700 md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={menuLabel}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </Container>

      {open && (
        <div className="border-t border-gray-100 bg-white md:hidden">
          <Container className="flex flex-col gap-4 py-4">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="text-sm font-medium text-gray-700"
              >
                {l.label}
              </a>
            ))}
            {user ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-primary-light px-4 py-3">
                <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-primary">
                  <UserRound className="h-4 w-4 shrink-0" />
                  <span className="truncate">{displayName(user)}</span>
                </span>
                <button
                  type="button"
                  className="shrink-0 text-sm font-semibold text-gray-600"
                  onClick={() => {
                    setOpen(false);
                    onLogout();
                  }}
                >
                  Chiqish
                </button>
              </div>
            ) : null}
            {user && (
              <div className="rounded-xl border border-gray-100 px-4 py-3">
                <TelegramLinkControl token={user.token} onSessionExpired={onLogout} />
              </div>
            )}
            {!user && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setOpen(false);
                  onLogin();
                }}
              >
                Kirish
              </Button>
            )}
            {!user && (
              <Button
                className="w-full"
                onClick={() => {
                  setOpen(false);
                  onRegister();
                }}
              >
                {ctaLabel}
              </Button>
            )}
          </Container>
        </div>
      )}
    </header>
  );
}
