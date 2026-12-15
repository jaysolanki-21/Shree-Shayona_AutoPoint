const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const Brand = require('../models/Brand');
const Category = require('../models/Category');
const ApiError = require('../utils/ApiError');
const { generateUniqueSlug, toSlug } = require('../utils/slugify');
const { parseAndMaskRegistration } = require('../utils/maskRegistration');
const { logAudit } = require('./auditService');

const PUBLIC_PROJECTION =
  '-registrationNumberFull -purchasePrice -condition.inspectionNotes -documents.privateDocumentUrls -previousSlugs -createdBy -isDeleted -deletedAt -isDemo -isPublished -__v';

const SORT_MAP = {
  newest: { createdAt: -1, _id: 1 },
  oldest: { createdAt: 1, _id: 1 },
  price_asc: { price: 1, createdAt: -1, _id: 1 },
  price_desc: { price: -1, createdAt: -1, _id: 1 },
  km_asc: { kmDriven: 1, createdAt: -1, _id: 1 },
  km_desc: { kmDriven: -1, createdAt: -1, _id: 1 },
  year_desc: { manufactureYear: -1, createdAt: -1, _id: 1 },
};

const ADMIN_SORT_MAP = {
  recent_added: { createdAt: -1 },
  recent_updated: { updatedAt: -1 },
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
  year_desc: { manufactureYear: -1, createdAt: -1 },
  km_asc: { kmDriven: 1, createdAt: -1 },
};

