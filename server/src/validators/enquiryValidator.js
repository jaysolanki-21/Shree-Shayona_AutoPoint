const { z } = require('zod');
const { objectIdSchema } = require('./commonValidator');

const ENQUIRY_STATUS_ENUM = z.enum([
  'New',
  'Contacted',
  'Follow-up',
  'Follow-up Required',
  'Interested',
  'Negotiation',
  'Converted',
  'Closed',
  'Closed / Lost',
  'Not Interested',
  'Spam',
]);

const PREFERRED_CONTACT_ENUM = z
  .string()
  .transform((v) => {
    const lower = v.trim().toLowerCase();
    if (lower === 'phone') return 'Phone';
    if (lower === 'whatsapp') return 'WhatsApp';
    if (lower === 'email') return 'Email';
    return v;
  })
  .pipe(z.enum(['Phone', 'WhatsApp', 'Email']));

const TIME_SLOT_ENUM = z.enum(['Morning', 'Afternoon', 'Evening', 'Any time']);
const PAGE_TYPE_ENUM = z.enum(['home', 'inventory', 'vehicle_detail', 'contact', 'other']);

const STRICT_TEN_DIGIT_MOBILE = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number starting with 6-9');

const FLEXIBLE_TEN_DIGIT_MOBILE = z
  .string()
  .trim()
  .transform((val, ctx) => {
    const stripped = val.replace(/[\s()-]/g, '');
    const match = stripped.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
    if (!match) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter a valid 10-digit Indian mobile number starting with 6-9',
      });
      return z.NEVER;
    }
    return match[1];
  });

const safePageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => {
    if (!val) return true;
    if (val.startsWith('/')) return !val.startsWith('//');
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Invalid page URL')
  .optional()
  .default('');

const vehicleEnquirySchema = z
  .object({
    customerName: z.string().trim().min(2, 'Name must be 2–80 characters').max(80),
    mobile: STRICT_TEN_DIGIT_MOBILE,
    email: z.string().trim().email('Invalid email address').or(z.literal('')).optional().default(''),
    message: z.string().trim().max(1000, 'Message cannot exceed 1,000 characters').optional().default(''),
    preferredContact: PREFERRED_CONTACT_ENUM.optional().default('Phone'),
    vehicleId: objectIdSchema,
    pageUrl: safePageUrlSchema,
    pageType: PAGE_TYPE_ENUM.optional().default('vehicle_detail'),
    referrer: z.string().trim().max(500).optional().default(''),
    campaign: z.string().trim().max(200).optional().default(''),
    honeypot: z.string().max(200).optional().default(''),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
  })
  .strict();

const contactEnquirySchema = z
  .object({
    customerName: z.string().trim().min(2, 'Name must be 2–80 characters').max(80),
    mobile: STRICT_TEN_DIGIT_MOBILE,
    email: z.string().trim().email('Invalid email address').or(z.literal('')).optional().default(''),
    message: z.string().trim().min(5, 'Please enter a message').max(1000),
    preferredContact: PREFERRED_CONTACT_ENUM.optional().default('Phone'),
    pageUrl: safePageUrlSchema,
    pageType: PAGE_TYPE_ENUM.optional().default('contact'),
    referrer: z.string().trim().max(500).optional().default(''),
    campaign: z.string().trim().max(200).optional().default(''),
    honeypot: z.string().max(200).optional().default(''),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
  })
  .strict();

const callbackEnquirySchema = z
  .object({
    customerName: z.string().trim().min(2, 'Name must be 2–80 characters').max(80),
    mobile: STRICT_TEN_DIGIT_MOBILE,
    preferredTimeSlot: TIME_SLOT_ENUM.default('Any time'),
    pageUrl: safePageUrlSchema,
    pageType: PAGE_TYPE_ENUM.optional().default('other'),
    referrer: z.string().trim().max(500).optional().default(''),
    campaign: z.string().trim().max(200).optional().default(''),
    honeypot: z.string().max(200).optional().default(''),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
  })
  .strict();

const whatsappClickSchema = z
  .object({
    vehicleId: objectIdSchema.nullable().optional(),
    pageUrl: safePageUrlSchema,
    pageType: PAGE_TYPE_ENUM.optional().default('other'),
    clickSource: z
      .enum(['floating_button', 'vehicle_detail', 'contact_page', 'other'])
      .optional()
      .default('other'),
    referrer: z.string().trim().max(500).optional().default(''),
    campaign: z.string().trim().max(200).optional().default(''),
    idempotencyKey: z.string().trim().min(8).max(120).optional(),
  })
  .strict();

// Backward-compatible Phase 1 public endpoint schema
const createPublicEnquirySchema = z.object({
  type: z.enum(['vehicle_enquiry', 'vehicle', 'contact', 'callback', 'whatsapp_click']).default('vehicle_enquiry'),
  vehicleId: objectIdSchema.nullable().optional(),
  name: z.string().trim().min(2, 'Name is required').max(80).optional(),
  customerName: z.string().trim().min(2, 'Name is required').max(80).optional(),
  mobile: FLEXIBLE_TEN_DIGIT_MOBILE,
  email: z.string().trim().email('Invalid email').or(z.literal('')).optional().default(''),
  message: z.string().trim().max(1000).optional().default(''),
  preferredContact: PREFERRED_CONTACT_ENUM.optional().default('Phone'),
  preferredTimeSlot: TIME_SLOT_ENUM.optional(),
  source: z.enum(['website', 'whatsapp']).optional().default('website'),
  pageUrl: safePageUrlSchema,
  pageType: PAGE_TYPE_ENUM.optional().default('other'),
  honeypot: z.string().max(200).optional().default(''),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

const createAdminEnquirySchema = z.object({
  type: z.enum(['vehicle_enquiry', 'vehicle', 'contact', 'callback']).default('vehicle_enquiry'),
  vehicleId: objectIdSchema.nullable().optional(),
  name: z.string().trim().min(2).max(80),
  mobile: FLEXIBLE_TEN_DIGIT_MOBILE,
  email: z.string().trim().email().or(z.literal('')).optional().default(''),
  message: z.string().trim().max(1000).optional().default(''),
  preferredContact: PREFERRED_CONTACT_ENUM.optional().default('Phone'),
  preferredTimeSlot: TIME_SLOT_ENUM.optional(),
  source: z.enum(['website', 'whatsapp', 'walk_in', 'phone', 'admin']).optional().default('walk_in'),
  assignedTo: objectIdSchema.nullable().optional(),
  followUpAt: z.coerce.date().nullable().optional(),
});

const assignEnquirySchema = z.object({
  assignedTo: objectIdSchema.nullable(),
});

const updateEnquiryStatusSchema = z.object({
  status: ENQUIRY_STATUS_ENUM,
  note: z.string().trim().max(1000).optional(),
});

const addEnquiryNoteSchema = z.object({
  text: z.string().trim().min(1, 'Note text is required').max(1000),
});

const updateEnquiryFollowUpSchema = z.object({
  followUpAt: z.coerce.date().nullable(),
  note: z.string().trim().max(500).optional().default(''),
});

const scheduleFollowUpSchema = z.object({
  scheduledAt: z.coerce.date(),
  note: z.string().trim().max(500).optional().default(''),
  assignedTo: objectIdSchema.nullable().optional(),
});

const updateFollowUpEntrySchema = z.object({
  action: z.enum(['complete', 'reschedule', 'miss']),
  scheduledAt: z.coerce.date().optional(),
  note: z.string().trim().max(500).optional().default(''),
});

module.exports = {
  ENQUIRY_STATUS_ENUM,
  vehicleEnquirySchema,
  contactEnquirySchema,
  callbackEnquirySchema,
  whatsappClickSchema,
  createPublicEnquirySchema,
  createAdminEnquirySchema,
  assignEnquirySchema,
  updateEnquiryStatusSchema,
  addEnquiryNoteSchema,
  updateEnquiryFollowUpSchema,
  scheduleFollowUpSchema,
  updateFollowUpEntrySchema,
};
