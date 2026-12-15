if (process.env.NODE_ENV === 'production') {
  // eslint-disable-next-line no-console
  console.error('[seed:demo] REFUSED: Demo seed script cannot run when NODE_ENV=production.');
  process.exit(1);
}

const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const Brand = require('../models/Brand');
const Category = require('../models/Category');
const Vehicle = require('../models/Vehicle');
const Enquiry = require('../models/Enquiry');
const WebsiteSettings = require('../models/WebsiteSettings');
const Counter = require('../models/Counter');

if (env.isProduction) {
  // eslint-disable-next-line no-console
  console.error('[seed:demo] REFUSED: Demo seed script cannot run when NODE_ENV=production.');
  process.exit(1);
}

const BRANDS = [
  { name: 'Honda', slug: 'honda', isPopular: true, isFeatured: true, order: 1 },
  { name: 'Hero', slug: 'hero', isPopular: true, isFeatured: true, order: 2 },
  { name: 'Bajaj', slug: 'bajaj', isPopular: true, isFeatured: true, order: 3 },
  { name: 'TVS', slug: 'tvs', isPopular: true, isFeatured: true, order: 4 },
  { name: 'Yamaha', slug: 'yamaha', isPopular: true, isFeatured: false, order: 5 },
  { name: 'Royal Enfield', slug: 'royal-enfield', isPopular: true, isFeatured: true, order: 6 },
  { name: 'Suzuki', slug: 'suzuki', isPopular: true, isFeatured: false, order: 7 },
];

const CATEGORIES = [
  { name: 'Scooter', slug: 'scooter', isPopular: true, isFeatured: true, order: 1 },
  { name: 'Commuter Bike', slug: 'commuter-bike', isPopular: true, isFeatured: true, order: 2 },
  { name: 'Sports & Street', slug: 'sports-street', isPopular: true, isFeatured: true, order: 3 },
  { name: 'Cruiser', slug: 'cruiser', isPopular: false, isFeatured: true, order: 4 },
];

