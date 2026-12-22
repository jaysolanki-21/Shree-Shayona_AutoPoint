process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/shree_shayona_upgrade_test';

const fs = require('fs');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const request = require('supertest');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { ROLES } = require('../src/config/permissions');
const { ensureDefaultRolesSeeded } = require('../src/services/roleService');
const User = require('../src/models/User');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const Vehicle = require('../src/models/Vehicle');
const Enquiry = require('../src/models/Enquiry');
const AuditLog = require('../src/models/AuditLog');
const WebsiteSettings = require('../src/models/WebsiteSettings');

describe('Website Upgrade – Dynamic RBAC, CMS Appearance, Maintenance Mode, Pagination & PDF Catalogue', () => {
  let app;
  let superAdminToken;
  let adminToken;
  let staffToken;
  let brand;
  let category;
  let availableVehicle;
  let soldVehicle;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_URI);
    await mongoose.connection.db.dropDatabase();
    await ensureDefaultRolesSeeded();
    await WebsiteSettings.create({ singletonKey: 'main' });
    app = createApp();

    const hash = await bcrypt.hash('Pass@2026!', 10);
    await User.create([
      {
        name: 'Super Owner',
        email: 'super@upgrade.test',
        passwordHash: hash,
        role: ROLES.SUPER_ADMIN,
        isActive: true,
      },
      {
        name: 'Showroom Admin',
        email: 'admin@upgrade.test',
        passwordHash: hash,
        role: ROLES.ADMIN,
        isActive: true,
      },
      {
        name: 'Showroom Staff',
        email: 'staff@upgrade.test',
        passwordHash: hash,
        role: ROLES.STAFF,
        isActive: true,
      },
    ]);

    const [saRes, adRes, stRes] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'super@upgrade.test', password: 'Pass@2026!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'admin@upgrade.test', password: 'Pass@2026!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'staff@upgrade.test', password: 'Pass@2026!' }),
    ]);

    superAdminToken = saRes.body.data.accessToken;
    adminToken = adRes.body.data.accessToken;
    staffToken = stRes.body.data.accessToken;

    brand = await Brand.create({ name: 'Honda', slug: 'honda-upg' });
    category = await Category.create({ name: 'Scooter', slug: 'scooter-upg' });

    availableVehicle = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Activa 6G',
      variant: 'Deluxe',
      slug: 'honda-activa-6g-upg',
      manufactureYear: 2023,
      registrationYear: 2023,
      price: 68500,
      engineCC: 109,
      kmDriven: 9500,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      colour: 'Pearl White',
      ownership: '1',
      status: 'available',
      isPublished: true,
    });

    soldVehicle = await Vehicle.create({
      brand: brand._id,
      category: category._id,
      model: 'Shine Sold',
      variant: 'Drum',
      slug: 'honda-shine-sold-upg',
      manufactureYear: 2020,
      registrationYear: 2020,
      price: 54000,
      engineCC: 124,
      kmDriven: 22000,
      fuelType: 'Petrol',
      transmission: 'Manual',
      colour: 'Black',
      ownership: '2',
      status: 'sold',
      isPublished: false,
    });
  });

  afterAll(async () => {
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  test('1. Seeds 5 default roles and enforces Super Admin / anti-escalation RBAC rules', async () => {
    const listRes = await request(app)
      .get('/api/v1/admin/roles')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(listRes.statusCode).toBe(200);
    const roleNames = listRes.body.data.roles.map((r) => r.name);
    expect(roleNames).toEqual(
      expect.arrayContaining(['super_admin', 'admin', 'manager', 'staff', 'viewer'])
    );

    // Staff cannot view roles matrix
    const staffDenied = await request(app)
      .get('/api/v1/admin/roles')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffDenied.statusCode).toBe(403);

    // Create custom role without vehicle permissions initially
    const createRoleRes = await request(app)
      .post('/api/v1/admin/roles')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        name: 'catalog_reviewer',
        displayName: 'Catalog Reviewer',
        description: 'Limited read-only catalog access',
        permissions: ['dashboard:read', 'vehicle:read'],
      });
    expect(createRoleRes.statusCode).toBe(201);
    const customRole = createRoleRes.body.data;

    // Create user assigned to custom role
    const hash = await bcrypt.hash('Pass@2026!', 10);
    const customUser = await User.create({
      name: 'Reviewer One',
      email: 'reviewer@upgrade.test',
      passwordHash: hash,
      role: customRole.name,
      isActive: true,
    });

    const loginCustom = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'reviewer@upgrade.test', password: 'Pass@2026!' });
    const reviewerToken = loginCustom.body.data.accessToken;

    // Reviewer can view vehicles initially
    const vOk = await request(app)
      .get('/api/v1/admin/vehicles')
      .set('Authorization', `Bearer ${reviewerToken}`);
    expect(vOk.statusCode).toBe(200);

    // Revoke vehicle:read from custom role -> takes effect immediately
    const revokeRes = await request(app)
      .patch(`/api/v1/admin/roles/${customRole._id}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ permissions: ['dashboard:read'] });
    expect(revokeRes.statusCode).toBe(200);

    const vBlocked = await request(app)
      .get('/api/v1/admin/vehicles')
      .set('Authorization', `Bearer ${reviewerToken}`);
    expect(vBlocked.statusCode).toBe(403);

    // Audit log recorded unauthorized access attempt & role permission update
    const auditLogs = await AuditLog.find({
      action: { $in: ['ROLE_CREATED', 'ROLE_PERMISSIONS_UPDATED', 'UNAUTHORIZED_ACCESS_ATTEMPT'] },
    }).lean();
    expect(auditLogs.some((a) => a.action === 'ROLE_CREATED')).toBe(true);
    expect(auditLogs.some((a) => a.action === 'ROLE_PERMISSIONS_UPDATED')).toBe(true);
    expect(auditLogs.some((a) => a.action === 'UNAUTHORIZED_ACCESS_ATTEMPT')).toBe(true);

    // Super admin role cannot be downgraded or deleted
    const superRole = listRes.body.data.roles.find((r) => r.name === 'super_admin');
    const lockRes = await request(app)
      .patch(`/api/v1/admin/roles/${superRole._id}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ permissions: ['dashboard:read'] });
    expect(lockRes.statusCode).toBe(400);

    // Cannot delete role while users are assigned
    const delInUse = await request(app)
      .delete(`/api/v1/admin/roles/${customRole._id}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(delInUse.statusCode).toBe(409);

    // Unassign user -> delete succeeds
    await User.findByIdAndDelete(customUser._id);
    const delOk = await request(app)
      .delete(`/api/v1/admin/roles/${customRole._id}`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(delOk.statusCode).toBe(200);
  });

  test('2. CMS publishes logoDisplayMode, theme, and sectionVisibility cleanly', async () => {
    const pubRes = await request(app)
      .post('/api/v1/admin/content/publish')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        logoDisplayMode: 'logo_only',
        theme: 'dark_premium',
        sectionVisibility: {
          heroTitle: false,
          featuredVehicles: true,
          footerSection: false,
        },
      });
    expect(pubRes.statusCode).toBe(200);

    const publicSettingsRes = await request(app).get('/api/v1/public/settings');
    expect(publicSettingsRes.statusCode).toBe(200);
    expect(publicSettingsRes.body.data.logoDisplayMode).toBe('logo_only');
    expect(publicSettingsRes.body.data.theme).toBe('dark_premium');
    expect(publicSettingsRes.body.data.sectionVisibility.heroTitle).toBe(false);
    expect(publicSettingsRes.body.data.sectionVisibility.footerSection).toBe(false);
    expect(publicSettingsRes.body.data.sectionVisibility.featuredVehicles).toBe(true);
  });

  test('3. Vehicle Catalogue PDF includes descriptions/images, excludes private/sold/unpublished bikes, supports multi-page, and reflects DB changes live', async () => {
    const extractPdfText = (pdfBuf) => {
      const parts = [];
      let pos = 0;
      const streamToken = Buffer.from('stream');
      const endToken = Buffer.from('endstream');
      while (pos < pdfBuf.length) {
        const sIdx = pdfBuf.indexOf(streamToken, pos);
        if (sIdx === -1) break;
        let dataStart = sIdx + streamToken.length;
        if (pdfBuf[dataStart] === 0x0d && pdfBuf[dataStart + 1] === 0x0a) dataStart += 2;
        else if (pdfBuf[dataStart] === 0x0a) dataStart += 1;
        else {
          pos = dataStart;
          continue;
        }
        const eIdx = pdfBuf.indexOf(endToken, dataStart);
        if (eIdx === -1) break;
        let dataEnd = eIdx;
        if (pdfBuf[dataEnd - 2] === 0x0d && pdfBuf[dataEnd - 1] === 0x0a) {
          dataEnd -= 2;
        } else if (pdfBuf[dataEnd - 1] === 0x0a) {
          dataEnd -= 1;
        }
        const slice = pdfBuf.slice(dataStart, dataEnd);
        try {
          const inflated = zlib.inflateSync(slice).toString('latin1');
          if (!inflated.includes('BT') && !inflated.includes('TJ')) {
            pos = eIdx + endToken.length;
            continue;
          }
          // Decode PDFKit hex-encoded TJ runs into readable plain text
          const decodedLines = inflated
            .split('\n')
            .map((line) => {
              if (!line.includes('TJ')) return line;
              const chunks = [];
              const hexRegex = /<([0-9a-fA-F]+)>/g;
              let m;
              while ((m = hexRegex.exec(line)) !== null) {
                chunks.push(Buffer.from(m[1], 'hex').toString('latin1'));
              }
              return chunks.join('');
            })
            .filter((line) => line.length < 400);
          parts.push(decodedLines.join('\n'));
        } catch {
          // binary XObject / image stream
        }
        pos = eIdx + endToken.length;
      }
      return parts.join('\n');
    };

    const countPdfPages = (pdfBuf) => {
      const matches = pdfBuf.toString('latin1').match(/\/Type\s*\/Page\b/g);
      return matches ? matches.length : 0;
    };

    const parseCataloguePdf = async (endpoint = '/api/v1/public/vehicles/catalogue.pdf') => {
      const res = await request(app)
        .get(endpoint)
        .buffer(true)
        .parse((r, cb) => {
          const chunks = [];
          r.on('data', (chunk) => chunks.push(chunk));
          r.on('end', () => cb(null, Buffer.concat(chunks)));
        });
      return res;
    };

    // Serve a real PNG over local HTTP to verify remote image download + PDF embedding
    const samplePng = fs.readFileSync(
      path.resolve(__dirname, '../../client/public/assets/logo.png')
    );
    const imgServer = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      res.end(samplePng);
    });
    await new Promise((r) => imgServer.listen(0, '127.0.0.1', r));
    const imgPort = imgServer.address().port;

    try {
      // Update Activa 6G with description, local PNG image, and sensitive private fields
      await Vehicle.findByIdAndUpdate(availableVehicle._id, {
        description: 'Well-maintained family scooter with fresh tyres.',
        registrationNumberFull: 'GJ05ZZ9999',
        purchasePrice: 48000,
        images: [{ url: `http://127.0.0.1:${imgPort}/activa.png`, isMain: true, order: 0 }],
      });

      const pdfRes1 = await parseCataloguePdf('/api/vehicles/catalogue.pdf');
      expect(pdfRes1.statusCode).toBe(200);
      expect(pdfRes1.headers['content-type']).toContain('application/pdf');
      expect(pdfRes1.headers['content-disposition']).toContain(
        'Shree-Shayona-Auto-Point-Vehicle-Catalogue.pdf'
      );
      expect(pdfRes1.body.slice(0, 5).toString('ascii')).toBe('%PDF-');

      const text1 = extractPdfText(pdfRes1.body);
      expect(text1).toContain('SHREE SHAYONA AUTO POINT');
      expect(text1).toContain('Activa 6G');
      expect(text1).toContain('Well-maintained family scooter with fresh tyres.');
      expect(text1).not.toContain('Photo at Showroom');
      expect(text1).not.toContain('Photos Coming Soon');
      expect(text1).not.toContain('Shine Sold');
      expect(text1).not.toContain('GJ05ZZ9999');
      expect(text1).not.toContain('48,000');

      // Add 7 more published vehicles -> forces 8 total cards -> multi-page A4 PDF (>= 2 pages)
      const createdExtraIds = [];
      for (let i = 1; i <= 7; i += 1) {
        const created = await Vehicle.create({
          brand: brand._id,
          category: category._id,
          model: `Catalogue Bike ${i}`,
          variant: 'Disc',
          slug: `catalogue-bike-${i}-upg`,
          manufactureYear: 2022,
          registrationYear: 2022,
          price: 75000 + i * 1000,
          engineCC: 125,
          kmDriven: 8000 + i * 500,
          fuelType: 'Petrol',
          transmission: 'Manual',
          colour: 'Blue',
          ownership: '1',
          description: `Extra verified vehicle ${i} description`,
          status: 'available',
          isPublished: true,
        });
        createdExtraIds.push(created._id);
      }

      const pdfRes2 = await parseCataloguePdf();
      expect(pdfRes2.statusCode).toBe(200);
      expect(countPdfPages(pdfRes2.body)).toBeGreaterThanOrEqual(2);
      const text2 = extractPdfText(pdfRes2.body);
      expect(text2).toContain('Catalogue Bike 7');
      expect(text2).toContain('Page 2 of');

      // Unpublish newly added vehicles -> next PDF excludes them dynamically
      await Vehicle.updateMany({ _id: { $in: createdExtraIds } }, { $set: { isPublished: false } });
      const pdfRes3 = await parseCataloguePdf();
      expect(pdfRes3.statusCode).toBe(200);
      const text3 = extractPdfText(pdfRes3.body);
      expect(text3).not.toContain('Catalogue Bike 7');

      await Vehicle.deleteMany({ _id: { $in: createdExtraIds } });
    } finally {
      await new Promise((r) => imgServer.close(r));
    }
  });

  test('4. Maintenance mode blocks public APIs & allows Super Admin + explicit maintenance.bypass', async () => {
    const enableRes = await request(app)
      .patch('/api/v1/admin/settings/maintenance')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        enabled: true,
        message: 'Showroom inventory update in progress.',
      });
    expect(enableRes.statusCode).toBe(200);
    expect(enableRes.body.data.enabled).toBe(true);

    // Public settings & auth remain reachable
    const settingsRes = await request(app).get('/api/v1/public/settings');
    expect(settingsRes.statusCode).toBe(200);
    expect(settingsRes.body.data.maintenanceMode.enabled).toBe(true);

    // Public visitor receives 503 MAINTENANCE_MODE on vehicles & PDF & enquiries
    const pubBlocked = await request(app).get('/api/v1/public/vehicles');
    expect(pubBlocked.statusCode).toBe(503);
    expect(pubBlocked.body.meta.code).toBe('MAINTENANCE_MODE');

    const pdfBlocked = await request(app).get('/api/v1/public/vehicles/catalogue.pdf');
    expect(pdfBlocked.statusCode).toBe(503);

    const enqBlocked = await request(app).post('/api/v1/public/enquiries/contact').send({
      customerName: 'Visitor',
      mobile: '9876543210',
      message: 'Test',
      preferredContact: 'Phone',
    });
    expect(enqBlocked.statusCode).toBe(503);

    // Staff without maintenance.bypass is blocked on public vehicle routes too
    const staffPublicBlocked = await request(app)
      .get('/api/v1/public/vehicles')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffPublicBlocked.statusCode).toBe(503);

    // Super Admin can bypass maintenance mode
    const superBypassRes = await request(app)
      .get('/api/v1/public/vehicles')
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(superBypassRes.statusCode).toBe(200);
    expect(superBypassRes.body.data.some((v) => v._id === String(availableVehicle._id))).toBe(true);
    expect(superBypassRes.body.data.some((v) => v._id === String(soldVehicle._id))).toBe(false);

    // Admin portal endpoints remain fully functional during maintenance
    const adminPortalOk = await request(app)
      .get('/api/v1/admin/vehicles')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminPortalOk.statusCode).toBe(200);

    // Disable maintenance mode cleanly
    const disableRes = await request(app)
      .patch('/api/v1/admin/settings/maintenance')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ enabled: false });
    expect(disableRes.statusCode).toBe(200);

    const pubRestored = await request(app).get('/api/v1/public/vehicles');
    expect(pubRestored.statusCode).toBe(200);
  });

  test('5. Admin vehicles & enquiries support pagination limits (10, 20, 50, 100)', async () => {
    await Enquiry.create({
      enquiryId: 'SAS-2026-99001',
      type: 'contact',
      status: 'New',
      customerName: 'Pagination Test Lead',
      mobile: '9876543211',
      preferredContact: 'Phone',
      message: 'Checking pagination limits',
    });

    for (const size of [10, 20, 50, 100]) {
      const vRes = await request(app)
        .get(`/api/v1/admin/vehicles?page=1&limit=${size}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(vRes.statusCode).toBe(200);
      expect(vRes.body.meta.limit).toBe(size);

      const eRes = await request(app)
        .get(`/api/v1/admin/enquiries?page=1&limit=${size}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(eRes.statusCode).toBe(200);
      expect(eRes.body.meta.limit).toBe(size);
    }
  });

  test('6. Individual user-based permission overrides take priority over role defaults, enforce Rahul vs Amit isolation, and reset cleanly', async () => {
    const hash = await bcrypt.hash('Pass@2026!', 10);
    const [rahul, amit] = await User.create([
      {
        name: 'Rahul Staff',
        email: 'rahul@upgrade.test',
        passwordHash: hash,
        role: ROLES.STAFF,
        isActive: true,
      },
      {
        name: 'Amit Staff',
        email: 'amit@upgrade.test',
        passwordHash: hash,
        role: ROLES.STAFF,
        isActive: true,
      },
    ]);

    const [rahulLogin, amitLogin] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'rahul@upgrade.test', password: 'Pass@2026!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'amit@upgrade.test', password: 'Pass@2026!' }),
    ]);
    const rahulToken = rahulLogin.body.data.accessToken;
    const amitToken = amitLogin.body.data.accessToken;

    const [enqRahul, enqAmit, enqOther] = await Enquiry.create([
      {
        enquiryId: 'SAS-2026-99101',
        type: 'contact',
        status: 'New',
        customerName: 'Customer For Rahul',
        mobile: '9876543212',
        preferredContact: 'Phone',
        assignedTo: rahul._id,
      },
      {
        enquiryId: 'SAS-2026-99102',
        type: 'contact',
        status: 'New',
        customerName: 'Customer For Amit',
        mobile: '9876543213',
        preferredContact: 'Phone',
        assignedTo: amit._id,
      },
      {
        enquiryId: 'SAS-2026-99103',
        type: 'contact',
        status: 'New',
        customerName: 'Unassigned Customer',
        mobile: '9876543214',
        preferredContact: 'Phone',
        assignedTo: null,
      },
    ]);

    // Customize Rahul: View Assigned + Update Status ON, View All + Delete OFF
    const rahulPermRes = await request(app)
      .patch(`/api/v1/admin/users/${rahul._id}/permissions`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        permissions: ['dashboard:read', 'enquiry:read:assigned', 'enquiry:status:assigned'],
      });
    expect(rahulPermRes.statusCode).toBe(200);
    expect(rahulPermRes.body.data.hasCustomPermissions).toBe(true);

    // Customize Amit: View Assigned ON, Update Status OFF
    const amitPermRes = await request(app)
      .patch(`/api/v1/admin/users/${amit._id}/permissions`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        permissions: ['dashboard:read', 'enquiry:read:assigned'],
      });
    expect(amitPermRes.statusCode).toBe(200);
    expect(amitPermRes.body.data.hasCustomPermissions).toBe(true);

    // Rahul can view and update own assigned enquiry, blocked from unassigned & delete
    const rViewOwn = await request(app)
      .get(`/api/v1/admin/enquiries/${enqRahul._id}`)
      .set('Authorization', `Bearer ${rahulToken}`);
    expect(rViewOwn.statusCode).toBe(200);

    const rStatusOk = await request(app)
      .patch(`/api/v1/admin/enquiries/${enqRahul._id}/status`)
      .set('Authorization', `Bearer ${rahulToken}`)
      .send({ status: 'Contacted' });
    expect(rStatusOk.statusCode).toBe(200);

    const rOtherBlocked = await request(app)
      .get(`/api/v1/admin/enquiries/${enqOther._id}`)
      .set('Authorization', `Bearer ${rahulToken}`);
    expect(rOtherBlocked.statusCode).toBe(403);

    // Amit can view own assigned enquiry, blocked (403) from updating its status
    const aViewOwn = await request(app)
      .get(`/api/v1/admin/enquiries/${enqAmit._id}`)
      .set('Authorization', `Bearer ${amitToken}`);
    expect(aViewOwn.statusCode).toBe(200);

    const aStatusBlocked = await request(app)
      .patch(`/api/v1/admin/enquiries/${enqAmit._id}/status`)
      .set('Authorization', `Bearer ${amitToken}`)
      .send({ status: 'Contacted' });
    expect(aStatusBlocked.statusCode).toBe(403);

    // Grant Rahul extra permissions above Staff role (enquiry:read + report:read)
    await request(app)
      .patch(`/api/v1/admin/users/${rahul._id}/permissions`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        permissions: [
          'dashboard:read',
          'enquiry:read',
          'enquiry:status:assigned',
          'report:read',
        ],
      })
      .expect(200);

    const rAllEnqOk = await request(app)
      .get(`/api/v1/admin/enquiries/${enqOther._id}`)
      .set('Authorization', `Bearer ${rahulToken}`);
    expect(rAllEnqOk.statusCode).toBe(200);

    const rReportsOk = await request(app)
      .get('/api/v1/admin/reports/inventory')
      .set('Authorization', `Bearer ${rahulToken}`);
    expect(rReportsOk.statusCode).toBe(200);

    // Other Staff (Amit & default staffUser) remain completely unaffected
    const aVehiclesBlocked = await request(app)
      .get('/api/v1/admin/vehicles')
      .set('Authorization', `Bearer ${amitToken}`);
    expect(aVehiclesBlocked.statusCode).toBe(403);

    const defaultStaffEnqBlocked = await request(app)
      .get(`/api/v1/admin/enquiries/${enqOther._id}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(defaultStaffEnqBlocked.statusCode).toBe(403);

    const defaultStaffReportsBlocked = await request(app)
      .get('/api/v1/admin/reports/inventory')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(defaultStaffReportsBlocked.statusCode).toBe(403);

    // Empty override ([]) blocks even dashboard & assigned enquiries without leaking role defaults
    await request(app)
      .patch(`/api/v1/admin/users/${amit._id}/permissions`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ permissions: [] })
      .expect(200);

    const aZeroAccess = await request(app)
      .get(`/api/v1/admin/enquiries/${enqAmit._id}`)
      .set('Authorization', `Bearer ${amitToken}`);
    expect(aZeroAccess.statusCode).toBe(403);

    // Reset Amit back to Staff role defaults
    const resetRes = await request(app)
      .post(`/api/v1/admin/users/${amit._id}/permissions/reset`)
      .set('Authorization', `Bearer ${superAdminToken}`);
    expect(resetRes.statusCode).toBe(200);
    expect(resetRes.body.data.hasCustomPermissions).toBe(false);

    const aRestoredAccess = await request(app)
      .patch(`/api/v1/admin/enquiries/${enqAmit._id}/status`)
      .set('Authorization', `Bearer ${amitToken}`)
      .send({ status: 'Contacted' });
    expect(aRestoredAccess.statusCode).toBe(200);

    // Security guards: non-permitted staff cannot change permissions; Super Admin cannot modify self
    const staffDenied = await request(app)
      .patch(`/api/v1/admin/users/${amit._id}/permissions`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ permissions: ['vehicle:read'] });
    expect(staffDenied.statusCode).toBe(403);

    const superSelf = await User.findOne({ email: 'super@upgrade.test' }).lean();
    const selfDenied = await request(app)
      .patch(`/api/v1/admin/users/${superSelf._id}/permissions`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ permissions: ['dashboard:read'] });
    expect(selfDenied.statusCode).toBe(400);

    const permAudit = await AuditLog.find({
      action: { $in: ['USER_PERMISSIONS_UPDATED', 'USER_PERMISSIONS_RESET'] },
    }).lean();
    expect(permAudit.some((a) => a.action === 'USER_PERMISSIONS_UPDATED')).toBe(true);
    expect(permAudit.some((a) => a.action === 'USER_PERMISSIONS_RESET')).toBe(true);
  });
});
