const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Role = require('../models/Role');
const { ROLES, ROLE_PERMISSIONS, getAllCatalogPermissionKeys } = require('../config/permissions');
const ApiError = require('../utils/ApiError');
const { BCRYPT_ROUNDS, formatUserProfile } = require('./authService');
const { ensureDefaultRolesSeeded, getEffectivePermissionsForUser } = require('./roleService');
const { logAudit } = require('./auditService');

const buildHydratedUserProfile = async (user) => {
  const effectivePermissions = await getEffectivePermissionsForUser(user);
  return formatUserProfile(user, effectivePermissions);
};

const assertValidRole = async (roleName) => {
  await ensureDefaultRolesSeeded();
  const normalized = String(roleName || '').trim().toLowerCase();
  const existsInDb = await Role.exists({ name: normalized });
  if (!existsInDb && !ROLE_PERMISSIONS[normalized]) {
    throw new ApiError(400, `Role "${normalized}" does not exist`);
  }
  return normalized;
};

const listUsers = async () => {
  const users = await User.find({ isDeleted: false }).sort({ createdAt: -1 });
  return Promise.all(users.map((u) => buildHydratedUserProfile(u)));
};

const getUserById = async (id) => {
  const user = await User.findOne({ _id: id, isDeleted: false });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return buildHydratedUserProfile(user);
};

const ensureNotLastSuperAdmin = async (user, nextRole, nextIsActive) => {
  const isLeavingSuperAdmin =
    user.role === ROLES.SUPER_ADMIN &&
    ((nextRole && nextRole !== ROLES.SUPER_ADMIN) || nextIsActive === false);

  if (!isLeavingSuperAdmin) return;

  const otherActiveSupers = await User.countDocuments({
    _id: { $ne: user._id },
    role: ROLES.SUPER_ADMIN,
    isActive: true,
    isDeleted: false,
  });

  if (otherActiveSupers === 0) {
    throw new ApiError(400, 'Cannot remove or deactivate the last active Super Admin account');
  }
};

const createUser = async (payload, actorId, req) => {
  const email = payload.email.trim().toLowerCase();
  const exists = await User.exists({ email });
  if (exists) {
    throw new ApiError(409, 'A user with this email already exists');
  }

  const validRole = await assertValidRole(payload.role || ROLES.STAFF);
  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_ROUNDS);
  const user = await User.create({
    name: payload.name,
    email,
    phone: payload.phone || '',
    passwordHash,
    role: validRole,
    isActive: payload.isActive !== undefined ? payload.isActive : true,
  });

  await logAudit({
    actor: actorId,
    action: 'USER_CREATED',
    entity: 'User',
    entityId: user._id,
    afterSummary: { email: user.email, role: user.role, isActive: user.isActive },
    req,
  });

  return buildHydratedUserProfile(user);
};

const updateUser = async (id, payload, actorId, req) => {
  const user = await User.findOne({ _id: id, isDeleted: false }).select('+refreshTokens');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (id === String(actorId) && payload.isActive === false) {
    throw new ApiError(400, 'You cannot deactivate your own account');
  }
  if (id === String(actorId) && payload.role && payload.role !== user.role) {
    throw new ApiError(400, 'You cannot modify your own role');
  }

  let nextRole = payload.role;
  if (nextRole) {
    nextRole = await assertValidRole(nextRole);
  }

  await ensureNotLastSuperAdmin(user, nextRole, payload.isActive);

  const before = { name: user.name, phone: user.phone, role: user.role, isActive: user.isActive };

  Object.assign(user, { ...payload, ...(nextRole ? { role: nextRole } : {}) });
  if (before.role !== user.role) {
    user.hasCustomPermissions = false;
    user.customPermissions = [];
  }
  if (payload.isActive === false) {
    user.refreshTokens = [];
  }
  await user.save();

  await logAudit({
    actor: actorId,
    action: before.role !== user.role ? 'USER_ROLE_CHANGED' : 'USER_UPDATED',
    entity: 'User',
    entityId: user._id,
    beforeSummary: before,
    afterSummary: { name: user.name, phone: user.phone, role: user.role, isActive: user.isActive },
    req,
  });

  return buildHydratedUserProfile(user);
};

