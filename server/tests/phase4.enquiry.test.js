process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/shree_shayona_phase4_test';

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
const Notification = require('../src/models/Notification');

describe('Phase 4 Enquiry Management, WhatsApp Click & Contact Settings Tests', () => {
  let app;
  let adminToken;
  let availableVehicle;
  let reservedVehicle;
  let soldVehicle;
  let unpublishedVehicle;
  let emittedEvents;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_URI);
    await mongoose.connection.db.dropDatabase();
    app = createApp();

    // Attach lightweight Socket.IO spy matching server.js room emitter API
    emittedEvents = [];
    const makeEmitter = () => {
      const chain = {
        to: () => chain,
        emit: (event, payload) => {
          emittedEvents.push({ event, payload });
        },
      };
      return chain;
    };
    app.set('io', makeEmitter());

    const hash = await bcrypt.hash('AdminPass@123', 10);
    await User.create({
      name: 'Admin Manager',
      email: 'admin@phase4.test',
      passwordHash: hash,
      role: ROLES.ADMIN,
      isActive: true,
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@phase4.test', password: 'AdminPass@123' });
    adminToken = loginRes.body.data.accessToken;

    const brand = await Brand.create({ name: 'Honda', slug: 'honda' });
    const category = await Category.create({ name: 'Commuter', slug: 'commuter' });

    availableVehicle = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Shine',
      variant: 'SP 125',
      slug: 'honda-shine-2022',
      manufactureYear: 2022,
      registrationYear: 2022,
      price: 68000,
      engineCC: 124,
      kmDriven: 15000,
      colour: 'Black',
      status: 'available',
      isPublished: true,
    });

    reservedVehicle = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Activa 6G',
      slug: 'honda-activa-6g-reserved',
      manufactureYear: 2023,
      registrationYear: 2023,
      price: 71000,
      engineCC: 109,
      kmDriven: 9000,
      colour: 'White',
      status: 'reserved',
      isPublished: true,
    });

    soldVehicle = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Dio',
      slug: 'honda-dio-sold',
      manufactureYear: 2020,
      registrationYear: 2020,
      price: 45000,
      engineCC: 109,
      kmDriven: 25000,
      colour: 'Red',
      status: 'sold',
      isPublished: true,
    });

    unpublishedVehicle = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Unicorn',
      slug: 'honda-unicorn-draft',
      manufactureYear: 2021,
      registrationYear: 2021,
      price: 85000,
      engineCC: 162,
      kmDriven: 19000,
      colour: 'Black',
      status: 'available',
      isPublished: false,
    });
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  test('Vehicle enquiry succeeds, generates SAS-YYYY-XXXXX ID, emits enquiry:new, and persists notification', async () => {
    const res = await request(app).post('/api/enquiries/vehicle').send({
      customerName: 'Meet Desai',
      mobile: '9825011122',
      email: 'meet@example.com',
      message: 'Interested in test riding this Shine at Katargam.',
      preferredContact: 'WhatsApp',
      vehicleId: availableVehicle._id.toString(),
      pageUrl: 'http://localhost:5173/vehicles/honda-shine-2022',
      pageType: 'vehicle_detail',
      idempotencyKey: 'idem-vehicle-001',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.enquiryId).toMatch(/^SAS-\d{4}-\d{5}$/);
    expect(res.body.duplicate).toBe(false);
    expect(res.body.data.vehicleSnapshot.slug).toBe('honda-shine-2022');

    const notifCount = await Notification.countDocuments();
    expect(notifCount).toBeGreaterThanOrEqual(1);
    expect(emittedEvents.some((e) => e.event === 'enquiry:new')).toBe(true);
  });

  test('Simultaneous & repeated idempotencyKey or 10-min duplicate enquiries return original ID without creating duplicates', async () => {
    const payload = {
      customerName: 'Nikhil Shah',
      mobile: '9898012345',
      message: 'Checking availability',
      preferredContact: 'Phone',
      vehicleId: reservedVehicle._id.toString(),
      pageType: 'vehicle_detail',
      idempotencyKey: 'idem-race-key-999',
    };

    const [r1, r2] = await Promise.all([
      request(app).post('/api/enquiries/vehicle').send(payload),
      request(app).post('/api/enquiries/vehicle').send(payload),
    ]);

    expect([200, 201]).toContain(r1.status);
    expect([200, 201]).toContain(r2.status);
    expect(r1.body.enquiryId).toBe(r2.body.enquiryId);

    // Different idempotencyKey but same mobile + vehicle within 10 minutes
    const r3 = await request(app).post('/api/enquiries/vehicle').send({
      ...payload,
      idempotencyKey: 'idem-different-key-1000',
    });
    expect(r3.status).toBe(200);
    expect(r3.body.duplicate).toBe(true);
    expect(r3.body.enquiryId).toBe(r1.body.enquiryId);

    const count = await Enquiry.countDocuments({ mobile: '9898012345' });
    expect(count).toBe(1);
  });

  test('Sold and unpublished vehicles cannot receive vehicle enquiries', async () => {
    const soldRes = await request(app).post('/api/enquiries/vehicle').send({
      customerName: 'Test Buyer',
      mobile: '9876543210',
      vehicleId: soldVehicle._id.toString(),
    });
    expect(soldRes.status).toBe(404);

    const draftRes = await request(app).post('/api/enquiries/vehicle').send({
      customerName: 'Test Buyer',
      mobile: '9876543210',
      vehicleId: unpublishedVehicle._id.toString(),
    });
    expect(draftRes.status).toBe(404);
  });

  test('Rejects invalid mobile, unexpected fields, and honeypot bots', async () => {
    const badMobile = await request(app).post('/api/enquiries/contact').send({
      customerName: 'Raj',
      mobile: '1234567890',
      message: 'Hello showroom',
    });
    expect(badMobile.status).toBe(400);

    const extraField = await request(app).post('/api/enquiries/contact').send({
      customerName: 'Raj',
      mobile: '9876543210',
      message: 'Hello showroom',
      status: 'Converted',
    });
    expect(extraField.status).toBe(400);

    const botHit = await request(app).post('/api/enquiries/callback').send({
      customerName: 'Bot User',
      mobile: '9876543210',
      preferredTimeSlot: 'Morning',
      honeypot: 'http://spam.example',
    });
    expect(botHit.status).toBe(400);
  });

  test('Contact, Callback, and WhatsApp click tracking endpoints persist accurately', async () => {
    const contactRes = await request(app).post('/api/enquiries/contact').send({
      customerName: 'Priya Patel',
      mobile: '9724012345',
      message: 'Looking for a 2022 scooter under 70,000.',
      preferredContact: 'Phone',
      pageType: 'contact',
    });
    expect(contactRes.status).toBe(201);
    expect(contactRes.body.data.type).toBe('contact');

    const cbRes = await request(app).post('/api/enquiries/callback').send({
      customerName: 'Amit Joshi',
      mobile: '9909012345',
      preferredTimeSlot: 'Evening',
      pageType: 'home',
    });
    expect(cbRes.status).toBe(201);
    expect(cbRes.body.data.type).toBe('callback');

    const waRes = await request(app).post('/api/enquiries/whatsapp-click').send({
      vehicleId: availableVehicle._id.toString(),
      pageUrl: 'http://localhost:5173/vehicles/honda-shine-2022',
      pageType: 'vehicle_detail',
      clickSource: 'vehicle_detail',
    });
    expect(waRes.status).toBe(201);
    expect(waRes.body.data.type).toBe('whatsapp_click');

    const waDoc = await Enquiry.findOne({ enquiryId: waRes.body.enquiryId });
    expect(waDoc.isWhatsAppClick).toBe(true);
    expect(waDoc.customerName).toBe('');
  });

  test('Admin settings update reflects on GET /api/settings/public without exposing internal fields', async () => {
    const updateRes = await request(app)
      .put('/api/v1/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        phone: '+91 98250 99887',
        whatsapp: '9825099887',
        openingTime: '10:00 AM',
        closingTime: '08:00 PM',
        whatsappEnabled: true,
        floatingWhatsappEnabled: false,
        callbackEnabled: true,
        responseTimeMessage: 'We reply during showroom hours.',
      });
    expect(updateRes.status).toBe(200);

    const pubRes = await request(app).get('/api/settings/public');
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.phone).toBe('9825099887');
    expect(pubRes.body.data.whatsapp).toBe('9825099887');
    expect(pubRes.body.data.floatingWhatsappEnabled).toBe(false);
    expect(pubRes.body.data.updatedBy).toBeUndefined();
    expect(pubRes.body.data.singletonKey).toBeUndefined();

    // Admin can filter enquiries by type
    const adminEnqList = await request(app)
      .get('/api/v1/admin/enquiries?type=whatsapp_click')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminEnqList.status).toBe(200);
    expect(adminEnqList.body.data.length).toBe(1);
    expect(adminEnqList.body.data[0].isWhatsAppClick).toBe(true);
  });
});
