import type { ReactNode } from 'react';
import { BookOpen, Clock, FileText, Gift, Star, Truck, Users } from 'lucide-react';
import { PurchasedBadge } from '../../components/ui/PurchasedBadge';
import { fileUrl, type ApiBook, type ApiCourse } from '../../lib/api';
import {
  bookCategoryLabel,
  bookPriceText,
  coursePriceText,
  isPaidBook,
} from '../../lib/catalog';
import { PrimaryButton, Sheet, StoreButtons } from './ui';

function Meta({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="tg-accent-soft tg-text inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium">
      {icon}
      {children}
    </span>
  );
}

function PriceRow({ price }: { price: string }) {
  return (
    <div className="tg-border flex items-center justify-between border-t pt-4">
      <span className="tg-hint text-sm">Narxi</span>
      <span className="tg-text text-2xl font-extrabold tracking-tight">{price}</span>
    </div>
  );
}

/** Sotib olish tugmasi — Telegram'da MainButton ishlatilsa sahifadagisi yashiriladi. */
function BuyAction({
  hideButton,
  buying,
  onBuy,
}: {
  hideButton: boolean;
  buying: boolean;
  onBuy: () => void;
}) {
  return (
    <div className="space-y-2">
      {!hideButton && (
        <PrimaryButton onClick={onBuy} disabled={buying}>
          {buying ? 'Yuklanmoqda...' : 'Sotib olish'}
        </PrimaryButton>
      )}
      <p className="tg-hint text-center text-xs">
        To'lov usulini (Payme, Click va boshqalar) keyingi qadamda tanlaysiz.
      </p>
    </div>
  );
}

function AppNote({ text }: { text: string }) {
  return (
    <div className="space-y-3">
      <p className="tg-hint text-sm leading-6">{text}</p>
      <StoreButtons />
    </div>
  );
}

