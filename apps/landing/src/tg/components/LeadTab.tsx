import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { LeadForm } from '../../components/forms/LeadForm';
import { landingContent, type LandingContent } from '../../data/landing';
import { fetchLandingContent } from '../../lib/api';
import { haptic } from '../telegram';

/**
 * "Ma'lumot olish" — landing'dagi ariza formasi (ism + telefon), matnlari admin
 * paneldagi landing kontentidan olinadi. Forma oq kartada (landing uslubida) turadi.
 */
export function LeadTab({ initialName }: { initialName: string }) {
  const [content, setContent] = useState<LandingContent>(landingContent);

  useEffect(() => {
    let active = true;
    fetchLandingContent().then((data) => {
      if (active) setContent(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const { cta, leadForm } = content;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-gradient-to-br from-primary to-primary-dark p-5 text-white">
        <MessageCircle className="h-8 w-8 opacity-90" />
        <h2 className="mt-3 text-xl font-bold leading-snug">{cta.title}</h2>
        {cta.description && <p className="mt-2 text-sm leading-6 text-white/85">{cta.description}</p>}
      </section>
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <LeadForm
          nameLabel={cta.nameLabel}
          phoneLabel={cta.phoneLabel}
          submitLabel={cta.submitLabel}
          copy={leadForm}
          initialName={initialName}
          onSuccess={() => haptic('success')}
        />
      </section>
    </div>
  );
}
