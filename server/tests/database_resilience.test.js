process.env.NODE_ENV = 'test';
process.env.MONGODB_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/shree_shayona_db_resilience_test';

const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../src/app');
const {
  connectDB,
  disconnectDB,
  validateMongoUri,
  classifyMongoError,
  redactMongoUri,
} = require('../src/config/db');

describe('MongoDB Startup Validation, Error Classification & 503 Readiness Guard', () => {
  let app;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_URI);
    app = createApp();
  });

  afterAll(async () => {
    await connectDB(process.env.MONGODB_URI);
    await mongoose.connection.db.dropDatabase();
    await disconnectDB();
  });

  test('validateMongoUri rejects missing and malformed URIs cleanly', () => {
    expect(() => validateMongoUri('')).toThrow(/MONGODB_URI is missing/i);
    expect(() => validateMongoUri('   ')).toThrow(/MONGODB_URI is missing/i);
    expect(() => validateMongoUri('http://invalid-scheme')).toThrow(/Invalid MONGODB_URI/i);
    expect(validateMongoUri('mongodb+srv://user:pass@cluster.example.net/db')).toBe(
      'mongodb+srv://user:pass@cluster.example.net/db'
    );
  });

  test('redactMongoUri masks credentials and classifyMongoError categorizes failure modes', () => {
    const redacted = redactMongoUri('mongodb+srv://myuser:SuperSecret123@cluster0.example.mongodb.net/test');
    expect(redacted).not.toContain('myuser');
    expect(redacted).not.toContain('SuperSecret123');
    expect(redacted).toContain('***:***@cluster0.example.mongodb.net/test');

    expect(classifyMongoError({ code: 'MISSING_MONGODB_URI', message: 'missing' }).category).toBe(
      'Missing Configuration'
    );
    expect(classifyMongoError({ code: 8000, message: 'bad auth : authentication failed' }).category).toBe(
      'Authentication Failed'
    );
    expect(
      classifyMongoError({ name: 'MongoServerSelectionError', message: 'connect ETIMEDOUT 1.2.3.4:27017' })
        .category
    ).toBe('Connection Timeout / Network Access');
    expect(
      classifyMongoError({ name: 'MongoServerSelectionError', message: 'ReplicaSetNoPrimary' }).category
    ).toBe('Server Unavailable / IP Whitelist');
  });

  test('returns controlled 503 when disconnected and recovers 200 upon reconnect', async () => {
    await disconnectDB();

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@shreeshayonaauto.in', password: 'ChangeMe@2026!' })
      .expect(503);

    expect(loginRes.body.success).toBe(false);
    expect(loginRes.body.meta?.code).toBe('SERVICE_UNAVAILABLE');
    expect(JSON.stringify(loginRes.body)).not.toContain('stack');
    expect(JSON.stringify(loginRes.body)).not.toContain('mongodb');

    const vehiclesRes = await request(app).get('/api/vehicles').expect(503);
    expect(vehiclesRes.body.success).toBe(false);

    const publicSettingsRes = await request(app).get('/api/settings/public').expect(503);
    expect(publicSettingsRes.body.success).toBe(false);

    const v1PublicRes = await request(app).get('/api/v1/public/settings').expect(503);
    expect(v1PublicRes.body.success).toBe(false);

    const readyDown = await request(app).get('/ready').expect(503);
    expect(readyDown.body.data.ready).toBe(false);

    await connectDB(process.env.MONGODB_URI);

    const readyUp = await request(app).get('/ready').expect(200);
    expect(readyUp.body.data.ready).toBe(true);

    const settingsUp = await request(app).get('/api/settings/public').expect(200);
    expect(settingsUp.body.success).toBe(true);
  });

  test('deduplicates concurrent connectDB calls and classifies server port EACCES/EADDRINUSE errors cleanly', async () => {
    await disconnectDB();
    const spy = jest.spyOn(mongoose, 'connect');

    const [c1, c2] = await Promise.all([
      connectDB(process.env.MONGODB_URI),
      connectDB(process.env.MONGODB_URI),
    ]);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(c1).toBe(c2);
    spy.mockRestore();

    const { classifyServerError } = require('../src/server');
    const eacces = classifyServerError({ code: 'EACCES', message: 'listen EACCES: permission denied 0.0.0.0:5000' }, 5000);
    expect(eacces.category).toMatch(/EACCES/);
    expect(eacces.diagnostic).toContain('5000');

    const eaddr = classifyServerError({ code: 'EADDRINUSE', message: 'listen EADDRINUSE: address already in use' }, 5500);
    expect(eaddr.category).toMatch(/EADDRINUSE/);
    expect(eaddr.diagnostic).toContain('5500');
  });
});