const parseCsvList = (val) => {
  if (!val || typeof val !== 'string') return [];
  return val
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeVehicleImages = (rawImages) => {
  if (!Array.isArray(rawImages)) return [];
  const deduped = [];
  const seen = new Map();

  for (const img of rawImages) {
    if (!img || !img.url) continue;
    const url = String(img.url).trim();
    if (!url) continue;

    if (seen.has(url)) {
      const idx = seen.get(url);
      if (img.isMain) deduped[idx].isMain = true;
      if (!deduped[idx].fileId && img.fileId) deduped[idx].fileId = String(img.fileId).trim();
      continue;
    }

    seen.set(url, deduped.length);
    deduped.push({
      url,
      fileId: String(img.fileId || '').trim(),
      order: typeof img.order === 'number' && !Number.isNaN(img.order) ? img.order : deduped.length,
      isMain: Boolean(img.isMain),
    });
  }

  deduped.sort((a, b) => a.order - b.order);
  let hasMain = false;
  const normalized = deduped.map((img, idx) => {
    const isMain = img.isMain && !hasMain;
    if (isMain) hasMain = true;
    return { ...img, order: idx, isMain };
  });

  if (normalized.length > 0 && !hasMain) {
    normalized[0].isMain = true;
  }

  return normalized;
};

const resolveManySlugsOrIds = async (Model, values) => {
  if (!values || values.length === 0) return { ids: [], unmatched: false };

  const objectIds = [];
  const slugs = [];
  for (const val of values) {
    if (/^[0-9a-fA-F]{24}$/.test(val)) {
      objectIds.push(new mongoose.Types.ObjectId(val));
    } else {
      slugs.push(val.toLowerCase());
    }
  }

  const orClauses = [];
  if (objectIds.length) orClauses.push({ _id: { $in: objectIds } });
  if (slugs.length) orClauses.push({ slug: { $in: slugs } });

  const docs = await Model.find({ isDeleted: false, $or: orClauses }).select('_id').lean();
  return {
    ids: docs.map((d) => d._id),
    unmatched: docs.length === 0,
  };
};

const buildPublicFilter = (query, resolved, excludeFacet = null) => {
  const filter = {
    isDeleted: false,
    isPublished: true,
    status: { $in: ['available', 'reserved'] },
  };

  if (excludeFacet !== 'brand' && resolved.brandIds && resolved.brandIds.length > 0) {
    filter.brand = { $in: resolved.brandIds };
  }

  if (excludeFacet !== 'category' && resolved.categoryIds && resolved.categoryIds.length > 0) {
    filter.category = { $in: resolved.categoryIds };
  }

  if (excludeFacet !== 'model' && resolved.models && resolved.models.length > 0) {
    filter.model = {
      $in: resolved.models.map((m) => new RegExp(`^${escapeRegex(m)}$`, 'i')),
    };
  }

  if (excludeFacet !== 'fuel' && resolved.fuels && resolved.fuels.length > 0) {
    filter.fuelType = { $in: resolved.fuels };
  }

  if (excludeFacet !== 'ownership' && resolved.ownerships && resolved.ownerships.length > 0) {
    filter.ownership = { $in: resolved.ownerships };
  }

  if (excludeFacet !== 'location' && resolved.locations && resolved.locations.length > 0) {
    filter.location = {
      $in: resolved.locations.map((loc) => new RegExp(`^${escapeRegex(loc)}$`, 'i')),
    };
  }

  if (query.isFeatured !== undefined) {
    filter.isFeatured = query.isFeatured;
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {};
    if (query.minPrice !== undefined) filter.price.$gte = query.minPrice;
    if (query.maxPrice !== undefined) filter.price.$lte = query.maxPrice;
  }

  if (query.minYear !== undefined || query.maxYear !== undefined) {
    filter.manufactureYear = {};
    if (query.minYear !== undefined) filter.manufactureYear.$gte = query.minYear;
    if (query.maxYear !== undefined) filter.manufactureYear.$lte = query.maxYear;
  }

  if (query.minKm !== undefined || query.maxKm !== undefined) {
    filter.kmDriven = {};
    if (query.minKm !== undefined) filter.kmDriven.$gte = query.minKm;
    if (query.maxKm !== undefined) filter.kmDriven.$lte = query.maxKm;
  }

  if (query.minCC !== undefined || query.maxCC !== undefined) {
    filter.engineCC = {};
    if (query.minCC !== undefined) filter.engineCC.$gte = query.minCC;
    if (query.maxCC !== undefined) filter.engineCC.$lte = query.maxCC;
  }

  if (query.search && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    const orList = [{ model: regex }, { variant: regex }, { title: regex }];
    if (resolved.searchBrandIds && resolved.searchBrandIds.length > 0) {
      orList.push({ brand: { $in: resolved.searchBrandIds } });
    }
    filter.$or = orList;
  }

  return filter;
};

const listPublicVehicles = async (query) => {
  const brandInputs = parseCsvList(query.brand);
  const categoryInputs = parseCsvList(query.category);
  const modelInputs = parseCsvList(query.model);
  const fuelInputs = parseCsvList(query.fuel || query.fuelType);
  const locationInputs = parseCsvList(query.location);
  const rawOwnershipInputs = parseCsvList(query.ownership);
  const ownershipInputs = [];
  for (const val of rawOwnershipInputs) {
    if (val === '4+') {
      ownershipInputs.push('4', '5+');
    } else {
      ownershipInputs.push(val);
    }
  }

  const [brandLookup, categoryLookup, searchBrands] = await Promise.all([
    resolveManySlugsOrIds(Brand, brandInputs),
    resolveManySlugsOrIds(Category, categoryInputs),
    query.search && query.search.trim()
      ? Brand.find({
          isDeleted: false,
          name: new RegExp(escapeRegex(query.search.trim()), 'i'),
        })
          .select('_id')
          .lean()
      : Promise.resolve([]),
  ]);

  const resolved = {
    brandIds: brandLookup.ids,
    categoryIds: categoryLookup.ids,
    models: modelInputs,
    fuels: fuelInputs,
    ownerships: Array.from(new Set(ownershipInputs)),
    locations: locationInputs,
    searchBrandIds: searchBrands.map((b) => b._id),
  };

  const hasImpossibleFilter = brandLookup.unmatched || categoryLookup.unmatched;
  const mainFilter = buildPublicFilter(query, resolved, null);
  const brandFacetFilter = buildPublicFilter(query, resolved, 'brand');
  const categoryFacetFilter = buildPublicFilter(query, resolved, 'category');
  const fuelFacetFilter = buildPublicFilter(query, resolved, 'fuel');
  const locationFacetFilter = buildPublicFilter(query, resolved, 'location');
  const modelFacetFilter = buildPublicFilter(query, resolved, 'model');

  const sort = SORT_MAP[query.sort] || SORT_MAP.newest;
  const skip = (query.page - 1) * query.limit;

  const [
    items,
    total,
    brandFacetsRaw,
    categoryFacetsRaw,
    fuelFacetsRaw,
    locationFacetsRaw,
    modelFacetsRaw,
    rangeStatsRaw,
  ] = await Promise.all([
    hasImpossibleFilter
      ? Promise.resolve([])
      : Vehicle.find(mainFilter)
          .select(PUBLIC_PROJECTION)
          .populate('brand', 'name slug logo')
          .populate('category', 'name slug')
          .sort(sort)
          .skip(skip)
          .limit(query.limit)
          .lean(),
    hasImpossibleFilter ? Promise.resolve(0) : Vehicle.countDocuments(mainFilter),
    categoryLookup.unmatched
      ? Promise.resolve([])
      : Vehicle.aggregate([
          { $match: brandFacetFilter },
          { $group: { _id: '$brand', count: { $sum: 1 } } },
          {
            $lookup: {
              from: 'brands',
              localField: '_id',
              foreignField: '_id',
              as: 'brandDoc',
            },
          },
          { $unwind: '$brandDoc' },
          { $match: { 'brandDoc.isDeleted': false, 'brandDoc.isActive': true } },
          {
            $project: {
              _id: '$brandDoc._id',
              name: '$brandDoc.name',
              slug: '$brandDoc.slug',
              order: '$brandDoc.order',
              count: 1,
            },
          },
          { $sort: { order: 1, name: 1 } },
        ]),
    brandLookup.unmatched
      ? Promise.resolve([])
      : Vehicle.aggregate([
          { $match: categoryFacetFilter },
          { $group: { _id: '$category', count: { $sum: 1 } } },
          {
            $lookup: {
              from: 'categories',
              localField: '_id',
              foreignField: '_id',
              as: 'catDoc',
            },
          },
          { $unwind: '$catDoc' },
          { $match: { 'catDoc.isDeleted': false, 'catDoc.isActive': true } },
          {
            $project: {
              _id: '$catDoc._id',
              name: '$catDoc.name',
              slug: '$catDoc.slug',
              order: '$catDoc.order',
              count: 1,
            },
          },
          { $sort: { order: 1, name: 1 } },
        ]),
    hasImpossibleFilter
      ? Promise.resolve([])
      : Vehicle.aggregate([
          { $match: fuelFacetFilter },
          { $group: { _id: '$fuelType', count: { $sum: 1 } } },
          { $project: { _id: 0, value: '$_id', count: 1 } },
          { $sort: { value: 1 } },
        ]),
    hasImpossibleFilter
      ? Promise.resolve([])
      : Vehicle.aggregate([
          { $match: locationFacetFilter },
          { $group: { _id: '$location', count: { $sum: 1 } } },
          { $match: { _id: { $ne: '' } } },
          { $project: { _id: 0, value: '$_id', count: 1 } },
          { $sort: { count: -1, value: 1 } },
        ]),
    hasImpossibleFilter
      ? Promise.resolve([])
      : Vehicle.aggregate([
          { $match: modelFacetFilter },
          { $group: { _id: '$model', count: { $sum: 1 } } },
          { $project: { _id: 0, value: '$_id', count: 1 } },
          { $sort: { value: 1 } },
        ]),
    Vehicle.aggregate([
      {
        $match: {
          isDeleted: false,
          isPublished: true,
          status: { $in: ['available', 'reserved'] },
        },
      },
      {
        $group: {
          _id: null,
          minPrice: { $min: '$price' },
          maxPrice: { $max: '$price' },
          minYear: { $min: '$manufactureYear' },
          maxYear: { $max: '$manufactureYear' },
        },
      },
    ]),
  ]);

  const totalPages = Math.ceil(total / query.limit);
  const ranges = rangeStatsRaw[0] || {
    minPrice: 0,
    maxPrice: 300000,
    minYear: 2010,
    maxYear: new Date().getFullYear(),
  };

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      totalRecords: total,
      totalPages,
    },
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
    },
    facets: {
      brands: brandFacetsRaw,
      categories: categoryFacetsRaw,
      fuelTypes: fuelFacetsRaw,
      locations: locationFacetsRaw,
      models: modelFacetsRaw,
      priceRange: { min: ranges.minPrice ?? 0, max: ranges.maxPrice ?? 300000 },
      yearRange: {
        min: ranges.minYear ?? 2010,
        max: ranges.maxYear ?? new Date().getFullYear(),
      },
    },
  };
};

