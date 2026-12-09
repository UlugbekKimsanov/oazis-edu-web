import type { ApiBook, ApiCourse } from './api';

/**
 * Katalog kartalari uchun umumiy qoidalar — landing (Courses/Books bo'limlari)
 * va Telegram Mini App bir xil narx/holat matnlarini ko'rsatishi uchun.
 */

function formatSum(price?: number): string {
  return price ? `${price.toLocaleString('ru-RU')} so'm` : '';
}

/** Kurs narxi: pullik kursda admin yozgan yorliq yoki summa, aks holda "Bepul". */
export function coursePriceText(course: ApiCourse): string {
  return course.isPremium ? course.priceLabel || formatSum(course.price) : 'Bepul';
}

/** Backend bilan bir xil qoida: bepul yoki narxsiz kitob uchun to'lov yo'q. */
export function isPaidBook(book: ApiBook): boolean {
  return !book.isFree && Boolean(book.price && book.price > 0);
}

export function bookPriceText(book: ApiBook): string {
  return book.isFree ? 'Bepul' : book.priceLabel || formatSum(book.price);
}

export function bookCategoryLabel(category?: string): string {
  if (category === 'print') return 'Bosma';
  if (category === 'digital') return 'Elektron';
  return 'Kitob';
}
