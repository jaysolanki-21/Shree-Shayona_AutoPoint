const { z } = require('zod');
const { objectIdSchema } = require('./commonValidator');

const conditionLevel = z.enum(['Excellent', 'Good', 'Fair']);

const vehicleImageSchema = z.object({
  url: z.string().trim().url('Image URL must be valid'),
  fileId: z.string().nullish().transform((v) => v ?? ''),
  order: z.coerce.number().int().min(0).nullish().transform((v) => v ?? 0),
  isMain: z.boolean().nullish().transform((v) => Boolean(v)),
});

const privateDocSchema = z.object({
  label: z.string().max(80).default(''),
  url: z.string().url().or(z.literal('')).default(''),
  fileId: z.string().default(''),
});

const baseVehicleObject = z.object({
  title: z.string().trim().max(160).optional().default(''),
  brand: objectIdSchema,
  model: z.string().trim().min(1).max(120),
  variant: z.string().trim().max(120).optional().default(''),
  category: objectIdSchema,
  slug: z.string().trim().min(2).max(160).optional(),
  manufactureYear: z.coerce.number().int().min(1990).max(new Date().getFullYear() + 1),
  registrationYear: z.coerce.number().int().min(1990).max(new Date().getFullYear() + 1),
  purchasePrice: z.coerce.number().min(0).nullable().optional(),
  price: z.coerce.number().min(1000),
  isNegotiable: z.boolean().optional().default(true),
  discountNote: z.string().trim().max(200).optional().default(''),
  engineCC: z.coerce.number().min(0).max(2500),
  engineType: z.string().trim().max(100).optional().default(''),
  kmDriven: z.coerce.number().min(0),
  fuelType: z.enum(['Petrol', 'Electric', 'CNG', 'Hybrid']).default('Petrol'),
  transmission: z.enum(['Manual', 'Automatic', 'Semi-Automatic']).default('Manual'),
  colour: z.string().trim().min(2).max(60),
  ownership: z.enum(['1', '2', '3', '4', '5+']).default('1'),
  mileage: z.coerce.number().min(0).nullable().optional(),
  condition: z
    .object({
      overall: conditionLevel.default('Good'),
      mechanical: conditionLevel.default('Good'),
      exterior: conditionLevel.default('Good'),
      engine: conditionLevel.default('Good'),
      tyres: conditionLevel.default('Good'),
      battery: conditionLevel.default('Good'),
      serviceHistoryAvailable: z.boolean().optional().default(false),
      conditionDescription: z.string().max(1000).optional().default(''),
      inspectionNotes: z.string().max(2000).optional().default(''),
    })
    .optional(),
  description: z.string().max(4000).optional().default(''),
  highlights: z.array(z.string().max(200)).max(20).optional().default([]),
  documents: z
    .object({
      insuranceStatus: z.enum(['Valid', 'Expired', 'Not Available']).optional().default('Valid'),
      insuranceValidUntil: z.coerce.date().nullable().optional(),
      pucStatus: z.enum(['Valid', 'Expired', 'Not Available']).optional().default('Valid'),
      pucValidUntil: z.coerce.date().nullable().optional(),
      registrationState: z.string().max(10).optional().default('GJ'),
      rtoCode: z.string().max(10).optional().default('GJ05'),
      registrationNumberMasked: z.string().max(30).optional(),
      documentsVerified: z.boolean().optional().default(false),
      privateDocumentUrls: z.array(privateDocSchema).max(10).optional(),
    })
    .optional(),
  registrationNumberFull: z.string().max(30).optional().default(''),
  images: z.array(vehicleImageSchema).max(20).optional().default([]),
  location: z.string().max(120).optional().default('Katargam, Surat'),
  status: z.enum(['available', 'reserved', 'sold']).optional().default('available'),
  isFeatured: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
  seoTitle: z.string().trim().max(160).optional().default(''),
  seoDescription: z.string().trim().max(320).optional().default(''),
});

const createVehicleSchema = baseVehicleObject.superRefine((data, ctx) => {
  if (
    data.purchasePrice !== undefined &&
    data.purchasePrice !== null &&
    data.price < data.purchasePrice
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['price'],
      message: 'Selling price must be greater than or equal to purchase price',
    });
  }
});

