import { adminClient, requestSessionRefresh, setAccessToken } from './adminClient';
import type {
  ApiResponse,
  Brand,
  Category,
  MaintenanceMode,
  PermissionCatalogGroup,
  RoleDefinition,
  Vehicle,
  WebsiteSettings,
} from '@/types';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  isActive: boolean;
  lastLoginAt?: string | null;
  notificationPreferences?: {
    soundEnabled?: boolean;
  };
  hasCustomPermissions?: boolean;
  customPermissions?: string[];
  permissions: string[];
}

export interface AdminEnquiryNote {
  _id: string;
  text: string;
  by?: { _id: string; name: string; role: string } | string;
  at: string;
}

export interface AdminEnquiryFollowUp {
  _id: string;
  scheduledAt: string;
  note?: string;
  status: 'pending' | 'completed' | 'missed' | 'rescheduled';
  assignedTo?: { _id: string; name: string; role?: string } | null;
  createdBy?: { _id: string; name: string; role?: string } | null;
  completedAt?: string | null;
  completedBy?: { _id: string; name: string; role?: string } | null;
  completionNote?: string;
  rescheduledTo?: string | null;
  createdAt: string;
}

export interface AdminEnquiryHistoryEntry {
  action: string;
  details: string;
  by?: { _id: string; name: string; role?: string } | null;
  at: string;
}

