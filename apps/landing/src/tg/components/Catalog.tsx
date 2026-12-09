import { BookOpen, CheckCircle2, ChevronRight, Gift, GraduationCap } from 'lucide-react';
import { fileUrl, type ApiBook, type ApiCourse } from '../../lib/api';
import {
  bookCategoryLabel,
  bookPriceText,
  coursePriceText,
  isPaidBook,
} from '../../lib/catalog';
import { EmptyState, ErrorState, ListSkeleton } from './ui';

function OwnedChip({ label = 'Sotib olingan' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">
      <CheckCircle2 className="h-3.5 w-3.5" /> {label}
    </span>
  );
}

function GiftChip() {
  return (
    <span className="gift-gold inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold">
      <Gift className="h-3 w-3" /> Sovg'a
    </span>
  );
}

export function CourseRow({ course, onOpen }: { course: ApiCourse; onOpen: () => void }) {
  const cover = fileUrl(course.imageUrl || course.backgroundUrl);
  const meta = [
    course.lessonCount ? `${course.lessonCount} dars` : '',
    course.hours ? `${course.hours} soat` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <button
      type="button"
      onClick={onOpen}
      className="tg-card flex min-h-[88px] w-full items-center gap-3 rounded-2xl p-3 text-left shadow-sm transition active:scale-[0.99]"
    >
      {cover ? (
        <img
          src={cover}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-[60px] w-28 shrink-0 rounded-xl object-cover"
        />
      ) : (
        <span className="tg-accent-soft flex h-[60px] w-28 shrink-0 items-center justify-center rounded-xl text-3xl">
          {course.flagEmoji || '🎓'}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="tg-text line-clamp-2 block font-semibold leading-snug">{course.name}</span>
        {meta && <span className="tg-hint mt-0.5 block text-xs">{meta}</span>}
        <span className="mt-1.5 flex flex-wrap items-center gap-2">
          {course.isEnrolled ? (
            <OwnedChip label={course.isPremium ? 'Sotib olingan' : "Qo'shilgan"} />
          ) : (
            <span className="tg-accent text-[15px] font-bold">{coursePriceText(course)}</span>
          )}
          {(course.giftBooks?.length ?? 0) > 0 && <GiftChip />}
        </span>
      </span>
      <ChevronRight className="tg-hint h-5 w-5 shrink-0" aria-hidden="true" />
    </button>
  );
}

export function BookRow({ book, onOpen }: { book: ApiBook; onOpen: () => void }) {
  const cover = fileUrl(book.coverUrl);
  const owned = isPaidBook(book) && Boolean(book.isPurchased);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="tg-card flex min-h-[96px] w-full items-center gap-3 rounded-2xl p-3 text-left shadow-sm transition active:scale-[0.99]"
    >
      <span className="tg-accent-soft flex h-[90px] w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg">
        {cover ? (
          <img
            src={cover}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        ) : book.emoji ? (
          <span className="text-3xl">{book.emoji}</span>
        ) : (
          <BookOpen className="tg-accent h-7 w-7" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="tg-hint block text-[11px] font-semibold uppercase tracking-wide">
          {bookCategoryLabel(book.category)}
        </span>
        <span className="tg-text line-clamp-2 block font-semibold leading-snug [overflow-wrap:anywhere]">
          {book.title}
        </span>
        {book.author && <span className="tg-hint block truncate text-xs">{book.author}</span>}
        <span className="mt-1.5 block">
          {owned ? (
            <OwnedChip />
          ) : (
            <span className="tg-accent text-[15px] font-bold">{bookPriceText(book)}</span>
          )}
        </span>
      </span>
      <ChevronRight className="tg-hint h-5 w-5 shrink-0" aria-hidden="true" />
    </button>
  );
}

export function CourseList({
  courses,
  error,
  onRetry,
  onOpen,
}: {
  courses: ApiCourse[] | null;
  error: boolean;
  onRetry: () => void;
  onOpen: (course: ApiCourse) => void;
}) {
  if (error) return <ErrorState onRetry={onRetry} />;
  if (!courses) return <ListSkeleton />;
  if (courses.length === 0) {
    return (
      <EmptyState
        icon={<GraduationCap className="h-7 w-7" />}
        title="Hozircha sotuvda kurs yo'q"
        text="Tez orada yangi kurslar qo'shiladi."
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {courses.map((course) => (
        <CourseRow key={course.id} course={course} onOpen={() => onOpen(course)} />
      ))}
    </div>
  );
}

export function BookList({
  books,
  error,
  onRetry,
  onOpen,
}: {
  books: ApiBook[] | null;
  error: boolean;
  onRetry: () => void;
  onOpen: (book: ApiBook) => void;
}) {
  if (error) return <ErrorState onRetry={onRetry} />;
  if (!books) return <ListSkeleton />;
  if (books.length === 0) {
    return (
      <EmptyState
        icon={<BookOpen className="h-7 w-7" />}
        title="Hozircha kitob yo'q"
        text="Tez orada yangi kitoblar qo'shiladi."
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {books.map((book) => (
        <BookRow key={book.id} book={book} onOpen={() => onOpen(book)} />
      ))}
    </div>
  );
}
