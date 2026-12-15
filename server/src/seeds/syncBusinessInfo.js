const { connectDB, disconnectDB } = require('../config/db');
const WebsiteSettings = require('../models/WebsiteSettings');

const OFFICIAL_SETTINGS = {
  shopName: 'SHREE SHAYONA AUTO POINT',
  heroTitle: 'Find Your Perfect Ride.',
  heroDescription:
    'Explore new and second-hand motorcycles and scooters at SHREE SHAYONA AUTO POINT, Katargam, Surat.',
  phone: '8000877000',
  whatsapp: '8000877000',
  address:
    'Shop No. 2/4, Sardar Complex, Near New Police Station, Near Vrundavandham Society, Katargam, Surat, Gujarat – 395004, India.',
  hours: 'Monday – Sunday: 10:00 AM – 8:00 PM',
  openingTime: '10:00 AM',
  closingTime: '8:00 PM',
  weeklyOffDays: '',
  mapLink: 'https://maps.app.goo.gl/NBeC8tydDzuSniTC8',
  mapEmbedUrl:
    'https://www.google.com/maps?q=loc:21.2172325,72.8307148+(Shree%20Shayona%20Auto%20Point)&z=17&output=embed',
};

const LEGACY_ABOUT_HEADINGS = new Set([
  'Decades of Honest Two-Wheeler Dealing in Katargam',
]);

const LEGACY_ABOUT_BODIES = new Set([
  'Shree Shayona Auto Point is a neighbourhood two-wheeler dealership in Katargam, Surat, operating since 1996. Every motorcycle and scooter is physically inspected at our showroom before listing, and all deals are closed in person with clear RTO transfer support.',
]);

const NEUTRAL_ABOUT_HEADING = 'Decades of Neighbourhood Two-Wheeler Dealing in Katargam';
const NEUTRAL_ABOUT_BODY =
  'Shree Shayona Auto Point is a two-wheeler dealership in Katargam, Surat, operating since 1996. Explore available motorcycles and scooters online and visit our showroom to inspect vehicles and complete deals in person.';
const NEUTRAL_HIGHLIGHTS = [
  'Two-wheeler dealership in Katargam, Surat since 1996',
  'In-person vehicle viewing and showroom test rides',
  'Direct dealing with our showroom team — no online payments',
];

const run = async () => {
  await connectDB();
  const doc = await WebsiteSettings.findOneAndUpdate(
    { singletonKey: 'main' },
    { $set: OFFICIAL_SETTINGS },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  let changed = false;
  if (!doc.aboutContent?.heading || LEGACY_ABOUT_HEADINGS.has(doc.aboutContent.heading.trim())) {
    doc.aboutContent.heading = NEUTRAL_ABOUT_HEADING;
    changed = true;
  }
  if (!doc.aboutContent?.body || LEGACY_ABOUT_BODIES.has(doc.aboutContent.body.trim())) {
    doc.aboutContent.body = NEUTRAL_ABOUT_BODY;
    changed = true;
  }
  const hasLegacyHighlight = (doc.aboutContent?.highlights || []).some((h) =>
    /physical showroom inspection|verified rc/i.test(h)
  );
  if (!doc.aboutContent?.highlights?.length || hasLegacyHighlight) {
    doc.aboutContent.highlights = NEUTRAL_HIGHLIGHTS;
    changed = true;
  }
  if (!doc.seoDefaults?.title || /Used Two-Wheelers/i.test(doc.seoDefaults.title)) {
    doc.seoDefaults.title = 'Shree Shayona Auto Point | Two-Wheelers in Katargam, Surat';
    changed = true;
  }
  if (!doc.seoDefaults?.description || /inspected second-hand/i.test(doc.seoDefaults.description)) {
    doc.seoDefaults.description =
      'Explore new and second-hand motorcycles and scooters at Shree Shayona Auto Point, Katargam, Surat.';
    changed = true;
  }

  if (changed) {
    await doc.save();
  }
  // eslint-disable-next-line no-console
  console.log('[settings:sync] Updated WebsiteSettings with official business details.');
  await disconnectDB();
};

run().catch(async (err) => {
  // eslint-disable-next-line no-console
  console.error('[settings:sync] Failed:', err.message);
  await disconnectDB();
  process.exit(1);
});
