const path = require('path');

describe('Production Deployment Configuration Verification', () => {
  const envModulePath = path.resolve(__dirname, '../src/config/env.js');
  const savedEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...savedEnv };
    jest.resetModules();
  });

  test('merges CLIENT_URL, FRONTEND_URL, and CORS_ORIGINS, supports dynamic PORT and production cookie policy', () => {
    jest.isolateModules(() => {
      jest.doMock('dotenv', () => ({ config: jest.fn() }));
      process.env.NODE_ENV = 'production';
      process.env.PORT = '10000';
      process.env.MONGODB_URI = 'mongodb+srv://user:pass@cluster.example.net/shayona_autopoint';
      process.env.JWT_ACCESS_SECRET = 'a_very_long_production_access_secret_key_123456';
      process.env.JWT_REFRESH_SECRET = 'a_very_long_production_refresh_secret_key_123456';
      process.env.CLIENT_URL = 'https://ssap-showroom.netlify.app/';
      process.env.FRONTEND_URL = 'https://shreeshayonaauto.in/';
      process.env.CORS_ORIGINS = 'https://www.shreeshayonaauto.in';
      delete process.env.COOKIE_SECURE;
      delete process.env.COOKIE_SAME_SITE;

      const prodEnv = require(envModulePath);

      expect(prodEnv.port).toBe(10000);
      expect(prodEnv.cookie.secure).toBe(true);
      expect(prodEnv.cookie.sameSite).toBe('none');
      expect(prodEnv.corsOrigins).toContain('https://ssap-showroom.netlify.app');
      expect(prodEnv.corsOrigins).toContain('https://shreeshayonaauto.in');
      expect(prodEnv.corsOrigins).toContain('https://www.shreeshayonaauto.in');
      expect(prodEnv.corsOrigins).not.toContain('http://localhost:5173');
    });
  });

  test('fails startup cleanly in production when MONGODB_URI or JWT secrets are missing', () => {
    jest.isolateModules(() => {
      jest.doMock('dotenv', () => ({ config: jest.fn() }));
      process.env.NODE_ENV = 'production';
      process.env.MONGODB_URI = '';
      delete process.env.JWT_ACCESS_SECRET;
      delete process.env.JWT_REFRESH_SECRET;
      delete process.env.JWT_SECRET;

      expect(() => require(envModulePath)).toThrow(/Missing required production environment variables/);
    });
  });
});
