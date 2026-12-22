const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseList = (value, fallback = []) => {
  if (!value) return fallback;
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const resolvePort = () => {
  const isProd = process.env.NODE_ENV === 'production';
  const raw = process.env.PORT || (!isProd ? process.env.LOCAL_PORT : '') || '5000';
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid server PORT configuration: "${raw}". Expected an integer between 1 and 65535.`);
  }
  return parsed;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: resolvePort(),
  mongodbUri: process.env.MONGODB_URI ? process.env.MONGODB_URI.trim() : '',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_in_production_32chars',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_in_production_32chars',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  cookie: {
    secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
    sameSite: process.env.COOKIE_SAME_SITE || 'lax',
  },
  corsOrigins: parseList(process.env.CORS_ORIGINS, [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]),
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  publicCacheTtlMs: Number(process.env.PUBLIC_CACHE_TTL_MS) || 60 * 1000,
  rateLimit: {
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: Number(process.env.RATE_LIMIT_MAX) || 300,
    authMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 10,
    publicEnquiryMax: Number(process.env.PUBLIC_ENQUIRY_RATE_LIMIT_MAX) || 15,
  },
  lockout: {
    maxAttempts: Number(process.env.MAX_LOGIN_ATTEMPTS) || 5,
    lockMinutes: Number(process.env.LOGIN_LOCK_MINUTES) || 15,
  },
  imagekit: {
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY || '',
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY || '',
    urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT || '',
    uploadFolder: process.env.IMAGEKIT_UPLOAD_FOLDER || '/shree-shayona-auto-point',
  },
  seedAdmin: {
    name: process.env.SEED_ADMIN_NAME || 'Owner Admin',
    email: process.env.SEED_ADMIN_EMAIL || 'admin@shreeshayonaauto.in',
    phone: process.env.SEED_ADMIN_PHONE || '+918000877000',
    password: process.env.SEED_ADMIN_PASSWORD || '',
  },
};

if (env.isProduction) {
  const required = [
    ['MONGODB_URI', process.env.MONGODB_URI],
    ['JWT_ACCESS_SECRET', process.env.JWT_ACCESS_SECRET],
    ['JWT_REFRESH_SECRET', process.env.JWT_REFRESH_SECRET],
  ];
  const missing = required.filter(([, val]) => !val).map(([key]) => key);
  if (missing.length > 0) {
    throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
  }
}

module.exports = env;
