process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/shree_shayona_phase7_test';

const request = require('supertest');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { ROLES } = require('../src/config/permissions');
const User = require('../src/models/User');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const Vehicle = require('../src/models/Vehicle');
const Sale = require('../src/models/Sale');
const Enquiry = require('../src/models/Enquiry');

describe('Phase 7 SEO, Security Hardening, Health/Ready & IDOR Verification Tests', () => {
  let app;
  let adminToken;
  let staffToken;
  let adminUser;
  let staffUser;
  let brand;
  let category;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_URI);
    await mongoose.connection.db.dropDatabase();
    app = createApp();

    const hash = await bcrypt.hash('Pass@2026!', 10);
    adminUser = await User.create({
      name: 'Phase 7 Admin',
      email: 'admin@p7.test',
      passwordHash: hash,
      role: ROLES.ADMIN,
      isActive: true,
    });
    staffUser = await User.create({
      name: 'Phase 7 Staff',
      email: 'staff@p7.test',
      passwordHash: hash,
      role: ROLES.STAFF,
      isActive: true,
    });

    const [aRes, sRes] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'admin@p7.test', password: 'Pass@2026!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'staff@p7.test', password: 'Pass@2026!' }),
    ]);
    adminToken = aRes.body.data.accessToken;
    staffToken = sRes.body.data.accessToken;

    brand = await Brand.create({ name: 'Bajaj', slug: 'bajaj' });
    category = await Category.create({ name: 'Motorcycle', slug: 'motorcycle' });
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  test('Health, Readiness (/ready), robots.txt, and Security Headers (CSP + no-store on admin)', async () => {
    const healthRes = await request(app).get('/health').expect(200);
    expect(healthRes.body.data.status).toBe('ok');

    const readyRes = await request(app).get('/ready').expect(200);
    expect(readyRes.body.data.ready).toBe(true);
    expect(JSON.stringify(readyRes.body)).not.toContain('mongodb://');

    const robotsRes = await request(app).get('/robots.txt').expect(200);
    expect(robotsRes.text).toContain('Disallow: /admin');
    expect(robotsRes.text).toContain('Sitemap:');
    expect(robotsRes.headers['content-security-policy']).toContain("default-src 'self'");
    expect(robotsRes.headers['x-frame-options']).toBe('DENY');

    const adminRes = await request(app)
      .get('/api/admin/vehicles')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminRes.headers['cache-control']).toContain('no-store');
  });

  test('Sitemap includes ONLY available published vehicles (excludes reserved & sold) and SEO Meta resolves product schema', async () => {
    const availBike = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Pulsar 150',
      variant: 'Twin Disc',
      slug: 'bajaj-pulsar-150-2022',
      previousSlugs: ['old-pulsar-slug'],
      manufactureYear: 2022,
      registrationYear: 2022,
      colour: 'Black',
      price: 78000,
      engineCC: 149,
      kmDriven: 14000,
      status: 'available',
      isPublished: true,
      registrationNumberFull: 'GJ05AB1234',
      purchasePrice: 65000,
      createdBy: adminUser._id,
    });

    await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Platina 110',
      slug: 'bajaj-platina-reserved-2021',
      manufactureYear: 2021,
      registrationYear: 2021,
      colour: 'Blue',
      price: 45000,
      engineCC: 110,
      kmDriven: 22000,
      status: 'reserved',
      isPublished: true,
      createdBy: adminUser._id,
    });

    await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'CT 100',
      slug: 'bajaj-ct100-sold-2020',
      manufactureYear: 2020,
      registrationYear: 2020,
      colour: 'Red',
      price: 35000,
      engineCC: 102,
      kmDriven: 30000,
      status: 'sold',
      isPublished: true,
      createdBy: adminUser._id,
    });

    const sitemapRes = await request(app).get('/sitemap.xml').expect(200);
    expect(sitemapRes.text).toContain('/vehicles/bajaj-pulsar-150-2022');
    expect(sitemapRes.text).not.toContain('bajaj-platina-reserved-2021');
    expect(sitemapRes.text).not.toContain('bajaj-ct100-sold-2020');
    expect(sitemapRes.text).not.toContain('/admin');

    const metaRes = await request(app)
      .get('/api/v1/public/seo/meta?path=/vehicles/bajaj-pulsar-150-2022')
      .expect(200);
    expect(metaRes.body.data.title).toContain('Bajaj Pulsar 150');
    expect(metaRes.body.data.robots).toBe('index, follow');
    expect(metaRes.body.data.jsonLd['@type']).toBe('Product');
    expect(metaRes.body.data.jsonLd.offers.price).toBe(78000);
    expect(JSON.stringify(metaRes.body.data)).not.toContain('GJ05AB1234');
    expect(JSON.stringify(metaRes.body.data)).not.toContain('65000');

    // Old slug returns canonical redirect target
    const oldMetaRes = await request(app)
      .get('/api/v1/public/seo/meta?path=/vehicles/old-pulsar-slug')
      .expect(200);
    expect(oldMetaRes.body.data.redirectTo).toBe('/vehicles/bajaj-pulsar-150-2022');

    // Sold/missing vehicle SEO returns noindex
    const soldMetaRes = await request(app)
      .get('/api/v1/public/seo/meta?path=/vehicles/bajaj-ct100-sold-2020')
      .expect(200);
    expect(soldMetaRes.body.data.robots).toBe('noindex, follow');

    // Public response omits sensitive fields
    const pubDetail = await request(app).get(`/api/vehicles/${availBike.slug}`).expect(200);
    expect(pubDetail.body.data.registrationNumberFull).toBeUndefined();
    expect(pubDetail.body.data.purchasePrice).toBeUndefined();
  });

  test('Security: NoSQL operator injection, CORS disallow, and IDOR checks', async () => {
    // Attempt MongoDB $ne operator injection in login body
    const nosqlLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $ne: '' }, password: { $ne: '' } });
    expect([400, 422]).toContain(nosqlLogin.status);

    // Attempt disallowed CORS origin
    const badCors = await request(app)
      .get('/api/v1/public/settings')
      .set('Origin', 'https://evil-phishing-site.example');
    expect(badCors.status).toBe(403);

    // IDOR: Public user cannot access sales or private buyer info
    await request(app).get('/api/admin/sales').expect(401);

    // IDOR: Staff cannot access other users, settings, or audit logs
    await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);
    await request(app)
      .get(`/api/admin/users/${adminUser._id}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);
    await request(app)
      .patch(`/api/admin/users/${staffUser._id}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ role: 'super_admin' })
      .expect(403);

    // Private Sale buyer info never exposed on public endpoints even after sale
    const bikeForSale = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Avenger 160',
      slug: 'bajaj-avenger-160-2022',
      manufactureYear: 2022,
      registrationYear: 2022,
      colour: 'Black',
      price: 92000,
      engineCC: 160,
      kmDriven: 8000,
      status: 'available',
      isPublished: true,
      createdBy: adminUser._id,
    });

    await request(app)
      .post('/api/admin/sales')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        vehicleId: String(bikeForSale._id),
        finalPrice: 90000,
        buyer: { name: 'Confidential Buyer Name', mobile: '9898112233' },
      })
      .expect(201);

    const publicAll = await request(app).get('/api/vehicles').expect(200);
    expect(JSON.stringify(publicAll.body)).not.toContain('Confidential Buyer Name');
    expect(JSON.stringify(publicAll.body)).not.toContain('9898112233');
  });
});
