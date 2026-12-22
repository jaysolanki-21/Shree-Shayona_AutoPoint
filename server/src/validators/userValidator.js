const { z } = require('zod');
const { indianMobileSchema } = require('./commonValidator');

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a number');

const roleSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{2,60}$/, 'Invalid role identifier');

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: indianMobileSchema.or(z.literal('')).optional().default(''),
  password: strongPasswordSchema,
  role: roleSlugSchema.default('staff'),
  isActive: z.boolean().optional().default(true),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: indianMobileSchema.or(z.literal('')).optional(),
  role: roleSlugSchema.optional(),
  isActive: z.boolean().optional(),
});

const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

const resetUserPasswordSchema = z.object({
  newPassword: strongPasswordSchema,
});

const createRoleSchema = z.object({
  name: roleSlugSchema.optional(),
  displayName: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().default(''),
  permissions: z.array(z.string().trim().min(1)).max(100).optional().default([]),
});

const updateRoleSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  permissions: z.array(z.string().trim().min(1)).max(100).optional(),
});

const updateUserPermissionsSchema = z.object({
  permissions: z.array(z.string().trim().min(1)).max(100),
});

module.exports = {
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  resetUserPasswordSchema,
  createRoleSchema,
  updateRoleSchema,
  updateUserPermissionsSchema,
};
