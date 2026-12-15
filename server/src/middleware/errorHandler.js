const { ZodError } = require('zod');
const multer = require('multer');
const ApiError = require('../utils/ApiError');
const env = require('../config/env');

const notFoundHandler = (req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'File size exceeds the 8 MB limit';
    } else {
      message = err.message;
    }
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Database validation failed';
    details = Object.values(err.errors || {}).map((e) => ({
      path: e.path,
      message: e.message,
    }));
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {});
    message = fields.length
      ? `Duplicate value for ${fields.join(', ')}`
      : 'Duplicate record already exists';
    details = { fields };
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request payload exceeds size limit';
  } else if (
    err.name === 'MongoNetworkError' ||
    err.name === 'MongoServerSelectionError' ||
    err.name === 'MongoTimeoutError' ||
    (err.name === 'MongooseError' && /buffering timed out/i.test(err.message || ''))
  ) {
    statusCode = 503;
    message = 'Service temporarily unavailable. Database connection is not ready.';
  }

  const isDatabaseError = statusCode === 503;

  if (!env.isProduction && !env.isTest && statusCode >= 500) {
    // eslint-disable-next-line no-console
    console.error('[ServerError]', err.name, err.message);
  }

  return res.status(statusCode).json({
    success: false,
    data: null,
    message,
    meta: {
      ...(details ? { details } : {}),
      ...(err.code && typeof err.code === 'string' && !isDatabaseError ? { code: err.code } : {}),
      ...(isDatabaseError ? { code: 'SERVICE_UNAVAILABLE' } : {}),
    },
  });
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
