import { BellRing, CheckCircle2, MessageCircleQuestion, PlayCircle, Radio, Video } from 'lucide-react';
import { Section } from '../ui/Section';
import { Button } from '../ui/Button';
import {
  MASTERCLASS_DEFAULT_DAYS,
  MASTERCLASS_DEFAULT_PRICE,
  formatUzDay,
  type MasterclassInfo,
} from '../../lib/auth';

const formatSum = (n: number) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`;

const BENEFITS = [
  { icon: Radio, title: 'Jonli efirlar', text: "Tajribali ustozlar bilan real vaqtdagi masterklasslar." },
  { icon: MessageCircleQuestion, title: 'Savol-javob', text: "Efir davomida ustozga to'g'ridan-to'g'ri savol bering." },
  { icon: PlayCircle, title: 'Yozuvlar', text: "O'tib ketgan masterklasslarni yozuvda qayta ko'ring." },
  { icon: BellRing, title: 'Eslatmalar', text: 'Efir boshlanganda ilovada bildirishnoma olasiz.' },
];

/**
 * "Masterklass" obunasi bloki. Narx `GET /masterclasses/info`dan (kirgan foydalanuvchi uchun),
 * aks holda statik 99 000 so'm. Xarid oqimi kurs/kitob bilan bir xil (auth → CheckoutOverlay).
 */
export function Masterclass({
  info,
  buying,
  onBuy,
}: {
  info: MasterclassInfo | null;
  buying: boolean;
  onBuy: () => void;
}) {
  const price = info?.subscriptionPrice ?? MASTERCLASS_DEFAULT_PRICE;
  const days = info?.subscriptionDays ?? MASTERCLASS_DEFAULT_DAYS;
  const period = days === 30 ? 'oy' : `${days} kun`;
  const subscribed = info?.subscribed === true;
  const until = formatUzDay(info?.expiresAt);

  return (
    <Section
      id="masterclass"
      title="Masterklasslar"
      subtitle="Ustozlar bilan jonli masterklasslar — OAZIS ilovasida, bitta obuna bilan."
    >
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {BENEFITS.map((b) => (
            <div key={b.title} className="oz-card rounded-2xl border-2 border-gray-100 bg-white p-5 shadow-sm">
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-light text-primary">
                <b.icon className="h-5 w-5" />
              </span>
              <h3 className="text-base font-bold text-gray-900">{b.title}</h3>
              <p className="mt-1 text-sm leading-6 text-gray-500">{b.text}</p>
            </div>
          ))}
        </div>

        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-primary-dark p-7 text-white shadow-xl">
          <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10" />
          <span className="pointer-events-none absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-white/10" />
          <span className="relative inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold ring-1 ring-white/25">
            <Video className="h-3.5 w-3.5" /> Masterklass obunasi
          </span>
          <p className="relative mt-4 text-4xl font-extrabold tracking-tight">
            {formatSum(price)}
            <span className="ml-1 text-base font-semibold text-white/80">/ {period}</span>
          </p>
          <ul className="relative mt-5 space-y-2 text-sm text-white/90">
            <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Barcha jonli masterklasslarga kirish</li>
            <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Masterklass yozuvlarini ko'rish</li>
            <li className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Qayta xarid qilinsa muddat uzayadi</li>
          </ul>

          {subscribed && (
            <p className="relative mt-5 flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2.5 text-sm font-semibold ring-1 ring-white/25">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {until ? `Obunangiz faol · ${until}gacha` : 'Obunangiz faol'}
            </p>
          )}

          <Button
            variant="white"
            className="relative mt-6 w-full"
            onClick={onBuy}
            disabled={buying}
            attention={!subscribed}
          >
            {buying ? 'Tayyorlanmoqda...' : subscribed ? 'Uzaytirish' : 'Obunani sotib olish'}
          </Button>
          <p className="relative mt-3 text-center text-xs text-white/75">
            Masterklasslar OAZIS mobil ilovasida o'tadi.
          </p>
        </div>
      </div>
    </Section>
  );
}
