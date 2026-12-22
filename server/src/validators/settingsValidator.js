const { z } = require('zod');
const { objectIdSchema } = require('./commonValidator');

const tenOrPrefixedPhoneSchema = z
  .string()
  .trim()
  .transform((val, ctx) => {
    if (!val) return '';
    const stripped = val.replace(/[\s()-]/g, '');
    const match = stripped.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
    if (!match) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter a valid 10-digit Indian mobile number',
      });
      return z.NEVER;
    }
    return match[1];
  });

const safeHttpUrlSchema = z
  .string()
  .trim()
  .refine((val) => {
    if (!val) return true;
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Must be a valid http/https URL');

const imageAssetSchema = z.object({
  url: z.string().url().or(z.literal('')).default(''),
  fileId: z.string().default(''),
});

const bannerSchema = z.object({
  title: z.string().max(140).default(''),
  subtitle: z.string().max(280).default(''),
  image: imageAssetSchema.optional(),
  link: z.string().max(300).default(''),
  isActive: z.boolean().default(true),
  order: z.coerce.number().int().min(0).default(0),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
});

const testimonialSchema = z
  .object({
    customerName: z.string().trim().min(2).max(100),
    text: z.string().trim().min(5).max(600),
    image: imageAssetSchema.optional(),
    consentGiven: z.boolean(),
    isApproved: z.boolean().default(false),
    order: z.coerce.number().int().min(0).default(0),
  })
  .superRefine((t, ctx) => {
    if (t.isApproved && !t.consentGiven) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['isApproved'],
        message: 'Customer consent is required before approving a testimonial',
      });
    }
  });

const updateSettingsSchema = z
  .object({
    shopName: z.string().trim().min(2).max(140),
    heroTitle: z.string().trim().min(2).max(200),
    heroDescription: z.string().trim().max(600),
    heroCtaLabel: z.string().trim().max(60),
    heroCtaLink: z.string().trim().max(200),
    logo: imageAssetSchema,
    logoDisplayMode: z.enum(['logo_only', 'wordmark_only', 'both']),
    theme: z.enum(['default_red', 'dark_premium', 'light_modern', 'sporty']),
    sectionVisibility: z
      .object({
        headerLogo: z.boolean(),
        headerWordmark: z.boolean(),
        heroSection: z.boolean(),
        heroBackgroundImage: z.boolean(),
        heroTitle: z.boolean(),
        heroDescription: z.boolean(),
        heroCtaButtons: z.boolean(),
        trustStrip: z.boolean(),
        featuredVehicles: z.boolean(),
        categoriesSection: z.boolean(),
        recentVehicles: z.boolean(),
        whyChooseUs: z.boolean(),
        howItWorks: z.boolean(),
        aboutSection: z.boolean(),
        contactSection: z.boolean(),
        footerSection: z.boolean(),
      })
      .partial(),
    maintenanceMode: z
      .object({
        enabled: z.boolean(),
        message: z.string().trim().min(5).max(400),
      })
      .partial(),
    heroImage: imageAssetSchema,
    heroMobileImage: imageAssetSchema,
    heroFocalPoint: z.enum(['center', 'top', 'bottom', 'left', 'right']),
    heroIsActive: z.boolean(),
    banners: z.array(bannerSchema).max(10),
    featuredVehicleIds: z.array(objectIdSchema).max(12),
    testimonials: z.array(testimonialSchema).max(20),
    aboutContent: z.object({
      heading: z.string().max(200),
      body: z.string().max(4000),
      establishedYear: z.coerce.number().int().min(1900).max(2100),
      highlights: z.array(z.string().max(200)).max(10),
      images: z.array(imageAssetSchema).max(10).optional(),
    }),
    approvedClaims: z
      .object({
        vehicleInspection: z.boolean(),
        rcVerification: z.boolean(),
        insuranceVerification: z.boolean(),
        pucVerification: z.boolean(),
        rtoTransferSupport: z.boolean(),
        newVehicleWarranty: z.boolean(),
        authorisedDealerStatus: z.boolean(),
        customerTestimonials: z.boolean(),
      })
      .partial(),
    phone: tenOrPrefixedPhoneSchema,
    secondaryPhone: tenOrPrefixedPhoneSchema.or(z.literal('')),
    whatsapp: tenOrPrefixedPhoneSchema.or(z.literal('')),
    email: z.string().trim().email().or(z.literal('')),
    address: z.string().trim().max(400),
    hours: z.string().trim().max(200),
    openingTime: z.string().trim().max(40),
    closingTime: z.string().trim().max(40),
    weeklyOffDays: z.string().trim().max(100),
    mapLink: safeHttpUrlSchema,
    mapEmbedUrl: safeHttpUrlSchema,
    whatsappEnabled: z.boolean(),
    floatingWhatsappEnabled: z.boolean(),
    callbackEnabled: z.boolean(),
    responseTimeMessage: z.string().trim().max(200),
    showContactPageMap: z.boolean(),
    showContactPageHours: z.boolean(),
    socialLinks: z.object({
      instagram: safeHttpUrlSchema.default(''),
      facebook: safeHttpUrlSchema.default(''),
      youtube: safeHttpUrlSchema.default(''),
    }),
    seoDefaults: z.object({
      title: z.string().max(160),
      description: z.string().max(320),
      keywords: z.array(z.string().max(60)).max(25),
      ogImage: imageAssetSchema,
      canonicalDomain: safeHttpUrlSchema.optional(),
    }),
    notificationPrefs: z.object({
      emailOnEnquiry: z.boolean(),
      soundEnabled: z.boolean(),
    }),
    securityPrefs: z.object({
      maxLoginAttempts: z.coerce.number().int().min(3).max(15),
      lockMinutes: z.coerce.number().int().min(5).max(60),
    }),
  })
  .partial();

const updateMaintenanceSchema = z.object({
  enabled: z.boolean().optional(),
  message: z.string().trim().min(5, 'Maintenance message must be at least 5 characters').max(400).optional(),
});

module.exports = {
  updateSettingsSchema,
  updateMaintenanceSchema,
};
