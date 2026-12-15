import { VehicleCard } from '@/components/common/VehicleCard';
import { VehicleCardSkeleton } from '@/components/common/VehicleCardSkeleton';
import { useSimilarVehicles } from '@/hooks/usePublicData';

interface SimilarVehiclesSectionProps {
  vehicleId: string;
}

export function SimilarVehiclesSection({ vehicleId }: SimilarVehiclesSectionProps) {
  const { data: vehicles = [], isLoading } = useSimilarVehicles(vehicleId);

  if (!isLoading && vehicles.length === 0) {
    return null;
  }

  return (
    <section className="mt-14 border-t border-border pt-10">
      <div>
        <p className="section-label">Recommended Matches</p>
        <h2 className="section-heading mt-1">You May Also Like</h2>
        <p className="mt-1 text-sm text-muted">
          Explore other vehicles that match your preferences.
        </p>
      </div>

      {isLoading ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <VehicleCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {vehicles.map((vehicle) => (
            <VehicleCard key={vehicle._id} vehicle={vehicle} />
          ))}
        </div>
      )}
    </section>
  );
}