const getPublicVehicleBySlug = async (slug) => {
  const normalizedSlug = String(slug || '').trim().toLowerCase();
  const vehicle = await Vehicle.findOne({
    $or: [{ slug: normalizedSlug }, { previousSlugs: normalizedSlug }],
    isDeleted: false,
    isPublished: true,
  })
    .select(PUBLIC_PROJECTION)
    .populate('brand', 'name slug logo')
    .populate('category', 'name slug')
    .lean();

  if (!vehicle || vehicle.status === 'sold') {
    throw new ApiError(
      404,
      'This vehicle is no longer available.',
      {
        reason: vehicle?.status === 'sold' ? 'sold' : 'unavailable',
        categorySlug: vehicle?.status === 'sold' ? vehicle.category?.slug || null : null,
      },
      'VEHICLE_UNAVAILABLE'
    );
  }

  return vehicle;
};

const getSimilarVehicles = async (idOrSlug) => {
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(String(idOrSlug));
  const query = isObjectId ? { _id: idOrSlug } : { slug: String(idOrSlug).toLowerCase() };

  const target = await Vehicle.findOne({
    ...query,
    isDeleted: false,
    isPublished: true,
    status: { $in: ['available', 'reserved'] },
  })
    .select('_id brand category price engineCC manufactureYear')
    .lean();

  if (!target) {
    throw new ApiError(404, 'Vehicle not found');
  }

  const basePublicMatch = {
    _id: { $ne: target._id },
    isDeleted: false,
    isPublished: true,
    status: { $in: ['available', 'reserved'] },
  };

  const candidates = await Vehicle.find(basePublicMatch)
    .select(PUBLIC_PROJECTION)
    .populate('brand', 'name slug logo')
    .populate('category', 'name slug')
    .lean();

  const minPrice = target.price * 0.8;
  const maxPrice = target.price * 1.2;
  const minCC = target.engineCC * 0.75;
  const maxCC = target.engineCC * 1.25;
  const minYear = target.manufactureYear - 2;
  const maxYear = target.manufactureYear + 2;

  const scored = candidates
    .map((candidate) => {
      let score = 0;
      const candCategoryId = candidate.category?._id
        ? String(candidate.category._id)
        : String(candidate.category);
      const candBrandId = candidate.brand?._id
        ? String(candidate.brand._id)
        : String(candidate.brand);

      if (candCategoryId === String(target.category)) score += 3;
      if (candBrandId === String(target.brand)) score += 3;
      if (candidate.price >= minPrice && candidate.price <= maxPrice) score += 2;
      if (candidate.engineCC >= minCC && candidate.engineCC <= maxCC) score += 2;
      if (candidate.manufactureYear >= minYear && candidate.manufactureYear <= maxYear) score += 1;

      return { candidate, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.candidate.status !== b.candidate.status) {
        return a.candidate.status === 'available' ? -1 : 1;
      }
      const timeDiff =
        new Date(b.candidate.createdAt).getTime() - new Date(a.candidate.createdAt).getTime();
      if (timeDiff !== 0) return timeDiff;
      return String(a.candidate._id).localeCompare(String(b.candidate._id));
    });

  if (scored.length > 0) {
    return scored.slice(0, 4).map((entry) => entry.candidate);
  }

  return Vehicle.find({
    ...basePublicMatch,
    category: target.category,
  })
    .select(PUBLIC_PROJECTION)
    .populate('brand', 'name slug logo')
    .populate('category', 'name slug')
    .sort({ status: 1, createdAt: -1, _id: 1 })
    .limit(4)
    .lean();
};

