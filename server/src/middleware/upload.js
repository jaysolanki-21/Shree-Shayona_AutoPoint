const multer = require('multer');
const ApiError = require('../utils/ApiError');

const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
]);

const isSafeSvg = (buffer) => {
  const text = buffer.toString('utf8');
  if (!/<svg[\s>]/i.test(text) || !/<\/svg>/i.test(text)) {
    return false;
  }
  // Reject executable or active embedded SVG vectors
  if (/<script\b|<foreignObject\b|javascript:|data:text\/html|\bon[a-z]+\s*=/i.test(text)) {
    return false;
  }
  return true;
};

const hasValidImageSignature = (buffer, mimeType) => {
  if (!buffer || buffer.length < 12) return false;

  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'image/svg+xml') {
    return isSafeSvg(buffer);
  }
  return false;
};

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only JPEG, PNG, WebP, and SVG images are allowed'));
    }
    return cb(null, true);
  },
});

const validateUploadedImageSignature = (req, res, next) => {
  if (!req.file) {
    return next(new ApiError(400, 'Image file is required'));
  }
  if (!hasValidImageSignature(req.file.buffer, req.file.mimetype)) {
    return next(new ApiError(400, 'Invalid or corrupted image file content'));
  }
  return next();
};

module.exports = {
  MAX_IMAGE_BYTES,
  ALLOWED_MIME_TYPES,
  uploadSingleImage: upload.single('image'),
  validateUploadedImageSignature,
};
