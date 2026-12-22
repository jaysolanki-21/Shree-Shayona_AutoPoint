import { Clock, MapPin, ShieldCheck, Store } from 'lucide-react';

const TRUST_ITEMS = [
  {
    icon: ShieldCheck,
    title: 'Operating Since 1996',
    detail: 'Serving Surat riders for decades',
  },
  {
    icon: Store,
    title: 'New & Second-Hand',
    detail: 'Motorcycles & scooters in one showroom',
  },
  {
    icon: Clock,
    title: 'Open All 7 Days',
    detail: 'Monday – Sunday: 10:00 AM – 8:00 PM',
  },
  {
    icon: MapPin,
    title: 'Katargam Showroom',
    detail: 'Visit for viewing, test rides & enquiry',
  },
];

export function ShowroomTrustStrip() {
  return (
    <section
      data-reveal="fade"
      aria-label="Dealership Highlights"
      className="border-t border-white/10 bg-ink text-white"
    >
      <div className="mx-auto max-w-container px-4 py-4 sm:px-6">
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-btn border border-white/10 bg-charcoal text-accent">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight text-white">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-white/70">{item.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
