const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const { getEffectivePermissionsForUser } = require('../services/roleService');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication token missing');
  }

  const payload = jwt.verify(token, env.jwt.accessSecret);
  if (payload.type !== 'access') {
    throw new ApiError(401, 'Invalid token type');
  }

  const user = await User.findOne({ _id: payload.sub, isDeleted: false }).select('+passwordChangedAt');
  if (!user || !user.isActive) {
    throw new ApiError(401, 'Account is inactive or no longer exists');
  }

  if (user.passwordChangedAt) {
    const changedAtSec = Math.floor(user.passwordChangedAt.getTime() / 1000);
    if (payload.iat < changedAtSec) {
      throw new ApiError(401, 'Password was changed recently. Please log in again.');
    }
  }

  const effectivePermissions = await getEffectivePermissionsForUser(user);

  req.user = {
    id: user._id.toString(),
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    permissions: effectivePermissions,
  };

  next();
});

module.exports = {
  authenticate,
};