const getPublicVehiclesByIds = async (ids = []) => {
  if (!ids || ids.length === 0) return [];
  const docs = await Vehicle.find({
    _id: { $in: ids },
    isDeleted: false,
    isPublished: true,
    status: { $in: ['available', 'reserved'] },
  })
    .select(PUBLIC_PROJECTION)
    .populate('brand', 'name slug logo')
    .populate('category', 'name slug')
    .lean();

  const map = new Map(docs.map((doc) => [String(doc._id), doc]));
  return ids.map((id) => map.get(String(id))).filter(Boolean);
};

const getPublicSitemapEntries = async () => {
  return Vehicle.find({
    isDeleted: false,
    isPublished: true,
    status: 'available',
    slug: { $exists: true, $ne: '' },
  })
    .select('slug updatedAt')
    .sort({ updatedAt: -1 })
    .lean();
};

const listAdminVehicles = async (
  {
    page = 1,
    limit = 20,
    status,
    brand,
    category,
    isPublished,
    isFeatured,
    fuelType,
    minPrice,
    maxPrice,
    minYear,
    maxYear,
    search,
    sort = 'recent_added',
    includeDeleted = 'false',
  },
  includeSensitive = false
) => {
  const filter = {};
  if (includeDeleted === 'only') {
    filter.isDeleted = true;
  } else if (includeDeleted !== 'true' && includeDeleted !== true) {
    filter.isDeleted = false;
  }

  if (status) filter.status = status;
  if (brand) filter.brand = brand;
  if (category) filter.category = category;
  if (fuelType) filter.fuelType = fuelType;
  if (isPublished === 'true') filter.isPublished = true;
  if (isPublished === 'false') filter.isPublished = false;
  if (isFeatured === 'true') filter.isFeatured = true;
  if (isFeatured === 'false') filter.isFeatured = false;

  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }
  if (minYear || maxYear) {
    filter.manufactureYear = {};
    if (minYear) filter.manufactureYear.$gte = Number(minYear);
    if (maxYear) filter.manufactureYear.$lte = Number(maxYear);
  }

  if (search && String(search).trim()) {
    const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
    const matchingBrands = await Brand.find({ isDeleted: false, name: regex })
      .select('_id')
      .lean();
    const orClauses = [
      { title: regex },
      { model: regex },
      { variant: regex },
      { slug: regex },
    ];
    if (matchingBrands.length > 0) {
      orClauses.push({ brand: { $in: matchingBrands.map((b) => b._id) } });
    }
    if (includeSensitive) {
      orClauses.push({ registrationNumberFull: regex });
    }
    filter.$or = orClauses;
  }

  const skip = (Number(page) - 1) * Number(limit);
  const sortOrder = ADMIN_SORT_MAP[sort] || ADMIN_SORT_MAP.recent_added;

  let query = Vehicle.find(filter)
    .populate('brand', 'name slug')
    .populate('category', 'name slug')
    .sort(sortOrder)
    .skip(skip)
    .limit(Number(limit));

  if (includeSensitive) {
    query = query.select('+registrationNumberFull +purchasePrice');
  }

  const [items, total] = await Promise.all([query.lean(), Vehicle.countDocuments(filter)]);

  return {
    items,
    meta: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / Number(limit)),
    },
  };
};

