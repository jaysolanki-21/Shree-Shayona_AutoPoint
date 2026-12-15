const mongoose = require('mongoose');

/**
 * Blocks database-dependent API requests when Mongoose is disconnected,
 * returning a controlled 503 without executing queued DB operations.
 */
const requireDatabase = (req, res, next) => {
  if (mongoose.connection.readyState === 1) {
    return next();
  }

  return res.status(503).json({
    success: false,
    data: null,
    message: 'Service temporarily unavailable. Database connection is not ready.',
    meta: { code: 'SERVICE_UNAVAILABLE' },
  });
};

module.exports = requireDatabase;
