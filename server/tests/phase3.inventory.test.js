process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/shree_shayona_phase3_test';

const request = require('supertest');
const mongoose = require('mongoose');

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const Vehicle = require('../src/models/Vehicle');

describe('Phase 3 Inventory, Facets, Similarity & Security Tests', () => {
  let app;
  let honda;
  let tvs;
  let royalEnfield;
  let scooterCat;
  let commuterCat;
  let cruiserCat;
  let activa;
  let shine;
  let jupiterReserved;
  let soldBike;
  let draftBike;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_URI);
    await mongoose.connection.db.dropDatabase();
    app = createApp();

    [honda, tvs, royalEnfield] = await Brand.insertMany([
      { name: 'Honda', slug: 'honda', isPopular: true, order: 1 },
      { name: 'TVS', slug: 'tvs', isPopular: true, order: 2 },
      { name: 'Royal Enfield', slug: 'royal-enfield', isPopular: true, order: 3 },
    ]);

    [scooterCat, commuterCat, cruiserCat] = await Category.insertMany([
      { name: 'Scooter', slug: 'scooter', isPopular: true, order: 1 },
      { name: 'Commuter Bike', slug: 'commuter-bike', isPopular: true, order: 2 },
      { name: 'Cruiser', slug: 'cruiser', isPopular: false, order: 3 },
    ]);

    activa = await Vehicle.create({
      brand: honda._id,
      category: scooterCat._id,
      model: 'Activa 6G',
      variant: 'DLX',
      slug: 'honda-activa-6g-2022',
      manufactureYear: 2022,
      registrationYear: 2022,
      price: 65000,
      engineCC: 109,
      kmDriven: 14000,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      colour: 'White',
      ownership: '1',
      location: 'Katargam, Surat',
      status: 'available',
      isPublished: true,
      registrationNumberFull: 'GJ05AA1111',
      documents: { registrationNumberMasked: 'GJ05 ••••', documentsVerified: true },
    });

    shine = await Vehicle.create({
      brand: honda._id,
      category: commuterCat._id,
      model: 'CB Shine',
      variant: 'SP 125',
      slug: 'honda-cb-shine-2021',
      manufactureYear: 2021,
      registrationYear: 2021,
      price: 68000,
      engineCC: 124,
      kmDriven: 22000,
      fuelType: 'Petrol',
      transmission: 'Manual',
      colour: 'Blue',
      ownership: '2',
      location: 'Katargam, Surat',
      status: 'available',
      isPublished: true,
      registrationNumberFull: 'GJ05BB2222',
      documents: { registrationNumberMasked: 'GJ05 ••••', documentsVerified: true },
    });

    jupiterReserved = await Vehicle.create({
      brand: tvs._id,
      category: scooterCat._id,
      model: 'Jupiter 125',
      variant: 'Disc',
      slug: 'tvs-jupiter-125-2023',
      manufactureYear: 2023,
      registrationYear: 2023,
      price: 72000,
      engineCC: 124,
      kmDriven: 9000,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      colour: 'Grey',
      ownership: '1',
      location: 'Adajan, Surat',
      status: 'reserved',
      isPublished: true,
      registrationNumberFull: 'GJ05CC3333',
      documents: { registrationNumberMasked: 'GJ05 ••••', documentsVerified: true },
    });

    await Vehicle.create({
      brand: royalEnfield._id,
      category: cruiserCat._id,
      model: 'Classic 350',
      variant: 'Signals',
      slug: 're-classic-350-2023',
      manufactureYear: 2023,
      registrationYear: 2023,
      price: 185000,
      engineCC: 349,
      kmDriven: 8000,
      fuelType: 'Petrol',
      transmission: 'Manual',
      colour: 'Marsh Grey',
      ownership: '4',
      location: 'Katargam, Surat',
      status: 'available',
      isPublished: true,
      registrationNumberFull: 'GJ05DD4444',
      documents: { registrationNumberMasked: 'GJ05 ••••', documentsVerified: false },
    });

    soldBike = await Vehicle.create({
      brand: honda._id,
      category: scooterCat._id,
      model: 'Dio',
      variant: 'STD',
      slug: 'honda-dio-sold-2020',
      manufactureYear: 2020,
      registrationYear: 2020,
      price: 45000,
      engineCC: 109,
      kmDriven: 30000,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      colour: 'Red',
      ownership: '1',
      status: 'sold',
      isPublished: true,
      registrationNumberFull: 'GJ05EE5555',
    });

    draftBike = await Vehicle.create({
      brand: tvs._id,
      category: scooterCat._id,
      model: 'NTorq 125',
      variant: 'Race',
      slug: 'tvs-ntorq-draft-2022',
      manufactureYear: 2022,
      registrationYear: 2022,
      price: 76000,
      engineCC: 124,
      kmDriven: 12000,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      colour: 'Black',
      ownership: '1',
      status: 'available',
      isPublished: false,
      registrationNumberFull: 'GJ05FF6666',
    });
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  test('GET /api/vehicles excludes sold and unpublished vehicles and never returns full reg numbers', async () => {
    const res = await request(app).get('/api/vehicles?limit=20');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.pagination.totalRecords).toBe(4);
    const slugs = res.body.data.map((v) => v.slug);
    expect(slugs).toContain('tvs-jupiter-125-2023'); // reserved included
    expect(slugs).not.toContain('honda-dio-sold-2020');
    expect(slugs).not.toContain('tvs-ntorq-draft-2022');
    for (const v of res.body.data) {
      expect(v.registrationNumberFull).toBeUndefined();
    }
  });

  test('Multi-select filters, ranges, search, sorting, and pagination work together', async () => {
    const res = await request(app).get(
      '/api/vehicles?category=scooter&brand=honda,tvs&minPrice=60000&maxPrice=80000&sort=price_asc&page=1&limit=1'
    );
    expect(res.status).toBe(200);
    expect(res.body.pagination.totalRecords).toBe(2);
    expect(res.body.pagination.totalPages).toBe(2);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].slug).toBe('honda-activa-6g-2022');

    // Search by brand name + variant
    const searchBrand = await request(app).get('/api/vehicles?search=Royal');
    expect(searchBrand.status).toBe(200);
    expect(searchBrand.body.data.length).toBe(1);
    expect(searchBrand.body.data[0].slug).toBe('re-classic-350-2023');

    // Ownership 4+ filter
    const ownerRes = await request(app).get('/api/vehicles?ownership=4%2B');
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body.data.length).toBe(1);
    expect(ownerRes.body.data[0].ownership).toBe('4');
  });

  test('Facet counts exclude their own selection constraint', async () => {
    const res = await request(app).get('/api/vehicles?brand=honda');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2); // Honda vehicles only
    const brandFacetSlugs = res.body.facets.brands.map((b) => b.slug);
    expect(brandFacetSlugs).toContain('honda');
    expect(brandFacetSlugs).toContain('tvs');
    expect(brandFacetSlugs).toContain('royal-enfield');
  });

  test('Invalid numeric ranges are rejected with 400', async () => {
    const res = await request(app).get('/api/vehicles?minPrice=90000&maxPrice=50000');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('GET /api/vehicles/:id/similar scores matches accurately and excludes self/sold/unpublished', async () => {
    const res = await request(app).get(`/api/vehicles/${activa._id}/similar`);
    expect(res.status).toBe(200);
    const returnedIds = res.body.data.map((v) => v._id);
    expect(returnedIds).not.toContain(String(activa._id));
    expect(returnedIds).not.toContain(String(soldBike._id));
    expect(returnedIds).not.toContain(String(draftBike._id));
    // Shine (same brand +3, price ±20% +2, CC ±25% +2, year ±2 +1 => 8) and Jupiter (same category +3, price ±20% +2, CC ±25% +2, year ±2 +1 => 8) should top the list
    expect(returnedIds.slice(0, 2)).toEqual(
      expect.arrayContaining([String(shine._id), String(jupiterReserved._id)])
    );
  });

  test('Sold and unpublished vehicle slugs return 404 and are excluded from batch & sitemap', async () => {
    const soldRes = await request(app).get('/api/vehicles/honda-dio-sold-2020');
    expect(soldRes.status).toBe(404);

    const draftRes = await request(app).get('/api/vehicles/tvs-ntorq-draft-2022');
    expect(draftRes.status).toBe(404);

    const batchRes = await request(app).get(
      `/api/vehicles/batch?ids=${activa._id},${soldBike._id},${draftBike._id}`
    );
    expect(batchRes.status).toBe(200);
    expect(batchRes.body.data.length).toBe(1);
    expect(batchRes.body.data[0]._id).toBe(String(activa._id));

    const sitemapRes = await request(app).get('/sitemap.xml');
    expect(sitemapRes.status).toBe(200);
    expect(sitemapRes.text).toContain('/vehicles/honda-activa-6g-2022');
    expect(sitemapRes.text).not.toContain('honda-dio-sold-2020');
    expect(sitemapRes.text).not.toContain('tvs-ntorq-draft-2022');
  });
});
