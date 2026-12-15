import { X } from 'lucide-react';
import { formatINR, formatKm } from '@/utils/formatters';
import type { VehicleFacets } from '@/types';
import type { ParsedInventoryFilters } from './useVehicleFilters';

interface Chip {
  key: string;
  label: string;
  onRemove: () => void;
}

interface ActiveFilterChipsProps {
  filters: ParsedInventoryFilters;
  facets?: VehicleFacets;
  onApplyPatch: (patch: Record<string, string | number | string[] | undefined | null>) => void;
  onToggleMulti: (
    key: 'category' | 'brand' | 'fuel' | 'ownership' | 'location',
    value: string
  ) => void;
  onClearAll: () => void;
}

export function ActiveFilterChips({
  filters,
  facets,
  onApplyPatch,
  onToggleMulti,
  onClearAll,
}: ActiveFilterChipsProps) {
  const categoryMap = new Map((facets?.categories || []).map((c) => [c.slug, c.name]));
  const brandMap = new Map((facets?.brands || []).map((b) => [b.slug, b.name]));

  const chips: Chip[] = [];

  if (filters.search) {
    chips.push({
      key: 'search',
      label: `Search: "${filters.search}"`,
      onRemove: () => onApplyPatch({ search: undefined }),
    });
  }

  for (const slug of filters.categories) {
    chips.push({
      key: `cat-${slug}`,
      label: categoryMap.get(slug) || slug,
      onRemove: () => onToggleMulti('category', slug),
    });
  }

  for (const slug of filters.brands) {
    chips.push({
      key: `brand-${slug}`,
      label: brandMap.get(slug) || slug,
      onRemove: () => onToggleMulti('brand', slug),
    });
  }

  if (filters.model) {
    chips.push({
      key: 'model',
      label: `Model: ${filters.model}`,
      onRemove: () => onApplyPatch({ model: undefined }),
    });
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const minStr = filters.minPrice !== undefined ? formatINR(filters.minPrice) : '₹ 0';
    const maxStr = filters.maxPrice !== undefined ? formatINR(filters.maxPrice) : 'Any';
    chips.push({
      key: 'price',
      label: `${minStr} – ${maxStr}`,
      onRemove: () => onApplyPatch({ minPrice: undefined, maxPrice: undefined }),
    });
  }

  if (filters.minYear !== undefined || filters.maxYear !== undefined) {
    chips.push({
      key: 'year',
      label: `${filters.minYear ?? 'Any'}–${filters.maxYear ?? 'Present'}`,
      onRemove: () => onApplyPatch({ minYear: undefined, maxYear: undefined }),
    });
  }

  if (filters.minKm !== undefined || filters.maxKm !== undefined) {
    const minStr = filters.minKm !== undefined ? formatKm(filters.minKm) : '0 km';
    const maxStr = filters.maxKm !== undefined ? formatKm(filters.maxKm) : 'Any';
    chips.push({
      key: 'km',
      label: `${minStr} – ${maxStr}`,
      onRemove: () => onApplyPatch({ minKm: undefined, maxKm: undefined }),
    });
  }

  for (const f of filters.fuels) {
    chips.push({
      key: `fuel-${f}`,
      label: f,
      onRemove: () => onToggleMulti('fuel', f),
    });
  }

  for (const o of filters.ownerships) {
    chips.push({
      key: `own-${o}`,
      label: o === '4+' ? '4th+ Owner' : `${o} Owner`,
      onRemove: () => onToggleMulti('ownership', o),
    });
  }

  if (filters.minCC !== undefined || filters.maxCC !== undefined) {
    chips.push({
      key: 'cc',
      label: `${filters.minCC ?? 0}–${filters.maxCC ?? '250+'} cc`,
      onRemove: () => onApplyPatch({ minCC: undefined, maxCC: undefined }),
    });
  }

  for (const loc of filters.locations) {
    chips.push({
      key: `loc-${loc}`,
      label: loc,
      onRemove: () => onToggleMulti('location', loc),
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={chip.onRemove}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink transition-colors hover:border-ink/40 hover:bg-canvas"
        >
          <span>{chip.label}</span>
          <X className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
        </button>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="min-h-[34px] px-2 text-xs font-semibold text-accent hover:underline"
      >
        Clear All
      </button>
    </div>
  );
}
