const express = require('express');
const publicController = require('../controllers/publicController');
const requireNotInMaintenance = require('../middleware/maintenance');
const {
  publicEnquiryLimiter,
  vehicleEnquiryLimiter,
  contactEnquiryLimiter,
  callbackEnquiryLimiter,
  whatsappClickLimiter,
} = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const {
  vehicleEnquirySchema,
  contactEnquirySchema,
  callbackEnquirySchema,
  whatsappClickSchema,
  createPublicEnquirySchema,
} = require('../validators/enquiryValidator');

const router = express.Router();

router.use(requireNotInMaintenance);

router.post(
  '/vehicle',
  vehicleEnquiryLimiter,
  validate({ body: vehicleEnquirySchema }),
  publicController.submitVehicleEnquiry
);

router.post(
  '/contact',
  contactEnquiryLimiter,
  validate({ body: contactEnquirySchema }),
  publicController.submitContactEnquiry
);

router.post(
  '/callback',
  callbackEnquiryLimiter,
  validate({ body: callbackEnquirySchema }),
  publicController.submitCallbackEnquiry
);

router.post(
  '/whatsapp-click',
  whatsappClickLimiter,
  validate({ body: whatsappClickSchema }),
  publicController.trackWhatsAppClick
);

// Backward-compatible Phase 1 public endpoint
router.post(
  '/',
  publicEnquiryLimiter,
  validate({ body: createPublicEnquirySchema }),
  publicController.submitEnquiry
);

module.exports = router;
