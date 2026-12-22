import { useTranslation } from '@/hooks/useTranslation';
import type { WebsiteSettings } from '@/types';

interface HowItWorksSectionProps {
  settings?: WebsiteSettings;
}

export function HowItWorksSection({ settings }: HowItWorksSectionProps) {
  const { t } = useTranslation();
  const claims = settings?.approvedClaims || {};

  const steps = [
    {
      step: '01',
      title: 'Browse live stock',
      description:
        'Explore available new and second-hand motorcycles and scooters by category, brand, budget, and year.',
    },
    {
      step: '02',
      title: 'Enquire or WhatsApp',
      description:
        'Submit an enquiry without creating an account, request a callback, or contact our team on WhatsApp.',
    },
    {
      step: '03',
      title: 'Visit the showroom',
      description:
        'Come to Sardar Complex, Katargam to see the vehicle in person and discuss availability with our staff.',
    },
    {
      step: '04',
      title: 'Complete your deal in person',
      description: claims.rtoTransferSupport
        ? 'Finalize pricing at our showroom desk with guided RTO transfer assistance.'
        : 'Ask our showroom team about the purchase, documentation, and transfer process.',
    },
  ];

  return (
    <section data-reveal="up" className="mx-auto max-w-container px-4 py-14 sm:px-6">
      <div className="max-w-2xl">
        <p className="section-label">Simple Process</p>
        <h2 className="section-heading mt-1">{t('howTitle')}</h2>
      </div>

      <ol data-reveal-stagger className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
        {steps.map((item, idx) => (
          <li key={item.step} data-reveal="up" className="relative flex flex-col">
            <div className="flex items-center gap-3">
              <span className="tabular-nums flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-charcoal font-display text-lg font-bold text-white">
                {item.step}
              </span>
              {idx < steps.length - 1 && (
                <div aria-hidden="true" className="hidden h-px flex-1 bg-border lg:block" />
              )}
            </div>
            <h3 className="mt-4 text-base font-bold text-ink">{item.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.description}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
