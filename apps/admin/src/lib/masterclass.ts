import api, { API_ORIGIN } from './api';
import { apiErrorMessage } from './errors';
import { parseServerDate } from './format';
import { toast } from '../stores/ui-store';

// Admin va ustoz panelidagi masterklass sahifalari uchun umumiy yordamchilar.

export type MasterclassFilter = 'all' | 'LIVE' | 'SCHEDULED' | 'ENDED';

export const MASTERCLASS_FILTERS: { key: MasterclassFilter; label: string }[] = [
  { key: 'all', label: 'Hammasi' },
  { key: 'LIVE', label: 'Jonli' },
  { key: 'SCHEDULED', label: 'Rejalashtirilgan' },
  { key: 'ENDED', label: 'Tugagan' },
];

/** Ro'yxat avtomatik yangilanish oralig'i */
export const MASTERCLASS_REFRESH_MS = 20_000;

const UZ_MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr',
];
const pad = (n: number) => String(n).padStart(2, '0');

/** "20-dekabr, 2026 · 19:00" — mahalliy vaqtda */
export function formatMasterclassDate(iso?: string | null): string {
  const d = parseServerDate(iso);
  if (!d) return '—';
  return `${d.getDate()}-${UZ_MONTHS[d.getMonth()]}, ${d.getFullYear()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "1 soat 30 daqiqa" */
export function formatDuration(min?: number | null): string {
  const m = Math.max(0, Math.round(Number(min) || 0));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h && rest) return `${h} soat ${rest} daqiqa`;
  if (h) return `${h} soat`;
  return `${rest} daqiqa`;
}

/** ISO (UTC) -> <input type="datetime-local"> qiymati (mahalliy vaqt) */
export function toLocalInputValue(iso?: string | null): string {
  const d = parseServerDate(iso);
  if (!d) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Jitsi xonasiga kirish: GET /masterclasses/{id}/join -> yangi oynada ochish.
 * Oyna so'rovdan OLDIN ochiladi — aks holda brauzer popup'ni bloklaydi.
 */
export async function joinMasterclass(id: number): Promise<void> {
  const win = window.open('', '_blank');
  try {
    const r = await api.get(`/masterclasses/${id}/join`);
    const data = (r.data?.data ?? r.data) as { url?: string } | null;
    const url = data?.url;
    if (!url) throw new Error('no url');
    if (win) {
      win.opener = null;
      win.location.href = url;
    } else {
      window.open(url, '_blank', 'noopener');
    }
  } catch (err) {
    win?.close();
    toast.error(apiErrorMessage(err, "Masterklassga kirib bo'lmadi."));
  }
}

/** Yozuv havolasi: to'liq URL yoki backenddagi nisbiy yo'l ("/files/...") */
export function recordingHref(url?: string | null): string {
  if (!url) return '';
  return url.startsWith('/') ? `${API_ORIGIN}${url}` : url;
}

export const unwrapList = <T,>(data: unknown): T[] => {
  const d = data as { data?: unknown } | null;
  const list = d && typeof d === 'object' && 'data' in d ? d.data : data;
  return Array.isArray(list) ? (list as T[]) : [];
};

export const unwrapItem = <T,>(data: unknown): T | null => {
  const d = data as { data?: unknown } | null;
  const v = d && typeof d === 'object' && 'data' in d ? d.data : data;
  return v && typeof v === 'object' ? (v as T) : null;
};
