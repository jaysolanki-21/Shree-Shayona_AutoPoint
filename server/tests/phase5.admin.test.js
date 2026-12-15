process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/shree_shayona_phase5_test';

const request = require('supertest');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { ROLES } = require('../src/config/permissions');
const User = require('../src/models/User');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const AuditLog = require('../src/models/AuditLog');

describe('Phase 5 Admin Dashboard, RBAC, Vehicle Lifecycle, CMS & User Security Tests', () => {
  let app;
  let superToken;
  let adminToken;
  let staffToken;
  let staffUser;
  let brand;
  let category;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_URI);
    await mongoose.connection.db.dropDatabase();
    app = createApp();

    const hash = await bcrypt.hash('Pass@2026!', 10);
    await User.create({
      name: 'Super Owner',
      email: 'super@p5.test',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
    });
    await User.create({
      name: 'Dealership Admin',
      email: 'admin@p5.test',
      passwordHash: hash,
      role: ROLES.ADMIN,
      isActive: true,
    });
    staffUser = await User.create({
      name: 'Showroom Staff',
      email: 'staff@p5.test',
      passwordHash: hash,
      role: ROLES.STAFF,
      isActive: true,
    });

    const [sRes, aRes, stRes] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'super@p5.test', password: 'Pass@2026!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'admin@p5.test', password: 'Pass@2026!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'staff@p5.test', password: 'Pass@2026!' }),
    ]);

    superToken = sRes.body.data.accessToken;
    adminToken = aRes.body.data.accessToken;
    staffToken = stRes.body.data.accessToken;

    brand = await Brand.create({ name: 'Honda', slug: 'honda' });
    category = await Category.create({ name: 'Commuter', slug: 'commuter' });
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  test('Required security check: valid staff token calling admin-only APIs receives HTTP 403', async () => {
    const endpoints = [
      request(app).get('/api/admin/users').set('Authorization', `Bearer ${staffToken}`),
      request(app).get('/api/admin/audit-logs').set('Authorization', `Bearer ${staffToken}`),
      request(app).get('/api/admin/content').set('Authorization', `Bearer ${staffToken}`),
      request(app).get('/api/admin/settings').set('Authorization', `Bearer ${staffToken}`),
      request(app)
        .post('/api/admin/vehicles')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({}),
      request(app)
        .patch('/api/admin/vehicles/bulk')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ ids: [brand._id.toString()], action: 'publish' }),
      request(app)
        .post('/api/admin/brands')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ name: 'Suzuki' }),
    ];

    const responses = await Promise.all(endpoints);
    for (const res of responses) {
      expect(res.status).toBe(403);
    }
  });

  test('Vehicle pricing validation, lifecycle (draft -> publish -> reserve -> slug change -> bulk -> delete -> restore), and private-field protection', async () => {
    // Reject selling price < purchase price
    const badPrice = await request(app)
      .post('/api/admin/vehicles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        brand: brand._id.toString(),
        category: category._id.toString(),
        model: 'Shine',
        manufactureYear: 2022,
        registrationYear: 2022,
        purchasePrice: 70000,
        price: 65000,
        engineCC: 124,
        kmDriven: 14000,
        colour: 'Black',
      });
    expect(badPrice.status).toBe(400);

    // Create draft vehicle (unpublished)
    const createRes = await request(app)
      .post('/api/admin/vehicles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        brand: brand._id.toString(),
        category: category._id.toString(),
        model: 'Shine',
        variant: 'SP 125',
        manufactureYear: 2022,
        registrationYear: 2022,
        purchasePrice: 58000,
        price: 68000,
        engineCC: 124,
        kmDriven: 14000,
        colour: 'Black',
        registrationNumberFull: 'GJ05ZZ9090',
        condition: { overall: 'Excellent', inspectionNotes: 'Private mechanical note' },
        documents: {
          documentsVerified: true,
          privateDocumentUrls: [{ label: 'RC', url: 'https://example.com/rc.pdf', fileId: 'f1' }],
        },
        isPublished: false,
      });
    expect(createRes.status).toBe(201);
    const vehicleId = createRes.body.data._id;

    // Staff cannot see private financial/inspection/reg fields on GET /api/admin/vehicles/:id
    const staffRead = await request(app)
      .get(`/api/admin/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffRead.status).toBe(200);
    expect(staffRead.body.data.purchasePrice).toBeUndefined();
    expect(staffRead.body.data.registrationNumberFull).toBeUndefined();
    expect(staffRead.body.data.condition?.inspectionNotes).toBeUndefined();
    expect(staffRead.body.data.documents?.privateDocumentUrls).toBeUndefined();

    // Draft is hidden from public inventory
    const pubWhileDraft = await request(app).get('/api/vehicles');
    expect(pubWhileDraft.body.data.length).toBe(0);

    // Publish vehicle
    const pubAction = await request(app)
      .patch(`/api/admin/vehicles/${vehicleId}/publication`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isPublished: true });
    expect(pubAction.status).toBe(200);
    expect(pubAction.body.data.isPublished).toBe(true);

    // Mark reserved
    const reserveRes = await request(app)
      .patch(`/api/admin/vehicles/${vehicleId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'reserved' });
    expect(reserveRes.status).toBe(200);

    // Public list & detail show reserved status and ZERO private fields
    const pubDetail = await request(app).get(`/api/vehicles/${createRes.body.data.slug}`);
    expect(pubDetail.status).toBe(200);
    expect(pubDetail.body.data.status).toBe('reserved');
    expect(pubDetail.body.data.purchasePrice).toBeUndefined();
    expect(pubDetail.body.data.registrationNumberFull).toBeUndefined();
    expect(pubDetail.body.data.condition?.inspectionNotes).toBeUndefined();
    expect(pubDetail.body.data.documents?.privateDocumentUrls).toBeUndefined();

    // Change slug and confirm old slug still resolves
    const oldSlug = createRes.body.data.slug;
    const slugCheck = await request(app)
      .post('/api/admin/vehicles/check-slug')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ slug: 'honda-shine-sp-125-2022', excludeId: vehicleId });
    expect(slugCheck.status).toBe(200);
    expect(slugCheck.body.data.available).toBe(true);

    const renameRes = await request(app)
      .patch(`/api/admin/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ slug: 'honda-shine-sp-125-2022' });
    expect(renameRes.status).toBe(200);

    const oldSlugRes = await request(app).get(`/api/vehicles/${oldSlug}`);
    expect(oldSlugRes.status).toBe(200);
    expect(oldSlugRes.body.data.slug).toBe('honda-shine-sp-125-2022');

    // Bulk unpublish
    const bulkRes = await request(app)
      .patch('/api/admin/vehicles/bulk')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ids: [vehicleId], action: 'unpublish' });
    expect(bulkRes.status).toBe(200);
    expect(bulkRes.body.data.updatedCount).toBe(1);
    expect((await request(app).get('/api/vehicles')).body.data.length).toBe(0);

    // Brand referenced by vehicle cannot be deleted (409)
    const delBrand = await request(app)
      .delete(`/api/admin/brands/${brand._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delBrand.status).toBe(409);

    // Soft-delete & restore
    const delVehicle = await request(app)
      .delete(`/api/admin/vehicles/${vehicleId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delVehicle.status).toBe(200);

    const restoreRes = await request(app)
      .post(`/api/admin/vehicles/${vehicleId}/restore`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(restoreRes.status).toBe(200);

    const auditCount = await AuditLog.countDocuments({ entity: 'Vehicle' });
    expect(auditCount).toBeGreaterThanOrEqual(5);
  });

  test('CMS draft, consent-gated testimonials, publish, and restore work without leaking drafts', async () => {
    // Reject unconsented approved testimonial
    const badTestimonial = await request(app)
      .patch('/api/admin/content')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        testimonials: [
          {
            customerName: 'Fake Review',
            text: 'Not consented',
            consentGiven: false,
            isApproved: true,
          },
        ],
      });
    expect(badTestimonial.status).toBe(400);

    // Save draft hero title
    const draftRes = await request(app)
      .patch('/api/admin/content')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ heroTitle: 'Draft Only Headline 2026' });
    expect(draftRes.status).toBe(200);
    expect(draftRes.body.data.hasDraft).toBe(true);

    // Public settings still show original live headline
    const publicBefore = await request(app).get('/api/settings/public');
    expect(publicBefore.body.data.heroTitle).not.toBe('Draft Only Headline 2026');

    // Publish draft
    const pubRes = await request(app)
      .post('/api/admin/content/publish')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.hasDraft).toBe(false);

    const publicAfter = await request(app).get('/api/settings/public');
    expect(publicAfter.body.data.heroTitle).toBe('Draft Only Headline 2026');

    // Restore previous version
    const restoreCms = await request(app)
      .post('/api/admin/content/restore')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(restoreCms.status).toBe(200);
    const publicRestored = await request(app).get('/api/settings/public');
    expect(publicRestored.body.data.heroTitle).not.toBe('Draft Only Headline 2026');
  });

  test('User management enforces Super Admin only, immediate deactivation, and dashboard stats', async () => {
    // Admin cannot create users
    const adminCreateUser = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'X', email: 'x@p5.test', password: 'Password1!', role: 'staff' });
    expect(adminCreateUser.status).toBe(403);

    // Super Admin deactivates staffUser -> staffToken is immediately rejected
    const deact = await request(app)
      .patch(`/api/admin/users/${staffUser._id}/status`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ isActive: false });
    expect(deact.status).toBe(200);

    const staffAfterDeact = await request(app)
      .get('/api/admin/dashboard/stats')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffAfterDeact.status).toBe(401);

    // Dashboard stats & search work for Admin
    const statsRes = await request(app)
      .get('/api/admin/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.totalVehicles).toBe(1);

    const searchRes = await request(app)
      .get('/api/admin/search?q=Shine')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.vehicles.length).toBe(1);
  });
});
