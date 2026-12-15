const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const buildLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.isTest && process.env.ENABLE_RATE_LIMIT_TEST !== 'true',
    handler: (req, res) => {
      res.status(429).json({
        success: false,
        data: null,
        message,
        meta: { code: 'RATE_LIMIT_EXCEEDED' },
      });
    },
  });

const globalLimiter = buildLimiter({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  message: 'Too many requests from this IP, please try again later.',
});

const authLimiter = buildLimiter({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.authMax,
  message: 'Too many authentication attempts. Please try again after 15 minutes.',
});

const refreshLimiter = buildLimiter({
  windowMs: env.rateLimit.windowMs,
  max: Math.max(60, env.rateLimit.authMax * 6),
  message: 'Too many session refresh requests. Please wait a moment and try again.',
});

const publicEnquiryLimiter = buildLimiter({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.publicEnquiryMax,
  message: 'Too many enquiries submitted recently. Please wait or call the showroom directly.',
});

const vehicleEnquiryLimiter = buildLimiter({
  windowMs: Number(process.env.VEHICLE_ENQUIRY_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.VEHICLE_ENQUIRY_RATE_LIMIT_MAX) || 10,
  message: 'Too many vehicle enquiries from this IP. Please try again in a few minutes or call our showroom.',
});

const contactEnquiryLimiter = buildLimiter({
  windowMs: Number(process.env.CONTACT_ENQUIRY_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.CONTACT_ENQUIRY_RATE_LIMIT_MAX) || 8,
  message: 'Too many contact messages submitted. Please try again later or call our showroom.',
});

const callbackEnquiryLimiter = buildLimiter({
  windowMs: Number(process.env.CALLBACK_ENQUIRY_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.CALLBACK_ENQUIRY_RATE_LIMIT_MAX) || 6,
  message: 'Too many callback requests from this IP. Please try again shortly.',
});

const whatsappClickLimiter = buildLimiter({
  windowMs: Number(process.env.WHATSAPP_CLICK_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.WHATSAPP_CLICK_RATE_LIMIT_MAX) || 60,
  message: 'Too many requests logged.',
});

module.exports = {
  globalLimiter,
  authLimiter,
  refreshLimiter,
  publicEnquiryLimiter,
  vehicleEnquiryLimiter,
  contactEnquiryLimiter,
  callbackEnquiryLimiter,
  whatsappClickLimiter,
};
