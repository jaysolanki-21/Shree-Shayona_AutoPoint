import { apiClient } from './apiClient';
import type {
  ApiResponse,
  Brand,
  CallbackEnquiryPayload,
  Category,
  ContactEnquiryPayload,
  PublicEnquiryResponse,
  PublicVehicleQuery,
  Vehicle,
  VehicleEnquiryPayload,
  WebsiteSettings,
  WhatsAppClickPayload,
} from '@/types';

export const publicService = {
  async getSettings(): Promise<WebsiteSettings> {
    const { data } = await apiClient.get<ApiResponse<WebsiteSettings>>('/public/settings');
    return data.data;
  },

  async getBrands(): Promise<Brand[]> {
    const { data } = await apiClient.get<ApiResponse<Brand[]>>('/public/brands');
    return data.data;
  },

  async getCategories(): Promise<Category[]> {
    const { data } = await apiClient.get<ApiResponse<Category[]>>('/public/categories');
    return data.data;
  },

  async getVehicles(params: PublicVehicleQuery = {}, signal?: AbortSignal) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, val]) => val !== undefined && val !== '' && val !== null)
    );
    const { data } = await apiClient.get<ApiResponse<Vehicle[]>>('/public/vehicles', {
      params: cleanParams,
      signal,
    });
    return data;
  },

  async getVehicleBySlug(slug: string, signal?: AbortSignal): Promise<Vehicle> {
    const { data } = await apiClient.get<ApiResponse<Vehicle>>(`/public/vehicles/${slug}`, {
      signal,
    });
    return data.data;
  },

  async getSimilarVehicles(idOrSlug: string, signal?: AbortSignal): Promise<Vehicle[]> {
    const { data } = await apiClient.get<ApiResponse<Vehicle[]>>(
      `/public/vehicles/${idOrSlug}/similar`,
      { signal }
    );
    return data.data;
  },

  async getVehiclesBatch(ids: string[], signal?: AbortSignal): Promise<Vehicle[]> {
    if (!ids || ids.length === 0) return [];
    const { data } = await apiClient.get<ApiResponse<Vehicle[]>>('/public/vehicles/batch', {
      params: { ids: ids.join(',') },
      signal,
    });
    return data.data;
  },

  async submitVehicleEnquiry(payload: VehicleEnquiryPayload): Promise<PublicEnquiryResponse> {
    const { data } = await apiClient.post<PublicEnquiryResponse>(
      '/public/enquiries/vehicle',
      payload
    );
    return data;
  },

  async submitContactEnquiry(payload: ContactEnquiryPayload): Promise<PublicEnquiryResponse> {
    const { data } = await apiClient.post<PublicEnquiryResponse>(
      '/public/enquiries/contact',
      payload
    );
    return data;
  },

  async submitCallbackEnquiry(payload: CallbackEnquiryPayload): Promise<PublicEnquiryResponse> {
    const { data } = await apiClient.post<PublicEnquiryResponse>(
      '/public/enquiries/callback',
      payload
    );
    return data;
  },

  trackWhatsAppClick(payload: WhatsAppClickPayload): void {
    try {
      const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
      const url = `${baseURL}/public/enquiries/whatsapp-click`;
      const body = JSON.stringify(payload);
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([body], { type: 'application/json' });
        if (navigator.sendBeacon(url, blob)) return;
      }
      void fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // Never block WhatsApp navigation
    }
  },

  async downloadCataloguePdf(): Promise<void> {
    const res = await apiClient.get('/public/vehicles/catalogue.pdf', {
      responseType: 'blob',
      timeout: 60000,
    });
    const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'application/pdf' });
    if (blob.size === 0) {
      throw new Error('Generated PDF catalogue was empty. Please try again.');
    }
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'Shree-Shayona-Auto-Point-Vehicle-Catalogue.pdf';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
  },
};
