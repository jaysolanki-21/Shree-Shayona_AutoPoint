import type { WebsiteSettings } from '@/types';

export const OFFICIAL_BUSINESS_INFO = {
  shopName: 'SHREE SHAYONA AUTO POINT',
  businessType: 'New & Used Motorcycle & Scooter Dealership',
  address:
    'Shop No. 2/4, Sardar Complex, Near New Police Station, Near Vrundavandham Society, Katargam, Surat, Gujarat – 395004, India.',
  shortAddress: 'Sardar Complex, Katargam, Surat – 395004',
  phone: '8000877000',
  whatsapp: '8000877000',
  mapLink: 'https://maps.app.goo.gl/NBeC8tydDzuSniTC8',
  defaultMapEmbedUrl:
    'https://www.google.com/maps?q=loc:21.2172325,72.8307148+(Shree%20Shayona%20Auto%20Point)&z=17&output=embed',
  openingTime: '10:00 AM',
  closingTime: '8:00 PM',
  hoursSummary: 'Monday – Sunday: 10:00 AM – 8:00 PM (Open All 7 Days)',
  dailySchedule: [
    { day: 'Monday', hours: '10:00 AM – 8:00 PM' },
    { day: 'Tuesday', hours: '10:00 AM – 8:00 PM' },
    { day: 'Wednesday', hours: '10:00 AM – 8:00 PM' },
    { day: 'Thursday', hours: '10:00 AM – 8:00 PM' },
    { day: 'Friday', hours: '10:00 AM – 8:00 PM' },
    { day: 'Saturday', hours: '10:00 AM – 8:00 PM' },
    { day: 'Sunday', hours: '10:00 AM – 8:00 PM' },
  ],
  generalWhatsappMessage:
    'Hello SHREE SHAYONA AUTO POINT, I would like to know more about your available motorcycles and scooters. Please share the details.',
} as const;

const LEGACY_PHONES = new Set(['9876543210', '+919876543210', '919876543210', '09876543210']);
const LEGACY_ADDRESSES = new Set([
  'Katargam Main Road, Katargam, Surat, Gujarat 395004',
  'Katargam Main Road, Katargam',
  'Katargam, Surat, Gujarat',
]);
const LEGACY_HOURS = new Set(['Mon–Sat: 9:30 AM – 8:30 PM | Sun: 10:00 AM – 2:00 PM']);

const pickNonLegacy = (
  value: string | undefined | null,
  legacySet: Set<string>,
  fallback: string
): string => {
  const trimmed = String(value || '').trim();
  if (!trimmed || legacySet.has(trimmed)) return fallback;
  return trimmed;
};

export function resolveBusinessContact(settings?: WebsiteSettings | null) {
  const shopName = settings?.shopName?.trim() || OFFICIAL_BUSINESS_INFO.shopName;
  const address = pickNonLegacy(
    settings?.address,
    LEGACY_ADDRESSES,
    OFFICIAL_BUSINESS_INFO.address
  );
  const phone = pickNonLegacy(settings?.phone, LEGACY_PHONES, OFFICIAL_BUSINESS_INFO.phone);
  const whatsapp = pickNonLegacy(
    settings?.whatsapp,
    LEGACY_PHONES,
    OFFICIAL_BUSINESS_INFO.whatsapp
  );
  const secondaryPhone =
    settings?.secondaryPhone && !LEGACY_PHONES.has(settings.secondaryPhone.trim())
      ? settings.secondaryPhone.trim()
      : '';
  const email =
    settings?.email && settings.email.trim().toLowerCase() !== 'contact@shreeshayonaauto.in'
      ? settings.email.trim()
      : '';
  const mapLink = settings?.mapLink?.trim() || OFFICIAL_BUSINESS_INFO.mapLink;
  const hours = pickNonLegacy(
    settings?.hours,
    LEGACY_HOURS,
    OFFICIAL_BUSINESS_INFO.hoursSummary
  );

  return {
    shopName,
    businessType: OFFICIAL_BUSINESS_INFO.businessType,
    address,
    phone,
    secondaryPhone,
    whatsapp,
    email,
    mapLink,
    mapEmbedUrl: settings?.mapEmbedUrl?.trim() || OFFICIAL_BUSINESS_INFO.defaultMapEmbedUrl,
    hours,
    dailySchedule: OFFICIAL_BUSINESS_INFO.dailySchedule,
    whatsappEnabled: settings?.whatsappEnabled !== false && Boolean(whatsapp),
    floatingWhatsappEnabled: settings?.floatingWhatsappEnabled !== false && Boolean(whatsapp),
    callbackEnabled: settings?.callbackEnabled !== false,
    showContactPageMap: settings?.showContactPageMap !== false,
    showContactPageHours: settings?.showContactPageHours !== false,
    responseTimeMessage: settings?.responseTimeMessage?.trim() || '',
  };
}