const getAdminVehicleById = async (id, includeSensitive = false) => {
  let query = Vehicle.findOne({ _id: id, isDeleted: false })
    .populate('brand', 'name slug logo')
    .populate('category', 'name slug')
    .populate('createdBy', 'name email role');

  if (includeSensitive) {
    query = query.select(
      '+registrationNumberFull +purchasePrice +condition.inspectionNotes +documents.privateDocumentUrls +previousSlugs'
    );
  }

  const vehicle = await query.lean();
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found');
  }
  return vehicle;
};

const createVehicle = async (payload, actorId, req) => {
  const [brandDoc, categoryDoc] = await Promise.all([
    Brand.findOne({ _id: payload.brand, isDeleted: false }).lean(),
    Category.findOne({ _id: payload.category, isDeleted: false }).lean(),
  ]);

  if (!brandDoc) throw new ApiError(400, 'Selected brand does not exist');
  if (!categoryDoc) throw new ApiError(400, 'Selected category does not exist');

  let slug;
  if (payload.slug) {
    slug = toSlug(payload.slug);
    const conflict = await Vehicle.exists({
      $or: [{ slug }, { previousSlugs: slug }],
    });
    if (conflict) {
      throw new ApiError(409, `Vehicle slug "${slug}" already exists`);
    }
  } else {
    slug = await generateUniqueSlug(
      Vehicle,
      `${brandDoc.name} ${payload.model} ${payload.manufactureYear}`
    );
  }

  const masked = parseAndMaskRegistration(
    payload.registrationNumberFull,
    payload.documents?.registrationState || 'GJ',
    payload.documents?.rtoCode || 'GJ05'
  );

  const documents = {
    ...(payload.documents || {}),
    registrationState: payload.documents?.registrationState || masked.registrationState,
    rtoCode: payload.documents?.rtoCode || masked.rtoCode,
    registrationNumberMasked:
      payload.documents?.registrationNumberMasked || masked.registrationNumberMasked,
  };

  const title =
    payload.title?.trim() ||
    `${brandDoc.name} ${payload.model}${payload.variant ? ` ${payload.variant}` : ''} (${
      payload.manufactureYear
    })`;

  const vehicle = await Vehicle.create({
    ...payload,
    images: normalizeVehicleImages(payload.images),
    title,
    slug,
    documents,
    registrationNumberFull: masked.cleanedFull,
    createdBy: actorId,
  });

  await logAudit({
    actor: actorId,
    action: 'CREATE',
    entity: 'Vehicle',
    entityId: vehicle._id,
    afterSummary: {
      slug: vehicle.slug,
      model: vehicle.model,
      price: vehicle.price,
      status: vehicle.status,
      isPublished: vehicle.isPublished,
    },
    req,
  });

  return getAdminVehicleById(vehicle._id, true);
};

