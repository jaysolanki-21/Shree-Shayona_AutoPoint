const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { checkUserPermission } = require('../middleware/rbac');
const vehicleService = require('../services/vehicleService');

const listVehicles = asyncHandler(async (req, res) => {
  const includeSensitive = checkUserPermission(req.user, 'vehicle:read:sensitive');
  const { items, meta } = await vehicleService.listAdminVehicles(req.query, includeSensitive);
  return sendResponse(res, {
    statusCode: 200,
    data: items,
    meta,
    message: 'Admin vehicles fetched',
  });
});

const getVehicle = asyncHandler(async (req, res) => {
  const includeSensitive = checkUserPermission(req.user, 'vehicle:read:sensitive');
  const vehicle = await vehicleService.getAdminVehicleById(req.params.id, includeSensitive);
  return sendResponse(res, {
    statusCode: 200,
    data: vehicle,
    message: 'Vehicle fetched',
  });
});

const createVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.createVehicle(req.body, req.user.id, req);
  return sendResponse(res, {
    statusCode: 201,
    data: vehicle,
    message: 'Vehicle created successfully',
  });
});

const updateVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.updateVehicle(req.params.id, req.body, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: vehicle,
    message: 'Vehicle updated successfully',
  });
});

const updateVehicleStatus = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.updateVehicleStatus(
    req.params.id,
    req.body.status,
    req.user.id,
    req
  );
  return sendResponse(res, {
    statusCode: 200,
    data: vehicle,
    message: 'Vehicle status updated',
  });
});

const updateVehiclePublication = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.updateVehiclePublication(
    req.params.id,
    req.body.isPublished,
    req.user.id,
    req
  );
  return sendResponse(res, {
    statusCode: 200,
    data: vehicle,
    message: vehicle.isPublished ? 'Vehicle published' : 'Vehicle unpublished',
  });
});

const bulkUpdate = asyncHandler(async (req, res) => {
  const result = await vehicleService.bulkUpdateVehicles(req.body, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: result,
    message: `Updated ${result.updatedCount} of ${req.body.ids.length} vehicle(s)`,
  });
});

const deleteVehicle = asyncHandler(async (req, res) => {
  await vehicleService.softDeleteVehicle(req.params.id, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: null,
    message: 'Vehicle soft-deleted successfully',
  });
});

const restoreVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.restoreVehicle(req.params.id, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: vehicle,
    message: 'Vehicle restored successfully',
  });
});

const checkSlug = asyncHandler(async (req, res) => {
  const result = await vehicleService.checkVehicleSlug(req.body);
  return sendResponse(res, {
    statusCode: 200,
    data: result,
    message: result.available ? 'Slug is available' : 'Slug is already in use',
  });
});

module.exports = {
  listVehicles,
  getVehicle,
  createVehicle,
  updateVehicle,
  updateVehicleStatus,
  updateVehiclePublication,
  bulkUpdate,
  deleteVehicle,
  restoreVehicle,
  checkSlug,
};
