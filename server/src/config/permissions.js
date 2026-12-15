const ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  STAFF: 'staff',
});

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.SUPER_ADMIN]: ['*'],
  [ROLES.ADMIN]: [
    'dashboard:read',
    'vehicle:read',
    'vehicle:write',
    'vehicle:publish',
    'vehicle:delete',
    'vehicle:restore',
    'vehicle:read:sensitive',
    'catalog:read',
    'catalog:write',
    'content:manage',
    'enquiry:read',
    'enquiry:write',
    'enquiry:assign',
    'enquiry:delete',
    'enquiry:note',
    'enquiry:followup',
    'enquiry:reopen',
    'enquiry:export',
    'sale:read',
    'sale:write',
    'sale:reverse',
    'settings:read',
    'settings:write',
    'report:read',
    'upload:write',
    'upload:delete',
    'notification:read',
    'notification:write',
  ],
  [ROLES.STAFF]: [
    'dashboard:read',
    'vehicle:read',
    'catalog:read',
    'enquiry:read:assigned',
    'enquiry:status:assigned',
    'enquiry:note',
    'enquiry:followup',
    'notification:read',
  ],
});

const getPermissionsForRole = (role) => ROLE_PERMISSIONS[role] || [];

const hasPermission = (role, requiredPermission) => {
  const permissions = getPermissionsForRole(role);
  if (permissions.includes('*')) return true;
  if (Array.isArray(requiredPermission)) {
    return requiredPermission.some((perm) => permissions.includes(perm));
  }
  return permissions.includes(requiredPermission);
};

module.exports = {
  ROLES,
  ROLE_PERMISSIONS,
  getPermissionsForRole,
  hasPermission,
};
