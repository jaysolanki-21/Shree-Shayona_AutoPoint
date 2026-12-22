const express = require('express');
const { z } = require('zod');
const { authenticate } = require('../middleware/auth');
const { requirePermission } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { idParamSchema, enquiryIdOrRefParamSchema, objectIdSchema } = require('../validators/commonValidator');
const {
  createVehicleSchema,
  updateVehicleSchema,
  updateVehicleStatusSchema,
  updateVehiclePublicationSchema,
  bulkVehicleActionSchema,
  checkSlugSchema,
} = require('../validators/vehicleValidator');
const { createCatalogItemSchema, updateCatalogItemSchema } = require('../validators/catalogValidator');
const {
  createAdminEnquirySchema,
  assignEnquirySchema,
  updateEnquiryStatusSchema,
  addEnquiryNoteSchema,
  updateEnquiryFollowUpSchema,
  scheduleFollowUpSchema,
  updateFollowUpEntrySchema,
} = require('../validators/enquiryValidator');
const { createSaleSchema, reverseSaleSchema } = require('../validators/saleValidator');
const { updateSettingsSchema, updateMaintenanceSchema } = require('../validators/settingsValidator');
const {
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  resetUserPasswordSchema,
  createRoleSchema,
  updateRoleSchema,
  updateUserPermissionsSchema,
} = require('../validators/userValidator');

const dashboardController = require('../controllers/dashboardController');
const vehicleController = require('../controllers/vehicleController');
const { brandController, categoryController } = require('../controllers/catalogController');
const enquiryController = require('../controllers/enquiryController');
const saleController = require('../controllers/saleController');
const settingsController = require('../controllers/settingsController');
const userController = require('../controllers/userController');
const roleController = require('../controllers/roleController');
const notificationController = require('../controllers/notificationController');
const auditController = require('../controllers/auditController');
const reportController = require('../controllers/reportController');

const followUpParamsSchema = z.object({
  id: objectIdSchema,
  followUpId: objectIdSchema,
});

const router = express.Router();

router.use(authenticate);

// Dashboard & Global Search
router.get(
  '/dashboard/stats',
  requirePermission('dashboard:read'),
  dashboardController.getStats
);
router.get(
  '/dashboard/overview',
  requirePermission('dashboard:read'),
  dashboardController.getStats
);
router.get(
  '/dashboard/inventory-distribution',
  requirePermission('dashboard:read'),
  dashboardController.getInventoryDistribution
);
router.get(
  '/dashboard/monthly-enquiries',
  requirePermission('dashboard:read'),
  dashboardController.getMonthlyEnquiries
);
router.get(
  '/dashboard/monthly-sales',
  requirePermission('sale:read'),
  dashboardController.getMonthlySales
);
router.get(
  '/dashboard/recent-enquiries',
  requirePermission('dashboard:read'),
  dashboardController.getRecentEnquiries
);
router.get(
  '/dashboard/follow-ups',
  requirePermission('dashboard:read'),
  dashboardController.getFollowUps
);
router.get(
  '/dashboard/recent-activity',
  requirePermission('dashboard:read'),
  dashboardController.getRecentActivity
);
router.get('/search', dashboardController.globalSearch);

// Vehicles (static routes before /:id)
router.get('/vehicles', requirePermission('vehicle:read'), vehicleController.listVehicles);
router.post(
  '/vehicles/check-slug',
  requirePermission('vehicle:write'),
  validate({ body: checkSlugSchema }),
  vehicleController.checkSlug
);
router.patch(
  '/vehicles/bulk',
  requirePermission('vehicle:write'),
  validate({ body: bulkVehicleActionSchema }),
  vehicleController.bulkUpdate
);
router.get(
  '/vehicles/:id',
  requirePermission('vehicle:read'),
  validate({ params: idParamSchema }),
  vehicleController.getVehicle
);
router.post(
  '/vehicles',
  requirePermission('vehicle:write'),
  validate({ body: createVehicleSchema }),
  vehicleController.createVehicle
);
router.patch(
  '/vehicles/:id',
  requirePermission('vehicle:write'),
  validate({ params: idParamSchema, body: updateVehicleSchema }),
  vehicleController.updateVehicle
);
router.patch(
  '/vehicles/:id/status',
  requirePermission('vehicle:write'),
  validate({ params: idParamSchema, body: updateVehicleStatusSchema }),
  vehicleController.updateVehicleStatus
);
router.patch(
  '/vehicles/:id/publication',
  requirePermission('vehicle:publish'),
  validate({ params: idParamSchema, body: updateVehiclePublicationSchema }),
  vehicleController.updateVehiclePublication
);
router.post(
  '/vehicles/:id/restore',
  requirePermission('vehicle:restore'),
  validate({ params: idParamSchema }),
  vehicleController.restoreVehicle
);
router.delete(
  '/vehicles/:id',
  requirePermission('vehicle:delete'),
  validate({ params: idParamSchema }),
  vehicleController.deleteVehicle
);