const updateUserStatus = async (id, isActive, actorId, req) => {
  const user = await User.findOne({ _id: id, isDeleted: false }).select('+refreshTokens');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (id === String(actorId) && isActive === false) {
    throw new ApiError(400, 'You cannot deactivate your own account');
  }

  await ensureNotLastSuperAdmin(user, user.role, isActive);

  const prev = user.isActive;
  user.isActive = isActive;
  if (!isActive) {
    user.refreshTokens = [];
  }
  await user.save();

  await logAudit({
    actor: actorId,
    action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entity: 'User',
    entityId: user._id,
    beforeSummary: { isActive: prev },
    afterSummary: { isActive },
    req,
  });

  return buildHydratedUserProfile(user);
};

const resetUserPassword = async (id, newPassword, actorId, req) => {
  const user = await User.findOne({ _id: id, isDeleted: false }).select(
    '+passwordHash +refreshTokens'
  );
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.passwordChangedAt = new Date();
  user.refreshTokens = [];
  await user.save();

  await logAudit({
    actor: actorId,
    action: 'USER_PASSWORD_RESET',
    entity: 'User',
    entityId: user._id,
    afterSummary: { email: user.email },
    req,
  });

  return true;
};

const updateUserPermissions = async (id, permissions, actorId, req) => {
  const user = await User.findOne({ _id: id, isDeleted: false });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (id === String(actorId)) {
    throw new ApiError(400, 'You cannot modify your own permissions');
  }

  if (user.role === ROLES.SUPER_ADMIN) {
    throw new ApiError(400, 'Super Admin always retains full unrestricted access');
  }

  const allowedKeys = new Set(getAllCatalogPermissionKeys());
  const cleanPerms = Array.from(
    new Set(
      (Array.isArray(permissions) ? permissions : [])
        .map((p) => String(p || '').trim())
        .filter((p) => p && p !== '*' && allowedKeys.has(p))
    )
  );

  const beforeSummary = {
    role: user.role,
    hasCustomPermissions: Boolean(user.hasCustomPermissions),
    customPermissions: user.customPermissions || [],
  };

  user.hasCustomPermissions = true;
  user.customPermissions = cleanPerms;
  await user.save();

  await logAudit({
    actor: actorId,
    action: 'USER_PERMISSIONS_UPDATED',
    entity: 'User',
    entityId: user._id,
    beforeSummary,
    afterSummary: {
      role: user.role,
      hasCustomPermissions: true,
      customPermissions: cleanPerms,
    },
    req,
  });

  return buildHydratedUserProfile(user);
};

const resetUserPermissions = async (id, actorId, req) => {
  const user = await User.findOne({ _id: id, isDeleted: false });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (id === String(actorId)) {
    throw new ApiError(400, 'You cannot modify your own permissions');
  }

  if (user.role === ROLES.SUPER_ADMIN) {
    throw new ApiError(400, 'Super Admin always retains full unrestricted access');
  }

  const beforeSummary = {
    role: user.role,
    hasCustomPermissions: Boolean(user.hasCustomPermissions),
    customPermissions: user.customPermissions || [],
  };

  user.hasCustomPermissions = false;
  user.customPermissions = [];
  await user.save();

  await logAudit({
    actor: actorId,
    action: 'USER_PERMISSIONS_RESET',
    entity: 'User',
    entityId: user._id,
    beforeSummary,
    afterSummary: {
      role: user.role,
      hasCustomPermissions: false,
      customPermissions: [],
    },
    req,
  });

  return buildHydratedUserProfile(user);
};

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  updateUserStatus,
  resetUserPassword,
  updateUserPermissions,
  resetUserPermissions,
};
