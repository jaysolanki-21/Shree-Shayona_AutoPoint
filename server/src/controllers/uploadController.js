const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const imagekitService = require('../services/imagekitService');
const { logAudit } = require('../services/auditService');

const uploadImage = asyncHandler(async (req, res) => {
  const folder = req.body.folder || undefined;
  const uploaded = await imagekitService.uploadImage({
    buffer: req.file.buffer,
    originalname: req.file.originalname,
    folder,
  });

  await logAudit({
    actor: req.user.id,
    action: 'IMAGE_UPLOADED',
    entity: 'Upload',
    entityId: uploaded.fileId,
    afterSummary: { url: uploaded.url },
    req,
  });

  return sendResponse(res, {
    statusCode: 201,
    data: uploaded,
    message: 'Image uploaded successfully',
  });
});

const deleteImage = asyncHandler(async (req, res) => {
  const result = await imagekitService.deleteImage(req.params.fileId);

  await logAudit({
    actor: req.user.id,
    action: 'IMAGE_DELETED',
    entity: 'Upload',
    entityId: req.params.fileId,
    req,
  });

  return sendResponse(res, {
    statusCode: 200,
    data: result,
    message: 'Image deleted successfully',
  });
});

module.exports = {
  uploadImage,
  deleteImage,
};
