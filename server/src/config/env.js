const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseList = (value, fallback = []) => {
  if (!value) return fallback;
  return value
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const normalizeOrigin = (value) => {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed;
  }
};

const isProd = process.env.NODE_ENV === 'production';

const configuredFrontendUrl =
  normalizeOrigin(process.env.FRONTEND_URL) ||
  normalizeOrigin(process.env.CLIENT_URL) ||
  'http://localhost:5173';

const rawCorsList = parseList(process.env.CORS_ORIGINS, []);
const mergedCorsOrigins = Array.from(
  new Set(
    [
      ...rawCorsList.map(normalizeOrigin),
      normalizeOrigin(process.env.FRONTEND_URL),
      normalizeOrigin(process.env.CLIENT_URL),
      ...(isProd ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173']),
    ].filter(Boolean)
  )
);

const accessSecret =
  process.env.JWT_ACCESS_SECRET ||
  process.env.JWT_SECRET ||
  'dev_access_secret_change_in_production_32chars';

const refreshSecret =
  process.env.JWT_REFRESH_SECRET ||
  process.env.JWT_SECRET ||
  'dev_refresh_secret_change_in_production_32chars';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: isProd,
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI ? process.env.MONGODB_URI.trim() : '',
  jwt: {
    accessSecret,
    refreshSecret,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  cookie: {
    secure: process.env.COOKIE_SECURE
      ? process.env.COOKIE_SECURE === 'true'
      : isProd,
    sameSite: process.env.COOKIE_SAME_SITE || (isProd ? 'none' : 'lax'),
  },
  corsOrigins: mergedCorsOrigins,
  frontendUrl: configuredFrontendUrl,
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
    ['JWT_ACCESS_SECRET (or JWT_SECRET)', process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET],
    ['JWT_REFRESH_SECRET (or JWT_SECRET)', process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET],
  ];
  const missing = required.filter(([, val]) => !val).map(([key]) => key);
  if (missing.length > 0) {
    throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
  }
}

module.exports = env;