const updateVehicle = async (id, payload, actorId, req) => {
  const vehicle = await Vehicle.findOne({ _id: id, isDeleted: false }).select(
    '+registrationNumberFull +purchasePrice +condition.inspectionNotes +documents.privateDocumentUrls +previousSlugs'
  );
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found');
  }

  const nextPurchasePrice =
    payload.purchasePrice !== undefined ? payload.purchasePrice : vehicle.purchasePrice;
  const nextSellingPrice = payload.price !== undefined ? payload.price : vehicle.price;
  if (
    nextPurchasePrice !== null &&
    nextPurchasePrice !== undefined &&
    nextSellingPrice < nextPurchasePrice
  ) {
    throw new ApiError(400, 'Selling price must be greater than or equal to purchase price');
  }

  const before = {
    price: vehicle.price,
    status: vehicle.status,
    isPublished: vehicle.isPublished,
    isFeatured: vehicle.isFeatured,
    slug: vehicle.slug,
  };

  if (payload.brand) {
    const brandExists = await Brand.exists({ _id: payload.brand, isDeleted: false });
    if (!brandExists) throw new ApiError(400, 'Selected brand does not exist');
  }
  if (payload.category) {
    const catExists = await Category.exists({ _id: payload.category, isDeleted: false });
    if (!catExists) throw new ApiError(400, 'Selected category does not exist');
  }

  if (payload.slug) {
    const normalized = toSlug(payload.slug);
    if (normalized !== vehicle.slug) {
      const conflict = await Vehicle.exists({
        _id: { $ne: vehicle._id },
        $or: [{ slug: normalized }, { previousSlugs: normalized }],
      });
      if (conflict) {
        throw new ApiError(409, `Vehicle slug "${normalized}" already exists`);
      }
      if (vehicle.isPublished) {
        const prevList = new Set(vehicle.previousSlugs || []);
        prevList.add(vehicle.slug);
        vehicle.previousSlugs = Array.from(prevList);
      }
      payload.slug = normalized;
    }
  }

  if (payload.registrationNumberFull !== undefined) {
    const masked = parseAndMaskRegistration(
      payload.registrationNumberFull,
      payload.documents?.registrationState || vehicle.documents?.registrationState || 'GJ',
      payload.documents?.rtoCode || vehicle.documents?.rtoCode || 'GJ05'
    );
    vehicle.registrationNumberFull = masked.cleanedFull;
    payload.documents = {
      ...(vehicle.documents ? vehicle.documents.toObject() : {}),
      ...(payload.documents || {}),
      registrationState: payload.documents?.registrationState || masked.registrationState,
      rtoCode: payload.documents?.rtoCode || masked.rtoCode,
      registrationNumberMasked:
        payload.documents?.registrationNumberMasked || masked.registrationNumberMasked,
    };
  } else if (payload.documents) {
    payload.documents = {
      ...(vehicle.documents ? vehicle.documents.toObject() : {}),
      ...payload.documents,
    };
  }

  if (payload.condition) {
    payload.condition = {
      ...(vehicle.condition ? vehicle.condition.toObject() : {}),
      ...payload.condition,
    };
  }

  if (payload.images !== undefined) {
    payload.images = normalizeVehicleImages(payload.images);
  }

  Object.assign(vehicle, payload);
  await vehicle.save();

  await logAudit({
    actor: actorId,
    action: 'UPDATE',
    entity: 'Vehicle',
    entityId: vehicle._id,
    beforeSummary: before,
    afterSummary: {
      price: vehicle.price,
      status: vehicle.status,
      isPublished: vehicle.isPublished,
      isFeatured: vehicle.isFeatured,
      slug: vehicle.slug,
    },
    req,
  });

  return getAdminVehicleById(vehicle._id, true);
};

const updateVehicleStatus = async (id, status, actorId, req) => {
  const vehicle = await Vehicle.findOne({ _id: id, isDeleted: false });
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found');
  }
  const previousStatus = vehicle.status;
  vehicle.status = status;
  if (status === 'sold') {
    vehicle.isPublished = false;
  }
  await vehicle.save();

  await logAudit({
    actor: actorId,
    action: 'STATUS_CHANGE',
    entity: 'Vehicle',
    entityId: vehicle._id,
    beforeSummary: { status: previousStatus },
    afterSummary: { status, isPublished: vehicle.isPublished },
    req,
  });

  return vehicle;
};

const updateVehiclePublication = async (id, isPublished, actorId, req) => {
  const vehicle = await Vehicle.findOne({ _id: id, isDeleted: false });
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found');
  }
  if (isPublished && vehicle.status === 'sold') {
    throw new ApiError(400, 'Sold vehicles cannot be published to public inventory');
  }

  const prev = vehicle.isPublished;
  vehicle.isPublished = isPublished;
  await vehicle.save();

  await logAudit({
    actor: actorId,
    action: isPublished ? 'VEHICLE_PUBLISHED' : 'VEHICLE_UNPUBLISHED',
    entity: 'Vehicle',
    entityId: vehicle._id,
    beforeSummary: { isPublished: prev },
    afterSummary: { isPublished },
    req,
  });

  return vehicle;
};

