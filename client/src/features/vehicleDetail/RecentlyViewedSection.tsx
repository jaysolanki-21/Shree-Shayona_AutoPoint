import { useMemo } from 'react';
import { VehicleCard } from '@/components/common/VehicleCard';
import { useVehiclesBatch } from '@/hooks/usePublicData';
import { useAppSelector } from '@/store';

interface RecentlyViewedSectionProps {
  excludeVehicleId?: string;
}

export function RecentlyViewedSection({ excludeVehicleId }: RecentlyViewedSectionProps) {
  const entries = useAppSelector((state) => state.recentlyViewed.entries);

  const ids = useMemo(
    () =>
      entries
        .map((e) => e.id)
        .filter((id) => id !== excludeVehicleId)
        .slice(0, 8),
    [entries, excludeVehicleId]
  );

  const { data: vehicles = [], isLoading } = useVehiclesBatch(ids);

  if (ids.length === 0 || (!isLoading && vehicles.length === 0)) {
    return null;
  }

  return (
    <section className="mt-14 border-t border-border pt-10">
      <div>
        <p className="section-label">Your Browsing History</p>
        <h2 className="section-heading mt-1">Recently Viewed</h2>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {vehicles.slice(0, 4).map((vehicle) => (
          <VehicleCard key={vehicle._id} vehicle={vehicle} />
        ))}
      </div>
    </section>
  );
}