export interface AdminEnquiry {
  _id: string;
  enquiryId: string;
  type: 'vehicle_enquiry' | 'vehicle' | 'contact' | 'callback' | 'whatsapp_click';
  status: string;
  customerName: string;
  mobile: string;
  email: string;
  customer?: { name: string; mobile: string; email: string };
  message: string;
  preferredContact: 'Phone' | 'WhatsApp' | 'Email';
  preferredTimeSlot?: string;
  vehicle?: {
    _id: string;
    model: string;
    variant?: string;
    manufactureYear: number;
    slug: string;
    price: number;
    status: string;
    images?: Array<{ url: string; isMain?: boolean }>;
    brand?: { name: string; slug?: string };
  } | null;
  vehicleSnapshot?: {
    title: string;
    brand: string;
    model: string;
    year: number;
    slug: string;
    priceAtEnquiry?: number | null;
    thumbnailUrl?: string;
  } | null;
  source?: {
    pageUrl?: string;
    pageType?: string;
    channel?: string;
    clickSource?: string;
  };
  isWhatsAppClick: boolean;
  assignedTo?: { _id: string; name: string; email: string; role: string } | null;
  assignedBy?: { _id: string; name: string; role: string } | null;
  assignedAt?: string | null;
  notes: AdminEnquiryNote[];
  followUpAt?: string | null;
  followUps?: AdminEnquiryFollowUp[];
  linkedSale?: {
    _id: string;
    saleId: string;
    finalPrice: number;
    saleDate: string;
    paymentMethod?: string;
  } | null;
  convertedAt?: string | null;
  history?: AdminEnquiryHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminSale {
  _id: string;
  saleId: string;
  vehicle: {
    _id: string;
    model: string;
    variant?: string;
    manufactureYear: number;
    slug: string;
    price: number;
    status: string;
    images?: Array<{ url: string; isMain?: boolean }>;
    brand?: { _id: string; name: string };
    category?: { _id: string; name: string };
  } | null;
  vehicleSnapshot?: {
    title: string;
    brand: string;
    model: string;
    variant?: string;
    manufactureYear?: number;
    registrationYear?: number;
    kmDriven?: number;
    colour?: string;
    slug?: string;
    thumbnailUrl?: string;
    askingPrice?: number | null;
  };
  enquiry?: {
    _id: string;
    enquiryId: string;
    status: string;
    customerName?: string;
    mobile?: string;
  } | null;
  finalPrice: number;
  saleDate: string;
  paymentMethod?: string;
  buyer: {
    name: string;
    mobile: string;
    email?: string;
    address?: string;
    remarks?: string;
  };
  soldBy?: { _id: string; name: string; email?: string; role?: string } | null;
  notes?: string;
  isReversed?: boolean;
  reversedAt?: string | null;
  reversedBy?: { _id: string; name: string } | null;
  reversalReason?: string;
  createdAt: string;
}

export interface ReportColumn {
  key: string;
  label: string;
  width?: number;
  type?: 'currency' | 'number';
  align?: 'left' | 'right';
}

export interface ReportDataResponse {
  reportKey: string;
  title: string;
  subtitle: string;
  filterSummary: string;
  generatedAt: string;
  kpis: Array<{ label: string; value: string; displayValue?: string }>;
  columns: ReportColumn[];
  rows: Array<Record<string, unknown>>;
}

export interface AdminNotification {
  _id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminVehicle extends Omit<Vehicle, 'condition' | 'documents'> {
  title?: string;
  purchasePrice?: number | null;
  discountNote?: string;
  engineType?: string;
  registrationNumberFull?: string;
  isPublished: boolean;
  isDeleted?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  condition?: {
    overall: 'Excellent' | 'Good' | 'Fair';
    mechanical?: 'Excellent' | 'Good' | 'Fair';
    exterior?: 'Excellent' | 'Good' | 'Fair';
    engine: 'Excellent' | 'Good' | 'Fair';
    tyres: 'Excellent' | 'Good' | 'Fair';
    battery: 'Excellent' | 'Good' | 'Fair';
    serviceHistoryAvailable?: boolean;
    conditionDescription?: string;
    inspectionNotes?: string;
  };
  documents?: {
    insuranceStatus?: 'Valid' | 'Expired' | 'Not Available';
    insuranceValidUntil?: string | null;
    pucStatus?: 'Valid' | 'Expired' | 'Not Available';
    pucValidUntil?: string | null;
    registrationState: string;
    rtoCode: string;
    registrationNumberMasked: string;
    documentsVerified: boolean;
    privateDocumentUrls?: Array<{ label: string; url: string; fileId: string }>;
  };
}

export interface DashboardStats {
  totalVehicles: number;
  availableVehicles: number;
  reservedVehicles: number;
  soldVehicles: number;
  publishedVehicles: number;
  unpublishedVehicles: number;
  totalEnquiries: number;
  newEnquiries: number;
  followUpEnquiries: number;
  convertedEnquiries?: number;
  conversionRate?: number;
  followUpDueToday?: number;
  overdueFollowUps?: number;
  salesCompleted?: number;
  totalRevenue?: number;
  avgSellingPrice?: number;
  inventoryStatusBreakdown: Array<{ status: string; count: number }>;
  enquiryStatusBreakdown: Array<{ status: string; count: number }>;
}

export interface RecentActivityData {
  recentlyAddedVehicles: Array<{
    _id: string;
    model: string;
    variant?: string;
    manufactureYear: number;
    price: number;
    status: string;
    isPublished: boolean;
    slug: string;
    createdAt: string;
    brand?: { name: string };
  }>;
  recentlyUpdatedVehicles: Array<{
    _id: string;
    model: string;
    manufactureYear: number;
    price: number;
    status: string;
    isPublished: boolean;
    updatedAt: string;
    brand?: { name: string };
  }>;
  latestEnquiries: Array<{
    _id: string;
    enquiryId: string;
    type: string;
    status: string;
    customerName: string;
    mobile: string;
    vehicleSnapshot?: { title?: string };
    createdAt: string;
  }>;
  recentSales?: Array<{
    _id: string;
    finalPrice: number;
    saleDate: string;
    vehicle?: { model: string; manufactureYear: number; brand?: { name: string } };
  }>;
  recentAudit?: Array<{
    _id: string;
    action: string;
    entity: string;
    entityId: string;
    userAt: string;
    actor?: { name: string; role: string };
  }>;
}

export interface CmsState {
  live: Partial<WebsiteSettings>;
  draft: Partial<WebsiteSettings> | null;
  hasDraft: boolean;
  cmsStatus: 'draft' | 'published' | 'archived';
  cmsPublishedAt: string;
  hasPreviousVersion: boolean;
}

export interface AdminCatalogItem extends Brand {
  description?: string;
  isActive: boolean;
  vehicleCount?: number;
}

export interface AuditLogEntry {
  _id: string;
  actor?: { _id: string; name: string; email: string; role: string } | null;
  action: string;
  entity: string;
  entityId: string;
  beforeSummary: unknown;
  afterSummary: unknown;
  ip: string;
  userAgent: string;
  userAt: string;
  createdAt: string;
}

const triggerBlobDownload = (blobData: BlobPart, contentType: string, filename: string) => {
  const blob = new Blob([blobData], { type: contentType });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};

export const adminService = {
  // Auth & Profile
  async login(email: string, password: string): Promise<AdminUser> {
    const { data } = await adminClient.post<ApiResponse<{ accessToken: string; user: AdminUser }>>(
      '/auth/login',
      { email, password }
    );
    setAccessToken(data.data.accessToken);
    return data.data.user;
  },

  async refresh(): Promise<AdminUser | null> {
    const { user } = await requestSessionRefresh<AdminUser>();
    return user;
  },

  async logout(): Promise<void> {
    try {
      await adminClient.post('/auth/logout');
    } finally {
      setAccessToken(null);
    }
  },

  async updateProfile(payload: { name?: string; phone?: string }): Promise<AdminUser> {
    const { data } = await adminClient.patch<ApiResponse<AdminUser>>('/auth/profile', payload);
    return data.data;
  },

  async changePassword(payload: { currentPassword: string; newPassword: string }): Promise<void> {
    await adminClient.post('/auth/change-password', payload);
  },

  // Dashboard & Global Search
  async getDashboardStats(params?: {
    from?: string;
    to?: string;
    category?: string;
    assignedTo?: string;
  }): Promise<DashboardStats> {
    const clean = params
      ? Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''))
      : undefined;
    const { data } = await adminClient.get<ApiResponse<DashboardStats>>('/admin/dashboard/stats', {
      params: clean,
    });
    return data.data;
  },

