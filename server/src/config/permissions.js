const ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  MANAGER: 'manager',
  STAFF: 'staff',
  VIEWER: 'viewer',
});

const PERMISSION_CATALOG = Object.freeze([
  {
    module: 'Dashboard',
    permissions: [
      { key: 'dashboard:read', dotKey: 'dashboard.view', label: 'View Dashboard Overview', description: 'Access dealership overview KPIs and charts' },
    ],
  },
  {
    module: 'Vehicles',
    permissions: [
      { key: 'vehicle:read', dotKey: 'vehicles.view', label: 'View Vehicles', description: 'View vehicle inventory in admin panel' },
      { key: 'vehicle:write', dotKey: 'vehicles.create', label: 'Add & Edit Vehicles', description: 'Create new vehicles, edit details, upload photos, and mark reserved' },
      { key: 'vehicle:publish', dotKey: 'vehicles.publish', label: 'Publish / Unpublish Vehicles', description: 'Control public website visibility of vehicles' },
      { key: 'vehicle:delete', dotKey: 'vehicles.delete', label: 'Delete Vehicles', description: 'Soft-delete vehicles from active inventory' },
      { key: 'vehicle:restore', dotKey: 'vehicles.restore', label: 'Restore Deleted Vehicles', description: 'Restore soft-deleted vehicles' },
      { key: 'vehicle:read:sensitive', dotKey: 'vehicles.view_sensitive', label: 'View Private Registration & Purchase Price', description: 'View internal purchase price, RC notes, and private documents' },
    ],
  },
  {
    module: 'Enquiries & CRM',
    permissions: [
      { key: 'enquiry:read', dotKey: 'enquiries.view_all', label: 'View All Enquiries', description: 'View every customer enquiry across all staff' },
      { key: 'enquiry:read:assigned', dotKey: 'enquiries.view_assigned', label: 'View Assigned Enquiries Only', description: 'View enquiries explicitly assigned to the user' },
      { key: 'enquiry:write', dotKey: 'enquiries.update', label: 'Create & Edit Enquiries', description: 'Create manual leads and update any enquiry status' },
      { key: 'enquiry:status:assigned', dotKey: 'enquiries.update_assigned', label: 'Update Assigned Enquiry Status', description: 'Update status of own assigned enquiries' },
      { key: 'enquiry:assign', dotKey: 'enquiries.assign', label: 'Assign Enquiries to Staff', description: 'Assign or reassign leads to showroom staff' },
      { key: 'enquiry:note', dotKey: 'enquiries.note', label: 'Add Private Notes', description: 'Write internal staff follow-up notes' },
      { key: 'enquiry:followup', dotKey: 'enquiries.followup', label: 'Schedule & Manage Follow-ups', description: 'Schedule, reschedule, or complete follow-ups' },
      { key: 'enquiry:reopen', dotKey: 'enquiries.reopen', label: 'Reopen Closed Enquiries', description: 'Reopen closed, converted, or spam leads' },
      { key: 'enquiry:export', dotKey: 'enquiries.export', label: 'Export Enquiries (CSV/Excel)', description: 'Download filtered enquiry exports' },
      { key: 'enquiry:delete', dotKey: 'enquiries.delete', label: 'Delete Enquiries', description: 'Soft-delete spam or duplicate enquiries' },
    ],
  },
  {
    module: 'Sales & Catalog',
    permissions: [
      { key: 'catalog:read', dotKey: 'catalog.view', label: 'View Brands & Categories', description: 'View vehicle brands and categories' },
      { key: 'catalog:write', dotKey: 'catalog.manage', label: 'Manage Brands & Categories', description: 'Create, edit, and delete brands and categories' },
      { key: 'sale:read', dotKey: 'sales.view', label: 'View Sales Register', description: 'View showroom sales history and revenue' },
      { key: 'sale:write', dotKey: 'sales.create', label: 'Record Showroom Sales', description: 'Mark vehicles sold and convert enquiries' },
      { key: 'sale:reverse', dotKey: 'sales.reverse', label: 'Reverse Recorded Sales', description: 'Reverse mistaken or cancelled sales' },
    ],
  },
  {
    module: 'Website Content & Appearance',
    permissions: [
      { key: 'content.view', dotKey: 'content.view', label: 'View Website Content Settings', description: 'Open Admin Content page and inspect CMS settings' },
      { key: 'content.update', dotKey: 'content.update', label: 'Edit Website Content & Logo', description: 'Edit hero copy, logo display mode, about info, and banners' },
      { key: 'content.manage_visibility', dotKey: 'content.manage_visibility', label: 'Show / Hide Website Sections', description: 'Toggle visibility of sections and header elements' },
      { key: 'appearance.manage', dotKey: 'appearance.manage', label: 'Change Website Theme', description: 'Switch public showroom color theme' },
      { key: 'content:manage', dotKey: 'content.legacy_full', label: 'Full Content Management (Bundle)', description: 'Combined access to content, visibility, and appearance' },
    ],
  },
  {
    module: 'Maintenance Mode',
    permissions: [
      { key: 'maintenance.view', dotKey: 'maintenance.view', label: 'View Maintenance Status', description: 'See maintenance mode status in settings' },
      { key: 'maintenance.enable', dotKey: 'maintenance.enable', label: 'Enable Maintenance Mode', description: 'Put the public showroom website into maintenance mode' },
      { key: 'maintenance.disable', dotKey: 'maintenance.disable', label: 'Disable Maintenance Mode', description: 'Bring the public showroom website back online' },
      { key: 'maintenance.edit_message', dotKey: 'maintenance.edit_message', label: 'Edit Maintenance Message', description: 'Customize the public maintenance banner message' },
      { key: 'maintenance.bypass', dotKey: 'maintenance.bypass', label: 'Bypass Maintenance Mode', description: 'Access public website pages and APIs while maintenance mode is active' },
    ],
  },
  {
    module: 'Staff & Roles Management',
    permissions: [
      { key: 'user:read', dotKey: 'staff.view', label: 'View Staff & Users', description: 'View dealership team accounts and assigned roles' },
      { key: 'user:write', dotKey: 'staff.manage', label: 'Add, Edit & Deactivate Staff', description: 'Create staff accounts, reset passwords, and change user roles' },
      { key: 'roles.manage', dotKey: 'roles.manage', label: 'Create & Manage Roles', description: 'Create custom roles and edit role definitions' },
      { key: 'permissions.manage', dotKey: 'permissions.manage', label: 'Assign & Revoke Role Permissions', description: 'Modify permission checkboxes in RBAC matrix' },
    ],
  },
  {
    module: 'Reports & System',
    permissions: [
      { key: 'report:read', dotKey: 'reports.view', label: 'View & Export Reports', description: 'View analytics reports and download CSV/Excel/PDF' },
      { key: 'settings:read', dotKey: 'system.settings_view', label: 'View Showroom Settings', description: 'View business hours, contact info, and preferences' },
      { key: 'settings:write', dotKey: 'system.settings', label: 'Manage Showroom Settings', description: 'Edit contact phone, WhatsApp, address, and security settings' },
      { key: 'upload:write', dotKey: 'media.upload', label: 'Upload Media to ImageKit', description: 'Upload vehicle and showroom photographs' },
      { key: 'upload:delete', dotKey: 'media.delete', label: 'Delete Uploaded Media', description: 'Delete ImageKit assets' },
      { key: 'notification:read', dotKey: 'notifications.view', label: 'View Notifications', description: 'Receive and read CRM/admin notifications' },
      { key: 'notification:write', dotKey: 'notifications.manage', label: 'Manage Notifications', description: 'Mark notifications read across system' },
      { key: 'audit:read', dotKey: 'audit_logs.view', label: 'View Audit Logs', description: 'Inspect security, RBAC, and activity audit logs' },
    ],
  },
]);

