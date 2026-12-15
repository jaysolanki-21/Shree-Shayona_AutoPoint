const { z } = require('zod');
const { objectIdSchema, indianMobileSchema } = require('./commonValidator');

const createSaleSchema = z.object({
  vehicleId: objectIdSchema,
  enquiryId: objectIdSchema.nullable().optional(),
  finalPrice: z.coerce.number().positive('Final selling price must be greater than zero'),
  saleDate: z.coerce.date().optional(),
  paymentMethod: z
    .enum(['Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Other', ''])
    .optional()
    .default(''),
  buyer: z.object({
    name: z.string().trim().min(2, 'Buyer name is required').max(120),
    mobile: indianMobileSchema,
    email: z.string().trim().email('Invalid email address').or(z.literal('')).optional().default(''),
    address: z.string().trim().max(400).optional().default(''),
    remarks: z.string().trim().max(600).optional().default(''),
  }),
  notes: z.string().trim().max(1500).optional().default(''),
});

const reverseSaleSchema = z.object({
  reason: z.string().trim().min(5, 'Reversal reason is required (min 5 chars)').max(500),
  restoreStatus: z.enum(['available', 'reserved']).optional().default('available'),
});

module.exports = {
  createSaleSchema,
  reverseSaleSchema,
};
