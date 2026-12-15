const { connectDB, disconnectDB } = require('../config/db');
const Brand = require('../models/Brand');
const Category = require('../models/Category');

const INITIAL_CATEGORIES = [
  {
    name: 'Motorcycle',
    slug: 'motorcycle',
    description: 'New and second-hand commuter, street, sports, and cruiser motorcycles.',
    isPopular: true,
    isFeatured: true,
    order: 1,
  },
  {
    name: 'Scooter',
    slug: 'scooter',
    description: 'New and second-hand gearless city and family scooters.',
    isPopular: true,
    isFeatured: true,
    order: 2,
  },
];

const INITIAL_BRANDS = [
  { name: 'Honda', slug: 'honda', isPopular: true, isFeatured: true, order: 1 },
  { name: 'Hero', slug: 'hero', isPopular: true, isFeatured: true, order: 2 },
  { name: 'Bajaj', slug: 'bajaj', isPopular: true, isFeatured: true, order: 3 },
  { name: 'TVS', slug: 'tvs', isPopular: true, isFeatured: true, order: 4 },
  { name: 'Yamaha', slug: 'yamaha', isPopular: true, isFeatured: false, order: 5 },
  { name: 'Suzuki', slug: 'suzuki', isPopular: true, isFeatured: false, order: 6 },
  { name: 'Royal Enfield', slug: 'royal-enfield', isPopular: true, isFeatured: true, order: 7 },
];

const upsertIdempotently = async (Model, item) => {
  const existing = await Model.findOne({ slug: item.slug });
  if (existing) {
    // Cleanly normalize legacy initial category label if uncustomized
    if (
      item.slug === 'scooter' &&
      existing.name === 'Performance Scooters'
    ) {
      existing.name = item.name;
      existing.description = item.description;
      existing.order = item.order;
      await existing.save();
      return { action: 'updated', slug: item.slug };
    }
    return { action: 'skipped', slug: item.slug };
  }

  await Model.findOneAndUpdate(
    { slug: item.slug },
    {
      $setOnInsert: {
        ...item,
        isActive: true,
        isDeleted: false,
        deletedAt: null,
        isDemo: false,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  return { action: 'inserted', slug: item.slug };
};

const run = async () => {
  await connectDB();

  let catInserted = 0;
  let catUpdated = 0;
  let catSkipped = 0;
  for (const cat of INITIAL_CATEGORIES) {
    const res = await upsertIdempotently(Category, cat);
    if (res.action === 'inserted') catInserted += 1;
    else if (res.action === 'updated') catUpdated += 1;
    else catSkipped += 1;
  }

  let brandInserted = 0;
  let brandSkipped = 0;
  for (const brand of INITIAL_BRANDS) {
    const res = await upsertIdempotently(Brand, brand);
    if (res.action === 'inserted') brandInserted += 1;
    else brandSkipped += 1;
  }

  // eslint-disable-next-line no-console
  console.log(
    `[seed:catalog] Categories -> inserted: ${catInserted}, updated: ${catUpdated}, already present: ${catSkipped}; Brands -> inserted: ${brandInserted}, already present: ${brandSkipped}.`
  );

  await disconnectDB();
};

run().catch(async (err) => {
  // eslint-disable-next-line no-console
  console.error('[seed:catalog] Failed:', err.message);
  await disconnectDB();
  process.exit(1);
});
