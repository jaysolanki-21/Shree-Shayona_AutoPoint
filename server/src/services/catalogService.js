const Brand = require('../models/Brand');
const Category = require('../models/Category');
const Vehicle = require('../models/Vehicle');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { generateUniqueSlug, toSlug } = require('../utils/slugify');
const { logAudit } = require('./auditService');
const cache = require('../utils/cache');

const MODEL_MAP = {
  brand: { Model: Brand, entity: 'Brand', vehicleField: 'brand' },
  category: { Model: Category, entity: 'Category', vehicleField: 'category' },
};

const listPublicCatalog = async (type) => {
  return cache.cachedFetch(`public:catalog:${type}`, env.publicCacheTtlMs, async () => {
    const { Model } = MODEL_MAP[type];
    return Model.find({ isDeleted: false, isActive: true })
      .select('name slug logo description isPopular isFeatured order')
      .sort({ order: 1, name: 1 })
      .lean();
  });
};

const listAdminCatalog = async (type, query = {}) => {
  const { Model, vehicleField } = MODEL_MAP[type];
  const filter = { isDeleted: false };

  if (query.search && String(query.search).trim()) {
    const escaped = String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.name = new RegExp(escaped, 'i');
  }
  if (query.isActive === 'true') filter.isActive = true;
  if (query.isActive === 'false') filter.isActive = false;

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
  const skip = (page - 1) * limit;

  const [items, total, vehicleCounts] = await Promise.all([
    Model.find(filter).sort({ order: 1, name: 1 }).skip(skip).limit(limit).lean(),
    Model.countDocuments(filter),
    Vehicle.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: `$${vehicleField}`, count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(vehicleCounts.map((c) => [String(c._id), c.count]));
  const enriched = items.map((item) => ({
    ...item,
    vehicleCount: countMap.get(String(item._id)) || 0,
  }));

  return {
    items: enriched,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const createCatalogItem = async (type, payload, actorId, req) => {
  const { Model, entity } = MODEL_MAP[type];
  const slug = payload.slug ? toSlug(payload.slug) : await generateUniqueSlug(Model, payload.name);

  const duplicateName = await Model.exists({
    name: new RegExp(`^${payload.name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    isDeleted: false,
  });
  if (duplicateName) {
    throw new ApiError(409, `${entity} "${payload.name}" already exists`);
  }

  const existingSlug = await Model.exists({ slug });
  if (existingSlug) {
    throw new ApiError(409, `${entity} with slug "${slug}" already exists`);
  }

  const doc = await Model.create({
    ...payload,
    slug,
  });
  cache.del(`public:catalog:${type}`);

  await logAudit({
    actor: actorId,
    action: 'CREATE',
    entity,
    entityId: doc._id,
    afterSummary: { name: doc.name, slug: doc.slug },
    req,
  });

  return doc;
};

const updateCatalogItem = async (type, id, payload, actorId, req) => {
  const { Model, entity } = MODEL_MAP[type];
  const doc = await Model.findOne({ _id: id, isDeleted: false });
  if (!doc) {
    throw new ApiError(404, `${entity} not found`);
  }

  const before = { name: doc.name, slug: doc.slug, isActive: doc.isActive };

  if (payload.name && payload.name.trim().toLowerCase() !== doc.name.toLowerCase()) {
    const duplicateName = await Model.exists({
      _id: { $ne: doc._id },
      isDeleted: false,
      name: new RegExp(`^${payload.name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
    if (duplicateName) {
      throw new ApiError(409, `${entity} "${payload.name}" already exists`);
    }
  }

  if (payload.slug) {
    const normalized = toSlug(payload.slug);
    const conflict = await Model.exists({ slug: normalized, _id: { $ne: doc._id } });
    if (conflict) {
      throw new ApiError(409, `${entity} with slug "${normalized}" already exists`);
    }
    doc.slug = normalized;
  }

  Object.assign(doc, {
    ...(payload.name !== undefined ? { name: payload.name } : {}),
    ...(payload.logo !== undefined ? { logo: payload.logo } : {}),
    ...(payload.description !== undefined ? { description: payload.description } : {}),
    ...(payload.isPopular !== undefined ? { isPopular: payload.isPopular } : {}),
    ...(payload.isFeatured !== undefined ? { isFeatured: payload.isFeatured } : {}),
    ...(payload.order !== undefined ? { order: payload.order } : {}),
    ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
  });

  await doc.save();
  cache.del(`public:catalog:${type}`);

  await logAudit({
    actor: actorId,
    action: 'UPDATE',
    entity,
    entityId: doc._id,
    beforeSummary: before,
    afterSummary: { name: doc.name, slug: doc.slug, isActive: doc.isActive },
    req,
  });

  return doc;
};

const softDeleteCatalogItem = async (type, id, actorId, req) => {
  const { Model, entity, vehicleField } = MODEL_MAP[type];
  const doc = await Model.findOne({ _id: id, isDeleted: false });
  if (!doc) {
    throw new ApiError(404, `${entity} not found`);
  }

  const linkedVehicleCount = await Vehicle.countDocuments({
    [vehicleField]: doc._id,
    isDeleted: false,
  });
  if (linkedVehicleCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete ${entity} "${doc.name}" because ${linkedVehicleCount} vehicle(s) reference it. Reassign those vehicles or deactivate it instead.`
    );
  }

  doc.isDeleted = true;
  doc.deletedAt = new Date();
  doc.isActive = false;
  await doc.save();
  cache.del(`public:catalog:${type}`);

  await logAudit({
    actor: actorId,
    action: 'DELETE',
    entity,
    entityId: doc._id,
    beforeSummary: { name: doc.name, slug: doc.slug },
    req,
  });

  return doc;
};

module.exports = {
  listPublicCatalog,
  listAdminCatalog,
  createCatalogItem,
  updateCatalogItem,
  softDeleteCatalogItem,
};
