export interface ImageAsset {
  url: string;
  fileId?: string;
}

export interface VehicleImage extends ImageAsset {
  order: number;
  isMain: boolean;
}

export interface Brand {
  _id: string;
  name: string;
  slug: string;
  logo?: ImageAsset;
  isPopular: boolean;
  isFeatured: boolean;
  order: number;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  logo?: ImageAsset;
  isPopular: boolean;
  isFeatured: boolean;
  order: number;
}

export interface VehicleCondition {
  overall: 'Excellent' | 'Good' | 'Fair';
  engine: 'Excellent' | 'Good' | 'Fair';
  tyres: 'Excellent' | 'Good' | 'Fair';
  battery: 'Excellent' | 'Good' | 'Fair';
}

export interface VehicleDocuments {
  insuranceValidUntil?: string | null;
  pucValidUntil?: string | null;
  registrationState: string;
  rtoCode: string;
  registrationNumberMasked: string;
  documentsVerified: boolean;
}

export interface Vehicle {
  _id: string;
  brand: Brand;
  category: Category;
  model: string;
  variant?: string;
  slug: string;
  manufactureYear: number;
  registrationYear: number;
  price: number;
  isNegotiable: boolean;
  engineCC: number;
  kmDriven: number;
  fuelType: 'Petrol' | 'Electric' | 'CNG' | 'Hybrid';
  transmission: 'Manual' | 'Automatic' | 'Semi-Automatic';
  colour: string;
  ownership: '1' | '2' | '3' | '4' | '5+';
  mileage?: number | null;
  condition?: VehicleCondition;
  description?: string;
  highlights: string[];
  documents?: VehicleDocuments;
  images: VehicleImage[];
  location: string;
  status: 'available' | 'reserved' | 'sold';
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Banner {
  _id?: string;
  title: string;
  subtitle: string;
  image?: ImageAsset;
  link: string;
  isActive: boolean;
  order: number;
}

export interface ApprovedClaims {
  vehicleInspection?: boolean;
  rcVerification?: boolean;
  insuranceVerification?: boolean;
  pucVerification?: boolean;
  rtoTransferSupport?: boolean;
  newVehicleWarranty?: boolean;
  authorisedDealerStatus?: boolean;
  customerTestimonials?: boolean;
}

export type LogoDisplayMode = 'logo_only' | 'wordmark_only' | 'both';
export type WebsiteTheme = 'default_red' | 'dark_premium' | 'light_modern' | 'sporty';

export interface SectionVisibility {
  headerLogo: boolean;
  headerWordmark: boolean;
  heroSection: boolean;
  heroBackgroundImage: boolean;
  heroTitle: boolean;
  heroDescription: boolean;
  heroCtaButtons: boolean;
  trustStrip: boolean;
  featuredVehicles: boolean;
  categoriesSection: boolean;
  recentVehicles: boolean;
  whyChooseUs: boolean;
  howItWorks: boolean;
  aboutSection: boolean;
  contactSection: boolean;
  footerSection: boolean;
}

export interface MaintenanceMode {
  enabled: boolean;
  message: string;
  updatedAt?: string | null;
}

export interface RoleDefinition {
  _id: string;
  name: string;
  displayName: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
  isDefaultLocked?: boolean;
  assignedUsersCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PermissionCatalogGroup {
  module: string;
  permissions: Array<{
    key: string;
    dotKey: string;
    label: string;
    description: string;
  }>;
}

export interface WebsiteSettings {
  _id?: string;
  shopName: string;
  heroTitle: string;
  heroDescription: string;
  heroCtaLabel?: string;
  heroCtaLink?: string;
  logo?: ImageAsset;
  logoDisplayMode?: LogoDisplayMode;
  theme?: WebsiteTheme;
  sectionVisibility?: SectionVisibility;
  maintenanceMode?: MaintenanceMode;
  heroImage?: ImageAsset;
  heroMobileImage?: ImageAsset;
  heroFocalPoint?: 'center' | 'top' | 'bottom' | 'left' | 'right';
  heroIsActive?: boolean;
  banners: Banner[];
  aboutContent: {
    heading: string;
    body: string;
    establishedYear: number;
    highlights: string[];
    images?: ImageAsset[];
  };
  approvedClaims?: ApprovedClaims;
  phone: string;
  secondaryPhone?: string;
  whatsapp: string;
  email: string;
  address: string;
  hours: string;
  openingTime?: string;
  closingTime?: string;
  weeklyOffDays?: string;
  mapLink: string;
  mapEmbedUrl?: string;
  whatsappEnabled?: boolean;
  floatingWhatsappEnabled?: boolean;
  callbackEnabled?: boolean;
  responseTimeMessage?: string;
  showContactPageMap?: boolean;
  showContactPageHours?: boolean;
  socialLinks: {
    instagram: string;
    facebook: string;
    youtube: string;
  };
  seoDefaults: {
    title: string;
    description: string;
    keywords: string[];
    ogImage?: ImageAsset;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface VehiclePagination {
  page: number;
  limit: number;
  totalRecords: number;
  totalPages: number;
}

export interface FacetItem {
  _id?: string;
  name?: string;
  slug?: string;
  value?: string;
  count: number;
}

export interface VehicleFacets {
  brands: FacetItem[];
  categories: FacetItem[];
  fuelTypes: FacetItem[];
  locations: FacetItem[];
  models: FacetItem[];
  priceRange: { min: number; max: number };
  yearRange: { min: number; max: number };
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
  meta: PaginationMeta | { isDuplicate?: boolean; code?: string } | null;
  pagination?: VehiclePagination;
  facets?: VehicleFacets;
}

export type VehicleSortOption =
  | 'newest'
  | 'oldest'
  | 'price_asc'
  | 'price_desc'
  | 'km_asc'
  | 'km_desc'
  | 'year_desc';

export interface PublicVehicleQuery {
  page?: number;
  limit?: number;
  search?: string;
  brand?: string;
  category?: string;
  model?: string;
  fuel?: string;
  ownership?: string;
  location?: string;
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  minKm?: number;
  maxKm?: number;
  minCC?: number;
  maxCC?: number;
  isFeatured?: boolean;
  sort?: VehicleSortOption;
}

export type EnquiryPageType = 'home' | 'inventory' | 'vehicle_detail' | 'contact' | 'other';
export type WhatsAppClickSource = 'floating_button' | 'vehicle_detail' | 'contact_page' | 'other';

export interface VehicleEnquiryPayload {
  customerName: string;
  mobile: string;
  email?: string;
  message?: string;
  preferredContact: 'Phone' | 'WhatsApp' | 'Email';
  vehicleId: string;
  pageUrl?: string;
  pageType?: EnquiryPageType;
  honeypot?: string;
  idempotencyKey?: string;
}

export interface ContactEnquiryPayload {
  customerName: string;
  mobile: string;
  email?: string;
  message: string;
  preferredContact: 'Phone' | 'WhatsApp' | 'Email';
  pageUrl?: string;
  pageType?: EnquiryPageType;
  honeypot?: string;
  idempotencyKey?: string;
}

export interface CallbackEnquiryPayload {
  customerName: string;
  mobile: string;
  preferredTimeSlot: 'Morning' | 'Afternoon' | 'Evening' | 'Any time';
  pageUrl?: string;
  pageType?: EnquiryPageType;
  honeypot?: string;
  idempotencyKey?: string;
}

export interface WhatsAppClickPayload {
  vehicleId?: string | null;
  pageUrl?: string;
  pageType?: EnquiryPageType;
  clickSource: WhatsAppClickSource;
  idempotencyKey?: string;
}

export interface PublicEnquiryResponse {
  success: boolean;
  message: string;
  enquiryId: string;
  duplicate: boolean;
  data: {
    id?: string;
    enquiryId: string;
    type: string;
    status: string;
    duplicate: boolean;
    vehicleSnapshot?: {
      title: string;
      brand: string;
      model: string;
      year: number;
      slug: string;
    } | null;
    createdAt?: string;
  };
}