const buildDemoVehicles = (brandMap, categoryMap) => [
  {
    brand: brandMap.honda,
    category: categoryMap.scooter,
    model: 'Activa 6G',
    variant: 'DLX',
    slug: 'honda-activa-6g-dlx-2022',
    manufactureYear: 2022,
    registrationYear: 2022,
    price: 64500,
    isNegotiable: true,
    engineCC: 109,
    kmDriven: 14200,
    fuelType: 'Petrol',
    transmission: 'Automatic',
    colour: 'Pearl Precious White',
    ownership: '1',
    mileage: 50,
    condition: { overall: 'Excellent', engine: 'Excellent', tyres: 'Good', battery: 'Excellent' },
    description:
      'Well-maintained single-owner Honda Activa 6G DLX from Katargam. Smooth engine, silent start, and clean body panels.',
    highlights: ['Single Owner', 'LED Headlamp', 'GJ05 Surat Passing', 'Silent ACG Start'],
    documents: {
      insuranceValidUntil: new Date('2027-03-15'),
      pucValidUntil: new Date('2027-01-20'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05AB1234',
    status: 'available',
    isFeatured: true,
    isPublished: true,
  },
  {
    brand: brandMap.honda,
    category: categoryMap['commuter-bike'],
    model: 'CB Shine',
    variant: 'SP 125 Disc',
    slug: 'honda-cb-shine-sp-125-2021',
    manufactureYear: 2021,
    registrationYear: 2021,
    price: 68000,
    isNegotiable: true,
    engineCC: 124,
    kmDriven: 22800,
    fuelType: 'Petrol',
    transmission: 'Manual',
    colour: 'Athletic Blue Metallic',
    ownership: '1',
    mileage: 60,
    condition: { overall: 'Excellent', engine: 'Excellent', tyres: 'Good', battery: 'Good' },
    description:
      'Fuel-injected Honda SP 125 Disc variant with digital gear position indicator and genuine service history.',
    highlights: ['5-Speed Gearbox', 'Front Disc Brake', 'High Mileage Commuter'],
    documents: {
      insuranceValidUntil: new Date('2027-02-10'),
      pucValidUntil: new Date('2027-04-01'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05CD2245',
    status: 'available',
    isFeatured: true,
    isPublished: true,
  },
  {
    brand: brandMap.hero,
    category: categoryMap['commuter-bike'],
    model: 'Splendor Plus',
    variant: 'i3S Alloy',
    slug: 'hero-splendor-plus-i3s-2023',
    manufactureYear: 2023,
    registrationYear: 2023,
    price: 61000,
    isNegotiable: true,
    engineCC: 97,
    kmDriven: 11400,
    fuelType: 'Petrol',
    transmission: 'Manual',
    colour: 'Black with Silver',
    ownership: '1',
    mileage: 65,
    condition: { overall: 'Excellent', engine: 'Excellent', tyres: 'Excellent', battery: 'Good' },
    description:
      'Low-running 2023 Hero Splendor Plus i3S ideal for daily Surat city commute with minimal maintenance.',
    highlights: ['Low Kilometres', 'i3S Start-Stop', 'Tubeless Tyres'],
    documents: {
      insuranceValidUntil: new Date('2027-06-12'),
      pucValidUntil: new Date('2027-02-28'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05EF3390',
    status: 'available',
    isFeatured: false,
    isPublished: true,
  },
  {
    brand: brandMap.hero,
    category: categoryMap.scooter,
    model: 'Pleasure Plus',
    variant: 'Xtec',
    slug: 'hero-pleasure-plus-xtec-2021',
    manufactureYear: 2021,
    registrationYear: 2021,
    price: 49500,
    isNegotiable: true,
    engineCC: 110,
    kmDriven: 18900,
    fuelType: 'Petrol',
    transmission: 'Automatic',
    colour: 'Jubilant Yellow',
    ownership: '1',
    mileage: 50,
    condition: { overall: 'Good', engine: 'Good', tyres: 'Good', battery: 'Good' },
    description:
      'Lightweight and easy-to-handle Hero Pleasure Plus Xtec scooter, freshly serviced at our Katargam workshop.',
    highlights: ['Lightweight Scooter', 'LED Projector Headlamp', 'Fresh Service'],
    documents: {
      insuranceValidUntil: new Date('2027-01-15'),
      pucValidUntil: new Date('2027-03-05'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05GH4412',
    status: 'available',
    isFeatured: false,
    isPublished: true,
  },
  {
    brand: brandMap.bajaj,
    category: categoryMap['sports-street'],
    model: 'Pulsar 150',
    variant: 'Twin Disc ABS',
    slug: 'bajaj-pulsar-150-twin-disc-2021',
    manufactureYear: 2021,
    registrationYear: 2021,
    price: 78500,
    isNegotiable: true,
    engineCC: 149,
    kmDriven: 26400,
    fuelType: 'Petrol',
    transmission: 'Manual',
    colour: 'Black Red',
    ownership: '1',
    mileage: 48,
    condition: { overall: 'Good', engine: 'Excellent', tyres: 'Good', battery: 'Good' },
    description:
      'Bajaj Pulsar 150 Twin Disc with single-channel ABS, crisp pickup, and split seat styling.',
    highlights: ['Twin Disc Brakes', 'Single-Channel ABS', 'Split Seat'],
    documents: {
      insuranceValidUntil: new Date('2027-05-01'),
      pucValidUntil: new Date('2027-02-14'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05JK5581',
    status: 'available',
    isFeatured: true,
    isPublished: true,
  },
  {
    brand: brandMap.bajaj,
    category: categoryMap['commuter-bike'],
    model: 'Platina 110',
    variant: 'H-Gear Disc',
    slug: 'bajaj-platina-110-h-gear-2020',
    manufactureYear: 2020,
    registrationYear: 2020,
    price: 43000,
    isNegotiable: true,
    engineCC: 115,
    kmDriven: 33500,
    fuelType: 'Petrol',
    transmission: 'Manual',
    colour: 'Ebony Black',
    ownership: '2',
    mileage: 68,
    condition: { overall: 'Good', engine: 'Good', tyres: 'Fair', battery: 'Good' },
    description:
      'Economical commuter with 5th highway gear, comfortable long seat, and strong fuel efficiency.',
    highlights: ['5-Speed H-Gear', 'High Mileage', 'Budget Commuter'],
    documents: {
      insuranceValidUntil: new Date('2026-12-30'),
      pucValidUntil: new Date('2027-01-28'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05LM6674',
    status: 'available',
    isFeatured: false,
    isPublished: true,
  },
  {
    brand: brandMap.tvs,
    category: categoryMap.scooter,
    model: 'Jupiter 125',
    variant: 'Disc Alloy',
    slug: 'tvs-jupiter-125-disc-2023',
    manufactureYear: 2023,
    registrationYear: 2023,
    price: 73000,
    isNegotiable: true,
    engineCC: 124,
    kmDriven: 9800,
    fuelType: 'Petrol',
    transmission: 'Automatic',
    colour: 'Titanium Grey',
    ownership: '1',
    mileage: 52,
    condition: { overall: 'Excellent', engine: 'Excellent', tyres: 'Excellent', battery: 'Excellent' },
    description:
      'Spacious 33L under-seat storage, front fuel filler, and barely-used 9,800 km odometer.',
    highlights: ['Under 10,000 km', '33L Boot Space', 'Front Fuel Fill'],
    documents: {
      insuranceValidUntil: new Date('2027-08-20'),
      pucValidUntil: new Date('2027-05-10'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05NP7712',
    status: 'available',
    isFeatured: true,
    isPublished: true,
  },
  {
    brand: brandMap.tvs,
    category: categoryMap['sports-street'],
    model: 'Apache RTR 160 4V',
    variant: 'SmartXonnect Disc',
    slug: 'tvs-apache-rtr-160-4v-2022',
    manufactureYear: 2022,
    registrationYear: 2022,
    price: 96000,
    isNegotiable: true,
    engineCC: 159,
    kmDriven: 17300,
    fuelType: 'Petrol',
    transmission: 'Manual',
    colour: 'Racing Red',
    ownership: '1',
    mileage: 45,
    condition: { overall: 'Excellent', engine: 'Excellent', tyres: 'Good', battery: 'Good' },
    description:
      'Clean TVS Apache RTR 160 4V with ride modes, LED DRL headlamp, and Glide Through Technology.',
    highlights: ['Ride Modes', 'Bluetooth Console', 'Single Owner'],
    documents: {
      insuranceValidUntil: new Date('2027-04-18'),
      pucValidUntil: new Date('2027-03-22'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05QR8823',
    status: 'reserved',
    isFeatured: false,
    isPublished: true,
  },
  {
    brand: brandMap.yamaha,
    category: categoryMap['sports-street'],
    model: 'FZ-S FI V3',
    variant: 'Dark Knight BS6',
    slug: 'yamaha-fzs-fi-v3-2022',
    manufactureYear: 2022,
    registrationYear: 2022,
    price: 92500,
    isNegotiable: true,
    engineCC: 149,
    kmDriven: 19600,
    fuelType: 'Petrol',
    transmission: 'Manual',
    colour: 'Matte Black',
    ownership: '1',
    mileage: 47,
    condition: { overall: 'Excellent', engine: 'Excellent', tyres: 'Good', battery: 'Good' },
    description:
      'Refined Yamaha FZ-S FI V3 BS6 with wide rear radial tyre, single-channel ABS, and clean matte finish.',
    highlights: ['Fuel Injected BS6', 'ABS Front Disc', 'Wide Radial Tyre'],
    documents: {
      insuranceValidUntil: new Date('2027-07-09'),
      pucValidUntil: new Date('2027-04-14'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05ST9931',
    status: 'available',
    isFeatured: true,
    isPublished: true,
  },
  {
    brand: brandMap['royal-enfield'],
    category: categoryMap.cruiser,
    model: 'Classic 350',
    variant: 'Signals Marsh Grey Dual ABS',
    slug: 'royal-enfield-classic-350-2023',
    manufactureYear: 2023,
    registrationYear: 2023,
    price: 185000,
    isNegotiable: false,
    engineCC: 349,
    kmDriven: 8400,
    fuelType: 'Petrol',
    transmission: 'Manual',
    colour: 'Marsh Grey',
    ownership: '1',
    mileage: 35,
    condition: { overall: 'Excellent', engine: 'Excellent', tyres: 'Excellent', battery: 'Excellent' },
    description:
      'J-series Royal Enfield Classic 350 Dual-Channel ABS with very low 8,400 km and clean service record.',
    highlights: ['J-Series Engine', 'Dual-Channel ABS', 'Under 10,000 km'],
    documents: {
      insuranceValidUntil: new Date('2027-09-30'),
      pucValidUntil: new Date('2027-06-15'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05UV1024',
    status: 'available',
    isFeatured: true,
    isPublished: true,
  },
  {
    brand: brandMap.suzuki,
    category: categoryMap.scooter,
    model: 'Access 125',
    variant: 'Special Edition Disc',
    slug: 'suzuki-access-125-se-2022',
    manufactureYear: 2022,
    registrationYear: 2022,
    price: 69000,
    isNegotiable: true,
    engineCC: 124,
    kmDriven: 16500,
    fuelType: 'Petrol',
    transmission: 'Automatic',
    colour: 'Metallic Matte Bordeaux Red',
    ownership: '1',
    mileage: 52,
    condition: { overall: 'Excellent', engine: 'Excellent', tyres: 'Good', battery: 'Good' },
    description:
      'Popular Suzuki Access 125 Special Edition with brown leatherette seat, external fuel cap, and disc brake.',
    highlights: ['125cc Pickup', 'Front Disc Brake', 'External Fuel Lid'],
    documents: {
      insuranceValidUntil: new Date('2027-03-01'),
      pucValidUntil: new Date('2027-02-01'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05WX2048',
    status: 'available',
    isFeatured: false,
    isPublished: true,
  },
  {
    brand: brandMap.suzuki,
    category: categoryMap['sports-street'],
    model: 'Gixxer 155',
    variant: 'ABS',
    slug: 'suzuki-gixxer-155-abs-2020',
    manufactureYear: 2020,
    registrationYear: 2020,
    price: 74000,
    isNegotiable: true,
    engineCC: 155,
    kmDriven: 29400,
    fuelType: 'Petrol',
    transmission: 'Manual',
    colour: 'Glass Sparkle Black',
    ownership: '2',
    mileage: 46,
    condition: { overall: 'Good', engine: 'Good', tyres: 'Good', battery: 'Good' },
    description:
      'Sporty Suzuki Gixxer 155 with LED headlamp, dual-outlet muffler, and responsive handling.',
    highlights: ['LED Headlamp', 'Front ABS', 'Inspected Engine'],
    documents: {
      insuranceValidUntil: new Date('2027-01-10'),
      pucValidUntil: new Date('2027-01-10'),
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: true,
    },
    registrationNumberFull: 'GJ05YZ3096',
    status: 'available',
    isFeatured: false,
    isPublished: true,
  },
];

const run = async () => {
  await connectDB();

  // Clear previous demo data only
  await Promise.all([
    Vehicle.deleteMany({ isDemo: true }),
    Brand.deleteMany({ isDemo: true }),
    Category.deleteMany({ isDemo: true }),
    Enquiry.deleteMany({ isDemo: true }),
  ]);

  await WebsiteSettings.findOneAndUpdate(
    { singletonKey: 'main' },
    { $setOnInsert: { singletonKey: 'main' } },
    { upsert: true, setDefaultsOnInsert: true }
  );

  const brandMap = {};
  for (const b of BRANDS) {
    const doc = await Brand.findOneAndUpdate(
      { slug: b.slug },
      { ...b, isDemo: true, isDeleted: false, deletedAt: null, isActive: true },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    brandMap[b.slug] = doc._id;
  }

  const categoryMap = {};
  for (const c of CATEGORIES) {
    const doc = await Category.findOneAndUpdate(
      { slug: c.slug },
      { ...c, isDemo: true, isDeleted: false, deletedAt: null, isActive: true },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    categoryMap[c.slug] = doc._id;
  }

  const vehiclesPayload = buildDemoVehicles(brandMap, categoryMap).map((v) => ({
    ...v,
    images: [], // Intentional: real photos uploaded by owner; placeholder rendered otherwise
    isDemo: true,
  }));

  const insertedVehicles = await Vehicle.insertMany(vehiclesPayload);

  const year = new Date().getFullYear();
  const seq = await Counter.nextSequence(`enquiry_${year}`);
  await Enquiry.create({
    enquiryId: `SAS-${year}-${String(seq).padStart(5, '0')}`,
    type: 'vehicle_enquiry',
    vehicle: insertedVehicles[0]._id,
    vehicleSnapshot: {
      title: 'Honda Activa 6G DLX (2022)',
      brand: 'Honda',
      model: 'Activa 6G',
      year: 2022,
      slug: insertedVehicles[0].slug,
    },
    customerName: 'Rohan Patel (Demo)',
    mobile: '9825012345',
    email: 'rohan.demo@example.com',
    message: 'Interested in checking the Activa 6G at Katargam showroom tomorrow evening.',
    preferredContact: 'WhatsApp',
    status: 'New',
    source: {
      pageUrl: `/vehicles/${insertedVehicles[0].slug}`,
      pageType: 'vehicle_detail',
      channel: 'website',
    },
    isDemo: true,
    history: [
      {
        action: 'ENQUIRY_CREATED',
        details: 'Demo enquiry created by seed:demo',
        at: new Date(),
      },
    ],
  });

  // eslint-disable-next-line no-console
  console.log(
    `[seed:demo] Seeded ${BRANDS.length} brands, ${CATEGORIES.length} categories, ${insertedVehicles.length} realistic demo vehicles, and 1 demo enquiry (all marked isDemo: true).`
  );

  await disconnectDB();
};

run().catch(async (err) => {
  // eslint-disable-next-line no-console
  console.error('[seed:demo] Failed:', err);
  await disconnectDB();
  process.exit(1);
});
