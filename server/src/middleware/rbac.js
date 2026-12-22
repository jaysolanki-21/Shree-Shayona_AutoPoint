const { hasPermission, hasPermissionFromList } = require('../config/permissions');
const { logAudit } = require('../services/auditService');
const ApiError = require('../utils/ApiError');

const checkUserPermission = (user, permission) => {
  if (!user) return false;
  if (user.role === 'super_admin') return true;
  if (Array.isArray(user.permissions)) {
    return hasPermissionFromList(user.permissions, permission);
  }
  return hasPermission(user.role, permission);
};

const requirePermission = (permission) => (req, res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }
  if (!checkUserPermission(req.user, permission)) {
    void logAudit({
      actor: req.user._id || req.user.id,
      action: 'UNAUTHORIZED_ACCESS_ATTEMPT',
      entity: 'System',
      afterSummary: {
        requiredPermission: permission,
        path: req.originalUrl,
        method: req.method,
        role: req.user.role,
      },
      req,
    }).catch(() => {});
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
  checkUserPermission,
  requirePermission,
  requireRole,
};