const bulkUpdateVehicles = async ({ ids, action }, actorId, req) => {
  const results = [];
  let updatedCount = 0;

  for (const id of ids) {
    try {
      const vehicle = await Vehicle.findOne({ _id: id, isDeleted: false });
      if (!vehicle) {
        results.push({ id, success: false, message: 'Vehicle not found or deleted' });
        continue;
      }

      if (action === 'publish') {
        if (vehicle.status === 'sold') {
          results.push({ id, success: false, message: 'Sold vehicles cannot be published' });
          continue;
        }
        vehicle.isPublished = true;
      } else if (action === 'unpublish') {
        vehicle.isPublished = false;
      } else if (action === 'mark_available') {
        if (vehicle.status === 'sold') {
          results.push({ id, success: false, message: 'Sold vehicle status cannot be reverted via bulk action' });
          continue;
        }
        vehicle.status = 'available';
      } else if (action === 'mark_reserved') {
        if (vehicle.status === 'sold') {
          results.push({ id, success: false, message: 'Sold vehicle cannot be marked reserved' });
          continue;
        }
        vehicle.status = 'reserved';
      } else if (action === 'feature') {
        vehicle.isFeatured = true;
      } else if (action === 'unfeature') {
        vehicle.isFeatured = false;
      }

      await vehicle.save();
      updatedCount += 1;
      results.push({ id, success: true, message: 'Updated' });
    } catch (err) {
      results.push({ id, success: false, message: err.message || 'Update failed' });
    }
  }

  await logAudit({
    actor: actorId,
    action: 'VEHICLE_BULK_ACTION',
    entity: 'Vehicle',
    afterSummary: { action, requestedCount: ids.length, updatedCount },
    req,
  });

  return { updatedCount, results };
};

const softDeleteVehicle = async (id, actorId, req) => {
  const vehicle = await Vehicle.findOne({ _id: id, isDeleted: false });
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found');
  }

  vehicle.isDeleted = true;
  vehicle.deletedAt = new Date();
  vehicle.isPublished = false;
  await vehicle.save();

  await logAudit({
    actor: actorId,
    action: 'DELETE',
    entity: 'Vehicle',
    entityId: vehicle._id,
    beforeSummary: { slug: vehicle.slug, model: vehicle.model },
    req,
  });

  return vehicle;
};

const restoreVehicle = async (id, actorId, req) => {
  const vehicle = await Vehicle.findOne({ _id: id, isDeleted: true });
  if (!vehicle) {
    throw new ApiError(404, 'Deleted vehicle not found');
  }

  vehicle.isDeleted = false;
  vehicle.deletedAt = null;
  await vehicle.save();

  await logAudit({
    actor: actorId,
    action: 'VEHICLE_RESTORED',
    entity: 'Vehicle',
    entityId: vehicle._id,
    afterSummary: { slug: vehicle.slug, model: vehicle.model },
    req,
  });

  return vehicle;
};

const checkVehicleSlug = async ({ slug, excludeId }) => {
  const normalized = toSlug(slug);
  if (!normalized) {
    return { slug: '', available: false };
  }
  const query = {
    $or: [{ slug: normalized }, { previousSlugs: normalized }],
  };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }
  const conflict = await Vehicle.exists(query);
  return {
    slug: normalized,
    available: !conflict,
  };
};

