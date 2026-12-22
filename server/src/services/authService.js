const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const { getPermissionsForRole } = require('../config/permissions');
const { getEffectivePermissionsForUser } = require('./roleService');
const ApiError = require('../utils/ApiError');
const { logAudit } = require('./auditService');

const BCRYPT_ROUNDS = 12;
const REFRESH_CONCURRENCY_GRACE_MS = 5000;
const recentRotationCache = new Map();
const inFlightRefreshMap = new Map();

const pruneRecentRotationCache = () => {
  const now = Date.now();
  for (const [k, v] of recentRotationCache.entries()) {
    if (now - v.ts > REFRESH_CONCURRENCY_GRACE_MS) {
      recentRotationCache.delete(k);
    }
  }
};

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const signAccessToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      type: 'access',
    },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn }
  );

const signRefreshToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      type: 'refresh',
      jti: crypto.randomBytes(16).toString('hex'),
    },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn }
  );

const decodeExpiryDate = (token) => {
  const decoded = jwt.decode(token);
  if (decoded && decoded.exp) {
    return new Date(decoded.exp * 1000);
  }
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
};

const formatUserProfile = (user, resolvedPermissions = null) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isActive: user.isActive,
  lastLoginAt: user.lastLoginAt,
  hasCustomPermissions: Boolean(user.role !== 'super_admin' && user.hasCustomPermissions),
  customPermissions:
    user.role !== 'super_admin' && user.hasCustomPermissions
      ? user.customPermissions || []
      : [],
  permissions: Array.isArray(resolvedPermissions)
    ? resolvedPermissions
    : getPermissionsForRole(user.role),
});

const login = async ({ email, password, req }) => {
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail, isDeleted: false }).select(
    '+passwordHash +failedLoginAttempts +lockUntil +refreshTokens'
  );

  if (!user) {
    await logAudit({
      action: 'LOGIN_FAILED',
      entity: 'User',
      afterSummary: { email: normalizedEmail, reason: 'User not found' },
      req,
    });
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Contact Super Admin.');
  }

  if (user.isLocked()) {
    const minutesLeft = Math.max(1, Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000));
    throw new ApiError(
      423,
      `Account is temporarily locked due to repeated failed login attempts. Try again in ${minutesLeft} minute(s).`
    );
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    let lockedNow = false;
    if (user.failedLoginAttempts >= env.lockout.maxAttempts) {
      user.lockUntil = new Date(Date.now() + env.lockout.lockMinutes * 60 * 1000);
      lockedNow = true;
    }
    await user.save();

    await logAudit({
      actor: user._id,
      action: 'LOGIN_FAILED',
      entity: 'User',
      entityId: user._id,
      afterSummary: { attempts: user.failedLoginAttempts, lockedNow },
      req,
    });

    if (lockedNow) {
      throw new ApiError(
        423,
        `Too many failed attempts. Account locked for ${env.lockout.lockMinutes} minutes.`
      );
    }
    throw new ApiError(401, 'Invalid email or password');
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const now = new Date();

  const validStoredTokens = (user.refreshTokens || []).filter(
    (item) => item.expiresAt && item.expiresAt.getTime() > Date.now()
  );
  validStoredTokens.push({
    tokenHash: hashToken(refreshToken),
    expiresAt: decodeExpiryDate(refreshToken),
    createdAt: now,
    userAgent: req ? req.get('user-agent') || '' : '',
  });

  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = now;
  user.refreshTokens = validStoredTokens.slice(-5);
  await user.save();

  await logAudit({
    actor: user._id,
    action: 'LOGIN',
    entity: 'User',
    entityId: user._id,
    req,
  });

  const resolvedPermissions = await getEffectivePermissionsForUser(user);

  return {
    accessToken,
    refreshToken,
    user: formatUserProfile(user, resolvedPermissions),
  };
};

