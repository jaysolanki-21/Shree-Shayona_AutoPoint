const WebsiteSettings = require('../models/WebsiteSettings');
const { isImageKitConfigured } = require('../config/imagekit');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { checkUserPermission } = require('../middleware/rbac');
const { logAudit } = require('./auditService');
const cache = require('../utils/cache');

const SETTINGS_CACHE_KEY = 'public:settings';

const CMS_FIELDS = [
  'shopName',
  'heroTitle',
  'heroDescription',
  'heroCtaLabel',
  'heroCtaLink',
  'logo',
  'logoDisplayMode',
  'theme',
  'sectionVisibility',
  'heroImage',
  'heroMobileImage',
  'heroFocalPoint',
  'heroIsActive',
  'banners',
  'featuredVehicleIds',
  'testimonials',
  'aboutContent',
  'approvedClaims',
  'phone',
  'secondaryPhone',
  'whatsapp',
  'email',
  'address',
  'hours',
  'openingTime',
  'closingTime',
  'weeklyOffDays',
  'mapLink',
  'mapEmbedUrl',
  'whatsappEnabled',
  'floatingWhatsappEnabled',
  'callbackEnabled',
  'responseTimeMessage',
  'showContactPageMap',
  'showContactPageHours',
  'socialLinks',
  'seoDefaults',
];

const pickFields = (obj, keys) => {
  const result = {};
  for (const key of keys) {
    if (obj && obj[key] !== undefined) {
      result[key] = obj[key];
    }
  }
  return result;
};

const getOrCreateSettings = async () => {
  let settings = await WebsiteSettings.findOne({ singletonKey: 'main' }).lean();
  if (!settings) {
    settings = (await WebsiteSettings.create({ singletonKey: 'main' })).toObject();
  }
  return settings;
};

const getPublicSettings = async () => {
  return cache.cachedFetch(SETTINGS_CACHE_KEY, env.publicCacheTtlMs, async () => {
    const settings = await getOrCreateSettings();
    const {
      updatedBy,
      __v,
      singletonKey,
      cmsDraft,
      cmsPreviousVersion,
      notificationPrefs,
      securityPrefs,
      ...publicFields
    } = settings;

    const now = new Date();
    return {
      ...publicFields,
      banners: (publicFields.banners || [])
        .filter((b) => {
          if (!b.isActive) return false;
          if (b.startDate && new Date(b.startDate) > now) return false;
          if (b.endDate && new Date(b.endDate) < now) return false;
          return true;
        })
        .sort((a, b) => a.order - b.order),
      testimonials: (publicFields.testimonials || [])
        .filter((t) => t.consentGiven && t.isApproved)
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
    };
  });
};

const getAdminSettings = async () => {
  const settings = await getOrCreateSettings();
  return {
    ...settings,
    imagekitConfigured: isImageKitConfigured(),
  };
};

const applyNestedMerge = (existing, payload) => {
  const next = { ...payload };
  if (next.sectionVisibility) {
    next.sectionVisibility = {
      ...(existing.sectionVisibility?.toObject ? existing.sectionVisibility.toObject() : existing.sectionVisibility || {}),
      ...next.sectionVisibility,
    };
    if (next.sectionVisibility.heroSection !== undefined && next.heroIsActive === undefined) {
      next.heroIsActive = next.sectionVisibility.heroSection;
    }
  } else if (next.heroIsActive !== undefined) {
    next.sectionVisibility = {
      ...(existing.sectionVisibility?.toObject ? existing.sectionVisibility.toObject() : existing.sectionVisibility || {}),
      heroSection: next.heroIsActive,
    };
  }
  if (next.maintenanceMode) {
    next.maintenanceMode = {
      ...(existing.maintenanceMode?.toObject ? existing.maintenanceMode.toObject() : existing.maintenanceMode || {}),
      ...next.maintenanceMode,
    };
  }
  if (next.aboutContent) {
    next.aboutContent = {
      ...(existing.aboutContent ? existing.aboutContent.toObject() : {}),
      ...next.aboutContent,
    };
  }
  if (next.approvedClaims) {
    next.approvedClaims = {
      ...(existing.approvedClaims ? existing.approvedClaims.toObject() : {}),
      ...next.approvedClaims,
    };
  }
  if (next.socialLinks) {
    next.socialLinks = {
      ...(existing.socialLinks ? existing.socialLinks.toObject() : {}),
      ...next.socialLinks,
    };
  }
  if (next.seoDefaults) {
    next.seoDefaults = {
      ...(existing.seoDefaults ? existing.seoDefaults.toObject() : {}),
      ...next.seoDefaults,
    };
  }
  if (next.notificationPrefs) {
    next.notificationPrefs = {
      ...(existing.notificationPrefs ? existing.notificationPrefs.toObject() : {}),
      ...next.notificationPrefs,
    };
  }
  if (next.securityPrefs) {
    next.securityPrefs = {
      ...(existing.securityPrefs ? existing.securityPrefs.toObject() : {}),
      ...next.securityPrefs,
    };
  }
  return next;
};