// Bidirectional permission aliases so existing colon keys and granular dot keys work seamlessly
const PERMISSION_ALIASES = Object.freeze({
  'dashboard:read': ['dashboard.view'],
  'dashboard.view': ['dashboard:read'],

  'vehicle:read': ['vehicles.view'],
  'vehicles.view': ['vehicle:read'],
  'vehicle:write': ['vehicles.create', 'vehicles.update'],
  'vehicles.create': ['vehicle:write'],
  'vehicles.update': ['vehicle:write'],
  'vehicle:publish': ['vehicles.publish'],
  'vehicles.publish': ['vehicle:publish'],
  'vehicle:delete': ['vehicles.delete'],
  'vehicles.delete': ['vehicle:delete'],
  'vehicle:restore': ['vehicles.restore'],
  'vehicles.restore': ['vehicle:restore'],
  'vehicle:read:sensitive': ['vehicles.view_sensitive'],
  'vehicles.view_sensitive': ['vehicle:read:sensitive'],

  'enquiry:read': ['enquiries.view_all'],
  'enquiries.view_all': ['enquiry:read'],
  'enquiry:read:assigned': ['enquiries.view_assigned'],
  'enquiries.view_assigned': ['enquiry:read:assigned'],
  'enquiry:write': ['enquiries.update', 'enquiries.create'],
  'enquiries.update': ['enquiry:write'],
  'enquiries.create': ['enquiry:write'],
  'enquiry:status:assigned': ['enquiries.update_assigned'],
  'enquiries.update_assigned': ['enquiry:status:assigned'],
  'enquiry:assign': ['enquiries.assign'],
  'enquiries.assign': ['enquiry:assign'],
  'enquiry:note': ['enquiries.note'],
  'enquiries.note': ['enquiry:note'],
  'enquiry:followup': ['enquiries.followup'],
  'enquiries.followup': ['enquiry:followup'],
  'enquiry:reopen': ['enquiries.reopen'],
  'enquiries.reopen': ['enquiry:reopen'],
  'enquiry:export': ['enquiries.export'],
  'enquiries.export': ['enquiry:export'],
  'enquiry:delete': ['enquiries.delete'],
  'enquiries.delete': ['enquiry:delete'],

  'catalog:read': ['catalog.view'],
  'catalog.view': ['catalog:read'],
  'catalog:write': ['catalog.manage'],
  'catalog.manage': ['catalog:write'],
  'sale:read': ['sales.view'],
  'sales.view': ['sale:read'],
  'sale:write': ['sales.create'],
  'sales.create': ['sale:write'],
  'sale:reverse': ['sales.reverse'],
  'sales.reverse': ['sale:reverse'],

  'content:manage': ['content.view', 'content.update', 'content.manage_visibility', 'appearance.manage'],
  'content.view': ['content:manage', 'content.update', 'content.manage_visibility', 'appearance.manage'],
  'content.update': ['content:manage'],
  'content.manage_visibility': ['content:manage'],
  'appearance.manage': ['content:manage'],

  'user:read': ['staff.view'],
  'staff.view': ['user:read'],
  'user:write': ['staff.manage', 'staff.create', 'staff.update', 'staff.delete', 'staff.assign_roles'],
  'staff.manage': ['user:write'],
  'staff.create': ['user:write'],
  'staff.update': ['user:write'],
  'staff.delete': ['user:write'],
  'staff.assign_roles': ['user:write'],

  'report:read': ['reports.view', 'reports.download_pdf', 'reports.export'],
  'reports.view': ['report:read'],
  'reports.download_pdf': ['report:read'],
  'reports.export': ['report:read'],

  'settings:read': ['system.settings_view'],
  'system.settings_view': ['settings:read'],
  'settings:write': ['system.settings'],
  'system.settings': ['settings:write'],
  'audit:read': ['audit_logs.view'],
  'audit_logs.view': ['audit:read'],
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
    'content.view',
    'content.update',
    'content.manage_visibility',
    'appearance.manage',
    'maintenance.view',
    'maintenance.enable',
    'maintenance.disable',
    'maintenance.edit_message',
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
  [ROLES.MANAGER]: [
    'dashboard:read',
    'vehicle:read',
    'vehicle:write',
    'vehicle:publish',
    'catalog:read',
    'catalog:write',
    'enquiry:read',
    'enquiry:write',
    'enquiry:assign',
    'enquiry:note',
    'enquiry:followup',
    'enquiry:export',
    'sale:read',
    'sale:write',
    'report:read',
    'upload:write',
    'notification:read',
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
  [ROLES.VIEWER]: [
    'dashboard:read',
    'vehicle:read',
    'catalog:read',
    'report:read',
    'notification:read',
  ],
});

const DEFAULT_ROLE_TEMPLATES = Object.freeze([
  {
    name: ROLES.SUPER_ADMIN,
    displayName: 'Super Admin',
    description: 'Complete unrestricted platform control including RBAC, users, audit logs, and maintenance bypass.',
    permissions: ROLE_PERMISSIONS[ROLES.SUPER_ADMIN],
    isSystem: true,
    isDefault: true,
  },
  {
    name: ROLES.ADMIN,
    displayName: 'Admin',
    description: 'Manages showroom inventory, enquiries, sales, website content, themes, and configurable settings.',
    permissions: ROLE_PERMISSIONS[ROLES.ADMIN],
    isSystem: true,
    isDefault: true,
  },
  {
    name: ROLES.MANAGER,
    displayName: 'Manager',
    description: 'Manages daily showroom inventory, enquiry assignments, sales conversion, and reports.',
    permissions: ROLE_PERMISSIONS[ROLES.MANAGER],
    isSystem: true,
    isDefault: true,
  },
  {
    name: ROLES.STAFF,
    displayName: 'Staff',
    description: 'Handles assigned customer enquiries, status updates, notes, and follow-ups.',
    permissions: ROLE_PERMISSIONS[ROLES.STAFF],
    isSystem: true,
    isDefault: true,
  },
  {
    name: ROLES.VIEWER,
    displayName: 'Viewer',
    description: 'Read-only access to dashboard overview, vehicles, categories, and reports.',
    permissions: ROLE_PERMISSIONS[ROLES.VIEWER],
    isSystem: true,
    isDefault: true,
  },
]);

// Dynamic runtime cache synced from MongoDB Role collection
let dynamicRolePermissions = null;

const setDynamicRolePermissions = (roleMap) => {
  dynamicRolePermissions = roleMap ? { ...roleMap } : null;
};

const getPermissionsForRole = (role) => {
  if (!role) return [];
  if (role === ROLES.SUPER_ADMIN) return ['*'];
  if (dynamicRolePermissions && Array.isArray(dynamicRolePermissions[role])) {
    return dynamicRolePermissions[role];
  }
  return ROLE_PERMISSIONS[role] || [];
};

const hasSinglePermission = (granted, required) => {
  if (granted.includes('*')) return true;
  if (granted.includes(required)) return true;
  const aliases = PERMISSION_ALIASES[required] || [];
  return aliases.some((alias) => granted.includes(alias));
};

const hasPermissionFromList = (grantedPermissions = [], requiredPermission) => {
  if (!Array.isArray(grantedPermissions)) return false;
  if (grantedPermissions.includes('*')) return true;
  if (Array.isArray(requiredPermission)) {
    return requiredPermission.some((perm) => hasSinglePermission(grantedPermissions, perm));
  }
  return hasSinglePermission(grantedPermissions, requiredPermission);
};

const hasPermission = (role, requiredPermission) => {
  const permissions = getPermissionsForRole(role);
  return hasPermissionFromList(permissions, requiredPermission);
};

const getAllCatalogPermissionKeys = () => {
  const keys = new Set();
  PERMISSION_CATALOG.forEach((group) => {
    group.permissions.forEach((p) => {
      keys.add(p.key);
      if (p.dotKey) keys.add(p.dotKey);
    });
  });
  return Array.from(keys);
};

module.exports = {
  ROLES,
  PERMISSION_CATALOG,
  PERMISSION_ALIASES,
  ROLE_PERMISSIONS,
  DEFAULT_ROLE_TEMPLATES,
  setDynamicRolePermissions,
  getPermissionsForRole,
  hasPermissionFromList,
  hasPermission,
  getAllCatalogPermissionKeys,
};