  async getDashboardInventoryDistribution(): Promise<{
    byStatus: Array<{ label: string; count: number }>;
    byCategory: Array<{ label: string; count: number }>;
    byFuelType: Array<{ label: string; count: number }>;
  }> {
    const { data } = await adminClient.get<
      ApiResponse<{
        byStatus: Array<{ label: string; count: number }>;
        byCategory: Array<{ label: string; count: number }>;
        byFuelType: Array<{ label: string; count: number }>;
      }>
    >('/admin/dashboard/inventory-distribution');
    return data.data;
  },

  async getDashboardMonthlyEnquiries(months = 6): Promise<
    Array<{ month: string; label: string; total: number; converted: number }>
  > {
    const { data } = await adminClient.get<
      ApiResponse<Array<{ month: string; label: string; total: number; converted: number }>>
    >('/admin/dashboard/monthly-enquiries', { params: { months } });
    return data.data;
  },

  async getDashboardMonthlySales(months = 6): Promise<
    Array<{ month: string; label: string; count: number; revenue: number }>
  > {
    const { data } = await adminClient.get<
      ApiResponse<Array<{ month: string; label: string; count: number; revenue: number }>>
    >('/admin/dashboard/monthly-sales', { params: { months } });
    return data.data;
  },

  async getDashboardFollowUps(limit = 10): Promise<
    Array<AdminEnquiry & { isOverdue?: boolean }>
  > {
    const { data } = await adminClient.get<ApiResponse<Array<AdminEnquiry & { isOverdue?: boolean }>>>(
      '/admin/dashboard/follow-ups',
      { params: { limit } }
    );
    return data.data;
  },

  async getRecentActivity(): Promise<RecentActivityData> {
    const { data } = await adminClient.get<ApiResponse<RecentActivityData>>(
      '/admin/dashboard/recent-activity'
    );
    return data.data;
  },

  async globalSearch(q: string) {
    const { data } = await adminClient.get<
      ApiResponse<{
        vehicles: Array<{
          _id: string;
          model: string;
          manufactureYear: number;
          price: number;
          status: string;
          brand?: { name: string };
        }>;
        enquiries: Array<{
          _id: string;
          enquiryId: string;
          customerName: string;
          mobile: string;
          status: string;
        }>;
      }>
    >('/admin/search', { params: { q } });
    return data.data;
  },

