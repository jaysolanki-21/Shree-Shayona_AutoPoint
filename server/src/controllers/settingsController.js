const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const settingsService = require('../services/settingsService');

const getAdminSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.getAdminSettings();
  return sendResponse(res, {
    statusCode: 200,
    data: settings,
    message: 'Website settings fetched',
  });
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.updateSettings(req.body, req.user, req);
  return sendResponse(res, {
    statusCode: 200,
    data: settings,
    message: 'Website settings updated successfully',
  });
});

const updateMaintenance = asyncHandler(async (req, res) => {
  const maintenanceMode = await settingsService.updateMaintenanceMode(req.body, req.user, req);
  return sendResponse(res, {
    statusCode: 200,
    data: maintenanceMode,
    message: maintenanceMode.enabled
      ? 'Maintenance mode enabled'
      : 'Maintenance mode disabled',
  });
});

const getContentState = asyncHandler(async (req, res) => {
  const state = await settingsService.getCmsState();
  return sendResponse(res, {
    statusCode: 200,
    data: state,
    message: 'CMS content state fetched',
  });
});

const saveContentDraft = asyncHandler(async (req, res) => {
  const state = await settingsService.saveCmsDraft(req.body, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: state,
    message: 'CMS draft saved without altering live website',
  });
});

const publishContent = asyncHandler(async (req, res) => {
  const state = await settingsService.publishCms(req.body, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: state,
    message: 'CMS content published to live website',
  });
});

const restoreContent = asyncHandler(async (req, res) => {
  const state = await settingsService.restorePreviousCms(req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: state,
    message: 'Previous published content restored',
  });
});

module.exports = {
  getAdminSettings,
  updateSettings,
  updateMaintenance,
  getContentState,
  saveContentDraft,
  publishContent,
  restoreContent,
};
