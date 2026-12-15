import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { cn } from '@/utils/cn';
import type { VehicleFacets } from '@/types';
import type { ParsedInventoryFilters } from './useVehicleFilters';

const OWNERSHIP_OPTIONS = [
  { value: '1', label: '1st Owner' },
  { value: '2', label: '2nd Owner' },
  { value: '3', label: '3rd Owner' },
  { value: '4+', label: '4th or more' },
];

const CC_PRESETS = [
  { label: 'Up to 110cc', min: 0, max: 110 },
  { label: '110–125cc', min: 110, max: 125 },
  { label: '125–160cc', min: 125, max: 160 },
  { label: '160–250cc', min: 160, max: 250 },
  { label: '250cc+', min: 250, max: undefined },
];

function FilterGroup({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border py-3.5 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-[36px] w-full items-center justify-between text-left text-sm font-semibold text-ink"
      >
        <span>{title}</span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-muted" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
        )}
      </button>
      {open && <div className="mt-3 space-y-2.5">{children}</div>}
    </div>
  );
}

interface FilterPanelProps {
  filters: ParsedInventoryFilters;
  facets?: VehicleFacets;
  onApplyPatch: (patch: Record<string, string | number | string[] | undefined | null>) => void;
  onToggleMulti: (
    key: 'category' | 'brand' | 'fuel' | 'ownership' | 'location',
    value: string
  ) => void;
  onClearAll: () => void;
  onCloseMobile?: () => void;
}

