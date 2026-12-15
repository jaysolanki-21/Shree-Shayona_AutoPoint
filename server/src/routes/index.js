const express = require('express');
const mongoose = require('mongoose');
const { sendResponse } = require('../utils/apiResponse');
const requireDatabase = require('../middleware/requireDatabase');
const authRoutes = require('./authRoutes');
const publicRoutes = require('./publicRoutes');
const uploadRoutes = require('./uploadRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.get('/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  return sendResponse(res, {
    statusCode: dbReady ? 200 : 503,
    data: {
      service: 'SSAP API',
      status: dbReady ? 'healthy' : 'degraded',
      database: dbReady ? 'connected' : 'disconnected',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    message: dbReady ? 'Shree Shayona Auto Point API is running' : 'Database disconnected',
  });
});

router.get('/ready', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  return sendResponse(res, {
    statusCode: dbReady ? 200 : 503,
    data: {
      ready: dbReady,
      database: dbReady ? 'connected' : 'disconnected',
    },
    message: dbReady ? 'Service is ready' : 'Service dependencies not ready',
  });
});

router.use('/auth', requireDatabase, authRoutes);
router.use('/public', requireDatabase, publicRoutes);
router.use('/uploads', requireDatabase, uploadRoutes);
router.use('/admin', requireDatabase, adminRoutes);

module.exports = router;
