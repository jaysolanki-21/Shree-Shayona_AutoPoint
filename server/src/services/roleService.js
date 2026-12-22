const Role = require('../models/Role');
const User = require('../models/User');
const {
  ROLES,
  PERMISSION_CATALOG,
  DEFAULT_ROLE_TEMPLATES,
  ROLE_PERMISSIONS,
  setDynamicRolePermissions,
} = require('../config/permissions');
const ApiError = require('../utils/ApiError');
const { logAudit } = require('./auditService');

const normalizeRoleSlug = (name) =>
  String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');

const syncRoleCacheFromDb = async () => {
  const roles = await Role.find({}).select('name permissions').lean();
  if (roles.length === 0) {
    setDynamicRolePermissions(null);
    return;
  }
  const map = {};
  for (const r of roles) {
    map[r.name] = r.name === ROLES.SUPER_ADMIN ? ['*'] : r.permissions || [];
  }
  setDynamicRolePermissions(map);
};

const ensureDefaultRolesSeeded = async () => {
  for (const tpl of DEFAULT_ROLE_TEMPLATES) {
    const existing = await Role.findOne({ name: tpl.name }).select('_id').lean();
    if (!existing) {
      await Role.create({
        name: tpl.name,
        displayName: tpl.displayName,
        description: tpl.description,
        permissions: [...tpl.permissions],
        isSystem: tpl.isSystem,
        isDefault: tpl.isDefault,
      });
    }
  }
  await syncRoleCacheFromDb();
};

const getEffectivePermissionsForRole = async (roleName) => {
  if (!roleName) return [];
  if (roleName === ROLES.SUPER_ADMIN) return ['*'];

  const roleDoc = await Role.findOne({ name: String(roleName).toLowerCase() })
    .select('permissions')
    .lean();
  if (roleDoc && Array.isArray(roleDoc.permissions)) {
    return roleDoc.permissions;
  }
  return ROLE_PERMISSIONS[roleName] || [];
};

const getEffectivePermissionsForUser = async (user) => {
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return ['*'];
  if (user.hasCustomPermissions) {
    return Array.isArray(user.customPermissions) ? user.customPermissions : [];
  }
  return getEffectivePermissionsForRole(user.role);
};

const listRoles = async () => {
  await ensureDefaultRolesSeeded();
  const [roles, userCounts] = await Promise.all([
    Role.find({}).sort({ isSystem: -1, createdAt: 1 }).lean(),
    User.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(userCounts.map((c) => [c._id, c.count]));
  const items = roles.map((r) => ({
    ...r,
    permissions: r.name === ROLES.SUPER_ADMIN ? ['*'] : r.permissions || [],
    userCount: countMap.get(r.name) || 0,
    assignedUsersCount: countMap.get(r.name) || 0,
  }));

  return {
    roles: items,
    catalog: PERMISSION_CATALOG,
  };
};

const createRole = async (payload, actorId, req) => {
  await ensureDefaultRolesSeeded();
  const slug = normalizeRoleSlug(payload.name || payload.displayName);
  if (!slug || slug.length < 2) {
    throw new ApiError(400, 'Role identifier must be at least 2 alphanumeric characters');
  }
  if (slug === ROLES.SUPER_ADMIN || slug === 'all') {
    throw new ApiError(400, 'Reserved role name cannot be used');
  }

  const existing = await Role.exists({ name: slug });
  if (existing) {
    throw new ApiError(409, `Role "${slug}" already exists`);
  }

  const cleanPerms = Array.from(
    new Set((payload.permissions || []).filter((p) => p && p !== '*'))
  );

  const role = await Role.create({
    name: slug,
    displayName: String(payload.displayName || payload.name).trim(),
    description: String(payload.description || '').trim(),
    permissions: cleanPerms,
    isSystem: false,
    isDefault: false,
    createdBy: actorId,
    updatedBy: actorId,
  });

  await syncRoleCacheFromDb();

  await logAudit({
    actor: actorId,
    action: 'ROLE_CREATED',
    entity: 'Role',
    entityId: role._id,
    afterSummary: {
      name: role.name,
      displayName: role.displayName,
      permissions: role.permissions,
    },
    req,
  });

  return role.toObject();
};

const updateRole = async (id, payload, actorId, req) => {
  await ensureDefaultRolesSeeded();
  const role = await Role.findById(id);
  if (!role) {
    throw new ApiError(404, 'Role not found');
  }

  if (role.name === ROLES.SUPER_ADMIN) {
    throw new ApiError(400, 'Super Admin role retains complete unrestricted access and cannot be restricted');
  }

  const before = {
    displayName: role.displayName,
    description: role.description,
    permissions: [...(role.permissions || [])],
  };

  if (payload.displayName !== undefined) {
    role.displayName = String(payload.displayName).trim();
  }
  if (payload.description !== undefined) {
    role.description = String(payload.description).trim();
  }
  if (Array.isArray(payload.permissions)) {
    role.permissions = Array.from(
      new Set(payload.permissions.filter((p) => typeof p === 'string' && p.trim() && p !== '*'))
    );
  }
  role.updatedBy = actorId;
  await role.save();

  await syncRoleCacheFromDb();

  await logAudit({
    actor: actorId,
    action: 'ROLE_PERMISSIONS_UPDATED',
    entity: 'Role',
    entityId: role._id,
    beforeSummary: before,
    afterSummary: {
      displayName: role.displayName,
      description: role.description,
      permissions: role.permissions,
    },
    req,
  });

  return role.toObject();
};

const restoreDefaultRole = async (id, actorId, req) => {
  await ensureDefaultRolesSeeded();
  const role = await Role.findById(id);
  if (!role) {
    throw new ApiError(404, 'Role not found');
  }

  const template = DEFAULT_ROLE_TEMPLATES.find((t) => t.name === role.name);
  if (!template) {
    throw new ApiError(400, 'Only built-in default roles can be restored to defaults');
  }

  const beforePerms = [...(role.permissions || [])];
  role.displayName = template.displayName;
  role.description = template.description;
  role.permissions = [...template.permissions];
  role.updatedBy = actorId;
  await role.save();

  await syncRoleCacheFromDb();

  await logAudit({
    actor: actorId,
    action: 'ROLE_DEFAULTS_RESTORED',
    entity: 'Role',
    entityId: role._id,
    beforeSummary: { permissions: beforePerms },
    afterSummary: { permissions: role.permissions },
    req,
  });

  return role.toObject();
};

const deleteRole = async (id, actorId, req) => {
  const role = await Role.findById(id);
  if (!role) {
    throw new ApiError(404, 'Role not found');
  }
  if (role.isSystem) {
    throw new ApiError(400, 'System default roles cannot be deleted');
  }

  const assignedUsers = await User.countDocuments({ role: role.name, isDeleted: false });
  if (assignedUsers > 0) {
    throw new ApiError(
      409,
      `Reassign ${assignedUsers} active user(s) from "${role.displayName}" before deleting this role`
    );
  }

  await Role.deleteOne({ _id: role._id });
  await syncRoleCacheFromDb();

  await logAudit({
    actor: actorId,
    action: 'ROLE_DELETED',
    entity: 'Role',
    entityId: role._id,
    beforeSummary: { name: role.name, displayName: role.displayName },
    req,
  });

  return true;
};

module.exports = {
  syncRoleCacheFromDb,
  ensureDefaultRolesSeeded,
  getEffectivePermissionsForRole,
  getEffectivePermissionsForUser,
  listRoles,
  createRole,
  updateRole,
  restoreDefaultRole,
  deleteRole,
};
