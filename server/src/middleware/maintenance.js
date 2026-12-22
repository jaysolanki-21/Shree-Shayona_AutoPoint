const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const settingsService = require('../services/settingsService');
const { getEffectivePermissionsForUser } = require('../services/roleService');
const { checkUserPermission } = require('./rbac');

/**
 * Enforces backend Maintenance Mode for public endpoints.
 * Allows Super Admin or users with explicit `maintenance.bypass` permission via Bearer token.
 */
const requireNotInMaintenance = async (req, res, next) => {
  try {
    const settings = await settingsService.getPublicSettings();
    const maintenance = settings?.maintenanceMode;
    if (!maintenance || !maintenance.enabled) {
      return next();
    }

    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      try {
        const payload = jwt.verify(token, env.jwt.accessSecret);
        if (payload.type === 'access') {
          const user = await User.findOne({
            _id: payload.sub,
            isDeleted: false,
            isActive: true,
          })
            .select('_id role hasCustomPermissions customPermissions')
            .lean();
          if (user) {
            const permissions = await getEffectivePermissionsForUser(user);
            if (
              user.role === 'super_admin' ||
              checkUserPermission({ role: user.role, permissions }, 'maintenance.bypass')
            ) {
              return next();
            }
          }
        }
      } catch {
        // Invalid/expired token falls through to 503 maintenance response
      }
    }

    return res.status(503).json({
      success: false,
      data: {
        maintenance: true,
        message:
          maintenance.message ||
          'We are currently upgrading our website to serve you better. Please visit us again shortly.',
      },
      message:
        maintenance.message ||
        'We are currently upgrading our website to serve you better. Please visit us again shortly.',
      meta: { code: 'MAINTENANCE_MODE' },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = requireNotInMaintenance;
