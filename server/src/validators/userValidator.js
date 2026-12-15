const { z } = require('zod');
const { ROLES } = require('../config/permissions');
const { indianMobileSchema } = require('./commonValidator');

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a number');

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: indianMobileSchema.or(z.literal('')).optional().default(''),
  password: strongPasswordSchema,
  role: z.enum([ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.STAFF]).default(ROLES.STAFF),
  isActive: z.boolean().optional().default(true),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: indianMobileSchema.or(z.literal('')).optional(),
  role: z.enum([ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.STAFF]).optional(),
  isActive: z.boolean().optional(),
});

const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

const resetUserPasswordSchema = z.object({
  newPassword: strongPasswordSchema,
});

module.exports = {
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  resetUserPasswordSchema,
};
