import { GraduationCap, LogOut, Smartphone, UserRound } from 'lucide-react';
import type { ApiBook, ApiCourse } from '../../lib/api';
import { displayName, type AuthUser } from '../../lib/auth';
import type { MyLibrary } from '../api';
import { BookRow, CourseRow } from './Catalog';
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  PrimaryButton,
  SecondaryButton,
  StoreButtons,
} from './ui';

function AppCard() {
  return (
    <section className="tg-card space-y-3 rounded-2xl p-4">
      <div className="flex items-center gap-3">
        <span className="tg-accent-soft tg-accent flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
          <Smartphone className="h-5 w-5" />
        </span>
        <div>
          <p className="tg-text font-semibold">Ilovani yuklab olish</p>
          <p className="tg-hint text-xs">Darslar, mashqlar va testlar OAZIS ilovasida.</p>
        </div>
      </div>
      <StoreButtons />
    </section>
  );
}

export function MyCoursesTab({
  user,
  authReady,
  library,
  error,
  onRetry,
  onLogin,
  onRegister,
  onLogout,
  onBrowse,
  onOpenCourse,
  onOpenBook,
}: {
  user: AuthUser | null;
  authReady: boolean;
  library: MyLibrary | null;
  error: boolean;
  onRetry: () => void;
  onLogin: () => void;
  onRegister: () => void;
  onLogout: () => void;
  onBrowse: () => void;
  onOpenCourse: (course: ApiCourse) => void;
  onOpenBook: (book: ApiBook) => void;
}) {
  if (!authReady) return <ListSkeleton rows={3} />;

  if (!user) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={<UserRound className="h-7 w-7" />}
          title="Hisobingizga kiring"
          text="Sotib olgan kurslaringizni ko'rish uchun OAZIS hisobingizga kiring yoki ro'yxatdan o'ting."
          action={
            <div className="space-y-2.5">
              <PrimaryButton onClick={onLogin}>Kirish</PrimaryButton>
              <SecondaryButton onClick={onRegister}>Ro'yxatdan o'tish</SecondaryButton>
            </div>
          }
        />
        <AppCard />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="tg-card flex items-center gap-3 rounded-2xl p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-white">
          {displayName(user).charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="tg-text truncate font-semibold">{displayName(user)}</p>
          {user.email && <p className="tg-hint truncate text-xs">{user.email}</p>}
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="tg-hint inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium"
        >
          <LogOut className="h-4 w-4" /> Chiqish
        </button>
      </section>

      {error ? (
        <ErrorState onRetry={onRetry} />
      ) : !library ? (
        <ListSkeleton rows={2} />
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="tg-text px-1 text-base font-bold">Kurslarim</h2>
            {library.courses.length === 0 ? (
              <EmptyState
                icon={<GraduationCap className="h-7 w-7" />}
                title="Hali kursingiz yo'q"
                text="Katalogdan o'zingizga mos kursni tanlang."
                action={<PrimaryButton onClick={onBrowse}>Kurslarni ko'rish</PrimaryButton>}
              />
            ) : (
              library.courses.map((course) => (
                <CourseRow key={course.id} course={course} onOpen={() => onOpenCourse(course)} />
              ))
            )}
          </section>
          {library.books.length > 0 && (
            <section className="space-y-3">
              <h2 className="tg-text px-1 text-base font-bold">Kitoblarim</h2>
              {library.books.map((book) => (
                <BookRow key={book.id} book={book} onOpen={() => onOpenBook(book)} />
              ))}
            </section>
          )}
        </>
      )}

      <AppCard />
    </div>
  );
}
