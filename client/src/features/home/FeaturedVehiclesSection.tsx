import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, RotateCcw } from 'lucide-react';
import { VehicleCard } from '@/components/common/VehicleCard';
import { VehicleCardSkeleton } from '@/components/common/VehicleCardSkeleton';
import { Button } from '@/components/ui/Button';
import { resolveBusinessContact } from '@/constants/businessInfo';
import { usePublicSettings, usePublicVehicles } from '@/hooks/usePublicData';

export function FeaturedVehiclesSection() {
  const { data: settings } = usePublicSettings();
  const { data, isLoading, isError, refetch } = usePublicVehicles({
    isFeatured: true,
    limit: 6,
    sort: 'newest',
  });

  const vehicles = data?.data || [];
  const contact = resolveBusinessContact(settings);

  // Hide the section cleanly when there are no featured vehicles instead of rendering an empty container
  if (!isLoading && !isError && vehicles.length === 0) {
    return null;
  }

  return (
    <section
      data-reveal="up"
      className="mx-auto max-w-container px-4 py-14 sm:px-6"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="section-label">Showroom Picks</p>
          <h2 className="section-heading mt-1">Featured Two-Wheelers</h2>
          <p className="mt-1.5 text-sm text-muted sm:text-base">
            Highlighted new and second-hand vehicles available at our Katargam showroom.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/vehicles">
            View All Vehicles
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {isLoading ? (
        <div
          className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
          aria-label="Loading featured vehicles"
        >
          {Array.from({ length: 3 }).map((_, idx) => (
            <VehicleCardSkeleton key={idx} />
          ))}
        </div>
      ) : isError ? (
        <div className="mt-8 flex flex-col items-center rounded-card border border-border bg-surface px-6 py-8 text-center shadow-card">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/10 text-accent">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-lg font-bold text-ink">
            Could not load featured vehicles
          </h3>
          <p className="mt-1 max-w-md text-sm text-muted">
            Our showroom inventory service is temporarily unreachable. Retry loading or view all vehicles directly.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button type="button" onClick={() => refetch()}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
            <Button asChild variant="outline">
              <Link to="/vehicles">Browse Inventory</Link>
            </Button>
          </div>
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
    </section>
  );
}
