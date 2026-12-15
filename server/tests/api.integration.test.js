process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/shree_shayona_auto_point_test';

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
const Counter = require('../src/models/Counter');

describe('Phase 1 API Integration Tests', () => {
  let app;
  let superAdminToken;
  let adminToken;
  let staffToken;
  let staffUser;
  let brand;
  let category;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_URI);
    await mongoose.connection.db.dropDatabase();
    app = createApp();

    const hash = await bcrypt.hash('TestPass@123', 10);
    await User.create({
      name: 'Super Owner',
      email: 'super@ssap.test',
      phone: '+919876543210',
      passwordHash: hash,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
    });
    await User.create({
      name: 'Manager Admin',
      email: 'admin@ssap.test',
      phone: '+919876543211',
      passwordHash: hash,
      role: ROLES.ADMIN,
      isActive: true,
    });
    staffUser = await User.create({
      name: 'Sales Staff',
      email: 'staff@ssap.test',
      phone: '+919876543212',
      passwordHash: hash,
      role: ROLES.STAFF,
      isActive: true,
    });

    brand = await Brand.create({ name: 'Honda', slug: 'honda', isPopular: true });
    category = await Category.create({ name: 'Commuter Bike', slug: 'commuter-bike', isPopular: true });
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  test('GET /api/v1/health returns consistent envelope', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
    expect(res.body).toHaveProperty('message');
    expect(res.body).toHaveProperty('meta');
  });

  test('Auth login, /me, refresh cookie rotation, and logout work end-to-end', async () => {
    const agent = request.agent(app);

    const superLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'super@ssap.test', password: 'TestPass@123' });
    expect(superLogin.status).toBe(200);
    superAdminToken = superLogin.body.data.accessToken;

    const staffLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'staff@ssap.test', password: 'TestPass@123' });
    expect(staffLogin.status).toBe(200);
    staffToken = staffLogin.body.data.accessToken;

    const adminLogin = await agent
      .post('/api/v1/auth/login')
      .send({ email: 'admin@ssap.test', password: 'TestPass@123' });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.headers['set-cookie']).toBeDefined();
    adminToken = adminLogin.body.data.accessToken;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.role).toBe('admin');

    const refreshRes = await agent.post('/api/v1/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const logoutRes = await agent.post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);

    const refreshAfterLogout = await agent.post('/api/v1/auth/refresh');
    expect(refreshAfterLogout.status).toBe(401);
  });

  test('Account locks out after 5 failed login attempts', async () => {
    const hash = await bcrypt.hash('LockPass@123', 10);
    await User.create({
      name: 'Lock Test User',
      email: 'lock@ssap.test',
      passwordHash: hash,
      role: ROLES.STAFF,
      isActive: true,
    });

    for (let i = 0; i < 4; i += 1) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'lock@ssap.test', password: 'WrongPassword' });
      expect(res.status).toBe(401);
    }

    const fifth = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'lock@ssap.test', password: 'WrongPassword' });
    expect(fifth.status).toBe(423);

    const validDuringLock = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'lock@ssap.test', password: 'LockPass@123' });
    expect(validDuringLock.status).toBe(423);
  });

  test('RBAC blocks unauthorized actions and protects private vehicle fields', async () => {
    // Staff cannot create vehicle
    const staffCreate = await request(app)
      .post('/api/v1/admin/vehicles')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        brand: brand._id.toString(),
        category: category._id.toString(),
        model: 'Shine',
        manufactureYear: 2022,
        registrationYear: 2022,
        price: 68000,
        engineCC: 124,
        kmDriven: 15000,
        colour: 'Black',
      });
    expect(staffCreate.status).toBe(403);

    // Admin creates vehicle with full reg number
    const adminCreate = await request(app)
      .post('/api/v1/admin/vehicles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        brand: brand._id.toString(),
        category: category._id.toString(),
        model: 'Shine',
        variant: 'Drum BS6',
        manufactureYear: 2022,
        registrationYear: 2022,
        price: 68000,
        engineCC: 124,
        kmDriven: 15000,
        colour: 'Black',
        ownership: '1',
        registrationNumberFull: 'GJ05XY9876',
        isPublished: true,
      });
    expect(adminCreate.status).toBe(201);
    expect(adminCreate.body.data.slug).toBe('honda-shine-2022');
    expect(adminCreate.body.data.documents.registrationNumberMasked).toBe('GJ05 ••••');

    const vehicleId = adminCreate.body.data._id;

    // Public list & detail NEVER expose registrationNumberFull
    const pubList = await request(app).get('/api/v1/public/vehicles');
    expect(pubList.status).toBe(200);
    expect(pubList.body.data.length).toBe(1);
    expect(pubList.body.data[0].registrationNumberFull).toBeUndefined();

    const pubDetail = await request(app).get('/api/v1/public/vehicles/honda-shine-2022');
    expect(pubDetail.status).toBe(200);
    expect(pubDetail.body.data.registrationNumberFull).toBeUndefined();
    expect(pubDetail.body.data.documents.registrationNumberMasked).toBe('GJ05 ••••');

    // Admin cannot access super_admin audit logs or users
    const adminUsers = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminUsers.status).toBe(403);

    const superAudit = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(superAudit.status).toBe(200);
    expect(Array.isArray(superAudit.body.data)).toBe(true);

    // Public enquiry requires NO auth, generates SSAP-YYYY-XXXXXX, deduplicates, and scopes staff access
    const enqRes = await request(app).post('/api/v1/public/enquiries').send({
      type: 'vehicle',
      vehicleId,
      name: 'Karan Mehta',
      mobile: '9876501234',
      message: 'Want to visit Katargam showroom for test ride',
    });
    expect(enqRes.status).toBe(201);
    expect(enqRes.body.data.enquiryId).toMatch(/^SAS-\d{4}-\d{5}$/);

    // Duplicate enquiry same day returns 200 with isDuplicate: true
    const dupRes = await request(app).post('/api/v1/public/enquiries').send({
      type: 'vehicle',
      vehicleId,
      name: 'Karan Mehta',
      mobile: '+919876501234',
      message: 'Following up again',
    });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.meta.isDuplicate).toBe(true);

    const enquiryDb = await Enquiry.findOne({ enquiryId: enqRes.body.data.enquiryId });

    // Staff cannot view unassigned enquiry
    const staffUnassigned = await request(app)
      .get(`/api/v1/admin/enquiries/${enquiryDb._id}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffUnassigned.status).toBe(403);

    // Admin assigns enquiry to staff
    const assignRes = await request(app)
      .patch(`/api/v1/admin/enquiries/${enquiryDb._id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedTo: staffUser._id.toString() });
    expect(assignRes.status).toBe(200);

    // Now staff can view and add a note
    const staffList = await request(app)
      .get('/api/v1/admin/enquiries')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffList.status).toBe(200);
    expect(staffList.body.data.length).toBe(1);

    const staffNote = await request(app)
      .post(`/api/v1/admin/enquiries/${enquiryDb._id}/notes`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ text: 'Customer scheduled showroom visit for 5 PM' });
    expect(staffNote.status).toBe(201);

    // Recording sale marks vehicle sold and hides it from public listings
    const saleRes = await request(app)
      .post('/api/v1/admin/sales')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        vehicleId,
        enquiryId: enquiryDb._id.toString(),
        finalPrice: 66500,
        buyer: { name: 'Karan Mehta', mobile: '9876501234' },
        notes: 'Paid at showroom',
      });
    expect(saleRes.status).toBe(201);

    const pubAfterSale = await request(app).get('/api/v1/public/vehicles/honda-shine-2022');
    expect(pubAfterSale.status).toBe(404);

    const pubListAfterSale = await request(app).get('/api/v1/public/vehicles');
    expect(pubListAfterSale.body.data.length).toBe(0);

    const updatedEnquiry = await Enquiry.findById(enquiryDb._id);
    expect(updatedEnquiry.status).toBe('Converted');

    const notifCount = await Notification.countDocuments();
    expect(notifCount).toBeGreaterThanOrEqual(2);
    expect(await Sale.countDocuments()).toBe(1);
    expect(await Counter.countDocuments()).toBeGreaterThanOrEqual(1);
    expect(await AuditLog.countDocuments()).toBeGreaterThanOrEqual(1);
  });

  test('Upload endpoint rejects invalid file types before hitting ImageKit', async () => {
    const res = await request(app)
      .post('/api/v1/uploads/image')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('image', Buffer.from('not-an-image'), {
        filename: 'test.txt',
        contentType: 'text/plain',
      });
    expect(res.status).toBe(400);
  });
});
