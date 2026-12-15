import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/Drawer';
import { FilterPanel } from './FilterPanel';
import type { VehicleFacets } from '@/types';
import type { ParsedInventoryFilters } from './useVehicleFilters';

interface MobileFilterDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appliedCount: number;
  filters: ParsedInventoryFilters;
  facets?: VehicleFacets;
  onApplyPatch: (patch: Record<string, string | number | string[] | undefined | null>) => void;
  onToggleMulti: (
    key: 'category' | 'brand' | 'fuel' | 'ownership' | 'location',
    value: string
  ) => void;
  onClearAll: () => void;
}

export function MobileFilterDrawer({
  open,
  onOpenChange,
  appliedCount,
  filters,
  facets,
  onApplyPatch,
  onToggleMulti,
  onClearAll,
}: MobileFilterDrawerProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerTrigger asChild>
        <Button type="button" variant="outline" className="lg:hidden">
          <SlidersHorizontal className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Filters</span>
          {appliedCount > 0 && (
            <span className="tabular-nums rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">
              {appliedCount}
            </span>
          )}
        </Button>
      </DrawerTrigger>

      <DrawerContent title="Filter Two-Wheelers">
        <div className="flex-1 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">
          <FilterPanel
            filters={filters}
            facets={facets}
            onApplyPatch={onApplyPatch}
            onToggleMulti={onToggleMulti}
            onClearAll={onClearAll}
            onCloseMobile={() => onOpenChange(false)}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
