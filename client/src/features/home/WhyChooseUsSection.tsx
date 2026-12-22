import { FileText, Handshake, ShieldCheck, Store } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';
import type { WebsiteSettings } from '@/types';

interface WhyChooseUsSectionProps {
  settings?: WebsiteSettings;
}

export function WhyChooseUsSection({ settings }: WhyChooseUsSectionProps) {
  const { t } = useTranslation();
  const claims = settings?.approvedClaims || {};

  const items = [
    {
      icon: ShieldCheck,
      title: 'Operating since 1996',
      description:
        'A long-standing Katargam, Surat two-wheeler showroom focused on face-to-face dealing.',
    },
    {
      icon: Store,
      title: 'New & second-hand choices',
      description: claims.vehicleInspection
        ? 'Both new and second-hand motorcycles and scooters undergo physical showroom checks.'
        : 'Explore available new and second-hand motorcycles and scooters and contact our showroom for details.',
    },
    {
      icon: FileText,
      title: 'Vehicle & documentation details',
      description:
        claims.rcVerification || claims.insuranceVerification || claims.pucVerification
          ? 'RC, insurance and PUC status details are verified and shared with buyers at the showroom.'
          : 'Contact our team for vehicle history, RC, insurance, and PUC documentation details.',
    },
    {
      icon: Handshake,
      title: 'Direct showroom dealing',
      description: claims.rtoTransferSupport
        ? 'Inspect the vehicle in person and complete your deal with showroom RTO transfer assistance.'
        : 'Ask our showroom team about pricing, test rides, and the purchase and transfer process.',
    },
  ];

  return (
    <section data-reveal="up" className="bg-charcoal text-white">
      <div className="mx-auto max-w-container px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-4">
            <p className="section-label">Dealership Overview</p>
            <h2 className="mt-1 font-display text-3xl font-bold uppercase tracking-tight text-white sm:text-4xl">
              {t('whyTitle')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-white/75">
              Practical neighbourhood dealership support without account sign-ups or hidden steps.
            </p>
          </div>

          <div
            data-reveal-stagger
            className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:col-span-8"
          >
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  data-reveal="up"
                  className="flex items-start gap-3.5 border-l-2 border-accent/60 pl-4"
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-btn bg-white/10 text-accent">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">{item.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-white/75">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
