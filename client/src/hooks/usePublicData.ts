import { useQuery } from '@tanstack/react-query';
import { publicService } from '@/services/publicService';
import type { PublicVehicleQuery } from '@/types';

export function usePublicSettings() {
  return useQuery({
    queryKey: ['public', 'settings'],
    queryFn: publicService.getSettings,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePublicBrands() {
  return useQuery({
    queryKey: ['public', 'brands'],
    queryFn: publicService.getBrands,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePublicCategories() {
  return useQuery({
    queryKey: ['public', 'categories'],
    queryFn: publicService.getCategories,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePublicVehicles(params: PublicVehicleQuery = {}) {
  return useQuery({
    queryKey: ['public', 'vehicles', params],
    queryFn: ({ signal }) => publicService.getVehicles(params, signal),
    staleTime: 30 * 1000,
  });
}

export function useSimilarVehicles(idOrSlug: string | undefined) {
  return useQuery({
    queryKey: ['public', 'similar', idOrSlug],
    queryFn: ({ signal }) => publicService.getSimilarVehicles(idOrSlug!, signal),
    enabled: Boolean(idOrSlug),
    staleTime: 60 * 1000,
  });
}

export function useVehiclesBatch(ids: string[]) {
  return useQuery({
    queryKey: ['public', 'vehicles-batch', ids],
    queryFn: ({ signal }) => publicService.getVehiclesBatch(ids, signal),
    enabled: ids.length > 0,
    staleTime: 30 * 1000,
  });
}
