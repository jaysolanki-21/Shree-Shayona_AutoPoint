const { z } = require('zod');
const { normalizeIndianMobile } = require('../utils/indianFormat');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

const indianMobileSchema = z
  .string()
  .min(10, 'Mobile number must be 10 digits')
  .max(16, 'Mobile number is too long')
  .transform((val, ctx) => {
    const normalized = normalizeIndianMobile(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter a valid Indian mobile number (+91 followed by 10 digits starting with 6-9)',
      });
      return z.NEVER;
    }
    return normalized;
  });

const idParamSchema = z.object({
  id: objectIdSchema,
});

const enquiryIdOrRefParamSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(/^(?:[0-9a-fA-F]{24}|[A-Za-z]{2,6}-\d{4}-\d{3,10})$/, 'Invalid enquiry ID format'),
});

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

module.exports = {
  objectIdSchema,
  indianMobileSchema,
  idParamSchema,
  enquiryIdOrRefParamSchema,
  paginationQuerySchema,
};
