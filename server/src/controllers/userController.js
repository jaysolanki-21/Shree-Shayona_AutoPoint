const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const userService = require('../services/userService');

const listUsers = asyncHandler(async (req, res) => {
  const users = await userService.listUsers();
  return sendResponse(res, {
    statusCode: 200,
    data: users,
    message: 'Users fetched',
  });
});

const getUser = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  return sendResponse(res, {
    statusCode: 200,
    data: user,
    message: 'User fetched',
  });
});

const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.body, req.user.id, req);
  return sendResponse(res, {
    statusCode: 201,
    data: user,
    message: 'User created successfully',
  });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(req.params.id, req.body, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: user,
    message: 'User updated successfully',
  });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await userService.updateUserStatus(
    req.params.id,
    req.body.isActive,
    req.user.id,
    req
  );
  return sendResponse(res, {
    statusCode: 200,
    data: user,
    message: user.isActive ? 'User activated' : 'User deactivated',
  });
});

const resetUserPassword = asyncHandler(async (req, res) => {
  await userService.resetUserPassword(req.params.id, req.body.newPassword, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: null,
    message: 'User password reset successfully',
  });
});

const updateUserPermissions = asyncHandler(async (req, res) => {
  const user = await userService.updateUserPermissions(
    req.params.id,
    req.body.permissions,
    req.user.id,
    req
  );
  return sendResponse(res, {
    statusCode: 200,
    data: user,
    message: 'Individual user permissions updated successfully',
  });
});

const resetUserPermissions = asyncHandler(async (req, res) => {
  const user = await userService.resetUserPermissions(req.params.id, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: user,
    message: 'User permissions reset to role defaults',
  });
});

module.exports = {
  listUsers,
  getUser,
  createUser,
  updateUser,
  updateUserStatus,
  resetUserPassword,
  updateUserPermissions,
  resetUserPermissions,
};
