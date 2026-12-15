const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const morgan = require('morgan');
const mongoose = require('mongoose');

const env = require('./config/env');
const corsOptions = require('./config/cors');
const { globalLimiter } = require('./middleware/rateLimiter');
const xssSanitizer = require('./middleware/sanitize');
const requireDatabase = require('./middleware/requireDatabase');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const apiRoutes = require('./routes');
const vehiclePublicRoutes = require('./routes/vehiclePublicRoutes');
const enquiryPublicRoutes = require('./routes/enquiryPublicRoutes');
const adminRoutes = require('./routes/adminRoutes');
const publicController = require('./controllers/publicController');

const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers with explicit CSP compatible with ImageKit, Socket.IO & Maps
  const connectSources = Array.from(
    new Set([
      "'self'",
      ...env.corsOrigins,
      ...env.corsOrigins.map((o) => o.replace(/^http/, 'ws')),
      'https://ik.imagekit.io',
    ])
  );

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://ik.imagekit.io'],
          connectSrc: connectSources,
          frameSrc: ["'self'", 'https://www.google.com', 'https://maps.google.com'],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      hsts: env.isProduction
        ? { maxAge: 31536000, includeSubDomains: true, preload: true }
        : false,
      frameguard: { action: 'deny' },
    })
  );

  // Gzip/Deflate response compression
  app.use(compression());

  // CORS allow-list
  app.use(cors(corsOptions));

  // Body & cookie parsing with request size limits
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(cookieParser());

  // Request logging in non-test environments
  if (!env.isTest) {
    app.use(morgan(env.isProduction ? 'combined' : 'dev'));
  }

  // Global rate limit
  app.use('/api', globalLimiter);

  // NoSQL injection & XSS sanitization
  app.use(mongoSanitize({ replaceWith: '_' }));
  app.use(xssSanitizer);

  const noStoreMiddleware = (_req, res, next) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.set('Pragma', 'no-cache');
    next();
  };

  // Top-level Render health & readiness endpoints (no secrets exposed)
  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
      },
      message: 'Process is running',
    });
  });

  app.get('/ready', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      success: dbReady,
      data: {
        ready: dbReady,
        database: dbReady ? 'connected' : 'disconnected',
      },
      message: dbReady ? 'Ready' : 'Database disconnected',
    });
  });

  // API v1 & Phase 3/4/5/7 canonical routes + SEO endpoints
  app.use('/api/v1/admin', noStoreMiddleware, requireDatabase);
  app.use('/api/v1/auth', noStoreMiddleware, requireDatabase);
  app.use('/api/admin', noStoreMiddleware, requireDatabase, adminRoutes);
  app.use('/api/v1', apiRoutes);
  app.use('/api/vehicles', requireDatabase, vehiclePublicRoutes);
  app.use('/api/enquiries', requireDatabase, enquiryPublicRoutes);
  app.get(
    '/api/settings/public',
    requireDatabase,
    (_req, res, next) => {
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
      next();
    },
    publicController.getSettings
  );
  app.get('/sitemap.xml', requireDatabase, publicController.getSitemap);
  app.get('/robots.txt', publicController.getRobotsTxt);

  // 404 & Central Error Handler
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