// Brands
router.get('/brands', requirePermission('catalog:read'), brandController.list);
router.post(
  '/brands',
  requirePermission('catalog:write'),
  validate({ body: createCatalogItemSchema }),
  brandController.create
);
router.patch(
  '/brands/:id',
  requirePermission('catalog:write'),
  validate({ params: idParamSchema, body: updateCatalogItemSchema }),
  brandController.update
);
router.delete(
  '/brands/:id',
  requirePermission('catalog:write'),
  validate({ params: idParamSchema }),
  brandController.remove
);

// Categories
router.get('/categories', requirePermission('catalog:read'), categoryController.list);
router.post(
  '/categories',
  requirePermission('catalog:write'),
  validate({ body: createCatalogItemSchema }),
  categoryController.create
);
router.patch(
  '/categories/:id',
  requirePermission('catalog:write'),
  validate({ params: idParamSchema, body: updateCatalogItemSchema }),
  categoryController.update
);
router.delete(
  '/categories/:id',
  requirePermission('catalog:write'),
  validate({ params: idParamSchema }),
  categoryController.remove
);

// Enquiries
router.get(
  '/enquiries/staff-options',
  requirePermission('enquiry:assign'),
  enquiryController.listAssignableStaff
);
router.get(
  '/enquiries/export',
  requirePermission(['enquiry:read', 'enquiry:read:assigned']),
  enquiryController.exportEnquiries
);
router.get(
  '/enquiries',
  requirePermission(['enquiry:read', 'enquiry:read:assigned']),
  enquiryController.listEnquiries
);
router.get(
  '/enquiries/:id',
  requirePermission(['enquiry:read', 'enquiry:read:assigned']),
  validate({ params: enquiryIdOrRefParamSchema }),
  enquiryController.getEnquiry
);
router.get(
  '/enquiries/:id/history',
  requirePermission(['enquiry:read', 'enquiry:read:assigned']),
  validate({ params: enquiryIdOrRefParamSchema }),
  enquiryController.getHistory
);
router.post(
  '/enquiries',
  requirePermission('enquiry:write'),
  validate({ body: createAdminEnquirySchema }),
  enquiryController.createEnquiry
);
router.patch(
  '/enquiries/:id/assign',
  requirePermission('enquiry:assign'),
  validate({ params: idParamSchema, body: assignEnquirySchema }),
  enquiryController.assignEnquiry
);
router.patch(
  '/enquiries/:id/status',
  requirePermission(['enquiry:write', 'enquiry:status:assigned']),
  validate({ params: idParamSchema, body: updateEnquiryStatusSchema }),
  enquiryController.updateStatus
);
router.post(
  '/enquiries/:id/notes',
  requirePermission(['enquiry:write', 'enquiry:note']),
  validate({ params: idParamSchema, body: addEnquiryNoteSchema }),
  enquiryController.addNote
);
router.patch(
  '/enquiries/:id/follow-up',
  requirePermission(['enquiry:write', 'enquiry:followup']),
  validate({ params: idParamSchema, body: updateEnquiryFollowUpSchema }),
  enquiryController.updateFollowUp
);
router.post(
  '/enquiries/:id/follow-ups',
  requirePermission(['enquiry:write', 'enquiry:followup']),
  validate({ params: idParamSchema, body: scheduleFollowUpSchema }),
  enquiryController.scheduleFollowUp
);
router.patch(
  '/enquiries/:id/follow-ups/:followUpId',
  requirePermission(['enquiry:write', 'enquiry:followup']),
  validate({ params: followUpParamsSchema, body: updateFollowUpEntrySchema }),
  enquiryController.updateFollowUpEntry
);
router.delete(
  '/enquiries/:id',
  requirePermission('enquiry:delete'),
  validate({ params: idParamSchema }),
  enquiryController.deleteEnquiry
);

// Sales
router.get('/sales/export', requirePermission('sale:read'), saleController.exportSales);
router.get('/sales', requirePermission('sale:read'), saleController.listSales);
router.get(
  '/sales/:id',
  requirePermission('sale:read'),
  validate({ params: idParamSchema }),
  saleController.getSale
);
router.post(
  '/sales',
  requirePermission('sale:write'),
  validate({ body: createSaleSchema }),
  saleController.recordSale
);
router.post(
  '/sales/:id/reverse',
  requirePermission('sale:reverse'),
  validate({ params: idParamSchema, body: reverseSaleSchema }),
  saleController.reverseSale
);

// CMS Content
router.get(
  '/content',
  requirePermission(['content:manage', 'content.view', 'content.update', 'content.manage_visibility', 'appearance.manage']),
  settingsController.getContentState
);
router.patch(
  '/content',
  requirePermission(['content:manage', 'content.update', 'content.manage_visibility', 'appearance.manage']),
  validate({ body: updateSettingsSchema }),
  settingsController.saveContentDraft
);
router.post(
  '/content/publish',
  requirePermission(['content:manage', 'content.update', 'content.manage_visibility', 'appearance.manage']),
  validate({ body: updateSettingsSchema.optional() }),
  settingsController.publishContent
);
router.post(
  '/content/restore',
  requirePermission(['content:manage', 'content.update']),
  settingsController.restoreContent
);

