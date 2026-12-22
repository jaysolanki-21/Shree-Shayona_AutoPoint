const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const roleService = require('../services/roleService');

const listRoles = asyncHandler(async (req, res) => {
  const data = await roleService.listRoles();
  return sendResponse(res, {
    statusCode: 200,
    data,
    message: 'Roles and permission matrix fetched',
  });
});

const createRole = asyncHandler(async (req, res) => {
  const role = await roleService.createRole(req.body, req.user.id, req);
  return sendResponse(res, {
    statusCode: 201,
    data: role,
    message: 'Custom role created',
  });
});

const updateRole = asyncHandler(async (req, res) => {
  const role = await roleService.updateRole(req.params.id, req.body, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: role,
    message: 'Role permissions updated',
  });
});

const restoreDefaults = asyncHandler(async (req, res) => {
  const role = await roleService.restoreDefaultRole(req.params.id, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: role,
    message: 'Default role permissions restored',
  });
});

const deleteRole = asyncHandler(async (req, res) => {
  await roleService.deleteRole(req.params.id, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: { deleted: true },
    message: 'Custom role deleted',
  });
});

module.exports = {
  listRoles,
  createRole,
  updateRole,
  restoreDefaults,
  deleteRole,
};
