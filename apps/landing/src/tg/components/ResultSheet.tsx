import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { PrimaryButton, SecondaryButton, Sheet, Spinner, StoreButtons } from './ui';

export type ResultTone = 'loading' | 'success' | 'pending' | 'warning';

const icons: Record<ResultTone, ReactNode> = {
  loading: <Spinner className="h-10 w-10" />,
  success: <CheckCircle2 className="h-12 w-12 text-primary" />,
  pending: <Clock className="h-12 w-12 text-amber-500" />,
  warning: <AlertCircle className="h-12 w-12 text-amber-500" />,
};

/** Natija/xabar oynasi: to'lovdan qaytish holati yoki xatolik. */
export function ResultSheet({
  tone,
  title,
  text,
  showStores = false,
  primary,
  secondary,
  onClose,
}: {
  tone: ResultTone;
  title: string;
  text: string;
  showStores?: boolean;
  primary?: { label: string; onClick: () => void };
  secondary?: { label: string; onClick: () => void };
  onClose: () => void;
}) {
  return (
    <Sheet label={title} onClose={onClose}>
      <div className="flex flex-col items-center gap-3 px-5 pb-5 pt-10 text-center" aria-live="polite">
        {icons[tone]}
        <h2 className="tg-text text-xl font-bold">{title}</h2>
        <p className="tg-hint text-sm leading-6">{text}</p>
        <div className="mt-2 w-full space-y-2.5 text-left">
          {showStores && <StoreButtons />}
          {primary && <PrimaryButton onClick={primary.onClick}>{primary.label}</PrimaryButton>}
          {secondary && (
            <SecondaryButton onClick={secondary.onClick}>{secondary.label}</SecondaryButton>
          )}
        </div>
      </div>
    </Sheet>
  );
}