export function CourseSheet({
  course,
  loggedIn,
  buying,
  hideBuyButton,
  enrolling,
  onBuy,
  onEnrollFree,
  onClose,
}: {
  course: ApiCourse;
  loggedIn: boolean;
  buying: boolean;
  hideBuyButton: boolean;
  enrolling: boolean;
  onBuy: () => void;
  onEnrollFree: () => void;
  onClose: () => void;
}) {
  const cover = fileUrl(course.imageUrl || course.backgroundUrl);
  const gifts = course.giftBooks ?? [];
  const paid = Boolean(course.isPremium);

  return (
    <Sheet label={course.name} onClose={onClose}>
      {cover ? (
        <img src={cover} alt="" className="aspect-[37/20] w-full object-cover" />
      ) : (
        <div className="tg-accent-soft flex h-40 items-center justify-center text-6xl">
          {course.flagEmoji || '🎓'}
        </div>
      )}
      <div className="space-y-4 p-5">
        <div>
          <span className="tg-accent text-xs font-semibold uppercase tracking-wide">
            {course.category || 'Kurs'}
          </span>
          <h2 className="tg-text mt-1 text-xl font-bold leading-snug">{course.name}</h2>
          {course.goal && <p className="tg-hint mt-2 text-sm leading-6">{course.goal}</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          {Boolean(course.lessonCount) && (
            <Meta icon={<BookOpen className="h-3.5 w-3.5" />}>{course.lessonCount} dars</Meta>
          )}
          {Boolean(course.hours) && (
            <Meta icon={<Clock className="h-3.5 w-3.5" />}>{course.hours} soat</Meta>
          )}
          {Boolean(course.students) && (
            <Meta icon={<Users className="h-3.5 w-3.5" />}>{course.students} o'quvchi</Meta>
          )}
        </div>

        {gifts.length > 0 && (
          <p className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900 ring-1 ring-amber-200">
            <span className="gift-gold mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
              <Gift className="h-3.5 w-3.5" />
            </span>
            <span>
              <span className="font-semibold">Sovg'a elektron kitob:</span> {gifts.join(', ')}
            </span>
          </p>
        )}

        <PriceRow price={coursePriceText(course)} />

        {paid && course.isEnrolled ? (
          <div className="space-y-3">
            <PurchasedBadge />
            <AppNote text="Kurs hisobingizda ochiq. Darslarni OAZIS mobil ilovasida shu hisob bilan kirib davom ettiring." />
          </div>
        ) : paid ? (
          <BuyAction hideButton={hideBuyButton} buying={buying} onBuy={onBuy} />
        ) : (
          <div className="space-y-3">
            {loggedIn && !course.isEnrolled && (
              <PrimaryButton onClick={onEnrollFree} disabled={enrolling}>
                {enrolling ? 'Qo\'shilmoqda...' : "Mening kurslarimga qo'shish"}
              </PrimaryButton>
            )}
            <AppNote text="Bu kurs bepul. Darslar OAZIS mobil ilovasida o'tiladi — ilovani yuklab oling va o'qishni boshlang." />
          </div>
        )}
      </div>
    </Sheet>
  );
}

export function BookSheet({
  book,
  buying,
  hideBuyButton,
  onBuy,
  onClose,
}: {
  book: ApiBook;
  buying: boolean;
  hideBuyButton: boolean;
  onBuy: () => void;
  onClose: () => void;
}) {
  const cover = fileUrl(book.coverUrl);
  const paid = isPaidBook(book);
  const print = book.category === 'print';

  return (
    <Sheet label={book.title} onClose={onClose}>
      <div className="tg-accent-soft flex h-56 items-center justify-center p-4">
        {cover ? (
          <img src={cover} alt="" className="h-full w-auto max-w-full rounded-md object-contain shadow-lg" />
        ) : (
          <span className="text-6xl">{book.emoji || '📘'}</span>
        )}
      </div>
      <div className="space-y-4 p-5">
        <div>
          <span className="tg-accent text-xs font-semibold uppercase tracking-wide">
            {bookCategoryLabel(book.category)} kitob
          </span>
          <h2 className="tg-text mt-1 text-xl font-bold leading-snug [overflow-wrap:anywhere]">
            {book.title}
          </h2>
          {book.author && <p className="tg-hint mt-1 text-sm">{book.author}</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          {Boolean(book.rating) && (
            <Meta icon={<Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />}>
              {(book.rating as number).toFixed(1)}
            </Meta>
          )}
          {Boolean(book.pageCount) && (
            <Meta icon={<FileText className="h-3.5 w-3.5" />}>{book.pageCount} bet</Meta>
          )}
        </div>

        {book.description && (
          <p className="tg-text whitespace-pre-line text-sm leading-6">{book.description}</p>
        )}

        {print && (
          <p className="tg-accent-soft tg-text flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm">
            <Truck className="tg-accent h-4 w-4 shrink-0" />
            Bosma kitob — to'lovdan keyin operatorlarimiz yetkazib berish bo'yicha siz bilan
            bog'lanadi.
          </p>
        )}

        <PriceRow price={bookPriceText(book)} />

        {paid && book.isPurchased ? (
          <div className="space-y-3">
            <PurchasedBadge />
            {print ? (
              <p className="tg-hint text-sm leading-6">
                Buyurtmangiz qabul qilingan — operatorlarimiz siz bilan bog'lanishadi.
              </p>
            ) : (
              <AppNote text="Kitob hisobingizda bor. Uni OAZIS ilovasidagi kutubxonangizda o'qishingiz mumkin." />
            )}
          </div>
        ) : paid ? (
          <BuyAction hideButton={hideBuyButton} buying={buying} onBuy={onBuy} />
        ) : (
          <AppNote text="Bu kitob bepul. Uni OAZIS mobil ilovasidagi kutubxonada o'qishingiz mumkin." />
        )}
      </div>
    </Sheet>
  );
}
