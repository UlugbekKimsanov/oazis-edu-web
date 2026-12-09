import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, GraduationCap, Info, MessageCircle, PlayCircle } from 'lucide-react';
import type { ApiBook, ApiCourse } from '../lib/api';
import {
  SessionExpiredError,
  apiErrorMessage,
  clearSession,
  createCheckoutToken,
  displayName,
  enrollFreeCourse,
  loadSession,
  productKey,
  saveSession,
  type AuthUser,
  type PurchaseProduct,
} from '../lib/auth';
import { parsePaidParam } from '../lib/appLinks';
import { coursePriceText, bookPriceText, isPaidBook } from '../lib/catalog';
import { AuthModal } from '../components/auth/AuthModal';
import { CheckoutOverlay } from '../components/checkout/CheckoutOverlay';
import {
  isProductOwned,
  linkTelegramAccount,
  loadBooks,
  loadCourses,
  loadMyLibrary,
  telegramWebAppAuth,
  type MyLibrary,
  type TelegramProfile,
} from './api';
import { canRequestContact, haptic, inTelegram, initData, unsafeTelegramUser } from './telegram';
import { useBackButton, useColorScheme, useMainButton } from './hooks';
import { BookList, CourseList } from './components/Catalog';
import { BookSheet, CourseSheet } from './components/DetailSheets';
import { MyCoursesTab } from './components/MyCourses';
import { LeadTab } from './components/LeadTab';
import { ResultSheet, type ResultTone } from './components/ResultSheet';
import { TgAuthSheet } from './components/TgAuthSheet';

type Tab = 'courses' | 'books' | 'my' | 'lead';
type Detail = { kind: 'course'; course: ApiCourse } | { kind: 'book'; book: ApiBook };
type BookFilter = 'all' | 'digital' | 'print';
interface Notice {
  tone: ResultTone;
  title: string;
  text: string;
  showStores?: boolean;
}

const TABS: { id: Tab; label: string; Icon: typeof BookOpen }[] = [
  { id: 'courses', label: 'Kurslar', Icon: GraduationCap },
  { id: 'books', label: 'Kitoblar', Icon: BookOpen },
  { id: 'my', label: 'Mening kurslarim', Icon: PlayCircle },
  { id: 'lead', label: "Ma'lumot olish", Icon: MessageCircle },
];

// To'lov provayderidan qaytish: https://oazisedu.uz/tg/?paid=course_14
const initialPaid = parsePaidParam(new URLSearchParams(window.location.search).get('paid'));

function detailProduct(detail: Detail): PurchaseProduct {
  return detail.kind === 'course'
    ? { type: 'course', id: detail.course.id, title: detail.course.name }
    : {
        type: 'book',
        id: detail.book.id,
        title: detail.book.title,
        print: detail.book.category === 'print',
      };
}

