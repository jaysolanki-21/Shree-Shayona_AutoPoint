process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/shree_shayona_phase6_test';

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
const Enquiry = require('../src/models/Enquiry');
const Sale = require('../src/models/Sale');
const Notification = require('../src/models/Notification');
const AuditLog = require('../src/models/AuditLog');
const { runFollowUpCheck } = require('../src/jobs/followUpScheduler');

describe('Phase 6 CRM, Follow-ups, Sales Workflow, Notifications & Reports Tests', () => {
  let app;
  let adminToken;
  let staff1Token;
  let staff2Token;
  let adminUser;
  let staff1User;
  let staff2User;
  let brand;
  let category;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_URI);
    await mongoose.connection.db.dropDatabase();
    app = createApp();

    const hash = await bcrypt.hash('Pass@2026!', 10);
    adminUser = await User.create({
      name: 'Showroom Admin',
      email: 'admin@p6.test',
      passwordHash: hash,
      role: ROLES.ADMIN,
      isActive: true,
    });
    staff1User = await User.create({
      name: 'Staff One',
      email: 'staff1@p6.test',
      passwordHash: hash,
      role: ROLES.STAFF,
      isActive: true,
    });
    staff2User = await User.create({
      name: 'Staff Two',
      email: 'staff2@p6.test',
      passwordHash: hash,
      role: ROLES.STAFF,
      isActive: true,
    });

    const [aRes, s1Res, s2Res] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'admin@p6.test', password: 'Pass@2026!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'staff1@p6.test', password: 'Pass@2026!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'staff2@p6.test', password: 'Pass@2026!' }),
    ]);

    adminToken = aRes.body.data.accessToken;
    staff1Token = s1Res.body.data.accessToken;
    staff2Token = s2Res.body.data.accessToken;

    brand = await Brand.create({ name: 'Honda', slug: 'honda' });
    category = await Category.create({ name: 'Scooter', slug: 'scooter' });
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  test('CRM Staff isolation, follow-ups, conversion guard, reopen permission, and CSV formula sanitization', async () => {
    const vehicle = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Activa 6G',
      variant: 'DLX',
      slug: 'honda-activa-6g-2023-p6',
      manufactureYear: 2023,
      registrationYear: 2023,
      colour: 'Black',
      price: 72000,
      engineCC: 109,
      kmDriven: 9500,
      status: 'available',
      isPublished: true,
      createdBy: adminUser._id,
    });

    // Submit enquiry with formula-injection attempt in name
    const eq1Res = await request(app).post('/api/enquiries/vehicle').send({
      customerName: '=CMD|calc!A0',
      mobile: '9876501111',
      message: 'Interested in Activa 6G',
      vehicleId: String(vehicle._id),
      preferredContact: 'Phone',
      pageType: 'vehicle_detail',
    });
    expect(eq1Res.status).toBe(201);
    const eq1Id = eq1Res.body.data.id;

    const eq2Res = await request(app).post('/api/enquiries/contact').send({
      customerName: 'Rameshbhai Desai',
      mobile: '9876502222',
      message: 'Call back tomorrow',
      preferredContact: 'WhatsApp',
      pageType: 'contact',
    });
    expect(eq2Res.status).toBe(201);
    const eq2Id = eq2Res.body.data.id;

    // Assign eq1 to staff1, eq2 to staff2
    await request(app)
      .patch(`/api/admin/enquiries/${eq1Id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: String(staff1User._id) })
      .expect(200);

    await request(app)
      .patch(`/api/admin/enquiries/${eq2Id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: String(staff2User._id) })
      .expect(200);

    // Staff1 cannot view or modify staff2's enquiry, nor access admin reports/sales
    await request(app)
      .get(`/api/admin/enquiries/${eq2Id}`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .expect(403);

    await request(app)
      .get('/api/admin/reports/inventory')
      .set('Authorization', `Bearer ${staff1Token}`)
      .expect(403);

    await request(app)
      .get('/api/admin/sales')
      .set('Authorization', `Bearer ${staff1Token}`)
      .expect(403);

    // Staff1 list returns ONLY eq1
    const staff1List = await request(app)
      .get('/api/admin/enquiries')
      .set('Authorization', `Bearer ${staff1Token}`)
      .expect(200);
    expect(staff1List.body.data.map((e) => e._id)).toEqual([eq1Id]);

    // Staff1 CSV export returns only eq1 & sanitizes leading '=' formula
    const csvRes = await request(app)
      .get('/api/admin/enquiries/export?format=csv')
      .set('Authorization', `Bearer ${staff1Token}`)
      .expect(200);
    expect(csvRes.text).toContain("'=CMD|calc!A0");
    expect(csvRes.text).not.toContain('Rameshbhai Desai');

    // Direct status change to Converted is blocked without a sale
    await request(app)
      .patch(`/api/admin/enquiries/${eq1Id}/status`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ status: 'Converted' })
      .expect(400);

    // Staff1 closes eq1 -> cannot reopen (403), but Admin CAN reopen (200)
    await request(app)
      .patch(`/api/admin/enquiries/${eq1Id}/status`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ status: 'Closed / Lost' })
      .expect(200);

    await request(app)
      .patch(`/api/admin/enquiries/${eq1Id}/status`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ status: 'Negotiation' })
      .expect(403);

    await request(app)
      .patch(`/api/admin/enquiries/${eq1Id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Negotiation' })
      .expect(200);

    // Follow-up scheduling + completion + overdue reminder check
    const pastTime = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const fuRes = await request(app)
      .post(`/api/admin/enquiries/${eq1Id}/follow-ups`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ scheduledAt: pastTime, note: 'Confirm RC papers' })
      .expect(201);
    const fuId = fuRes.body.data.followUps[0]._id;

    // Persistent follow-up scheduler generates deduplicated overdue notification
    const check1 = await runFollowUpCheck(null, { skipLock: true });
    expect(check1.notified).toBeGreaterThanOrEqual(1);
    const check2 = await runFollowUpCheck(null, { skipLock: true });
    const dupCount = await Notification.countDocuments({
      type: 'follow_up_due',
      relatedEntityId: eq1Id,
    });
    expect(dupCount).toBe(1);
    expect(check2.checked).toBeGreaterThanOrEqual(1);

    // Complete follow-up entry
    await request(app)
      .patch(`/api/admin/enquiries/${eq1Id}/follow-ups/${fuId}`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ action: 'complete', note: 'Customer confirmed visit' })
      .expect(200);

    const histRes = await request(app)
      .get(`/api/admin/enquiries/${eq1Id}/history`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .expect(200);
    expect(histRes.body.data.history.some((h) => h.action === 'FOLLOWUP_COMPLETED')).toBe(true);
  });

  test('Concurrent sale prevention, public visibility hide, linked enquiry conversion & sale reversal', async () => {
    const bike = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Shine 125',
      variant: 'Disc',
      slug: 'honda-shine-125-2022-p6',
      manufactureYear: 2022,
      registrationYear: 2022,
      colour: 'Red',
      price: 68000,
      engineCC: 124,
      kmDriven: 18200,
      status: 'available',
      isPublished: true,
      createdBy: adminUser._id,
    });

    const lead = await Enquiry.create({
      enquiryId: 'SAS-2026-99001',
      type: 'vehicle_enquiry',
      status: 'Negotiation',
      customerName: 'Kiran Patel',
      mobile: '9825012345',
      vehicle: bike._id,
      vehicleSnapshot: {
        title: 'Honda Shine 125 (2022)',
        brand: 'Honda',
        model: 'Shine 125',
        year: 2022,
        slug: bike.slug,
      },
    });

    // Fire two simultaneous sale attempts on the same bike
    const saleBody = {
      vehicleId: String(bike._id),
      enquiryId: String(lead._id),
      finalPrice: 66000,
      paymentMethod: 'UPI',
      buyer: {
        name: 'Kiranbhai Patel',
        mobile: '9825012345',
        address: 'Katargam, Surat',
      },
      notes: 'Full payment received at showroom',
    };

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/admin/sales')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(saleBody),
      request(app)
        .post('/api/admin/sales')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(saleBody),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const successRes = r1.status === 201 ? r1 : r2;
    const saleId = successRes.body.data._id;
    expect(successRes.body.data.saleId).toMatch(/^SAS-SALE-\d{4}-\d{5}$/);

    // Verify vehicle removed immediately from public inventory & slug endpoint
    const pubList = await request(app).get('/api/vehicles').expect(200);
    expect(pubList.body.data.some((v) => v._id === String(bike._id))).toBe(false);
    await request(app).get(`/api/vehicles/${bike.slug}`).expect(404);

    // Linked enquiry converted
    const updatedLead = await Enquiry.findById(lead._id).lean();
    expect(updatedLead.status).toBe('Converted');
    expect(String(updatedLead.linkedSale)).toBe(String(saleId));

    // AuditLog recorded
    const saleAudit = await AuditLog.findOne({ action: 'SALE_RECORDED', entity: 'Sale' }).lean();
    expect(saleAudit).toBeTruthy();

    // Reverse sale safely
    const revRes = await request(app)
      .post(`/api/admin/sales/${saleId}/reverse`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Cheque bounced / deal cancelled at RTO', restoreStatus: 'available' })
      .expect(200);
    expect(revRes.body.data.isReversed).toBe(true);

    const restoredBike = await Vehicle.findById(bike._id).lean();
    expect(restoredBike.status).toBe('available');
    expect(restoredBike.isPublished).toBe(false);
  });

  test('Notifications read-all, Dashboard aggregations, and all 10 Reports (JSON, CSV, XLSX, PDF)', async () => {
    // Unread notifications + mark all read + preferences
    const unreadRes = await request(app)
      .get('/api/admin/notifications/unread-count')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(typeof unreadRes.body.data.unreadCount).toBe('number');

    await request(app)
      .patch('/api/admin/notifications/read-all')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app)
      .patch('/api/admin/notifications/preferences')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ soundEnabled: false })
      .expect(200);

    // Dashboard charts & follow-ups
    await request(app)
      .get('/api/admin/dashboard/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    await request(app)
      .get('/api/admin/dashboard/inventory-distribution')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    await request(app)
      .get('/api/admin/dashboard/monthly-enquiries')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    await request(app)
      .get('/api/admin/dashboard/monthly-sales')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    await request(app)
      .get('/api/admin/dashboard/follow-ups')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Test all 10 reports in JSON
    const reportKeys = [
      'inventory',
      'available-vehicles',
      'sold-vehicles',
      'reserved-vehicles',
      'enquiries',
      'lead-conversion',
      'monthly-sales',
      'vehicle-categories',
      'brand-inventory',
      'pending-followups',
    ];

    for (const key of reportKeys) {
      const res = await request(app)
        .get(`/api/admin/reports/${key}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);
      expect(res.body.data.reportKey).toBe(key);
      expect(Array.isArray(res.body.data.columns)).toBe(true);
      expect(Array.isArray(res.body.data.rows)).toBe(true);
    }

    // Export formats: CSV, XLSX (PK zip signature), PDF (%PDF- signature)
    const csvRep = await request(app)
      .get('/api/admin/reports/inventory?format=csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(csvRep.headers['content-type']).toContain('text/csv');

    const xlsxRep = await request(app)
      .get('/api/admin/reports/monthly-sales?format=xlsx')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(xlsxRep.body.slice(0, 2).toString('utf8')).toBe('PK');

    const pdfRep = await request(app)
      .get('/api/admin/reports/sold-vehicles?format=pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(pdfRep.body.slice(0, 5).toString('utf8')).toBe('%PDF-');
  });
});