export function FilterPanel({
  filters,
  facets,
  onApplyPatch,
  onToggleMulti,
  onClearAll,
  onCloseMobile,
}: FilterPanelProps) {
  const [brandSearch, setBrandSearch] = useState('');
  const [modelSearch, setModelSearch] = useState('');
  const [minPrice, setMinPrice] = useState(filters.minPrice?.toString() || '');
  const [maxPrice, setMaxPrice] = useState(filters.maxPrice?.toString() || '');
  const [minYear, setMinYear] = useState(filters.minYear?.toString() || '');
  const [maxYear, setMaxYear] = useState(filters.maxYear?.toString() || '');
  const [minKm, setMinKm] = useState(filters.minKm?.toString() || '');
  const [maxKm, setMaxKm] = useState(filters.maxKm?.toString() || '');
  const [minCC, setMinCC] = useState(filters.minCC?.toString() || '');
  const [maxCC, setMaxCC] = useState(filters.maxCC?.toString() || '');
  const [rangeError, setRangeError] = useState<string | null>(null);

  useEffect(() => {
    setMinPrice(filters.minPrice?.toString() || '');
    setMaxPrice(filters.maxPrice?.toString() || '');
    setMinYear(filters.minYear?.toString() || '');
    setMaxYear(filters.maxYear?.toString() || '');
    setMinKm(filters.minKm?.toString() || '');
    setMaxKm(filters.maxKm?.toString() || '');
    setMinCC(filters.minCC?.toString() || '');
    setMaxCC(filters.maxCC?.toString() || '');
    setRangeError(null);
  }, [filters]);

  const applyRangeFilters = () => {
    const pMin = minPrice ? Number(minPrice) : undefined;
    const pMax = maxPrice ? Number(maxPrice) : undefined;
    const yMin = minYear ? Number(minYear) : undefined;
    const yMax = maxYear ? Number(maxYear) : undefined;
    const kMin = minKm ? Number(minKm) : undefined;
    const kMax = maxKm ? Number(maxKm) : undefined;
    const cMin = minCC ? Number(minCC) : undefined;
    const cMax = maxCC ? Number(maxCC) : undefined;

    if (pMin !== undefined && pMax !== undefined && pMin > pMax) {
      setRangeError('Minimum price cannot exceed maximum price.');
      return;
    }
    if (yMin !== undefined && yMax !== undefined && yMin > yMax) {
      setRangeError('Minimum year cannot exceed maximum year.');
      return;
    }
    if (kMin !== undefined && kMax !== undefined && kMin > kMax) {
      setRangeError('Minimum km cannot exceed maximum km.');
      return;
    }
    if (cMin !== undefined && cMax !== undefined && cMin > cMax) {
      setRangeError('Minimum CC cannot exceed maximum CC.');
      return;
    }

    setRangeError(null);
    onApplyPatch({
      minPrice: pMin,
      maxPrice: pMax,
      minYear: yMin,
      maxYear: yMax,
      minKm: kMin,
      maxKm: kMax,
      minCC: cMin,
      maxCC: cMax,
    });
    if (onCloseMobile) onCloseMobile();
  };

  const filteredBrands = (facets?.brands || []).filter((b) =>
    (b.name || '').toLowerCase().includes(brandSearch.trim().toLowerCase())
  );

  const filteredModels = (facets?.models || []).filter((m) =>
    (m.value || '').toLowerCase().includes(modelSearch.trim().toLowerCase())
  );

  const sliderMaxBound = Math.max(facets?.priceRange?.max || 250000, 200000);

  return (
    <div className="space-y-1">
      {/* 1. Category */}
      <FilterGroup title="Vehicle Category" defaultOpen>
        {(facets?.categories || []).length === 0 ? (
          <p className="text-xs text-muted">No active categories</p>
        ) : (
          <div className="space-y-1.5">
            {facets?.categories.map((cat) => {
              const slug = cat.slug || '';
              const checked = filters.categories.includes(slug);
              return (
                <label
                  key={slug}
                  className="flex min-h-[36px] cursor-pointer items-center justify-between gap-2 text-sm text-ink"
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleMulti('category', slug)}
                      className="h-4 w-4 rounded border-border accent-[#E5391F]"
                    />
                    <span>{cat.name}</span>
                  </span>
                  <span className="tabular-nums text-xs text-muted">{cat.count}</span>
                </label>
              );
            })}
          </div>
        )}
      </FilterGroup>

      {/* 2. Brand */}
      <FilterGroup title="Brand" defaultOpen>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <Input
            value={brandSearch}
            onChange={(e) => setBrandSearch(e.target.value)}
            placeholder="Search brands..."
            aria-label="Search brands"
            className="min-h-[38px] pl-8 text-xs"
          />
        </div>
        <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
          {filteredBrands.length === 0 ? (
            <p className="text-xs text-muted">No matching brands</p>
          ) : (
            filteredBrands.map((brand) => {
              const slug = brand.slug || '';
              const checked = filters.brands.includes(slug);
              return (
                <label
                  key={slug}
                  className="flex min-h-[36px] cursor-pointer items-center justify-between gap-2 text-sm text-ink"
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleMulti('brand', slug)}
                      className="h-4 w-4 rounded border-border accent-[#E5391F]"
                    />
                    <span>{brand.name}</span>
                  </span>
                  <span className="tabular-nums text-xs text-muted">{brand.count}</span>
                </label>
              );
            })
          )}
        </div>
      </FilterGroup>

      {/* 3. Model */}
      <FilterGroup title="Model" defaultOpen={Boolean(filters.model || filters.brands.length)}>
        <Input
          value={modelSearch}
          onChange={(e) => setModelSearch(e.target.value)}
          placeholder="Filter model list..."
          aria-label="Search models"
          className="min-h-[38px] text-xs"
        />
        <select
          aria-label="Select model"
          value={filters.model}
          onChange={(e) => onApplyPatch({ model: e.target.value || undefined })}
          className="min-h-[40px] w-full rounded-btn border border-border bg-surface px-3 text-sm text-ink"
        >
          <option value="">All Models</option>
          {filteredModels.map((m) => (
            <option key={m.value} value={m.value}>
              {m.value} ({m.count})
            </option>
          ))}
        </select>
      </FilterGroup>

      {/* 4. Price Range */}
      <FilterGroup title="Price Range (₹)" defaultOpen>
        <div className="space-y-2">
          <input
            type="range"
            min={0}
            max={sliderMaxBound}
            step={5000}
            aria-label="Maximum price slider"
            value={Number(maxPrice || sliderMaxBound)}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="w-full accent-[#E5391F]"
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number"
              min={0}
              placeholder="Min ₹"
              aria-label="Minimum price"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="min-h-[40px] text-xs tabular-nums"
            />
            <Input
              type="number"
              min={0}
              placeholder="Max ₹"
              aria-label="Maximum price"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="min-h-[40px] text-xs tabular-nums"
            />
          </div>
        </div>
      </FilterGroup>

      {/* 5. Manufacturing Year */}
      <FilterGroup title="Manufacturing Year" defaultOpen={false}>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            min={1996}
            max={new Date().getFullYear()}
            placeholder="From year"
            aria-label="Minimum year"
            value={minYear}
            onChange={(e) => setMinYear(e.target.value)}
            className="min-h-[40px] text-xs tabular-nums"
          />
          <Input
            type="number"
            min={1996}
            max={new Date().getFullYear()}
            placeholder="To year"
            aria-label="Maximum year"
            value={maxYear}
            onChange={(e) => setMaxYear(e.target.value)}
            className="min-h-[40px] text-xs tabular-nums"
          />
        </div>
      </FilterGroup>

      {/* 6. Kilometres Driven */}
      <FilterGroup title="Kilometres Driven" defaultOpen={false}>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="number"
            min={0}
            placeholder="Min km"
            aria-label="Minimum kilometres"
            value={minKm}
            onChange={(e) => setMinKm(e.target.value)}
            className="min-h-[40px] text-xs tabular-nums"
          />
          <Input
            type="number"
            min={0}
            placeholder="Max km"
            aria-label="Maximum kilometres"
            value={maxKm}
            onChange={(e) => setMaxKm(e.target.value)}
            className="min-h-[40px] text-xs tabular-nums"
          />
        </div>
      </FilterGroup>

      {/* 7. Fuel Type */}
      <FilterGroup title="Fuel Type" defaultOpen={false}>
        {(facets?.fuelTypes || []).map((fuel) => {
          const val = fuel.value || '';
          const checked = filters.fuels.includes(val);
          return (
            <label
              key={val}
              className="flex min-h-[36px] cursor-pointer items-center justify-between gap-2 text-sm text-ink"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleMulti('fuel', val)}
                  className="h-4 w-4 rounded border-border accent-[#E5391F]"
                />
                <span>{val}</span>
              </span>
              <span className="tabular-nums text-xs text-muted">{fuel.count}</span>
            </label>
          );
        })}
      </FilterGroup>

      {/* 8. Ownership */}
      <FilterGroup title="Ownership" defaultOpen={false}>
        {OWNERSHIP_OPTIONS.map((opt) => {
          const checked = filters.ownerships.includes(opt.value);
          return (
            <label
              key={opt.value}
              className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm text-ink"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggleMulti('ownership', opt.value)}
                className="h-4 w-4 rounded border-border accent-[#E5391F]"
              />
              <span>{opt.label}</span>
            </label>
          );
        })}
      </FilterGroup>

      {/* 9. Engine Capacity */}
      <FilterGroup title="Engine Capacity (CC)" defaultOpen={false}>
        <div className="flex flex-wrap gap-1.5">
          {CC_PRESETS.map((preset) => {
            const active =
              filters.minCC === preset.min &&
              (preset.max === undefined ? filters.maxCC === undefined : filters.maxCC === preset.max);
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  onApplyPatch({
                    minCC: active ? undefined : preset.min,
                    maxCC: active ? undefined : preset.max,
                  })
                }
                className={cn(
                  'rounded-btn border px-2.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'border-accent bg-accent text-white'
                    : 'border-border bg-canvas text-ink hover:border-ink/40'
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Input
            type="number"
            min={0}
            placeholder="Min CC"
            aria-label="Minimum CC"
            value={minCC}
            onChange={(e) => setMinCC(e.target.value)}
            className="min-h-[40px] text-xs tabular-nums"
          />
          <Input
            type="number"
            min={0}
            placeholder="Max CC"
            aria-label="Maximum CC"
            value={maxCC}
            onChange={(e) => setMaxCC(e.target.value)}
            className="min-h-[40px] text-xs tabular-nums"
          />
        </div>
      </FilterGroup>

      {/* 10. Location */}
      {(facets?.locations || []).length > 0 && (
        <FilterGroup title="Location" defaultOpen={false}>
          {facets?.locations.map((loc) => {
            const val = loc.value || '';
            const checked = filters.locations.includes(val);
            return (
              <label
                key={val}
                className="flex min-h-[36px] cursor-pointer items-center justify-between gap-2 text-sm text-ink"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleMulti('location', val)}
                    className="h-4 w-4 rounded border-border accent-[#E5391F]"
                  />
                  <span>{val}</span>
                </span>
                <span className="tabular-nums text-xs text-muted">{loc.count}</span>
              </label>
            );
          })}
        </FilterGroup>
      )}

      {rangeError && (
        <p role="alert" className="pt-2 text-xs font-medium text-accent">
          {rangeError}
        </p>
      )}

      <div className="flex gap-2 pt-4">
        <Button type="button" size="sm" className="flex-1" onClick={applyRangeFilters}>
          Apply Filters
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            onClearAll();
            if (onCloseMobile) onCloseMobile();
          }}
        >
          Clear All
        </Button>
      </div>
    </div>
  );
}
