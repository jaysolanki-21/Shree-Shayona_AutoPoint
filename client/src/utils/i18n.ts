const DICTIONARY = {
  navHome: 'Home',
  navInventory: 'Explore Bikes',
  navCompare: 'Compare',
  navAbout: 'About Us',
  navContact: 'Contact',
  heroBadge: 'Katargam, Surat • Operating Since 1996',
  heroHeadline: 'Find Your Perfect Ride.',
  heroSearchPlaceholder: 'Search model, brand or scooter (e.g. Activa, Shine, Classic 350)',
  searchBtn: 'Search Vehicles',
  browseInventory: 'Browse Inventory',
  whatsappUs: 'WhatsApp Us',
  featuredTitle: 'Featured Two-Wheelers',
  featuredSub: 'Highlighted new and second-hand vehicles available at our Katargam showroom.',
  recentTitle: 'Recently Added Stock',
  recentSub: 'Latest motorcycles and scooters listed for in-person viewing at our showroom.',
  categoryTitle: 'Browse By Category',
  whyTitle: 'Why Visit Shree Shayona Auto Point',
  howTitle: 'How Buying Works At Our Showroom',
  visitTitle: 'Visit Our Katargam Showroom',
  requestCallback: 'Request a Callback',
  viewAll: 'View All Bikes',
} as const;

export type TranslationKey = keyof typeof DICTIONARY;

export function getTranslation(key: TranslationKey): string {
  return DICTIONARY[key];
}
