const crypto = require('crypto');
const path = require('path');
const { getImageKitClient } = require('../config/imagekit');
const env = require('../config/env');
const Vehicle = require('../models/Vehicle');
const Brand = require('../models/Brand');
const Category = require('../models/Category');
const WebsiteSettings = require('../models/WebsiteSettings');
const ApiError = require('../utils/ApiError');

const sanitizeFilename = (originalname = 'upload.jpg') => {
  const ext = path.extname(originalname).toLowerCase() || '.jpg';
  const base =
    path
      .basename(originalname, ext)
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .slice(0, 40) || 'image';
  const suffix = crypto.randomBytes(4).toString('hex');
  return `${base}-${suffix}${ext}`;
};

const isFileReferenced = async (fileId) => {
  if (!fileId) return false;
  const [vRef, bRef, cRef, sRef] = await Promise.all([
    Vehicle.exists({
      isDeleted: false,
      $or: [
        { 'images.fileId': fileId },
        { 'documents.privateDocumentUrls.fileId': fileId },
      ],
    }),
    Brand.exists({ isDeleted: false, 'logo.fileId': fileId }),
    Category.exists({ isDeleted: false, 'logo.fileId': fileId }),
    WebsiteSettings.exists({
      $or: [
        { 'heroImage.fileId': fileId },
        { 'heroMobileImage.fileId': fileId },
        { 'banners.image.fileId': fileId },
        { 'seoDefaults.ogImage.fileId': fileId },
      ],
    }),
  ]);
  return Boolean(vRef || bRef || cRef || sRef);
};

const uploadImage = async ({ buffer, originalname, folder }) => {
  const client = getImageKitClient();
  if (!client) {
    throw new ApiError(
      503,
      'Image upload service is not configured. Please set IMAGEKIT_* environment variables.'
    );
  }

  const targetFolder = folder || env.imagekit.uploadFolder;
  const fileName = sanitizeFilename(originalname);

  const result = await client.upload({
    file: buffer,
    fileName,
    folder: targetFolder,
    useUniqueFileName: true,
  });

  return {
    url: result.url,
    fileId: result.fileId,
    thumbnailUrl: result.thumbnailUrl || result.url,
    width: result.width || null,
    height: result.height || null,
    name: result.name,
  };
};

const deleteImage = async (fileId) => {
  const client = getImageKitClient();
  if (!client) {
    throw new ApiError(
      503,
      'Image upload service is not configured. Please set IMAGEKIT_* environment variables.'
    );
  }
  if (!fileId) {
    throw new ApiError(400, 'Image fileId is required');
  }

  const inUse = await isFileReferenced(fileId);
  if (inUse) {
    throw new ApiError(
      409,
      'This image is still referenced by a vehicle, brand, category, or website content. Remove the reference first.'
    );
  }

  await client.deleteFile(fileId);
  return { fileId, deleted: true };
};

module.exports = {
  uploadImage,
  deleteImage,
};