const updateVehicleSchema = baseVehicleObject.partial().superRefine((data, ctx) => {
  if (
    data.purchasePrice !== undefined &&
    data.purchasePrice !== null &&
    data.price !== undefined &&
    data.price < data.purchasePrice
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['price'],
      message: 'Selling price must be greater than or equal to purchase price',
    });
  }
});

const updateVehicleStatusSchema = z.object({
  status: z.enum(['available', 'reserved', 'sold']),
});

const updateVehiclePublicationSchema = z.object({
  isPublished: z.boolean(),
});

const bulkVehicleActionSchema = z.object({
  ids: z.array(objectIdSchema).min(1, 'Select at least one vehicle').max(50),
  action: z.enum([
    'publish',
    'unpublish',
    'mark_available',
    'mark_reserved',
    'feature',
    'unfeature',
  ]),
});

const checkSlugSchema = z.object({
  slug: z.string().trim().min(2).max(160),
  excludeId: objectIdSchema.optional(),
});

const splitCsv = (val) => {
  if (!val || typeof val !== 'string') return [];
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

const publicVehicleQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
    search: z.string().max(100).optional(),
    brand: z.string().max(300).optional(),
    category: z.string().max(300).optional(),
    model: z.string().max(200).optional(),
    fuel: z.string().max(100).optional(),
    fuelType: z.string().max(100).optional(),
    ownership: z.string().max(60).optional(),
    location: z.string().max(200).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    minYear: z.coerce.number().int().min(1990).optional(),
    maxYear: z.coerce.number().int().max(2100).optional(),
    minKm: z.coerce.number().min(0).optional(),
    maxKm: z.coerce.number().min(0).optional(),
    minCC: z.coerce.number().min(0).optional(),
    maxCC: z.coerce.number().min(0).optional(),
    isFeatured: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    sort: z
      .enum(['newest', 'oldest', 'price_asc', 'price_desc', 'km_asc', 'km_desc', 'year_desc'])
      .default('newest'),
  })
  .superRefine((data, ctx) => {
    if (data.minPrice !== undefined && data.maxPrice !== undefined && data.minPrice > data.maxPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'Minimum price cannot exceed maximum price',
      });
    }
    if (data.minYear !== undefined && data.maxYear !== undefined && data.minYear > data.maxYear) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minYear'],
        message: 'Minimum year cannot exceed maximum year',
      });
    }
    if (data.minKm !== undefined && data.maxKm !== undefined && data.minKm > data.maxKm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minKm'],
        message: 'Minimum kilometres cannot exceed maximum kilometres',
      });
    }
    if (data.minCC !== undefined && data.maxCC !== undefined && data.minCC > data.maxCC) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minCC'],
        message: 'Minimum engine CC cannot exceed maximum engine CC',
      });
    }

    const allowedFuels = new Set(['Petrol', 'Electric', 'CNG', 'Hybrid']);
    const fuels = splitCsv(data.fuel || data.fuelType);
    for (const f of fuels) {
      if (!allowedFuels.has(f)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fuel'],
          message: `Unsupported fuel type: ${f}`,
        });
      }
    }

    const allowedOwnerships = new Set(['1', '2', '3', '4', '5+', '4+']);
    const ownerships = splitCsv(data.ownership);
    for (const o of ownerships) {
      if (!allowedOwnerships.has(o)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['ownership'],
          message: `Unsupported ownership filter: ${o}`,
        });
      }
    }
  });

const batchVehicleQuerySchema = z.object({
  ids: z
    .string()
    .min(1, 'ids query parameter is required')
    .transform((v) =>
      v
        .split(',')
        .map((id) => id.trim())
        .filter((id) => /^[0-9a-fA-F]{24}$/.test(id))
        .slice(0, 12)
    ),
});

module.exports = {
  createVehicleSchema,
  updateVehicleSchema,
  updateVehicleStatusSchema,
  updateVehiclePublicationSchema,
  bulkVehicleActionSchema,
  checkSlugSchema,
  publicVehicleQuerySchema,
  batchVehicleQuerySchema,
};