  // Uploads (ImageKit)
  async uploadImage(
    file: File,
    options?: {
      folder?: string;
      onProgress?: (percent: number) => void;
      signal?: AbortSignal;
    }
  ): Promise<{ url: string; fileId: string; thumbnailUrl?: string }> {
    const formData = new FormData();
    formData.append('image', file);
    if (options?.folder) formData.append('folder', options.folder);

    const { data } = await adminClient.post<
      ApiResponse<{ url: string; fileId: string; thumbnailUrl?: string }>
    >('/uploads/image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      signal: options?.signal,
      onUploadProgress: (evt) => {
        if (options?.onProgress && evt.total) {
          options.onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return data.data;
  },

  async deleteImage(fileId: string): Promise<void> {
    await adminClient.delete(`/uploads/${encodeURIComponent(fileId)}`);
  },

  // Vehicles
  async listVehicles(params: Record<string, string | number | undefined>) {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await adminClient.get<ApiResponse<AdminVehicle[]>>('/admin/vehicles', {
      params: clean,
    });
    return data;
  },

  async getVehicle(id: string): Promise<AdminVehicle> {
    const { data } = await adminClient.get<ApiResponse<AdminVehicle>>(`/admin/vehicles/${id}`);
    return data.data;
  },

  async createVehicle(payload: Record<string, unknown>): Promise<AdminVehicle> {
    const { data } = await adminClient.post<ApiResponse<AdminVehicle>>('/admin/vehicles', payload);
    return data.data;
  },

  async updateVehicle(id: string, payload: Record<string, unknown>): Promise<AdminVehicle> {
    const { data } = await adminClient.patch<ApiResponse<AdminVehicle>>(
      `/admin/vehicles/${id}`,
      payload
    );
    return data.data;
  },

  async updateVehicleStatus(id: string, status: 'available' | 'reserved' | 'sold'): Promise<AdminVehicle> {
    const { data } = await adminClient.patch<ApiResponse<AdminVehicle>>(
      `/admin/vehicles/${id}/status`,
      { status }
    );
    return data.data;
  },

  async updateVehiclePublication(id: string, isPublished: boolean): Promise<AdminVehicle> {
    const { data } = await adminClient.patch<ApiResponse<AdminVehicle>>(
      `/admin/vehicles/${id}/publication`,
      { isPublished }
    );
    return data.data;
  },

  async bulkUpdateVehicles(
    ids: string[],
    action: 'publish' | 'unpublish' | 'mark_available' | 'mark_reserved' | 'feature' | 'unfeature'
  ) {
    const { data } = await adminClient.patch<
      ApiResponse<{
        updatedCount: number;
        results: Array<{ id: string; success: boolean; message: string }>;
      }>
    >('/admin/vehicles/bulk', { ids, action });
    return data.data;
  },

  async deleteVehicle(id: string): Promise<void> {
    await adminClient.delete(`/admin/vehicles/${id}`);
  },

  async restoreVehicle(id: string): Promise<AdminVehicle> {
    const { data } = await adminClient.post<ApiResponse<AdminVehicle>>(
      `/admin/vehicles/${id}/restore`
    );
    return data.data;
  },

  async checkSlug(slug: string, excludeId?: string): Promise<{ slug: string; available: boolean }> {
    const { data } = await adminClient.post<ApiResponse<{ slug: string; available: boolean }>>(
      '/admin/vehicles/check-slug',
      { slug, ...(excludeId ? { excludeId } : {}) }
    );
    return data.data;
  },

  // Brands & Categories
  async listCatalog(
    type: 'brands' | 'categories',
    params: { search?: string; isActive?: string; page?: number; limit?: number } = {}
  ) {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await adminClient.get<ApiResponse<AdminCatalogItem[]>>(`/admin/${type}`, {
      params: clean,
    });
    return data;
  },

  async createCatalogItem(type: 'brands' | 'categories', payload: Record<string, unknown>) {
    const { data } = await adminClient.post<ApiResponse<Brand | Category>>(
      `/admin/${type}`,
      payload
    );
    return data.data;
  },

  async updateCatalogItem(
    type: 'brands' | 'categories',
    id: string,
    payload: Record<string, unknown>
  ) {
    const { data } = await adminClient.patch<ApiResponse<Brand | Category>>(
      `/admin/${type}/${id}`,
      payload
    );
    return data.data;
  },

  async deleteCatalogItem(type: 'brands' | 'categories', id: string): Promise<void> {
    await adminClient.delete(`/admin/${type}/${id}`);
  },

  // Enquiries
  async listEnquiries(params: {
    page?: number;
    limit?: number;
    type?: string;
    status?: string;
    assignedTo?: string;
    vehicle?: string;
    source?: string;
    from?: string;
    to?: string;
    followUpDue?: string;
    sort?: string;
    includeWhatsappClicks?: string;
    search?: string;
  }) {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await adminClient.get<ApiResponse<AdminEnquiry[]>>('/admin/enquiries', {
      params: clean,
    });
    return data;
  },

  async getEnquiry(id: string): Promise<AdminEnquiry> {
    const { data } = await adminClient.get<ApiResponse<AdminEnquiry>>(`/admin/enquiries/${id}`);
    return data.data;
  },

  async getEnquiryHistory(id: string): Promise<{ enquiryId: string; history: AdminEnquiryHistoryEntry[] }> {
    const { data } = await adminClient.get<
      ApiResponse<{ enquiryId: string; history: AdminEnquiryHistoryEntry[] }>
    >(`/admin/enquiries/${id}/history`);
    return data.data;
  },

  async listAssignableStaff(): Promise<Array<{ id: string; name: string; role: string }>> {
    const { data } = await adminClient.get<
      ApiResponse<Array<{ id: string; name: string; role: string }>>
    >('/admin/enquiries/staff-options');
    return data.data;
  },

  async updateEnquiryStatus(id: string, status: string, note?: string): Promise<AdminEnquiry> {
    const { data } = await adminClient.patch<ApiResponse<AdminEnquiry>>(
      `/admin/enquiries/${id}/status`,
      { status, ...(note ? { note } : {}) }
    );
    return data.data;
  },

  async assignEnquiry(id: string, assignedTo: string | null): Promise<AdminEnquiry> {
    const { data } = await adminClient.patch<ApiResponse<AdminEnquiry>>(
      `/admin/enquiries/${id}/assign`,
      { assignedTo }
    );
    return data.data;
  },

  async addEnquiryNote(id: string, text: string): Promise<AdminEnquiry> {
    const { data } = await adminClient.post<ApiResponse<AdminEnquiry>>(
      `/admin/enquiries/${id}/notes`,
      { text }
    );
    return data.data;
  },

  async updateFollowUp(id: string, followUpAt: string | null, note?: string): Promise<AdminEnquiry> {
    const { data } = await adminClient.patch<ApiResponse<AdminEnquiry>>(
      `/admin/enquiries/${id}/follow-up`,
      { followUpAt, ...(note ? { note } : {}) }
    );
    return data.data;
  },

  async scheduleFollowUp(
    id: string,
    payload: { scheduledAt: string; note?: string; assignedTo?: string | null }
  ): Promise<AdminEnquiry> {
    const { data } = await adminClient.post<ApiResponse<AdminEnquiry>>(
      `/admin/enquiries/${id}/follow-ups`,
      payload
    );
    return data.data;
  },

  async updateFollowUpEntry(
    id: string,
    followUpId: string,
    payload: { action: 'complete' | 'reschedule' | 'miss'; scheduledAt?: string; note?: string }
  ): Promise<AdminEnquiry> {
    const { data } = await adminClient.patch<ApiResponse<AdminEnquiry>>(
      `/admin/enquiries/${id}/follow-ups/${followUpId}`,
      payload
    );
    return data.data;
  },

  async downloadEnquiriesExport(params: Record<string, string | undefined>, format: 'csv' | 'xlsx') {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const res = await adminClient.get('/admin/enquiries/export', {
      params: { ...clean, format },
      responseType: 'blob',
    });
    const ext = format === 'xlsx' ? 'xlsx' : 'csv';
    triggerBlobDownload(
      res.data,
      String(res.headers['content-type'] || 'application/octet-stream'),
      `ssap-enquiries-${new Date().toISOString().slice(0, 10)}.${ext}`
    );
  },

  // Sales
  async listSales(params: {
    page?: number;
    limit?: number;
    from?: string;
    to?: string;
    soldBy?: string;
    brand?: string;
    category?: string;
    minPrice?: number | string;
    maxPrice?: number | string;
    paymentMethod?: string;
    includeReversed?: string;
    sort?: string;
    search?: string;
  }) {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await adminClient.get<
      ApiResponse<AdminSale[]> & {
        meta?: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
          summary?: { totalSales: number; totalRevenue: number; averageSellingPrice: number };
        };
      }
    >('/admin/sales', { params: clean });
    return data;
  },

  async getSale(id: string): Promise<AdminSale> {
    const { data } = await adminClient.get<ApiResponse<AdminSale>>(`/admin/sales/${id}`);
    return data.data;
  },

  async recordSale(payload: {
    vehicleId: string;
    enquiryId?: string | null;
    finalPrice: number;
    saleDate?: string;
    paymentMethod?: string;
    buyer: {
      name: string;
      mobile: string;
      email?: string;
      address?: string;
      remarks?: string;
    };
    notes?: string;
  }): Promise<AdminSale> {
    const { data } = await adminClient.post<ApiResponse<AdminSale>>('/admin/sales', payload);
    return data.data;
  },

  async reverseSale(
    id: string,
    payload: { reason: string; restoreStatus?: 'available' | 'reserved' }
  ): Promise<AdminSale> {
    const { data } = await adminClient.post<ApiResponse<AdminSale>>(`/admin/sales/${id}/reverse`, payload);
    return data.data;
  },

  async downloadSalesExport(params: Record<string, string | undefined>, format: 'csv' | 'xlsx') {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const res = await adminClient.get('/admin/sales/export', {
      params: { ...clean, format },
      responseType: 'blob',
    });
    triggerBlobDownload(
      res.data,
      String(res.headers['content-type'] || 'application/octet-stream'),
      `ssap-sales-${new Date().toISOString().slice(0, 10)}.${format}`
    );
  },

  // Reports
  async getReport(reportKey: string, params: Record<string, string | undefined> = {}): Promise<ReportDataResponse> {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await adminClient.get<ApiResponse<ReportDataResponse>>(
      `/admin/reports/${reportKey}`,
      { params: { ...clean, format: 'json' } }
    );
    return data.data;
  },

  async downloadReportExport(
    reportKey: string,
    params: Record<string, string | undefined>,
    format: 'csv' | 'xlsx' | 'pdf'
  ) {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const res = await adminClient.get(`/admin/reports/${reportKey}`, {
      params: { ...clean, format },
      responseType: 'blob',
    });
    triggerBlobDownload(
      res.data,
      String(res.headers['content-type'] || 'application/octet-stream'),
      `ssap-${reportKey}-${new Date().toISOString().slice(0, 10)}.${format}`
    );
  },

  // CMS & Settings
  async getCmsState(): Promise<CmsState> {
    const { data } = await adminClient.get<ApiResponse<CmsState>>('/admin/content');
    return data.data;
  },

  async saveCmsDraft(payload: Record<string, unknown>): Promise<CmsState> {
    const { data } = await adminClient.patch<ApiResponse<CmsState>>('/admin/content', payload);
    return data.data;
  },

  async publishCms(payload?: Record<string, unknown>): Promise<CmsState> {
    const { data } = await adminClient.post<ApiResponse<CmsState>>(
      '/admin/content/publish',
      payload || {}
    );
    return data.data;
  },

  async restorePreviousCms(): Promise<CmsState> {
    const { data } = await adminClient.post<ApiResponse<CmsState>>('/admin/content/restore');
    return data.data;
  },

  async getSettings(): Promise<WebsiteSettings & { imagekitConfigured?: boolean }> {
    const { data } = await adminClient.get<
      ApiResponse<WebsiteSettings & { imagekitConfigured?: boolean }>
    >('/admin/settings');
    return data.data;
  },

  async updateSettings(payload: Partial<WebsiteSettings>): Promise<WebsiteSettings> {
    const { data } = await adminClient.patch<ApiResponse<WebsiteSettings>>(
      '/admin/settings',
      payload
    );
    return data.data;
  },

  async updateMaintenanceMode(payload: { enabled: boolean; message?: string }): Promise<MaintenanceMode> {
    const { data } = await adminClient.patch<ApiResponse<MaintenanceMode>>(
      '/admin/settings/maintenance',
      payload
    );
    return data.data;
  },

  // Roles & Permissions
  async listRoles(): Promise<{ roles: RoleDefinition[]; catalog: PermissionCatalogGroup[] }> {
    const { data } = await adminClient.get<
      ApiResponse<{ roles: RoleDefinition[]; catalog: PermissionCatalogGroup[] }>
    >('/admin/roles');
    return data.data;
  },

  async createRole(payload: {
    name?: string;
    displayName: string;
    description?: string;
    permissions: string[];
  }): Promise<RoleDefinition> {
    const { data } = await adminClient.post<ApiResponse<RoleDefinition>>('/admin/roles', payload);
    return data.data;
  },

  async updateRole(
    id: string,
    payload: { displayName?: string; description?: string; permissions?: string[] }
  ): Promise<RoleDefinition> {
    const { data } = await adminClient.patch<ApiResponse<RoleDefinition>>(
      `/admin/roles/${id}`,
      payload
    );
    return data.data;
  },

  async restoreDefaultRole(id: string): Promise<RoleDefinition> {
    const { data } = await adminClient.post<ApiResponse<RoleDefinition>>(
      `/admin/roles/${id}/restore-default`
    );
    return data.data;
  },

  async deleteRole(id: string): Promise<void> {
    await adminClient.delete(`/admin/roles/${id}`);
  },

  // Users
  async listUsers(): Promise<AdminUser[]> {
    const { data } = await adminClient.get<ApiResponse<AdminUser[]>>('/admin/users');
    return data.data;
  },

  async getUser(id: string): Promise<AdminUser> {
    const { data } = await adminClient.get<ApiResponse<AdminUser>>(`/admin/users/${id}`);
    return data.data;
  },

  async createUser(payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: string;
    isActive?: boolean;
  }): Promise<AdminUser> {
    const { data } = await adminClient.post<ApiResponse<AdminUser>>('/admin/users', payload);
    return data.data;
  },

  async updateUser(
    id: string,
    payload: { name?: string; phone?: string; role?: string; isActive?: boolean }
  ): Promise<AdminUser> {
    const { data } = await adminClient.patch<ApiResponse<AdminUser>>(`/admin/users/${id}`, payload);
    return data.data;
  },

  async updateUserStatus(id: string, isActive: boolean): Promise<AdminUser> {
    const { data } = await adminClient.patch<ApiResponse<AdminUser>>(`/admin/users/${id}/status`, {
      isActive,
    });
    return data.data;
  },

  async resetUserPassword(id: string, newPassword: string): Promise<void> {
    await adminClient.post(`/admin/users/${id}/reset-password`, { newPassword });
  },

  async updateUserPermissions(id: string, permissions: string[]): Promise<AdminUser> {
    const { data } = await adminClient.patch<ApiResponse<AdminUser>>(
      `/admin/users/${id}/permissions`,
      { permissions }
    );
    return data.data;
  },

  async resetUserPermissions(id: string): Promise<AdminUser> {
    const { data } = await adminClient.post<ApiResponse<AdminUser>>(
      `/admin/users/${id}/permissions/reset`
    );
    return data.data;
  },

  // Notifications & Audit Logs
  async listNotifications(params?: { page?: number; limit?: number; unreadOnly?: string }): Promise<AdminNotification[]> {
    const { data } = await adminClient.get<ApiResponse<AdminNotification[]>>(
      '/admin/notifications',
      { params }
    );
    return data.data;
  },

  async markNotificationRead(id: string): Promise<void> {
    await adminClient.patch(`/admin/notifications/${id}/read`);
  },

  async markAllNotificationsRead(): Promise<void> {
    await adminClient.patch('/admin/notifications/read-all');
  },

  async updateNotificationPreferences(soundEnabled: boolean): Promise<{ soundEnabled: boolean }> {
    const { data } = await adminClient.patch<ApiResponse<{ soundEnabled: boolean }>>(
      '/admin/notifications/preferences',
      { soundEnabled }
    );
    return data.data;
  },

  async listAuditLogs(params: {
    page?: number;
    limit?: number;
    entity?: string;
    entityId?: string;
    action?: string;
    actor?: string;
    from?: string;
    to?: string;
    search?: string;
  }) {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '')
    );
    const { data } = await adminClient.get<ApiResponse<AuditLogEntry[]>>('/admin/audit-logs', {
      params: clean,
    });
    return data;
  },
};
