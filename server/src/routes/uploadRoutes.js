const express = require('express');
const uploadController = require('../controllers/uploadController');
const { authenticate } = require('../middleware/auth');
const { requirePermission } = require('../middleware/rbac');
const { uploadSingleImage, validateUploadedImageSignature } = require('../middleware/upload');

const router = express.Router();

router.use(authenticate);

router.post(
  '/image',
  requirePermission('upload:write'),
  uploadSingleImage,
  validateUploadedImageSignature,
  uploadController.uploadImage
);

router.delete(
  '/:fileId',
  requirePermission('upload:delete'),
  uploadController.deleteImage
);

module.exports = router;