// Settings
router.get(
  '/settings',
  requirePermission(['settings:read', 'maintenance.view']),
  settingsController.getAdminSettings
);
router.patch(
  '/settings/maintenance',
  requirePermission(['maintenance.enable', 'maintenance.disable', 'maintenance.edit_message']),
  validate({ body: updateMaintenanceSchema }),
  settingsController.updateMaintenance
);
router.put(
  '/settings',
  requirePermission('settings:write'),
  validate({ body: updateSettingsSchema }),
  settingsController.updateSettings
);
router.patch(
  '/settings',
  requirePermission('settings:write'),
  validate({ body: updateSettingsSchema }),
  settingsController.updateSettings
);

// Roles & Permissions (Super Admin / roles.manage)
router.get('/roles', requirePermission(['roles.manage', 'permissions.manage', 'user:read']), roleController.listRoles);
router.post(
  '/roles',
  requirePermission(['roles.manage', 'permissions.manage']),
  validate({ body: createRoleSchema }),
  roleController.createRole
);
router.patch(
  '/roles/:id',
  requirePermission(['roles.manage', 'permissions.manage']),
  validate({ params: idParamSchema, body: updateRoleSchema }),
  roleController.updateRole
);
router.post(
  '/roles/:id/restore-defaults',
  requirePermission(['roles.manage', 'permissions.manage']),
  validate({ params: idParamSchema }),
  roleController.restoreDefaults
);
router.delete(
  '/roles/:id',
  requirePermission(['roles.manage', 'permissions.manage']),
  validate({ params: idParamSchema }),
  roleController.deleteRole
);

// Users (Super Admin / Permission Management)
router.get('/users', requirePermission(['user:read', 'permissions.manage']), userController.listUsers);
router.post(
  '/users',
  requirePermission('user:write'),
  validate({ body: createUserSchema }),
  userController.createUser
);
router.get(
  '/users/:id',
  requirePermission(['user:read', 'permissions.manage']),
  validate({ params: idParamSchema }),
  userController.getUser
);
router.patch(
  '/users/:id',
  requirePermission('user:write'),
  validate({ params: idParamSchema, body: updateUserSchema }),
  userController.updateUser
);
router.patch(
  '/users/:id/permissions',
  requirePermission('permissions.manage'),
  validate({ params: idParamSchema, body: updateUserPermissionsSchema }),
  userController.updateUserPermissions
);
router.post(
  '/users/:id/permissions/reset',
  requirePermission('permissions.manage'),
  validate({ params: idParamSchema }),
  userController.resetUserPermissions
);
router.patch(
  '/users/:id/status',
  requirePermission('user:write'),
  validate({ params: idParamSchema, body: updateUserStatusSchema }),
  userController.updateUserStatus
);
router.post(
  '/users/:id/reset-password',
  requirePermission('user:write'),
  validate({ params: idParamSchema, body: resetUserPasswordSchema }),
  userController.resetUserPassword
);

// Notifications
router.get('/notifications', requirePermission('notification:read'), notificationController.listNotifications);
router.get(
  '/notifications/unread-count',
  requirePermission('notification:read'),
  notificationController.getUnreadCount
);
router.patch(
  '/notifications/read-all',
  requirePermission('notification:read'),
  notificationController.markAllAsRead
);
router.patch(
  '/notifications/preferences',
  requirePermission('notification:read'),
  notificationController.updatePreferences
);
router.patch(
  '/notifications/:id/read',
  requirePermission('notification:read'),
  validate({ params: idParamSchema }),
  notificationController.markAsRead
);

// Reports (10 real DB-backed reports with JSON / CSV / XLSX / PDF output)
router.get('/reports/inventory', requirePermission('report:read'), reportController.getInventoryReport);
router.get(
  '/reports/available-vehicles',
  requirePermission('report:read'),
  reportController.getAvailableVehiclesReport
);
router.get('/reports/sold-vehicles', requirePermission('report:read'), reportController.getSoldVehiclesReport);
router.get(
  '/reports/reserved-vehicles',
  requirePermission('report:read'),
  reportController.getReservedVehiclesReport
);
router.get('/reports/enquiries', requirePermission('report:read'), reportController.getEnquiriesReport);
router.get('/reports/lead-conversion', requirePermission('report:read'), reportController.getLeadConversionReport);
router.get('/reports/monthly-sales', requirePermission('report:read'), reportController.getMonthlySalesReport);
router.get(
  '/reports/vehicle-categories',
  requirePermission('report:read'),
  reportController.getVehicleCategoriesReport
);
router.get('/reports/brand-inventory', requirePermission('report:read'), reportController.getBrandInventoryReport);
router.get(
  '/reports/pending-followups',
  requirePermission('report:read'),
  reportController.getPendingFollowUpsReport
);

// Audit Logs (Super Admin)
router.get('/audit-logs', requirePermission('audit:read'), auditController.listAuditLogs);

module.exports = router;
