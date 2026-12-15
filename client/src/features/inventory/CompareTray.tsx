import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Camera, GitCompare, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearCompare, removeFromCompare, syncCompareIds } from '@/store/compareSlice';
import { useVehiclesBatch } from '@/hooks/usePublicData';
import { getOptimizedImageUrl } from '@/utils/imagekit';

export function CompareTray() {
  const dispatch = useAppDispatch();
  const { ids, previews } = useAppSelector((state) => state.compare);
  const { data: liveVehicles, isSuccess } = useVehiclesBatch(ids);

  useEffect(() => {
    if (isSuccess && liveVehicles) {
      const validIds = liveVehicles.map((v) => v._id);
      if (validIds.length !== ids.length) {
        dispatch(syncCompareIds(validIds));
      }
    }
  }, [isSuccess, liveVehicles, ids.length, dispatch]);

  if (ids.length === 0) return null;

  const displayItems =
    liveVehicles && liveVehicles.length > 0
      ? liveVehicles
      : ids.map((id) => previews[id]).filter(Boolean);

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/15 bg-charcoal/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-white shadow-card-hover backdrop-blur-sm">
      <div className="mx-auto flex max-w-container flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/80">
            <GitCompare className="h-4 w-4 text-accent" aria-hidden="true" />
            <span className="tabular-nums">Compare ({ids.length}/3)</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {displayItems.map((vehicle) => {
              const img =
                vehicle.images?.find((i) => i.isMain)?.url || vehicle.images?.[0]?.url;
              return (
                <div
                  key={vehicle._id}
                  className="flex items-center gap-2 rounded-btn border border-white/15 bg-ink px-2.5 py-1.5 text-xs"
                >
                  {img ? (
                    <img
                      src={getOptimizedImageUrl(img, { width: 64, height: 48 })}
                      alt=""
                      className="h-6 w-8 rounded object-cover"
                    />
                  ) : (
                    <Camera className="h-4 w-4 text-white/50" aria-hidden="true" />
                  )}
                  <span className="max-w-[110px] truncate font-medium">
                    {vehicle.brand?.name} {vehicle.model}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${vehicle.model} from compare`}
                    onClick={() => dispatch(removeFromCompare(vehicle._id))}
                    className="rounded p-0.5 text-white/60 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outlineDark"
            size="sm"
            onClick={() => dispatch(clearCompare())}
          >
            Clear All
          </Button>
          <Button asChild size="sm">
            <Link to="/compare">Compare Now ({ids.length})</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
