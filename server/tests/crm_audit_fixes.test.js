process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/shree_shayona_crm_audit_test';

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

describe('CRM Audit Fixes – Staff Access, Refresh Token Persistence & Multi-Image Vehicles', () => {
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
      name: 'Owner Admin',
      email: 'admin@crmaudit.test',
      passwordHash: hash,
      role: ROLES.ADMIN,
      isActive: true,
    });
    staff1User = await User.create({
      name: 'Staff Alpha',
      email: 'staff1@crmaudit.test',
      passwordHash: hash,
      role: ROLES.STAFF,
      isActive: true,
    });
    staff2User = await User.create({
      name: 'Staff Beta',
      email: 'staff2@crmaudit.test',
      passwordHash: hash,
      role: ROLES.STAFF,
      isActive: true,
    });

    const [aRes, s1Res, s2Res] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'admin@crmaudit.test', password: 'Pass@2026!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'staff1@crmaudit.test', password: 'Pass@2026!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'staff2@crmaudit.test', password: 'Pass@2026!' }),
    ]);

    adminToken = aRes.body.data.accessToken;
    staff1Token = s1Res.body.data.accessToken;
    staff2Token = s2Res.body.data.accessToken;

    brand = await Brand.create({ name: 'Bajaj', slug: 'bajaj-audit' });
    category = await Category.create({ name: 'Motorcycle', slug: 'motorcycle-audit' });
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  test('Part 1: Staff can open and work on own assigned enquiry (200) while unassigned/other returns 403 and missing returns 404', async () => {
    const vehicle = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Pulsar 150',
      variant: 'Twin Disc',
      slug: 'bajaj-pulsar-150-audit',
      manufactureYear: 2022,
      registrationYear: 2022,
      colour: 'Black Red',
      price: 82000,
      engineCC: 149,
      kmDriven: 14000,
      status: 'available',
      isPublished: true,
      createdBy: adminUser._id,
    });

    // Unauthenticated access returns 401
    await request(app).get('/api/admin/enquiries').expect(401);

    // Create two customer enquiries
    const e1Res = await request(app)
      .post('/api/enquiries/vehicle')
      .send({
        customerName: 'Sureshbhai Patel',
        mobile: '9876541111',
        message: 'Interested in Pulsar 150 test ride',
        vehicleId: String(vehicle._id),
        preferredContact: 'Phone',
        pageType: 'vehicle_detail',
      })
      .expect(201);

    const e2Res = await request(app)
      .post('/api/enquiries/contact')
      .send({
        customerName: 'Unassigned Lead',
        mobile: '9876542222',
        message: 'Do you buy old scooters?',
        preferredContact: 'WhatsApp',
        pageType: 'contact',
      })
      .expect(201);

    const eq1Id = e1Res.body.data.id;
    const eq1Ref = e1Res.body.data.enquiryId;
    const eq2Id = e2Res.body.data.id;

    // Assign eq1 to staff1
    await request(app)
      .patch(`/api/admin/enquiries/${eq1Id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: String(staff1User._id) })
      .expect(200);

    // Regression check: staff1 opening own assigned enquiry by Mongo _id MUST succeed (200)
    const detailById = await request(app)
      .get(`/api/admin/enquiries/${eq1Id}`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .expect(200);
    expect(detailById.body.data.enquiryId).toBe(eq1Ref);
    expect(detailById.body.data.assignedTo.name).toBe('Staff Alpha');

    // Opening own assigned enquiry by human-readable enquiryId (SAS-...) ALSO succeeds (200)
    const detailByRef = await request(app)
      .get(`/api/admin/enquiries/${eq1Ref}`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .expect(200);
    expect(detailByRef.body.data._id).toBe(eq1Id);

    // Staff1 can update status, add note, and schedule follow-up on own assigned enquiry
    await request(app)
      .patch(`/api/admin/enquiries/${eq1Id}/status`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ status: 'Contacted' })
      .expect(200);

    await request(app)
      .post(`/api/admin/enquiries/${eq1Id}/notes`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ text: 'Customer visiting showroom at 5 PM IST.' })
      .expect(201);

    await request(app)
      .post(`/api/admin/enquiries/${eq1Id}/follow-ups`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({
        scheduledAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        note: 'Evening confirmation call',
      })
      .expect(201);

    // Today's Follow-ups filter works for both Staff (own assigned only) & Admin (all) and excludes closed leads
    const staffToday = await request(app)
      .get('/api/admin/enquiries?followUpDue=today&includeWhatsappClicks=false')
      .set('Authorization', `Bearer ${staff1Token}`)
      .expect(200);
    expect(staffToday.body.data.map((e) => e._id)).toEqual([eq1Id]);

    const adminToday = await request(app)
      .get('/api/admin/enquiries?followUpDue=today&includeWhatsappClicks=false')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(adminToday.body.data.some((e) => e._id === eq1Id)).toBe(true);

    // Unassigned enquiry (eq2) returns 403 for staff1, 200 for Admin
    await request(app)
      .get(`/api/admin/enquiries/${eq2Id}`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .expect(403);

    await request(app)
      .get(`/api/admin/enquiries/${eq2Id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Assigned to staff1 returns 403 for staff2
    await request(app)
      .get(`/api/admin/enquiries/${eq1Id}`)
      .set('Authorization', `Bearer ${staff2Token}`)
      .expect(403);

    // Non-existent valid ObjectId returns 404
    const fakeId = new mongoose.Types.ObjectId().toString();
    await request(app)
      .get(`/api/admin/enquiries/${fakeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);
  });

  test('Part 2: Auth refresh cookie survives F5 and concurrent refresh grace without self-revoking', async () => {
    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/v1/auth/login')
      .set('User-Agent', 'SSAP-Refresh-Test-UA')
      .send({ email: 'staff1@crmaudit.test', password: 'Pass@2026!' })
      .expect(200);

    expect(loginRes.body.data.accessToken).toBeTruthy();
    const cookies = loginRes.headers['set-cookie'] || [];
    const refreshCookie = cookies.find((c) => c.startsWith('ssap_refresh_token='));
    expect(refreshCookie).toBeTruthy();
    const rawCookieHeader = refreshCookie.split(';')[0];

    // Simulate two simultaneous F5 / StrictMode refreshes using the SAME cookie & User-Agent
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/auth/refresh')
        .set('User-Agent', 'SSAP-Refresh-Test-UA')
        .set('Cookie', rawCookieHeader),
      request(app)
        .post('/api/v1/auth/refresh')
        .set('User-Agent', 'SSAP-Refresh-Test-UA')
        .set('Cookie', rawCookieHeader),
    ]);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.body.data.accessToken).toBeTruthy();
    expect(r2.body.data.accessToken).toBeTruthy();

    // New rotated cookie works cleanly on subsequent refresh
    const rotatedCookie = (r1.headers['set-cookie'] || []).find((c) =>
      c.startsWith('ssap_refresh_token=')
    );
    expect(rotatedCookie).toBeTruthy();

    const r3 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', 'SSAP-Refresh-Test-UA')
      .set('Cookie', rotatedCookie.split(';')[0])
      .expect(200);
    expect(r3.body.data.user.role).toBe('staff');

    // Token reuse from a DIFFERENT User-Agent rejects with 401 and invalidates sessions
    await request(app)
      .post('/api/v1/auth/refresh')
      .set('User-Agent', 'Attacker-Other-UA')
      .set('Cookie', rawCookieHeader)
      .expect(401);
  });

  test('Part 3: Multiple vehicle images persist intact, dedupe, and return cleanly on public detail API', async () => {
    const createRes = await request(app)
      .post('/api/admin/vehicles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        brand: String(brand._id),
        category: String(category._id),
        model: 'Platina 110',
        variant: 'H-Gear',
        manufactureYear: 2023,
        registrationYear: 2023,
        price: 56000,
        engineCC: 115,
        kmDriven: 8200,
        colour: 'Blue',
        isPublished: true,
        images: [
          { url: 'https://ik.imagekit.io/fismcy02x/vehicles/bike-main.jpg', fileId: 'f1', order: 0, isMain: true },
          { url: 'https://ik.imagekit.io/fismcy02x/vehicles/bike-side.jpg', fileId: 'f2', order: 1, isMain: false },
          { url: 'https://ik.imagekit.io/fismcy02x/vehicles/bike-rear.jpg', fileId: null, order: 2, isMain: false },
          { url: 'https://ik.imagekit.io/fismcy02x/vehicles/bike-meter.jpg', fileId: 'f4', order: 3, isMain: false },
        ],
      })
      .expect(201);

    const created = createRes.body.data;
    expect(created.images).toHaveLength(4);

    // Update vehicle: add 5th image + duplicate URL to verify server dedupes without losing distinct photos
    const updateRes = await request(app)
      .patch(`/api/admin/vehicles/${created._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        images: [
          ...created.images,
          { url: 'https://ik.imagekit.io/fismcy02x/vehicles/bike-side.jpg', fileId: 'f2', order: 9, isMain: false },
          { url: 'https://ik.imagekit.io/fismcy02x/vehicles/bike-front.jpg', fileId: 'f5', order: 4, isMain: false },
        ],
      })
      .expect(200);

    expect(updateRes.body.data.images).toHaveLength(5);

    const publicRes = await request(app).get(`/api/vehicles/${created.slug}`).expect(200);
    expect(publicRes.body.data.images).toHaveLength(5);
    expect(publicRes.body.data.images.filter((i) => i.isMain)).toHaveLength(1);
    expect(publicRes.body.data.images.map((i) => i.url)).toEqual([
      'https://ik.imagekit.io/fismcy02x/vehicles/bike-main.jpg',
      'https://ik.imagekit.io/fismcy02x/vehicles/bike-side.jpg',
      'https://ik.imagekit.io/fismcy02x/vehicles/bike-rear.jpg',
      'https://ik.imagekit.io/fismcy02x/vehicles/bike-meter.jpg',
      'https://ik.imagekit.io/fismcy02x/vehicles/bike-front.jpg',
    ]);
  });
});
