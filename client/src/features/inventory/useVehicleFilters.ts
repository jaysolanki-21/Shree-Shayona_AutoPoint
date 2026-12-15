import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { PublicVehicleQuery, VehicleSortOption } from '@/types';

const parseCsv = (val: string | null): string[] => {
  if (!val) return [];
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

const parseNum = (val: string | null): number | undefined => {
  if (!val) return undefined;
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

export interface ParsedInventoryFilters {
  search: string;
  categories: string[];
  brands: string[];
  model: string;
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  minKm?: number;
  maxKm?: number;
  fuels: string[];
  ownerships: string[];
  minCC?: number;
  maxCC?: number;
  locations: string[];
  sort: VehicleSortOption;
  page: number;
  limit: number;
}

export function useVehicleFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters: ParsedInventoryFilters = useMemo(
    () => ({
      search: searchParams.get('search') || '',
      categories: parseCsv(searchParams.get('category')),
      brands: parseCsv(searchParams.get('brand')),
      model: searchParams.get('model') || '',
      minPrice: parseNum(searchParams.get('minPrice')),
      maxPrice: parseNum(searchParams.get('maxPrice')),
      minYear: parseNum(searchParams.get('minYear')),
      maxYear: parseNum(searchParams.get('maxYear')),
      minKm: parseNum(searchParams.get('minKm')),
      maxKm: parseNum(searchParams.get('maxKm')),
      fuels: parseCsv(searchParams.get('fuel')),
      ownerships: parseCsv(searchParams.get('ownership')),
      minCC: parseNum(searchParams.get('minCC')),
      maxCC: parseNum(searchParams.get('maxCC')),
      locations: parseCsv(searchParams.get('location')),
      sort: (searchParams.get('sort') as VehicleSortOption) || 'newest',
      page: Math.max(1, parseNum(searchParams.get('page')) || 1),
      limit: Math.min(48, Math.max(1, parseNum(searchParams.get('limit')) || 12)),
    }),
    [searchParams]
  );

  const apiQuery: PublicVehicleQuery = useMemo(
    () => ({
      page: filters.page,
      limit: filters.limit,
      search: filters.search || undefined,
      category: filters.categories.length ? filters.categories.join(',') : undefined,
      brand: filters.brands.length ? filters.brands.join(',') : undefined,
      model: filters.model || undefined,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      minYear: filters.minYear,
      maxYear: filters.maxYear,
      minKm: filters.minKm,
      maxKm: filters.maxKm,
      fuel: filters.fuels.length ? filters.fuels.join(',') : undefined,
      ownership: filters.ownerships.length ? filters.ownerships.join(',') : undefined,
      minCC: filters.minCC,
      maxCC: filters.maxCC,
      location: filters.locations.length ? filters.locations.join(',') : undefined,
      sort: filters.sort,
    }),
    [filters]
  );

  const appliedCount = useMemo(() => {
    let count = 0;
    if (filters.search) count += 1;
    count += filters.categories.length;
    count += filters.brands.length;
    if (filters.model) count += 1;
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) count += 1;
    if (filters.minYear !== undefined || filters.maxYear !== undefined) count += 1;
    if (filters.minKm !== undefined || filters.maxKm !== undefined) count += 1;
    count += filters.fuels.length;
    count += filters.ownerships.length;
    if (filters.minCC !== undefined || filters.maxCC !== undefined) count += 1;
    count += filters.locations.length;
    return count;
  }, [filters]);

  const applyUpdates = useCallback(
    (patch: Record<string, string | number | string[] | undefined | null>, resetPage = true) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === null || value === '') {
          next.delete(key);
        } else if (Array.isArray(value)) {
          if (value.length === 0) {
            next.delete(key);
          } else {
            next.set(key, value.join(','));
          }
        } else {
          next.set(key, String(value));
        }
      }
      if (resetPage && !('page' in patch)) {
        next.delete('page');
      }
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  const toggleMulti = useCallback(
    (key: 'category' | 'brand' | 'fuel' | 'ownership' | 'location', value: string) => {
      const current = parseCsv(searchParams.get(key));
      const updated = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      applyUpdates({ [key]: updated }, true);
    },
    [searchParams, applyUpdates]
  );

  const clearAll = useCallback(() => {
    setSearchParams({});
  }, [setSearchParams]);

  return {
    filters,
    apiQuery,
    appliedCount,
    applyUpdates,
    toggleMulti,
    clearAll,
  };
}
