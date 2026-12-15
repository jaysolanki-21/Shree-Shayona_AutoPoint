const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { ROLES } = require('../config/permissions');
const ApiError = require('../utils/ApiError');
const { BCRYPT_ROUNDS, formatUserProfile } = require('./authService');
const { logAudit } = require('./auditService');

const listUsers = async () => {
  const users = await User.find({ isDeleted: false }).sort({ createdAt: -1 });
  return users.map(formatUserProfile);
};

const getUserById = async (id) => {
  const user = await User.findOne({ _id: id, isDeleted: false });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return formatUserProfile(user);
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

  const passwordHash = await bcrypt.hash(payload.password, BCRYPT_ROUNDS);
  const user = await User.create({
    name: payload.name,
    email,
    phone: payload.phone || '',
    passwordHash,
    role: payload.role,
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

  return formatUserProfile(user);
};

const updateUser = async (id, payload, actorId, req) => {
  const user = await User.findOne({ _id: id, isDeleted: false }).select('+refreshTokens');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (id === String(actorId) && payload.isActive === false) {
    throw new ApiError(400, 'You cannot deactivate your own account');
  }

  await ensureNotLastSuperAdmin(user, payload.role, payload.isActive);

  const before = { name: user.name, phone: user.phone, role: user.role, isActive: user.isActive };

  Object.assign(user, payload);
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

  return formatUserProfile(user);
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

  return formatUserProfile(user);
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

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  updateUserStatus,
  resetUserPassword,
};
