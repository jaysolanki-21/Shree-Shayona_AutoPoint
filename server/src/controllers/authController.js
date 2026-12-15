const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const authService = require('../services/authService');

const REFRESH_COOKIE_NAME = 'ssap_refresh_token';

const getRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: env.cookie.secure,
  sameSite: env.cookie.sameSite,
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const login = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken, user } = await authService.login({
    email: req.body.email,
    password: req.body.password,
    req,
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  return sendResponse(res, {
    statusCode: 200,
    data: { accessToken, user },
    message: 'Logged in successfully',
  });
});

const refresh = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const { accessToken, refreshToken, user } = await authService.refreshSession({
    refreshToken: incomingToken,
    req,
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  return sendResponse(res, {
    statusCode: 200,
    data: { accessToken, user },
    message: 'Session refreshed',
  });
});

const logout = asyncHandler(async (req, res) => {
  const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logout({
    refreshToken: incomingToken,
    userId: req.user?.id || null,
    req,
  });

  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.cookie.secure,
    sameSite: env.cookie.sameSite,
    path: '/api/v1/auth',
  });

  return sendResponse(res, {
    statusCode: 200,
    data: null,
    message: 'Logged out successfully',
  });
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword({
    userId: req.user.id,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
    req,
  });

  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.cookie.secure,
    sameSite: env.cookie.sameSite,
    path: '/api/v1/auth',
  });

  return sendResponse(res, {
    statusCode: 200,
    data: null,
    message: 'Password changed successfully. Please log in again.',
  });
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.id);
  return sendResponse(res, {
    statusCode: 200,
    data: user,
    message: 'Current user profile fetched',
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateOwnProfile({
    userId: req.user.id,
    name: req.body.name,
    phone: req.body.phone,
    req,
  });
  return sendResponse(res, {
    statusCode: 200,
    data: user,
    message: 'Profile updated successfully',
  });
});

module.exports = {
  REFRESH_COOKIE_NAME,
  login,
  refresh,
  logout,
  changePassword,
  me,
  updateProfile,
};