export function TgApp() {
  useColorScheme();

  const [tab, setTab] = useState<Tab>(initialPaid ? 'my' : 'courses');
  const [user, setUser] = useState<AuthUser | null>(loadSession);
  // Telegram ichida backend javobini kutamiz (bog'langan bo'lsa avtomatik kirish).
  const [authReady, setAuthReady] = useState(!initData);
  const [tgProfile, setTgProfile] = useState<TelegramProfile | null>(null);
  /** Bog'lanmagan, lekin raqam botga ulashilgan bo'lsa — ro'yxatdan o'tish tokeni. */
  const [tgLink, setTgLink] = useState<{ registrationToken: string; phone?: string } | null>(null);
  /** Telegram ichidagi asosiy kirish oynasi (raqamni ulashish / ism-familiya). */
  const [tgAuthOpen, setTgAuthOpen] = useState(false);
  const authToken = user?.token ?? null;

  const [authOpen, setAuthOpen] = useState(false);
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [authReason, setAuthReason] = useState<string | undefined>();
  const [pendingProduct, setPendingProduct] = useState<PurchaseProduct | null>(null);

  const [detail, setDetail] = useState<Detail | null>(null);
  const [checkoutToken, setCheckoutToken] = useState<string | null>(null);
  const [buyingKey, setBuyingKey] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const [catalogKey, setCatalogKey] = useState(0);
  const [courses, setCourses] = useState<ApiCourse[] | null>(null);
  const [coursesError, setCoursesError] = useState(false);
  const [books, setBooks] = useState<ApiBook[] | null>(null);
  const [booksError, setBooksError] = useState(false);
  const [bookFilter, setBookFilter] = useState<BookFilter>('all');

  const [libKey, setLibKey] = useState(0);
  const [lib, setLib] = useState<{ token: string; data: MyLibrary | null; error: boolean } | null>(
    null,
  );
  const library = lib && lib.token === authToken ? lib.data : null;
  const libraryError = Boolean(lib && lib.token === authToken && lib.error);

  // To'lovdan qaytish holati: null — tekshirilmoqda; keyin natija.
  const [paidResult, setPaidResult] = useState<'success' | 'pending' | null>(null);
  const [paidDismissed, setPaidDismissed] = useState(false);

  const refreshAll = useCallback(() => {
    setCatalogKey((k) => k + 1);
    setLibKey((k) => k + 1);
  }, []);

  // ?paid= manzildan olib tashlanadi (qayta yuklashda oyna qayta chiqmasin).
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('paid')) {
      url.searchParams.delete('paid');
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  // ── Telegram orqali avtomatik kirish ───────────────────────────────
  useEffect(() => {
    if (!initData) return;
    let active = true;
    telegramWebAppAuth(initData)
      .then((res) => {
        if (!active) return;
        if (res.telegramUser) setTgProfile(res.telegramUser);
        if (res.user) {
          saveSession(res.user);
          setUser(res.user);
          return;
        }
        if (res.registrationToken) {
          setTgLink({ registrationToken: res.registrationToken, phone: res.phone });
        }
        // Bog'lanmagan, lekin oldin saytda/Mini App'da kirgan bo'lsa — hozir bog'lab qo'yamiz.
        const existing = loadSession();
        if (existing) linkTelegramAccount(existing.token, initData).catch(() => undefined);
      })
      .catch(() => {
        // initData yaroqsiz yoki server javob bermadi — mehmon sifatida ko'rib chiqadi.
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
  }, []);

  // ── Katalog ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!authReady) return;
    let active = true;
    loadCourses(authToken)
      .then((list) => {
        if (!active) return;
        setCourses(list);
        setCoursesError(false);
      })
      .catch(() => {
        if (active) setCoursesError(true);
      });
    loadBooks(authToken)
      .then((list) => {
        if (!active) return;
        setBooks(list);
        setBooksError(false);
      })
      .catch(() => {
        if (active) setBooksError(true);
      });
    return () => {
      active = false;
    };
  }, [authReady, authToken, catalogKey]);

  // ── Mening kurslarim ───────────────────────────────────────────────
  useEffect(() => {
    if (!authToken) return;
    let active = true;
    loadMyLibrary(authToken)
      .then((data) => {
        if (active) setLib({ token: authToken, data, error: false });
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof SessionExpiredError) logout();
        else setLib({ token: authToken, data: null, error: true });
      });
    return () => {
      active = false;
    };
  }, [authToken, libKey, logout]);

  // ── To'lovdan qaytgach xarid hisobga tushganini tekshirish (~45 s) ──
  const paidDone = useRef(false);
  useEffect(() => {
    if (!initialPaid || !authReady || !authToken || paidDone.current) return;
    const paid = initialPaid;
    let active = true;
    let attempt = 0;
    let timer: number | undefined;
    const check = async () => {
      attempt += 1;
      const owned = await isProductOwned(authToken, paid.type, paid.id).catch(() => false);
      if (!active) return;
      if (owned || attempt >= 15) {
        paidDone.current = true;
        setPaidResult(owned ? 'success' : 'pending');
        haptic(owned ? 'success' : 'warning');
        refreshAll();
        return;
      }
      timer = window.setTimeout(() => void check(), 3000);
    };
    void check();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [authReady, authToken, refreshAll]);

  // ── Xarid ──────────────────────────────────────────────────────────
  // Mini App'da kirish faqat Telegram orqali: raqamni ulashish (yoki tayyor token bilan
  // ism-familiya); `requestContact` yo'q bo'lsa — telefon + botdan kelgan kod (AuthModal).
  const openAuth = useCallback(
    (view: 'login' | 'register', reason?: string) => {
      setAuthView(view);
      setAuthReason(reason);
      if (inTelegram && (tgLink || canRequestContact())) setTgAuthOpen(true);
      else setAuthOpen(true);
    },
    [tgLink],
  );

  const startCheckout = useCallback(
    async (product: PurchaseProduct, buyer: AuthUser) => {
      setBuyingKey(productKey(product));
      try {
        const token = await createCheckoutToken(buyer.token, product.type, product.id, 'tg');
        setDetail(null);
        setCheckoutToken(token);
      } catch (error) {
        if (error instanceof SessionExpiredError) {
          logout();
          setPendingProduct(product);
          openAuth('login', 'Sessiya muddati tugagan. Xaridni davom ettirish uchun qayta kiring.');
        } else {
          haptic('error');
          setNotice({
            tone: 'warning',
            title: 'Xarid davom etmadi',
            text: `«${product.title}»: ${apiErrorMessage(error, "xaridni boshlab bo'lmadi. Qayta urinib ko'ring.")}`,
          });
        }
      } finally {
        setBuyingKey(null);
      }
    },
    [logout, openAuth],
  );

  const handleBuy = useCallback(
    (product: PurchaseProduct) => {
      if (buyingKey) return;
      haptic('light');
      if (!user) {
        setPendingProduct(product);
        openAuth('login', `«${product.title}»ni sotib olish uchun hisobingizga kiring yoki ro'yxatdan o'ting.`);
        return;
      }
      void startCheckout(product, user);
    },
    [buyingKey, user, openAuth, startCheckout],
  );

  const handleAuthenticated = useCallback(
    (nextUser: AuthUser) => {
      saveSession(nextUser);
      setUser(nextUser);
      setAuthOpen(false);
      setTgAuthOpen(false);
      setTgLink(null);
      haptic('success');
      // Keyingi safar Mini App ochilganda kirish avtomatik bo'lishi uchun.
      if (initData) linkTelegramAccount(nextUser.token, initData).catch(() => undefined);
      if (pendingProduct) {
        const product = pendingProduct;
        setPendingProduct(null);
        void startCheckout(product, nextUser);
      }
    },
    [pendingProduct, startCheckout],
  );

  const closeAuth = useCallback(() => {
    setAuthOpen(false);
    setTgAuthOpen(false);
    setPendingProduct(null);
  }, []);
  const closeCheckout = useCallback(() => setCheckoutToken(null), []);
  const closeDetail = useCallback(() => setDetail(null), []);
  const closeNotice = useCallback(() => setNotice(null), []);
  const dismissPaid = useCallback(() => setPaidDismissed(true), []);

  const handleEnrollFree = useCallback(
    (course: ApiCourse) => {
      if (!user || enrolling) return;
      setEnrolling(true);
      enrollFreeCourse(user.token, course.id)
        .then(() => {
          haptic('success');
          setDetail(null);
          refreshAll();
          setNotice({
            tone: 'success',
            title: "Kurs qo'shildi",
            text: `«${course.name}» «Mening kurslarim»ga qo'shildi. Darslarni OAZIS ilovasida boshlang.`,
            showStores: true,
          });
        })
        .catch((error: unknown) => {
          haptic('error');
          setNotice({
            tone: 'warning',
            title: "Qo'shib bo'lmadi",
            text: apiErrorMessage(error),
          });
        })
        .finally(() => setEnrolling(false));
    },
    [user, enrolling, refreshAll],
  );

  const switchTab = useCallback((next: Tab) => {
    setTab((current) => {
      if (current !== next) haptic('select');
      return next;
    });
    window.scrollTo(0, 0);
  }, []);

  // ── To'lovdan qaytish oynasi ───────────────────────────────────────
  const paidTitle = useMemo(() => {
    if (!initialPaid) return '';
    const { type, id } = initialPaid;
    if (type === 'course') {
      return (courses ?? []).concat(library?.courses ?? []).find((c) => c.id === id)?.name ?? '';
    }
    return (books ?? []).concat(library?.books ?? []).find((b) => b.id === id)?.title ?? '';
  }, [courses, books, library]);

  let paidView: Notice | null = null;
  if (initialPaid && !paidDismissed) {
    const isCourse = initialPaid.type === 'course';
    const name = paidTitle ? `«${paidTitle}» ` : '';
    if (!authReady || (authToken && !paidResult)) {
      paidView = {
        tone: 'loading',
        title: "To'lov tekshirilmoqda...",
        text: "Bir necha soniya kuting — to'lov tasdiqlanishini tekshiryapmiz.",
      };
    } else if (!authToken) {
      paidView = {
        tone: 'warning',
        title: 'Hisobingizga kiring',
        text: "To'lov natijasini va kurslaringizni ko'rish uchun xarid qilgan hisobingizga kiring.",
      };
    } else if (paidResult === 'success') {
      paidView = {
        tone: 'success',
        title: "To'lov qabul qilindi!",
        text: isCourse
          ? `${name}kursi hisobingizda ochildi. Darslarni OAZIS ilovasida shu hisob bilan kirib boshlang.`
          : `${name}kitobi hisobingizga qo'shildi. Bosma kitob bo'lsa, operatorlarimiz yetkazib berish bo'yicha siz bilan bog'lanadi.`,
        showStores: true,
      };
    } else {
      paidView = {
        tone: 'pending',
        title: "To'lov hali tasdiqlanmadi",
        text: "Agar to'lovni yakunlagan bo'lsangiz, u odatda bir necha daqiqada tasdiqlanadi. «Mening kurslarim»ni birozdan so'ng yangilang.",
      };
    }
  }

  // ── Telegram tugmalari ─────────────────────────────────────────────
  const backHandler: (() => void) | null = checkoutToken
    ? closeCheckout
    : authOpen || tgAuthOpen
      ? closeAuth
      : notice
        ? closeNotice
        : paidView
          ? dismissPaid
          : detail
            ? closeDetail
            : tab !== 'courses'
              ? () => switchTab('courses')
              : null;
  useBackButton(backHandler);

  const detailBuyable = detail
    ? detail.kind === 'course'
      ? Boolean(detail.course.isPremium) && !detail.course.isEnrolled
      : isPaidBook(detail.book) && !detail.book.isPurchased
    : false;
  const detailPrice = detail
    ? detail.kind === 'course'
      ? coursePriceText(detail.course)
      : bookPriceText(detail.book)
    : '';
  const mainButtonActive = useMainButton({
    text: detailPrice ? `Sotib olish · ${detailPrice}` : 'Sotib olish',
    visible: detailBuyable && !authOpen && !tgAuthOpen && !checkoutToken && !notice,
    loading: buyingKey !== null,
    onClick: () => {
      if (detail) handleBuy(detailProduct(detail));
    },
  });

  // ── Ko'rinish ──────────────────────────────────────────────────────
  const unsafeUser = unsafeTelegramUser();
  const prefillFirst = tgProfile?.firstName ?? unsafeUser?.first_name ?? '';
  const prefillLast = tgProfile?.lastName ?? unsafeUser?.last_name ?? '';

  const hasPrint = (books ?? []).some((b) => b.category === 'print');
  const hasDigital = (books ?? []).some((b) => b.category !== 'print');
  const visibleBooks =
    books && bookFilter !== 'all'
      ? books.filter((b) => (bookFilter === 'print' ? b.category === 'print' : b.category !== 'print'))
      : books;

  const retryCatalog = () => {
    setCoursesError(false);
    setBooksError(false);
    setCatalogKey((k) => k + 1);
  };
  const retryLibrary = () => {
    setLib(null);
    setLibKey((k) => k + 1);
  };

  const titles: Record<Tab, { title: string; hint: string }> = {
    courses: { title: 'Kurslar', hint: "Chet tillarini OAZIS bilan o'rganing" },
    books: { title: 'Kitoblar', hint: 'Elektron va bosma kitoblar' },
    my: { title: 'Mening kurslarim', hint: 'Sotib olgan kurs va kitoblaringiz' },
    lead: { title: "Ma'lumot olish", hint: 'Raqamingizni qoldiring — o\'zimiz bog\'lanamiz' },
  };

  return (
    <div className="min-h-screen">
      <header className="tg-bar tg-safe-top sticky top-0 z-40 border-b">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between gap-3 px-4">
          <span className="text-xl font-extrabold tracking-tight text-primary">OAZIS</span>
          {user ? (
            <button
              type="button"
              onClick={() => switchTab('my')}
              className="tg-text flex min-h-11 min-w-0 items-center gap-2 rounded-full pl-1 pr-3 text-sm font-medium"
              aria-label="Mening kurslarim"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
                {displayName(user).charAt(0).toUpperCase()}
              </span>
              <span className="max-w-[9rem] truncate">{displayName(user)}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuth('login')}
              disabled={!authReady}
              className="min-h-11 rounded-xl bg-primary px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              Kirish
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 pb-[calc(88px+var(--oz-safe-bottom))] pt-4">
        {!inTelegram && (
          <p className="mb-4 flex items-start gap-2.5 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <span className="font-semibold">Telegram ichida oching.</span> Bu OAZIS Telegram
              botining mini ilovasi — brauzerda ham ko'rib chiqishingiz mumkin, lekin Telegram
              orqali kirish avtomatik bo'ladi.
            </span>
          </p>
        )}

        <div className="mb-4 px-1">
          <h1 className="tg-text text-2xl font-bold">{titles[tab].title}</h1>
          <p className="tg-hint text-sm">{titles[tab].hint}</p>
        </div>

        {tab === 'courses' && (
          <CourseList
            courses={courses}
            error={coursesError && !courses}
            onRetry={retryCatalog}
            onOpen={(course) => setDetail({ kind: 'course', course })}
          />
        )}

        {tab === 'books' && (
          <>
            {hasPrint && hasDigital && (
              <div className="mb-3 flex gap-2" role="tablist" aria-label="Kitob turi">
                {(
                  [
                    ['all', 'Hammasi'],
                    ['digital', 'Elektron'],
                    ['print', 'Bosma'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={bookFilter === id}
                    onClick={() => {
                      haptic('select');
                      setBookFilter(id);
                    }}
                    className={`min-h-11 rounded-full px-4 text-sm font-semibold transition ${
                      bookFilter === id ? 'bg-primary text-white' : 'tg-card tg-text'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <BookList
              books={visibleBooks}
              error={booksError && !books}
              onRetry={retryCatalog}
              onOpen={(book) => setDetail({ kind: 'book', book })}
            />
          </>
        )}

        {tab === 'my' && (
          <MyCoursesTab
            user={user}
            authReady={authReady}
            library={library}
            error={libraryError}
            onRetry={retryLibrary}
            onLogin={() => openAuth('login', "Kurslaringizni ko'rish uchun hisobingizga kiring.")}
            onRegister={() => openAuth('register')}
            onLogout={logout}
            onBrowse={() => switchTab('courses')}
            onOpenCourse={(course) => setDetail({ kind: 'course', course })}
            onOpenBook={(book) => setDetail({ kind: 'book', book })}
          />
        )}

        {tab === 'lead' && (
          <LeadTab initialName={`${prefillFirst} ${prefillLast}`.trim()} />
        )}
      </main>

      <nav
        className="tg-bar tg-safe-bottom fixed inset-x-0 bottom-0 z-40 border-t"
        aria-label="Bo'limlar"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold leading-tight ${
                  active ? 'text-primary' : 'tg-hint'
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 1.8} />
                <span className="text-center">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {detail?.kind === 'course' && (
        <CourseSheet
          course={detail.course}
          loggedIn={user !== null}
          buying={buyingKey === productKey({ type: 'course', id: detail.course.id })}
          hideBuyButton={mainButtonActive}
          enrolling={enrolling}
          onBuy={() => handleBuy(detailProduct(detail))}
          onEnrollFree={() => handleEnrollFree(detail.course)}
          onClose={closeDetail}
        />
      )}
      {detail?.kind === 'book' && (
        <BookSheet
          book={detail.book}
          buying={buyingKey === productKey({ type: 'book', id: detail.book.id })}
          hideBuyButton={mainButtonActive}
          onBuy={() => handleBuy(detailProduct(detail))}
          onClose={closeDetail}
        />
      )}

      {paidView && !notice && (
        <ResultSheet
          {...paidView}
          primary={
            paidView.tone === 'warning'
              ? { label: 'Kirish', onClick: () => openAuth('login') }
              : paidView.tone === 'loading'
                ? undefined
                : {
                    label: 'Mening kurslarim',
                    onClick: () => {
                      dismissPaid();
                      switchTab('my');
                    },
                  }
          }
          onClose={dismissPaid}
        />
      )}
      {notice && (
        <ResultSheet
          {...notice}
          primary={{ label: 'Tushunarli', onClick: closeNotice }}
          onClose={closeNotice}
        />
      )}

      <AuthModal
        open={authOpen}
        initialView={authView}
        reason={authReason}
        initialFirstName={prefillFirst}
        initialLastName={prefillLast}
        allowGoogle={!inTelegram}
        allowEmail={false}
        initialMethod="telegram"
        telegramContext={inTelegram ? 'miniapp' : 'web'}
        onClose={closeAuth}
        onAuthenticated={handleAuthenticated}
      />
      {tgAuthOpen && (
        <TgAuthSheet
          reason={authReason}
          registrationToken={tgLink?.registrationToken}
          phone={tgLink?.phone}
          initialFirstName={prefillFirst}
          initialLastName={prefillLast}
          onAuthenticated={handleAuthenticated}
          onRegistrationToken={(registrationToken, phone) => setTgLink({ registrationToken, phone })}
          onUsePhoneCode={() => {
            setTgAuthOpen(false);
            setAuthOpen(true);
          }}
          onClose={closeAuth}
        />
      )}
      {checkoutToken && <CheckoutOverlay token={checkoutToken} onClose={closeCheckout} />}
    </div>
  );
}