const getPublicSeoMeta = async (rawPath = '/', origin = '') => {
  const WebsiteSettings = require('../models/WebsiteSettings');
  const settings = await WebsiteSettings.findOne({ singletonKey: 'main' })
    .select('shopName heroTitle heroDescription heroImage address phone seoDefaults')
    .lean();

  const shopName = settings?.shopName || 'SHREE SHAYONA AUTO POINT';
  const defaultTitle =
    settings?.seoDefaults?.title ||
    `${shopName} | Two-Wheelers in Katargam, Surat`;
  const defaultDesc =
    settings?.seoDefaults?.description ||
    'Explore new and second-hand motorcycles and scooters in Katargam, Surat, Gujarat since 1996.';
  const defaultImage = settings?.seoDefaults?.ogImage?.url || settings?.heroImage?.url || '';

  const normalizedPath = String(rawPath || '/').split('?')[0].replace(/\/+$/, '') || '/';
  const base = origin.replace(/\/+$/, '');

  if (normalizedPath.startsWith('/admin')) {
    return {
      title: `Admin | ${shopName}`,
      description: 'Dealership administration portal.',
      canonicalUrl: `${base}${normalizedPath}`,
      ogImage: '',
      robots: 'noindex, nofollow',
      jsonLd: null,
    };
  }

  if (normalizedPath.startsWith('/vehicles/')) {
    const slug = normalizedPath.slice('/vehicles/'.length).trim().toLowerCase();
    const vehicle = await Vehicle.findOne({
      $or: [{ slug }, { previousSlugs: slug }],
      isDeleted: false,
      isPublished: true,
    })
      .select(PUBLIC_PROJECTION)
      .populate('brand', 'name')
      .lean();

    if (!vehicle || vehicle.status === 'sold') {
      return {
        title: `Vehicle Unavailable | ${shopName}`,
        description: `This two-wheeler is no longer available. Explore other motorcycles and scooters at ${shopName}.`,
        canonicalUrl: `${base}${normalizedPath}`,
        ogImage: defaultImage,
        robots: 'noindex, follow',
        jsonLd: null,
      };
    }

    const brandName = vehicle.brand?.name || '';
    const vTitle = `${vehicle.manufactureYear} ${brandName} ${vehicle.model}${
      vehicle.variant ? ` ${vehicle.variant}` : ''
    }`.trim();
    const mainImage =
      (vehicle.images || []).find((i) => i.isMain)?.url || vehicle.images?.[0]?.url || defaultImage;
    const canonicalSlugPath = `/vehicles/${vehicle.slug}`;

    return {
      title: `${vTitle} | ₹${Number(vehicle.price).toLocaleString('en-IN')} | ${shopName}`,
      description:
        vehicle.description?.slice(0, 155) ||
        `${vTitle}, ${Number(vehicle.kmDriven).toLocaleString('en-IN')} km driven, available at ${shopName}, Katargam, Surat.`,
      canonicalUrl: `${base}${canonicalSlugPath}`,
      redirectTo: vehicle.slug !== slug ? canonicalSlugPath : undefined,
      ogImage: mainImage,
      ogType: 'product',
      robots: 'index, follow',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: vTitle,
        brand: { '@type': 'Brand', name: brandName || 'Two-Wheeler' },
        model: vehicle.model,
        description:
          vehicle.description ||
          `${vTitle} available at ${shopName}, Katargam, Surat.`,
        ...(mainImage ? { image: [mainImage] } : {}),
        offers: {
          '@type': 'Offer',
          priceCurrency: 'INR',
          price: vehicle.price,
          itemCondition: 'https://schema.org/UsedCondition',
          availability:
            vehicle.status === 'available'
              ? 'https://schema.org/InStock'
              : 'https://schema.org/LimitedAvailability',
          seller: {
            '@type': 'AutoDealer',
            name: shopName,
            address:
              settings?.address ||
              'Shop No. 2/4, Sardar Complex, Near New Police Station, Near Vrundavandham Society, Katargam, Surat, Gujarat – 395004, India.',
          },
        },
      },
    };
  }

  const staticMetaMap = {
    '/': { title: defaultTitle, description: defaultDesc, robots: 'index, follow' },
    '/vehicles': {
      title: `Explore Our Collection | ${shopName}`,
      description:
        'Browse available second-hand motorcycles and scooters in Katargam, Surat. Filter by brand, price, year, kilometres, and fuel type.',
      robots: 'index, follow',
    },
    '/about': {
      title: `About Us | ${shopName} (Since 1996)`,
      description: `Learn about ${shopName} in Katargam, Surat, serving two-wheeler buyers and sellers since 1996.`,
      robots: 'index, follow',
    },
    '/contact': {
      title: `Contact & Showroom Location | ${shopName}`,
      description: `Visit ${shopName} in Katargam, Surat. View showroom address, hours, phone, WhatsApp, or send an enquiry online.`,
      robots: 'index, follow',
    },
    '/compare': {
      title: `Compare Two-Wheelers | ${shopName}`,
      description: `Side-by-side comparison of used motorcycles and scooters at ${shopName}.`,
      robots: 'noindex, follow',
    },
  };

  const pageMeta = staticMetaMap[normalizedPath] || {
    title: defaultTitle,
    description: defaultDesc,
    robots: 'index, follow',
  };

  return {
    ...pageMeta,
    canonicalUrl: `${base}${normalizedPath === '/' ? '' : normalizedPath}` || base,
    ogImage: defaultImage,
    ogType: 'website',
    jsonLd:
      normalizedPath === '/'
        ? {
            '@context': 'https://schema.org',
            '@type': 'AutoDealer',
            name: shopName,
            url: base || undefined,
            address: {
              '@type': 'PostalAddress',
              streetAddress:
                settings?.address ||
                'Shop No. 2/4, Sardar Complex, Near New Police Station, Near Vrundavandham Society, Katargam, Surat, Gujarat – 395004, India.',
              addressLocality: 'Surat',
              addressRegion: 'GJ',
              postalCode: '395004',
              addressCountry: 'IN',
            },
            ...(settings?.phone ? { telephone: settings.phone } : {}),
          }
        : null,
  };
};

module.exports = {
  listPublicVehicles,
  getPublicVehicleBySlug,
  getSimilarVehicles,
  getPublicVehiclesByIds,
  getPublicSitemapEntries,
  getPublicSeoMeta,
  listAdminVehicles,
  getAdminVehicleById,
  createVehicle,
  updateVehicle,
  updateVehicleStatus,
  updateVehiclePublication,
  bulkUpdateVehicles,
  softDeleteVehicle,
  restoreVehicle,
  checkVehicleSlug,
};
