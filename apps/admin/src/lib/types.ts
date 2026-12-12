export type Role = 'ADMIN' | 'TEACHER';

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: string;
  specialization?: string;
  ball?: number;
  avatarUrl?: string;
  createdAt?: string;
  /** Bosh admin (login javobida keladi) */
  isDefault?: boolean | null;
}

export interface Language {
  id: number;
  name: string;
  /** Til kartasidagi qisqa tavsif (eng ko'pi 300 belgi) */
  description?: string | null;
  flagImage?: string;
  backgroundImage?: string;
  /** Til kartasining 16:9 muqova rasmi (nisbiy yo'l — fileUrl() orqali ko'rsatiladi) */
  coverImage?: string | null;
  /** Til mavzu rangi "#RRGGBB" (null — standart ko'rinish) */
  themeColor?: string | null;
  flagEmoji?: string;
  enabled?: boolean;
  courseCount?: number;
  studentCount?: number;
  /** Tildagi barcha kurslarning darslari soni (mobil karta) */
  lessonCount?: number;
}

export interface BreakTrack {
  id: number;
  groupId: number;
  title?: string;
  filePath?: string;
}

export interface BreakGroup {
  id: number;
  name: string;
  icon?: string;
  backgroundImage?: string;
  orderIndex?: number;
  tracks?: BreakTrack[];
}

export interface PaymentMethod {
  id: number;
  code: string;
  name: string;
  isNasiya?: boolean;
  enabled?: boolean;
  orderIndex?: number;
}

export interface Course {
  id: number;
  name: string;
  languageId: number;
  languageName?: string;
  coverImage?: string;
  backgroundImage?: string;
  flagEmoji?: string;
  goal?: string;
  author?: string; // kurs muallifi (dars videosida ko'rsatiladi)
  isPremium: boolean;
  price?: number;
  priceLabel?: string;
  orderIndex?: number;
  lessonCount?: number;
  studentCount?: number;
  /** Saytda (landing) sotuvdami — `PATCH /admin/courses/{id}/sale` bilan o'zgaradi. */
  onSale?: boolean;
  /** Landing kartasida ko'rsatiladigan o'quvchilar soni (admin qo'lda belgilaydi). */
  landingStudents?: number;
}

export interface Lesson {
  id: number;
  courseId: number;
  name: string;
  description?: string;
  orderIndex: number;
  durationSec?: number;
  videoUrl?: string;
  coverImage?: string;
  youtubeId?: string; // YouTube unlisted video ID (kiritilsa, mobil ilova YouTube pleyerda ko'rsatadi)
  /** Tejamkor (sekin internet uchun) versiya — videoUrl kabi nisbiy yo'l. */
  videoUrlLow?: string | null;
  /** Tejamkor versiyani tayyorlash holati (server fonda transkod qiladi). */
  videoLowStatus?: VideoLowStatus | null;
  videoLowError?: string | null;
  /**
   * Faqat o'qish uchun (server hisoblaydi): videoni o'ynatish uchun muddatli imzoli
   * ommaviy URL (`/files/...?md5=...&expires=...`). Saqlashda yuborilmaydi —
   * formada videoUrl/videoUrlLow (nisbiy yo'l) ishlatiladi.
   */
  videoPlayUrl?: string | null;
  /** Tejamkor versiyaning imzoli o'ynatish URL'i (faqat o'qish uchun). */
  videoLowPlayUrl?: string | null;
}

export type VideoLowStatus = 'PENDING' | 'PROCESSING' | 'READY' | 'SKIPPED' | 'FAILED';

export interface Vocabulary {
  id: number;
  lessonId: number;
  translationUz: string;
  translationTarget: string;
  orderIndex: number;
}

export interface Audiobook {
  id: number;
  lessonId: number;
  title?: string;
  description?: string;
  filePath?: string;
  pdfPath?: string;
  orderIndex?: number;
}

export interface Question {
  id: number;
  testId: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD?: string;
  correctOption: string;
  orderIndex: number;
}

/** Gapdagi bitta bo'shliq — har birining o'z to'g'ri javobi bor */
export interface ExerciseBlank {
  id: number;
  position: number;        // gapdagi tartibi (0 dan)
  correctAnswer: string;
}

export interface Exercise {
  id: number;
  lessonId: number;
  name: string;
  orderIndex: number;
  sentence: string;        // bo'shliqlar '_' bilan (bir nechta bo'lishi mumkin)
  options: string;         // faqat chalg'ituvchi so'zlar, vergul bilan
  blanks: ExerciseBlank[]; // position bo'yicha tartiblangan
}

export interface Test {
  id: number;
  lessonId: number;
  name: string;
}

export interface Book {
  id: number;
  title: string;
  author: string;
  category: 'digital' | 'print';
  description?: string;
  price: number;
  priceLabel?: string;
  isFree: boolean;
  emoji: string;
  coverColor1?: number;
  coverColor2?: number;
  pages?: string;
  pageCount?: number;
  rating: number;
  reviewCount?: number;
  language?: string;
  coverImage?: string;
  coverUrl?: string;
  images?: string | null; // galereya rasmlari — JSON array string (nisbiy yo'llar)
  deliveryType?: 'FREE' | 'NEGOTIABLE' | 'PAID'; // bosma kitoblar uchun
  deliveryPrice?: number;                        // PAID bo'lsa — yetkazib berish narxi
  onSale?: boolean;                              // saytda (landing + Telegram Mini App) sotuvda; yo'q bo'lsa — sotuvda
}

