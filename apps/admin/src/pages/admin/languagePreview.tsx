import { useState } from 'react';
import { ArrowRight, GraduationCap, PlayCircle } from 'lucide-react';
import Flag from '../../components/ui/Flag';
import { formatNumber } from '../../lib/format';
import { langGradient } from './languagePreviewUtils';

// ─────────────────────────────────────────────────────────────
// Tillar sahifasi (LanguagesPage) va "Tillar sahifasi foni" kartasi
// (LanguagesPageBackgroundCard) uchun umumiy mobil preview yordamchilari.
// ─────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────
// Mobil ilovadagi til kartasi ko'rinishi (all_languages_screen.dart _LanguageCard):
// ixcham gorizontal karta — chapda 16:9 muqova (yoki gradient + bayroq), o'ngda nom,
// 1 qatorli tavsif, ikonka bilan kurs/dars soni va til rangidagi strelka.
// ─────────────────────────────────────────────────────────────
export function LanguageCardPreview({
  name, flagEmoji, description, coverUrl, courseCount, lessonCount,
}: {
  name: string;
  flagEmoji?: string;
  description?: string;
  coverUrl?: string;
  courseCount: number;
  lessonCount: number;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const [from, to] = langGradient(name);
  const showImg = !!coverUrl && failed !== coverUrl;

  return (
    <div
      className="mx-auto flex max-w-[358px] items-center gap-3 rounded-[18px] bg-white p-2.5"
      style={{ boxShadow: '0 1px 0 rgba(31,122,85,0.04), 0 8px 24px -12px rgba(31,122,85,0.18)' }}
    >
      <div className="relative h-[63px] w-[112px] shrink-0 overflow-hidden rounded-xl">
        {showImg ? (
          <img
            src={coverUrl}
            alt=""
            onError={() => setFailed(coverUrl ?? null)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
          >
            <Flag emoji={flagEmoji || '🌐'} height={26} />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15.5px] font-extrabold leading-snug text-[#0F2A20]">{name}</p>
        {description && <p className="mt-0.5 truncate text-[12px] text-[#6E827A]">{description}</p>}
        <div className="mt-1.5 flex items-center gap-3 text-[12px] font-bold text-[#6E827A]">
          <span className="flex items-center gap-1">
            <GraduationCap size={15} style={{ color: to }} /> {formatNumber(courseCount)} kurs
          </span>
          <span className="flex items-center gap-1">
            <PlayCircle size={15} style={{ color: to }} /> {formatNumber(lessonCount)} dars
          </span>
        </div>
      </div>
      <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full" style={{ background: to }}>
        <ArrowRight size={16} className="text-white" />
      </span>
    </div>
  );
}
