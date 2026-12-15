const { hasPermission } = require('../config/permissions');
const ApiError = require('../utils/ApiError');

const requirePermission = (permission) => (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }
  if (!hasPermission(req.user.role, permission)) {
    return next(new ApiError(403, 'You do not have permission to perform this action'));
  }
  return next();
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }
  if (!roles.includes(req.user.role)) {
    return next(new ApiError(403, 'Insufficient role privileges'));
  }
  return next();
};

module.exports = {
  requirePermission,
  requireRole,
};