const assertMaintenancePermissions = (user, existing, maintenancePayload) => {
  if (!maintenancePayload || !user) return;
  const currentEnabled = Boolean(existing.maintenanceMode?.enabled);
  if (
    typeof maintenancePayload.enabled === 'boolean' &&
    maintenancePayload.enabled !== currentEnabled
  ) {
    if (maintenancePayload.enabled && !checkUserPermission(user, 'maintenance.enable')) {
      throw new ApiError(403, 'You do not have permission to enable maintenance mode');
    }
    if (!maintenancePayload.enabled && !checkUserPermission(user, 'maintenance.disable')) {
      throw new ApiError(403, 'You do not have permission to disable maintenance mode');
    }
  }
  if (
    maintenancePayload.message !== undefined &&
    maintenancePayload.message !== existing.maintenanceMode?.message &&
    !checkUserPermission(user, 'maintenance.edit_message')
  ) {
    throw new ApiError(403, 'You do not have permission to edit the maintenance message');
  }
};

const updateSettings = async (payload, actorUser, req) => {
  const actorId = typeof actorUser === 'object' ? actorUser.id || actorUser._id : actorUser;
  const existing = await WebsiteSettings.findOneAndUpdate(
    { singletonKey: 'main' },
    { $setOnInsert: { singletonKey: 'main' } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  if (payload.maintenanceMode && typeof actorUser === 'object') {
    assertMaintenancePermissions(actorUser, existing, payload.maintenanceMode);
  }

  const merged = applyNestedMerge(existing, payload);
  if (payload.maintenanceMode) {
    merged.maintenanceMode = {
      ...merged.maintenanceMode,
      updatedAt: new Date(),
      updatedBy: actorId,
    };
  }
  Object.assign(existing, merged, { updatedBy: actorId });
  await existing.save();
  cache.del(SETTINGS_CACHE_KEY);

  await logAudit({
    actor: actorId,
    action: 'SETTINGS_UPDATED',
    entity: 'WebsiteSettings',
    entityId: existing._id,
    afterSummary: Object.keys(payload),
    req,
  });

  return {
    ...existing.toObject(),
    imagekitConfigured: isImageKitConfigured(),
  };
};

const updateMaintenanceMode = async (payload, user, req) => {
  const actorId = user.id || user._id;
  const existing = await WebsiteSettings.findOneAndUpdate(
    { singletonKey: 'main' },
    { $setOnInsert: { singletonKey: 'main' } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  assertMaintenancePermissions(user, existing, payload);

  const prev = {
    enabled: Boolean(existing.maintenanceMode?.enabled),
    message: existing.maintenanceMode?.message || '',
  };

  existing.maintenanceMode = {
    enabled:
      typeof payload.enabled === 'boolean' ? payload.enabled : prev.enabled,
    message:
      payload.message !== undefined ? payload.message : prev.message,
    updatedAt: new Date(),
    updatedBy: actorId,
  };
  existing.updatedBy = actorId;
  await existing.save();
  cache.del(SETTINGS_CACHE_KEY);

  const action =
    prev.enabled !== existing.maintenanceMode.enabled
      ? existing.maintenanceMode.enabled
        ? 'MAINTENANCE_MODE_ENABLED'
        : 'MAINTENANCE_MODE_DISABLED'
      : 'MAINTENANCE_MESSAGE_UPDATED';

  await logAudit({
    actor: actorId,
    action,
    entity: 'WebsiteSettings',
    entityId: existing._id,
    beforeSummary: prev,
    afterSummary: {
      enabled: existing.maintenanceMode.enabled,
      message: existing.maintenanceMode.message,
    },
    req,
  });

  return existing.maintenanceMode;
};

// CMS Draft/Publish workflow
const getCmsState = async () => {
  const settings = await getOrCreateSettings();
  const live = pickFields(settings, CMS_FIELDS);
  return {
    live,
    draft: settings.cmsDraft || null,
    hasDraft: Boolean(settings.cmsDraft),
    cmsStatus: settings.cmsStatus || 'published',
    cmsPublishedAt: settings.cmsPublishedAt || settings.updatedAt,
    hasPreviousVersion: Boolean(settings.cmsPreviousVersion),
  };
};

const saveCmsDraft = async (payload, actorId, req) => {
  const existing = await WebsiteSettings.findOneAndUpdate(
    { singletonKey: 'main' },
    { $setOnInsert: { singletonKey: 'main' } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  const currentLive = pickFields(existing.toObject(), CMS_FIELDS);
  const baseDraft = existing.cmsDraft || currentLive;
  const incoming = pickFields(payload, CMS_FIELDS);

  const nextDraft = {
    ...baseDraft,
    ...incoming,
    ...(incoming.sectionVisibility
      ? { sectionVisibility: { ...(baseDraft.sectionVisibility || {}), ...incoming.sectionVisibility } }
      : {}),
    ...(incoming.aboutContent
      ? { aboutContent: { ...(baseDraft.aboutContent || {}), ...incoming.aboutContent } }
      : {}),
    ...(incoming.approvedClaims
      ? { approvedClaims: { ...(baseDraft.approvedClaims || {}), ...incoming.approvedClaims } }
      : {}),
    ...(incoming.socialLinks
      ? { socialLinks: { ...(baseDraft.socialLinks || {}), ...incoming.socialLinks } }
      : {}),
    ...(incoming.seoDefaults
      ? { seoDefaults: { ...(baseDraft.seoDefaults || {}), ...incoming.seoDefaults } }
      : {}),
  };

  existing.cmsDraft = nextDraft;
  existing.cmsStatus = 'draft';
  existing.updatedBy = actorId;
  await existing.save();

  await logAudit({
    actor: actorId,
    action: 'CMS_DRAFT_SAVED',
    entity: 'WebsiteSettings',
    entityId: existing._id,
    afterSummary: Object.keys(incoming),
    req,
  });

  return getCmsState();
};

const publishCms = async (payload, actorId, req) => {
  const existing = await WebsiteSettings.findOneAndUpdate(
    { singletonKey: 'main' },
    { $setOnInsert: { singletonKey: 'main' } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  const previousLive = pickFields(existing.toObject(), CMS_FIELDS);
  const toPublish = {
    ...(existing.cmsDraft || {}),
    ...pickFields(payload || {}, CMS_FIELDS),
  };

  if (Array.isArray(toPublish.testimonials)) {
    for (const t of toPublish.testimonials) {
      if (t.isApproved && !t.consentGiven) {
        throw new ApiError(400, `Testimonial for ${t.customerName} requires consent before approval`);
      }
    }
  }

  const merged = applyNestedMerge(existing, toPublish);
  existing.cmsPreviousVersion = previousLive;
  Object.assign(existing, merged);
  existing.cmsDraft = null;
  existing.cmsStatus = 'published';
  existing.cmsPublishedAt = new Date();
  existing.updatedBy = actorId;
  await existing.save();
  cache.del(SETTINGS_CACHE_KEY);

  await logAudit({
    actor: actorId,
    action: 'CMS_PUBLISHED',
    entity: 'WebsiteSettings',
    entityId: existing._id,
    afterSummary: { publishedAt: existing.cmsPublishedAt },
    req,
  });

  return getCmsState();
};

const restorePreviousCms = async (actorId, req) => {
  const existing = await WebsiteSettings.findOne({ singletonKey: 'main' });
  if (!existing || !existing.cmsPreviousVersion) {
    throw new ApiError(404, 'No previous published CMS version available to restore');
  }

  const currentLive = pickFields(existing.toObject(), CMS_FIELDS);
  const prev = pickFields(existing.cmsPreviousVersion, CMS_FIELDS);

  Object.assign(existing, prev);
  existing.cmsPreviousVersion = currentLive;
  existing.cmsDraft = null;
  existing.cmsStatus = 'published';
  existing.cmsPublishedAt = new Date();
  existing.updatedBy = actorId;
  await existing.save();
  cache.del(SETTINGS_CACHE_KEY);

  await logAudit({
    actor: actorId,
    action: 'CMS_RESTORED',
    entity: 'WebsiteSettings',
    entityId: existing._id,
    req,
  });

  return getCmsState();
};

module.exports = {
  getOrCreateSettings,
  getPublicSettings,
  getAdminSettings,
  updateSettings,
  updateMaintenanceMode,
  getCmsState,
  saveCmsDraft,
  publishCms,
  restorePreviousCms,
};