const refreshSession = async ({ refreshToken, req }) => {
  if (!refreshToken) {
    throw new ApiError(401, 'Refresh token missing');
  }

  const payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
  if (payload.type !== 'refresh') {
    throw new ApiError(401, 'Invalid refresh token');
  }

  const incomingHash = hashToken(refreshToken);
  const userAgent = req ? req.get('user-agent') || '' : '';
  const graceKey = `${String(payload.sub)}:${incomingHash}:${userAgent}`;

  if (inFlightRefreshMap.has(graceKey)) {
    const shared = await inFlightRefreshMap.get(graceKey);
    return {
      accessToken: signAccessToken({ _id: shared.user.id, role: shared.user.role }),
      refreshToken: shared.refreshToken,
      user: shared.user,
    };
  }

  const runRotation = (async () => {
    const user = await User.findOne({ _id: payload.sub, isDeleted: false }).select('+refreshTokens');
    if (!user || !user.isActive) {
      throw new ApiError(401, 'Account is inactive or no longer exists');
    }

    pruneRecentRotationCache();

    const existingIndex = (user.refreshTokens || []).findIndex(
      (entry) => entry.tokenHash === incomingHash && entry.expiresAt.getTime() > Date.now()
    );

    if (existingIndex === -1) {
      const cached = recentRotationCache.get(graceKey);
      if (cached && Date.now() - cached.ts <= REFRESH_CONCURRENCY_GRACE_MS) {
        const resolvedPermissions = await getEffectivePermissionsForUser(user);
        return {
          accessToken: signAccessToken(user),
          refreshToken: cached.refreshToken,
          user: formatUserProfile(user, resolvedPermissions),
        };
      }

      // Possible token reuse: invalidate all sessions
      user.refreshTokens = [];
      await user.save();
      throw new ApiError(401, 'Refresh session is invalid or expired. Please log in again.');
    }

    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);

    const remaining = user.refreshTokens.filter(
      (entry, idx) => idx !== existingIndex && entry.expiresAt.getTime() > Date.now()
    );
    remaining.push({
      tokenHash: hashToken(newRefreshToken),
      expiresAt: decodeExpiryDate(newRefreshToken),
      createdAt: new Date(),
      userAgent,
    });

    user.refreshTokens = remaining.slice(-5);
    await user.save();

    recentRotationCache.set(graceKey, {
      refreshToken: newRefreshToken,
      ts: Date.now(),
    });

    const resolvedPermissions = await getEffectivePermissionsForUser(user);

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: formatUserProfile(user, resolvedPermissions),
    };
  })();

  inFlightRefreshMap.set(graceKey, runRotation);
  try {
    return await runRotation;
  } finally {
    inFlightRefreshMap.delete(graceKey);
  }
};

const logout = async ({ refreshToken, userId, req }) => {
  if (refreshToken) {
    try {
      const payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
      const user = await User.findById(payload.sub).select('+refreshTokens');
      if (user) {
        const tokenHash = hashToken(refreshToken);
        const userAgent = req ? req.get('user-agent') || '' : '';
        recentRotationCache.delete(`${user._id.toString()}:${tokenHash}:${userAgent}`);
        user.refreshTokens = (user.refreshTokens || []).filter(
          (entry) => entry.tokenHash !== tokenHash
        );
        await user.save();
      }
    } catch (err) {
      // Ignore invalid/expired token on logout
    }
  } else if (userId) {
    await User.findByIdAndUpdate(userId, { $set: { refreshTokens: [] } });
  }

  if (userId) {
    await logAudit({
      actor: userId,
      action: 'LOGOUT',
      entity: 'User',
      entityId: userId,
      req,
    });
  }
};

const changePassword = async ({ userId, currentPassword, newPassword, req }) => {
  const user = await User.findOne({ _id: userId, isDeleted: false }).select(
    '+passwordHash +refreshTokens'
  );
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  if (currentPassword === newPassword) {
    throw new ApiError(400, 'New password must be different from current password');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.passwordChangedAt = new Date();
  user.refreshTokens = [];
  await user.save();

  await logAudit({
    actor: user._id,
    action: 'PASSWORD_CHANGED',
    entity: 'User',
    entityId: user._id,
    req,
  });

  return true;
};

const getCurrentUser = async (userId) => {
  const user = await User.findOne({ _id: userId, isDeleted: false });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  const resolvedPermissions = await getEffectivePermissionsForUser(user);
  return formatUserProfile(user, resolvedPermissions);
};

const updateOwnProfile = async ({ userId, name, phone, req }) => {
  const user = await User.findOne({ _id: userId, isDeleted: false });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  await user.save();

  await logAudit({
    actor: user._id,
    action: 'PROFILE_UPDATED',
    entity: 'User',
    entityId: user._id,
    req,
  });

  const resolvedPermissions = await getEffectivePermissionsForUser(user);
  return formatUserProfile(user, resolvedPermissions);
};

module.exports = {
  BCRYPT_ROUNDS,
  login,
  refreshSession,
  logout,
  changePassword,
  getCurrentUser,
  updateOwnProfile,
  formatUserProfile,
};
