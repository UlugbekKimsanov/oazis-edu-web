import { useState } from 'react';
import { CalendarClock, Clock, Users, BellRing } from 'lucide-react';
import Flag from '../ui/Flag';
import { fileUrl } from '../../lib/api';
import { formatNumber } from '../../lib/format';
import { formatDuration, formatMasterclassDate } from '../../lib/masterclass';
import type { Masterclass, MasterclassStatus } from '../../lib/types';

// Admin va ustoz panelidagi masterklass sahifalari uchun umumiy komponentlar.

const STATUS_STYLE: Record<MasterclassStatus, { cls: string; label: string }> = {
  LIVE: { cls: 'bg-red-50 text-red-600 ring-red-200', label: 'Hozir efirda' },
  SCHEDULED: { cls: 'bg-amber-50 text-amber-700 ring-amber-200', label: 'Rejalashtirilgan' },
  ENDED: { cls: 'bg-gray-100 text-gray-600 ring-gray-200', label: 'Tugagan' },
  CANCELLED: { cls: 'bg-gray-100 text-gray-500 ring-gray-200', label: 'Bekor qilingan' },
};

export function MasterclassStatusBadge({ status }: { status: MasterclassStatus }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.SCHEDULED;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${s.cls}`}>
      {status === 'LIVE' && (
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
        </span>
      )}
      {s.label}
    </span>
  );
}

/** Ustoz avatari yoki bosh harfi */
export function TeacherAvatar({ name, url, size = 32 }: { name?: string | null; url?: string | null; size?: number }) {
  const [err, setErr] = useState(false);
  const initial = (name?.trim()?.[0] ?? '?').toUpperCase();
  if (url && !err) {
    return (
      <img
        src={fileUrl(url)}
        alt=""
        onError={() => setErr(true)}
        className="shrink-0 rounded-full object-cover ring-1 ring-black/5"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-[var(--primary-light)] font-bold text-[var(--primary)]"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {initial}
    </span>
  );
}

/** Masterklass kartasining asosiy ma'lumot qismi (amallar `children` orqali beriladi) */
export function MasterclassCard({
  mc,
  showCounts = true,
  children,
}: {
  mc: Masterclass;
  showCounts?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={`flex flex-col rounded-xl border bg-white p-5 transition-shadow hover:shadow-sm ${
        mc.status === 'LIVE' ? 'border-red-200 ring-1 ring-red-100' : 'border-gray-200'
      }`}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-sm text-gray-600">
          {mc.languageFlag || mc.languageName ? (
            <>
              <Flag emoji={mc.languageFlag ?? undefined} height={16} />
              <span className="truncate">{mc.languageName ?? '—'}</span>
            </>
          ) : (
            <span className="text-gray-400">Til ko'rsatilmagan</span>
          )}
        </div>
        <MasterclassStatusBadge status={mc.status} />
      </div>

      <h3 className="break-words text-base font-semibold text-gray-900">{mc.title}</h3>
      {mc.description && (
        <p className="mt-1 line-clamp-2 whitespace-pre-line break-words text-sm text-gray-500">{mc.description}</p>
      )}

      <div className="mt-3 flex items-center gap-2">
        <TeacherAvatar name={mc.teacherName} url={mc.teacherAvatarUrl} size={28} />
        <span className="truncate text-sm font-medium text-gray-700">{mc.teacherName || 'Ustoz belgilanmagan'}</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-500">
        <span className="flex items-center gap-1.5">
          <CalendarClock size={13} className="text-gray-400" /> {formatMasterclassDate(mc.scheduledAt)}
        </span>
        <span className="flex items-center gap-1.5">
          <Clock size={13} className="text-gray-400" /> {formatDuration(mc.durationMinutes)}
        </span>
        {showCounts && (
          <>
            <span className="flex items-center gap-1.5" title="Qatnashchilar">
              <Users size={13} className="text-gray-400" /> {formatNumber(mc.participantCount)} qatnashchi
            </span>
            <span className="flex items-center gap-1.5" title="Eslatma qo'yganlar">
              <BellRing size={13} className="text-gray-400" /> {formatNumber(mc.reminderCount)} eslatma
            </span>
          </>
        )}
      </div>

      {children && <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-3">{children}</div>}
    </div>
  );
}
