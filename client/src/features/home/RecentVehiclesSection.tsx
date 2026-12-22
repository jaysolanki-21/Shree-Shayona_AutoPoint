import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { VehicleCard } from '@/components/common/VehicleCard';
import { VehicleCardSkeleton } from '@/components/common/VehicleCardSkeleton';
import { Button } from '@/components/ui/Button';
import { resolveBusinessContact } from '@/constants/businessInfo';
import { usePublicSettings, usePublicVehicles } from '@/hooks/usePublicData';
import { useTranslation } from '@/hooks/useTranslation';

export function RecentVehiclesSection() {
  const { t } = useTranslation();
  const { data: settings } = usePublicSettings();
  const { data, isLoading } = usePublicVehicles({
    sort: 'newest',
    limit: 6,
  });

  const vehicles = data?.data || [];
  const contact = resolveBusinessContact(settings);

  if (!isLoading && vehicles.length === 0) {
    return null;
  }

  return (
    <section data-reveal="up" className="border-y border-border bg-surface">
      <div className="mx-auto max-w-container px-4 py-14 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="section-label">Fresh Arrivals</p>
            <h2 className="section-heading mt-1">{t('recentTitle')}</h2>
            <p className="mt-1.5 text-sm text-muted sm:text-base">{t('recentSub')}</p>
          </div>
          <Button asChild variant="outline">
            <Link to="/vehicles?sort=newest">
              {t('viewAll')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <VehicleCardSkeleton key={idx} />
            ))}
          </div>
        ) : (
          <div
            data-reveal-stagger
            className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {vehicles.map((vehicle) => (
              <div key={vehicle._id} data-reveal="up">
                <VehicleCard
                  vehicle={vehicle}
                  whatsappNumber={contact.whatsappEnabled ? contact.whatsapp : ''}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
