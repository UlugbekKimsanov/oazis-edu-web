import axios from 'axios';
import { API_BASE, isBookListed, type ApiBook, type ApiCourse } from '../lib/api';
import { SessionExpiredError, toAuthUser, type AuthUser } from '../lib/auth';

/**
 * Telegram Mini App'ga xos so'rovlar. Katalog/xarid/auth qolgan qismi landing'ning
 * `lib/api.ts` va `lib/auth.ts` funksiyalaridan foydalanadi.
 * Bu yerdagi katalog so'rovlari landing'dagidan farqli o'laroq xatoni yashirmaydi —
 * Mini App xato holatini va "Qayta urinish" tugmasini ko'rsatadi.
 */

const client = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  timeout: 15000,
});

function bearer(token: string) {
  return { headers: { Authorization: `Bearer ${token}` } };
}

function unwrapList<T>(data: unknown): T[] {
  const raw =
    data && typeof data === 'object' && 'data' in data ? (data as { data?: unknown }).data : data;
  return Array.isArray(raw) ? (raw as T[]) : [];
}

function isUnauthorized(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 401;
}

// ── Telegram orqali avtomatik kirish ────────────────────────────────

export interface TelegramProfile {
  id?: number;
  firstName?: string;
  lastName?: string;
  username?: string;
}

export interface TelegramWebAppAuth {
  /** Telegram akkaunti OAZIS hisobiga bog'langanmi (bo'lsa `user` to'ldirilgan). */
  linked: boolean;
  user: AuthUser | null;
  telegramUser: TelegramProfile | null;
  /** Bog'lanmagan, lekin foydalanuvchi raqamini botga allaqachon ulashgan. */
  phoneVerified: boolean;
  /** Ulashilgan raqam (maskalangan bo'lishi mumkin). */
  phone?: string;
  /** Bor bo'lsa — faqat ism-familiya bilan `/auth/telegram/register` chaqiriladi. */
  registrationToken?: string;
}

/**
 * `POST /api/v1/auth/telegram-webapp` — backend initData imzosini tekshiradi.
 * Javob: `{ success, data: { linked, auth: AuthResponse | null, telegramUser } }`.
 */
export async function telegramWebAppAuth(initData: string): Promise<TelegramWebAppAuth> {
  const res = await client.post('/auth/telegram-webapp', { initData });
  const env = res.data as
    | {
        success?: boolean;
        message?: string;
        data?: {
          linked?: boolean;
          auth?: unknown;
          telegramUser?: TelegramProfile | null;
          phoneVerified?: boolean;
          phone?: unknown;
          registrationToken?: unknown;
        };
      }
    | undefined;
  if (!env || env.success === false || !env.data) {
    throw new Error(env?.message || "Telegram orqali kirib bo'lmadi");
  }
  const { linked, auth, telegramUser, phoneVerified, phone, registrationToken } = env.data;
  const user = linked && auth ? toAuthUser(auth) : null;
  return {
    linked: user !== null,
    user,
    telegramUser: telegramUser ?? null,
    phoneVerified: phoneVerified === true,
    phone: typeof phone === 'string' && phone ? phone : undefined,
    registrationToken:
      user === null && typeof registrationToken === 'string' && registrationToken
        ? registrationToken
        : undefined,
  };
}

/**
 * `POST /api/v1/telegram/webapp/link` — kirgan OAZIS hisobini shu Telegram akkauntiga
 * bog'laydi; keyingi safar Mini App ochilganda kirish avtomatik bo'ladi.
 */
export async function linkTelegramAccount(token: string, initData: string): Promise<void> {
  await client.post('/telegram/webapp/link', { initData }, bearer(token));
}

// ── Katalog ──────────────────────────────────────────────────────────

/**
 * Token bilan so'raladi (`isEnrolled`/`isPurchased` belgilari uchun). Token eskirgan
 * bo'lsa katalog baribir ko'rinishi uchun tokensiz takrorlanadi.
 */
async function getCatalog<T>(path: string, token?: string | null): Promise<T[]> {
  if (token) {
    try {
      return unwrapList<T>((await client.get(path, bearer(token))).data);
    } catch {
      // pastda tokensiz
    }
  }
  return unwrapList<T>((await client.get(path)).data);
}

/** Sotuvdagi kurslar (`onSale` yo'q — eski backend — sotuvda deb hisoblanadi). */
export async function loadCourses(token?: string | null): Promise<ApiCourse[]> {
  const list = await getCatalog<ApiCourse>('/courses', token);
  return list.filter((course) => course.onSale !== false);
}

/** Katalogdagi kitoblar: sotuvdan olinganlar (sotib olinmagan bo'lsa) ko'rsatilmaydi. */
export async function loadBooks(token?: string | null): Promise<ApiBook[]> {
  const list = await getCatalog<ApiBook>('/books', token);
  return list.filter(isBookListed);
}

export interface MyLibrary {
  courses: ApiCourse[];
  books: ApiBook[];
}

/**
 * "Mening kurslarim": foydalanuvchi yozilgan/sotib olgan kurslar va kutubxonasidagi
 * kitoblar. 401 bo'lsa `SessionExpiredError`.
 */
export async function loadMyLibrary(token: string): Promise<MyLibrary> {
  try {
    const [coursesRes, books] = await Promise.all([
      client.get('/courses', bearer(token)),
      client
        .get('/books/my', bearer(token))
        .then((res) => unwrapList<ApiBook>(res.data))
        .catch((error: unknown) => {
          if (isUnauthorized(error)) throw error;
          return [] as ApiBook[];
        }),
    ]);
    const courses = unwrapList<ApiCourse>(coursesRes.data).filter((c) => c.isEnrolled);
    return { courses, books };
  } catch (error) {
    if (isUnauthorized(error)) throw new SessionExpiredError();
    throw error;
  }
}

/** To'lovdan qaytgach: mahsulot hisobga tushganmi. */
export async function isProductOwned(
  token: string,
  type: 'course' | 'book',
  id: number,
): Promise<boolean> {
  if (type === 'course') {
    const list = unwrapList<ApiCourse>((await client.get('/courses', bearer(token))).data);
    return list.some((c) => c.id === id && c.isEnrolled);
  }
  const list = unwrapList<ApiBook>((await client.get('/books', bearer(token))).data);
  return list.some((b) => b.id === id && b.isPurchased);
}
