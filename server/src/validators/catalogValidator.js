const { z } = require('zod');

const imageAssetSchema = z.object({
  url: z.string().url().or(z.literal('')).default(''),
  fileId: z.string().default(''),
});

const createCatalogItemSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(100).optional(),
  logo: imageAssetSchema.optional(),
  description: z.string().trim().max(500).optional().default(''),
  isPopular: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  order: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const updateCatalogItemSchema = createCatalogItemSchema.partial();

module.exports = {
  createCatalogItemSchema,
  updateCatalogItemSchema,
};