export interface StudentProgress {
  /** Qator identifikatori (kursga yozilish yozuvi) — bir o'quvchi bir necha kursda bo'lishi mumkin */
  id: number;
  userId: number;
  firstName: string;
  lastName: string;
  courseId: number;
  courseName: string;
  progress: number;
  lessonsCompleted: number;
  totalLessons: number;
  enrolledAt?: string | null;
  lastActiveAt?: string | null;
}

/** Ustoz ↔ o'quvchi shaxsiy chat xonasi (GET /teacher/chat/rooms) */
export interface ChatRoom {
  courseId: number;
  studentId: number;
  studentName: string;
  courseName: string;
  /** Kursga yozilganmi (yozilmagan o'quvchi ham xabar yozgan bo'lishi mumkin) */
  enrolled?: boolean;
  lastMessage?: string | null;
  lastTime?: string | null;
  lastSenderRole?: string | null;
  /** Oxirgi xabar o'quvchidan — ustoz javobi kutilmoqda */
  awaitingReply?: boolean;
}

export interface TeacherDashboardStats {
  myCourses: number;
  myStudents: number;
  awaitingChats: number;
  activeChats: number;
  recentAwaiting: ChatRoom[];
}

/** Chat ilovasi turi (POST /chat/media) */
export type ChatMediaType = 'image' | 'video' | 'audio' | 'file';

export interface ChatMessage {
  id: number;
  courseId: number;
  studentId: number;
  senderId: number;
  senderRole: string;
  text: string;
  createdAt: string;
  /** Yuklangan media (/files/...) va turi: "image" | "video" | "audio" | "file" */
  mediaUrl?: string | null;
  mediaType?: ChatMediaType | string | null;
  /** Asl fayl nomi (hujjat kartasi va yuklab olish uchun) */
  mediaName?: string | null;
  messageType?: string;
  pinned?: boolean;
  conferenceUrl?: string;
  conferenceActive?: boolean;
  conferenceStartAt?: string;
  /** Ustoz konferensiyaga kirgan vaqt (null — hali kirmagan) */
  conferenceHostJoinedAt?: string | null;
  /** Konferensiya tugagan vaqt (null — tugamagan yoki eski ma'lumot) */
  conferenceEndedAt?: string | null;
  /** Konferensiyaga qo'shilgan o'quvchilar soni (eski ma'lumotda bo'lmasligi mumkin) */
  participantCount?: number | null;
  senderName?: string;
}

/** GET /teacher/conference/{messageId}/participants elementi */
export interface ConferenceParticipant {
  userId: number;
  name?: string | null;
  joinedAt?: string | null;
}

/** GET /teacher/conference/{messageId}/participants javobi */
export interface ConferenceParticipants {
  messageId: number;
  courseId: number;
  startAt?: string | null;
  endedAt?: string | null;
  durationMinutes?: number | null;
  count?: number | null;
  participants?: ConferenceParticipant[] | null;
}

export interface DashboardStats {
  totalStudents: number;
  totalTeachers: number;
  totalCourses: number;
  totalLessons: number;
  totalBooks: number;
  activeStudentsToday: number;
  revenue: number;
}

// --- Landing (Oazis marketing sayti) — ikkala frontend uchun bitta kanonik kontrakt. ---
export type {
  BonusBook,
  Contacts as LandingContacts,
  Course as LandingCourseItem,
  CourseInfoItem,
  Feature as LandingFeature,
  Goal as LandingGoal,
  LandingContent,
  NavLink,
  Stat as LandingStat,
  Testimonial as LandingTestimonial,
} from '../../../shared/landing-content';

export interface LandingLead {
  id: number;
  name?: string | null;
  phone: string;
  status: LeadStatus;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export type LeadStatus = 'NEW' | 'PURCHASED' | 'REJECTED';

export interface LeadStats {
  total: number;
  newRequests: number;
  purchased: number;
  rejected: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

/** Masterklass holati: SCHEDULED → LIVE → ENDED (CANCELLED ro'yxatda kelmaydi) */
export type MasterclassStatus = 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED';

/** GET /admin/masterclasses, GET /teacher/masterclasses. Vaqtlar — "…Z" bilan tugaydigan UTC ISO satr. */
export interface Masterclass {
  id: number;
  title: string;
  description?: string | null;
  languageId?: number | null;
  languageName?: string | null;
  languageFlag?: string | null;
  teacherId?: number | null;
  teacherName?: string | null;
  teacherBio?: string | null;
  teacherAvatarUrl?: string | null;
  scheduledAt: string;
  durationMinutes: number;
  status: MasterclassStatus;
  startedAt?: string | null;
  endedAt?: string | null;
  recordingUrl?: string | null;
  participantCount?: number;
  reminderCount?: number;
}

/** GET /admin/masterclasses/{id}/participants */
export interface MasterclassParticipant {
  userId: number;
  name: string;
  avatarUrl?: string | null;
  joinedAt?: string | null;
}

/** GET /admin/masterclasses/subscriptions */
export interface MasterclassSubscription {
  id: number;
  userId: number;
  userName?: string | null;
  phone?: string | null;
  email?: string | null;
  startsAt: string;
  expiresAt: string;
  /** PAYMENT | ADMIN */
  source: string;
  active: boolean;
}
