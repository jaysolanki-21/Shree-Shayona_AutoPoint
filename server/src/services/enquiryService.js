const crypto = require('crypto');
const mongoose = require('mongoose');
const Enquiry = require('../models/Enquiry');
const Vehicle = require('../models/Vehicle');
const User = require('../models/User');
const Counter = require('../models/Counter');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { checkUserPermission } = require('../middleware/rbac');
const { createNotification } = require('./notificationService');
const { logAudit } = require('./auditService');
const {
  formatDateIST,
  formatDateTimeIST,
  generateCsvBuffer,
  generateXlsxBuffer,
} = require('../utils/exportUtils');

const DUPLICATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const CLOSED_ENQUIRY_STATUSES = ['Closed', 'Closed / Lost', 'Not Interested', 'Converted', 'Spam'];

const generateEnquiryId = async () => {
  const year = new Date().getFullYear();
  const seq = await Counter.nextSequence(`enquiry_${year}`);
  return `SAS-${year}-${String(seq).padStart(5, '0')}`;
};

const buildHash = (ip = '') => {
  if (!ip) return '';
  return crypto
    .createHash('sha256')
    .update(`${ip}:${env.jwt.accessSecret}`)
    .digest('hex');
};

const normalizeType = (rawType) => {
  if (rawType === 'vehicle') return 'vehicle_enquiry';
  return rawType || 'vehicle_enquiry';
};

const extractAssignedId = (assignedTo) => {
  if (!assignedTo) return null;
  if (typeof assignedTo === 'object' && assignedTo._id) {
    return String(assignedTo._id);
  }
  return String(assignedTo);
};

const buildEnquiryLookup = (idOrRef) => {
  const raw = String(idOrRef || '').trim();
  if (mongoose.Types.ObjectId.isValid(raw)) {
    return { _id: raw, isDeleted: false };
  }
  return { enquiryId: raw.toUpperCase(), isDeleted: false };
};

const ensureStaffAccess = (enquiry, user) => {
  if (checkUserPermission(user, 'enquiry:read')) {
    return;
  }
  const assignedId = extractAssignedId(enquiry.assignedTo);
  const currentUserId = String(user.id || user._id || '');
  if (!assignedId || !currentUserId || assignedId !== currentUserId) {
    throw new ApiError(403, 'You can only access enquiries assigned to you');
  }
};

const buildVehicleSnapshot = (vehicleDoc) => {
  if (!vehicleDoc) return undefined;
  const brandName = vehicleDoc.brand?.name || '';
  const title = `${brandName} ${vehicleDoc.model}${
    vehicleDoc.variant ? ` ${vehicleDoc.variant}` : ''
  } (${vehicleDoc.manufactureYear})`.trim();
  const mainImg =
    (vehicleDoc.images || []).find((img) => img.isMain)?.url ||
    vehicleDoc.images?.[0]?.url ||
    '';
  return {
    title,
    brand: brandName,
    model: vehicleDoc.model,
    year: vehicleDoc.manufactureYear,
    slug: vehicleDoc.slug,
    priceAtEnquiry: typeof vehicleDoc.price === 'number' ? vehicleDoc.price : null,
    thumbnailUrl: mainImg,
  };
};

const formatPublicEnquiryResponse = (doc, isDuplicate = false) => ({
  enquiry: {
    id: doc._id,
    enquiryId: doc.enquiryId,
    type: doc.type,
    status: doc.status,
    duplicate: isDuplicate,
    vehicleSnapshot: doc.vehicleSnapshot || null,
    createdAt: doc.createdAt,
  },
  enquiryId: doc.enquiryId,
  isDuplicate,
});

const emitEnquiryEvent = (io, eventName, enquiry) => {
  if (!io) return;
  try {
    const payload = {
      id: enquiry._id,
      enquiryId: enquiry.enquiryId,
      type: enquiry.type,
      status: enquiry.status,
      customerName: enquiry.customerName,
      mobile: enquiry.mobile,
      assignedTo: enquiry.assignedTo ? String(enquiry.assignedTo) : null,
      followUpAt: enquiry.followUpAt || null,
      updatedAt: enquiry.updatedAt || new Date(),
    };
    io.to('role:super_admin').to('role:admin').emit(eventName, payload);
    if (enquiry.assignedTo) {
      io.to(`user:${String(enquiry.assignedTo)}`).emit(eventName, payload);
    }
  } catch {
    // Non-blocking socket emission
  }
};

const notifyAdminsSafe = async ({ enquiry, vehicleSnapshot, io }) => {
  try {
    const vehicleLabel = vehicleSnapshot?.title || 'Showroom Enquiry';
    const typeLabel =
      enquiry.type === 'callback'
        ? 'Callback Request'
        : enquiry.type === 'contact'
        ? 'Contact Message'
        : 'Vehicle Enquiry';

    await createNotification({
      type: 'new_enquiry',
      title: `New ${typeLabel}: ${enquiry.enquiryId}`,
      body: `${enquiry.customerName} (+91 ${enquiry.mobile}) — ${vehicleLabel}`,
      link: `/admin/enquiries/${enquiry._id}`,
      targetRoles: ['super_admin', 'admin'],
      relatedEntityType: 'Enquiry',
      relatedEntityId: String(enquiry._id),
      io,
    });

    if (io) {
      io.to('role:super_admin')
        .to('role:admin')
        .emit('enquiry:new', {
          id: enquiry._id,
          enquiryId: enquiry.enquiryId,
          type: enquiry.type,
          status: enquiry.status,
          customerName: enquiry.customerName,
          mobile: enquiry.mobile,
          preferredContact: enquiry.preferredContact,
          preferredTimeSlot: enquiry.preferredTimeSlot || '',
          vehicleSnapshot: enquiry.vehicleSnapshot || null,
          source: enquiry.source,
          isWhatsAppClick: Boolean(enquiry.isWhatsAppClick),
          createdAt: enquiry.createdAt,
        });
    }
  } catch {
    // Notification or socket failure must not fail an already-saved customer enquiry
  }
};

const submitCustomerEnquiry = async ({ type, payload, io, req }) => {
  if (payload.honeypot && String(payload.honeypot).trim().length > 0) {
    throw new ApiError(400, 'Unable to process submission');
  }

  const normalizedType = normalizeType(type || payload.type);
  const customerName = (payload.customerName || payload.name || '').trim();
  const mobile = String(payload.mobile || '').trim();

  if (!customerName || customerName.length < 2) {
    throw new ApiError(400, 'Customer name is required (min 2 characters)');
  }

  if (payload.idempotencyKey) {
    const existingByIdem = await Enquiry.findOne({
      idempotencyKey: payload.idempotencyKey,
      isDeleted: false,
    }).lean();
    if (existingByIdem) {
      return formatPublicEnquiryResponse(existingByIdem, true);
    }
  }

  let vehicleDoc = null;
  if (payload.vehicleId) {
    vehicleDoc = await Vehicle.findOne({
      _id: payload.vehicleId,
      isDeleted: false,
      isPublished: true,
      status: { $in: ['available', 'reserved'] },
    })
      .select('model variant manufactureYear slug brand status price images')
      .populate('brand', 'name')
      .lean();

    if (!vehicleDoc) {
      throw new ApiError(404, 'This vehicle is no longer available for enquiries.');
    }
  }

  // Business 10-minute duplicate protection
  const windowStart = new Date(Date.now() - DUPLICATE_WINDOW_MS);
  const dupFilter = {
    mobile,
    isDeleted: false,
    status: { $nin: ['Closed', 'Closed / Lost', 'Not Interested', 'Spam'] },
    createdAt: { $gte: windowStart },
  };
  if (normalizedType === 'vehicle_enquiry') {
    dupFilter.type = { $in: ['vehicle_enquiry', 'vehicle'] };
    dupFilter.vehicle = payload.vehicleId || null;
  } else {
    dupFilter.type = normalizedType;
  }

  const recentDuplicate = await Enquiry.findOne(dupFilter).sort({ createdAt: -1 }).lean();
  if (recentDuplicate) {
    return formatPublicEnquiryResponse(recentDuplicate, true);
  }

  const vehicleSnapshot = buildVehicleSnapshot(vehicleDoc);
  const enquiryId = await generateEnquiryId();

  let enquiry;
  try {
    enquiry = await Enquiry.create({
      enquiryId,
      type: normalizedType,
      status: 'New',
      customerName,
      mobile,
      email: payload.email || '',
      message: payload.message || '',
      preferredContact: payload.preferredContact || 'Phone',
      preferredTimeSlot: payload.preferredTimeSlot || '',
      vehicle: payload.vehicleId || null,
      vehicleSnapshot,
      source: {
        pageUrl: payload.pageUrl || '',
        pageType: payload.pageType || 'other',
        referrer: payload.referrer || '',
        campaign: payload.campaign || '',
        channel: payload.source === 'whatsapp' ? 'whatsapp' : 'website',
      },
      isWhatsAppClick: false,
      ipHash: buildHash(req?.ip || ''),
      userAgent: String(req?.get?.('user-agent') || '').slice(0, 250),
      idempotencyKey: payload.idempotencyKey || undefined,
      duplicateKey: `${mobile}:${normalizedType}:${payload.vehicleId || 'general'}`,
      history: [
        {
          action: 'ENQUIRY_CREATED',
          details: `Submitted via website (${payload.pageType || 'other'})`,
          by: null,
          at: new Date(),
        },
      ],
    });
  } catch (err) {
    if (err?.code === 11000 && payload.idempotencyKey) {
      const winner = await Enquiry.findOne({
        idempotencyKey: payload.idempotencyKey,
        isDeleted: false,
      }).lean();
      if (winner) {
        return formatPublicEnquiryResponse(winner, true);
      }
    }
    throw err;
  }

  await notifyAdminsSafe({ enquiry, vehicleSnapshot, io });

  await logAudit({
    action: 'PUBLIC_ENQUIRY_CREATED',
    entity: 'Enquiry',
    entityId: enquiry._id,
    afterSummary: {
      enquiryId: enquiry.enquiryId,
      type: enquiry.type,
      vehicle: payload.vehicleId || null,
    },
    req,
  });

  return formatPublicEnquiryResponse(enquiry, false);
};

const trackWhatsAppClick = async ({ payload, io, req }) => {
  if (payload.idempotencyKey) {
    const existing = await Enquiry.findOne({
      idempotencyKey: payload.idempotencyKey,
      isDeleted: false,
    }).lean();
    if (existing) {
      return formatPublicEnquiryResponse(existing, true);
    }
  }

  let vehicleDoc = null;
  if (payload.vehicleId) {
    vehicleDoc = await Vehicle.findOne({
      _id: payload.vehicleId,
      isDeleted: false,
      isPublished: true,
    })
      .select('model variant manufactureYear slug brand price images')
      .populate('brand', 'name')
      .lean();
  }

  const vehicleSnapshot = buildVehicleSnapshot(vehicleDoc);
  const enquiryId = await generateEnquiryId();

  const enquiry = await Enquiry.create({
    enquiryId,
    type: 'whatsapp_click',
    status: 'New',
    customerName: '',
    mobile: '',
    email: '',
    message: `WhatsApp click from ${payload.clickSource || 'other'}`,
    preferredContact: 'WhatsApp',
    vehicle: vehicleDoc?._id || null,
    vehicleSnapshot,
    source: {
      pageUrl: payload.pageUrl || '',
      pageType: payload.pageType || 'other',
      referrer: payload.referrer || '',
      campaign: payload.campaign || '',
      channel: 'whatsapp',
      clickSource: payload.clickSource || 'other',
    },
    isWhatsAppClick: true,
    ipHash: buildHash(req?.ip || ''),
    userAgent: String(req?.get?.('user-agent') || '').slice(0, 250),
    idempotencyKey: payload.idempotencyKey || undefined,
    history: [
      {
        action: 'WHATSAPP_CLICK_LOGGED',
        details: `Click source: ${payload.clickSource || 'other'}`,
        by: null,
        at: new Date(),
      },
    ],
  });

  if (io) {
    try {
      io.to('role:super_admin')
        .to('role:admin')
        .emit('enquiry:new', {
          id: enquiry._id,
          enquiryId: enquiry.enquiryId,
          type: 'whatsapp_click',
          status: enquiry.status,
          vehicleSnapshot: enquiry.vehicleSnapshot || null,
          source: enquiry.source,
          isWhatsAppClick: true,
          createdAt: enquiry.createdAt,
        });
    } catch {
      // Non-blocking
    }
  }

  return formatPublicEnquiryResponse(enquiry, false);
};

const createPublicEnquiry = async (payload, io, req) => {
  if (payload.type === 'whatsapp_click') {
    return trackWhatsAppClick({ payload, io, req });
  }
  return submitCustomerEnquiry({ type: payload.type, payload, io, req });
};

const createAdminEnquiry = async (payload, actorId, io, req) => {
  let vehicleDoc = null;
  if (payload.vehicleId) {
    vehicleDoc = await Vehicle.findOne({ _id: payload.vehicleId, isDeleted: false })
      .select('model variant manufactureYear slug brand price images')
      .populate('brand', 'name')
      .lean();
    if (!vehicleDoc) throw new ApiError(404, 'Referenced vehicle not found');
  }

  if (payload.assignedTo) {
    const assignee = await User.exists({ _id: payload.assignedTo, isDeleted: false, isActive: true });
    if (!assignee) throw new ApiError(404, 'Assigned staff member not found or inactive');
  }

  const enquiryId = await generateEnquiryId();
  const normalizedType = normalizeType(payload.type);
  const followUps = payload.followUpAt
    ? [
        {
          scheduledAt: payload.followUpAt,
          note: 'Initial scheduled follow-up',
          status: 'pending',
          assignedTo: payload.assignedTo || actorId,
          createdBy: actorId,
          createdAt: new Date(),
        },
      ]
    : [];

  const enquiry = await Enquiry.create({
    enquiryId,
    type: normalizedType,
    customerName: payload.name,
    mobile: payload.mobile,
    email: payload.email || '',
    vehicle: payload.vehicleId || null,
    vehicleSnapshot: buildVehicleSnapshot(vehicleDoc),
    message: payload.message || '',
    preferredContact: payload.preferredContact || 'Phone',
    preferredTimeSlot: payload.preferredTimeSlot || '',
    status: 'New',
    assignedTo: payload.assignedTo || null,
    assignedBy: payload.assignedTo ? actorId : null,
    assignedAt: payload.assignedTo ? new Date() : null,
    followUpAt: payload.followUpAt || null,
    followUps,
    source: {
      pageType: 'other',
      channel: payload.source || 'walk_in',
    },
    duplicateKey: `${payload.mobile}:${normalizedType}`,
    history: [
      {
        action: 'ENQUIRY_CREATED',
        details: `Created by staff/admin (${payload.source || 'walk_in'})`,
        by: actorId,
        at: new Date(),
      },
    ],
  });

  if (payload.assignedTo) {
    await createNotification({
      type: 'enquiry_assigned',
      title: `Enquiry ${enquiryId} Assigned`,
      body: `Lead for ${payload.name} (${payload.mobile}) assigned to you.`,
      link: `/admin/enquiries/${enquiry._id}`,
      recipients: [payload.assignedTo],
      relatedEntityType: 'Enquiry',
      relatedEntityId: String(enquiry._id),
      io,
    });
  }

  await logAudit({
    actor: actorId,
    action: 'CREATE',
    entity: 'Enquiry',
    entityId: enquiry._id,
    afterSummary: { enquiryId, source: payload.source || 'walk_in' },
    req,
  });

  return enquiry;
};

const getISTDayRange = () => {
  // IST is UTC+05:30 fixed (no DST)
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const nowIST = new Date(Date.now() + IST_OFFSET_MS);
  const startIST = Date.UTC(
    nowIST.getUTCFullYear(),
    nowIST.getUTCMonth(),
    nowIST.getUTCDate(),
    0,
    0,
    0,
    0
  );
  const endIST = Date.UTC(
    nowIST.getUTCFullYear(),
    nowIST.getUTCMonth(),
    nowIST.getUTCDate(),
    23,
    59,
    59,
    999
  );
  return {
    start: new Date(startIST - IST_OFFSET_MS),
    end: new Date(endIST - IST_OFFSET_MS),
  };
};

const buildEnquiryFilter = (user, query = {}) => {
  const {
    status,
    type,
    assignedTo,
    vehicle,
    source,
    from,
    to,
    followUpDue,
    search,
    includeWhatsappClicks = 'true',
  } = query;

  const filter = { isDeleted: false };

  if (!checkUserPermission(user, 'enquiry:read')) {
    filter.assignedTo = user._id;
  } else if (assignedTo === 'unassigned') {
    filter.assignedTo = null;
  } else if (assignedTo && mongoose.Types.ObjectId.isValid(assignedTo)) {
    filter.assignedTo = assignedTo;
  }

  if (status) {
    const statuses = String(status)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    filter.status = statuses.length > 1 ? { $in: statuses } : statuses[0];
  }

  if (type) {
    if (type === 'vehicle_enquiry' || type === 'vehicle') {
      filter.type = { $in: ['vehicle_enquiry', 'vehicle'] };
    } else {
      filter.type = type;
    }
  } else if (includeWhatsappClicks === 'false') {
    filter.isWhatsAppClick = { $ne: true };
  }

  if (vehicle && mongoose.Types.ObjectId.isValid(vehicle)) {
    filter.vehicle = vehicle;
  }

  if (source) {
    filter['source.channel'] = source;
  }

  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) {
      const endDate = new Date(to);
      if (String(to).length <= 10) {
        endDate.setUTCHours(23, 59, 59, 999);
      }
      filter.createdAt.$lte = endDate;
    }
  }

  if (followUpDue) {
    const now = new Date();
    const { start, end } = getISTDayRange();
    if (followUpDue === 'overdue') {
      filter.followUpAt = { $ne: null, $lt: now };
      filter.status = filter.status || { $nin: CLOSED_ENQUIRY_STATUSES };
    } else if (followUpDue === 'today') {
      filter.followUpAt = { $gte: start, $lte: end };
      filter.status = filter.status || { $nin: CLOSED_ENQUIRY_STATUSES };
    } else if (followUpDue === 'upcoming') {
      filter.followUpAt = { $gt: end };
      filter.status = filter.status || { $nin: CLOSED_ENQUIRY_STATUSES };
    } else if (followUpDue === 'scheduled') {
      filter.followUpAt = { $ne: null };
    }
  }

  if (search && String(search).trim()) {
    const escaped = String(search)
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { enquiryId: regex },
      { customerName: regex },
      { mobile: regex },
      { 'vehicleSnapshot.title': regex },
      { 'vehicleSnapshot.brand': regex },
      { 'vehicleSnapshot.model': regex },
    ];
  }

  return filter;
};

const resolveEnquirySort = (sort = 'newest') => {
  switch (sort) {
    case 'oldest':
      return { createdAt: 1 };
    case 'updated':
      return { updatedAt: -1 };
    case 'followup':
      return { followUpAt: 1, createdAt: -1 };
    case 'customer':
      return { customerName: 1, createdAt: -1 };
    case 'status':
      return { status: 1, createdAt: -1 };
    case 'newest':
    default:
      return { createdAt: -1 };
  }
};

const listEnquiries = async (user, query = {}) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const filter = buildEnquiryFilter(user, query);
  const sortSpec = resolveEnquirySort(query.sort);
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Enquiry.find(filter)
      .populate('vehicle', 'model variant manufactureYear slug price status images')
      .populate('assignedTo', 'name email role')
      .populate('assignedBy', 'name role')
      .populate('linkedSale', 'saleId finalPrice saleDate')
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .lean(),
    Enquiry.countDocuments(filter),
  ]);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getEnquiryById = async (id, user) => {
  const enquiry = await Enquiry.findOne(buildEnquiryLookup(id))
    .populate({
      path: 'vehicle',
      select: 'model variant manufactureYear slug price status images brand',
      populate: { path: 'brand', select: 'name slug' },
    })
    .populate('assignedTo', 'name email role')
    .populate('assignedBy', 'name role')
    .populate('linkedSale', 'saleId finalPrice saleDate paymentMethod')
    .populate('notes.by', 'name role')
    .populate('followUps.assignedTo', 'name role')
    .populate('followUps.createdBy', 'name role')
    .populate('followUps.completedBy', 'name role')
    .populate('history.by', 'name role');

  if (!enquiry) {
    throw new ApiError(404, 'Enquiry not found');
  }

  ensureStaffAccess(enquiry, user);
  return enquiry;
};

const getEnquiryHistory = async (id, user) => {
  const enquiry = await Enquiry.findOne(buildEnquiryLookup(id))
    .select('enquiryId assignedTo history')
    .populate('history.by', 'name role')
    .lean();

  if (!enquiry) {
    throw new ApiError(404, 'Enquiry not found');
  }
  ensureStaffAccess(enquiry, user);
  return {
    enquiryId: enquiry.enquiryId,
    history: [...(enquiry.history || [])].sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()
    ),
  };
};

const assignEnquiry = async (id, assignedTo, actorId, io, req) => {
  const enquiry = await Enquiry.findOne({ _id: id, isDeleted: false });
  if (!enquiry) {
    throw new ApiError(404, 'Enquiry not found');
  }

  let targetUser = null;
  if (assignedTo) {
    targetUser = await User.findOne({ _id: assignedTo, isDeleted: false, isActive: true }).select(
      'name email role'
    );
    if (!targetUser) {
      throw new ApiError(404, 'Target staff/admin user not found or inactive');
    }
  }

  const prevAssignee = enquiry.assignedTo;
  const actionType = !assignedTo
    ? 'UNASSIGNED'
    : prevAssignee
    ? 'REASSIGNED'
    : 'ASSIGNED';

  enquiry.assignedTo = assignedTo || null;
  enquiry.assignedBy = assignedTo ? actorId : null;
  enquiry.assignedAt = assignedTo ? new Date() : null;
  enquiry.history.push({
    action: actionType,
    details: targetUser ? `Assigned to ${targetUser.name}` : 'Unassigned',
    by: actorId,
    at: new Date(),
  });
  await enquiry.save();

  if (assignedTo) {
    await createNotification({
      type: 'enquiry_assigned',
      title: `Enquiry ${enquiry.enquiryId} Assigned`,
      body: `${enquiry.customerName || 'Lead'} (${enquiry.mobile || 'N/A'}) has been assigned to you.`,
      link: `/admin/enquiries/${enquiry._id}`,
      recipients: [assignedTo],
      relatedEntityType: 'Enquiry',
      relatedEntityId: String(enquiry._id),
      io,
    });
  }

  emitEnquiryEvent(io, 'enquiry:assigned', enquiry);
  emitEnquiryEvent(io, 'enquiry:updated', enquiry);

  await logAudit({
    actor: actorId,
    action: actionType,
    entity: 'Enquiry',
    entityId: enquiry._id,
    beforeSummary: { assignedTo: prevAssignee },
    afterSummary: { assignedTo },
    req,
  });

  return enquiry;
};

const updateEnquiryStatus = async (id, { status, note }, user, req, io = null) => {
  const enquiry = await Enquiry.findOne({ _id: id, isDeleted: false });
  if (!enquiry) {
    throw new ApiError(404, 'Enquiry not found');
  }

  ensureStaffAccess(enquiry, user);

  const previousStatus = enquiry.status;
  if (previousStatus === status) {
    return enquiry;
  }

  // Enforce sale link requirement for Converted
  if (status === 'Converted' && !enquiry.linkedSale) {
    throw new ApiError(
      400,
      'Enquiry can only be marked Converted through the Vehicle Sale workflow.'
    );
  }

  // Reopening a closed/converted/spam enquiry requires enquiry:reopen permission
  if (
    CLOSED_ENQUIRY_STATUSES.includes(previousStatus) &&
    !CLOSED_ENQUIRY_STATUSES.includes(status) &&
    !checkUserPermission(user, 'enquiry:reopen')
  ) {
    throw new ApiError(403, 'You do not have permission to reopen closed enquiries');
  }

  enquiry.status = status;
  enquiry.history.push({
    action: 'STATUS_CHANGE',
    details: `${previousStatus} -> ${status}`,
    by: user._id,
    at: new Date(),
  });

  if (note) {
    enquiry.notes.push({ text: note, by: user._id, at: new Date() });
  }

  await enquiry.save();

  emitEnquiryEvent(io, 'enquiry:updated', enquiry);

  await logAudit({
    actor: user._id,
    action: 'STATUS_CHANGE',
    entity: 'Enquiry',
    entityId: enquiry._id,
    beforeSummary: { status: previousStatus },
    afterSummary: { status },
    req,
  });

  return enquiry;
};

const addEnquiryNote = async (id, text, user, req, io = null) => {
  const enquiry = await Enquiry.findOne({ _id: id, isDeleted: false });
  if (!enquiry) {
    throw new ApiError(404, 'Enquiry not found');
  }

  ensureStaffAccess(enquiry, user);

  enquiry.notes.push({ text, by: user._id, at: new Date() });
  enquiry.history.push({
    action: 'NOTE_ADDED',
    details: text.slice(0, 120),
    by: user._id,
    at: new Date(),
  });

  await enquiry.save();
  emitEnquiryEvent(io, 'enquiry:updated', enquiry);

  await logAudit({
    actor: user._id,
    action: 'NOTE_ADDED',
    entity: 'Enquiry',
    entityId: enquiry._id,
    req,
  });

  return enquiry;
};

const updateEnquiryFollowUp = async (id, followUpAt, note = '', user, req, io = null) => {
  const enquiry = await Enquiry.findOne({ _id: id, isDeleted: false });
  if (!enquiry) {
    throw new ApiError(404, 'Enquiry not found');
  }

  ensureStaffAccess(enquiry, user);

  // Mark existing pending follow-ups as rescheduled when changing
  (enquiry.followUps || []).forEach((f) => {
    if (f.status === 'pending') {
      f.status = 'rescheduled';
      f.rescheduledTo = followUpAt || null;
    }
  });

  if (followUpAt) {
    enquiry.followUps.push({
      scheduledAt: followUpAt,
      note: note || '',
      status: 'pending',
      assignedTo: enquiry.assignedTo || user._id,
      createdBy: user._id,
      createdAt: new Date(),
    });
  }

  const hadPrevious = Boolean(enquiry.followUpAt);
  enquiry.followUpAt = followUpAt;
  enquiry.history.push({
    action: followUpAt ? (hadPrevious ? 'FOLLOWUP_RESCHEDULED' : 'FOLLOWUP_SCHEDULED') : 'FOLLOWUP_CLEARED',
    details: followUpAt
      ? `Scheduled for ${formatDateTimeIST(followUpAt)}${note ? ` — ${note}` : ''}`
      : 'Follow-up cleared',
    by: user._id,
    at: new Date(),
  });

  await enquiry.save();
  emitEnquiryEvent(io, 'enquiry:updated', enquiry);

  await logAudit({
    actor: user._id,
    action: 'FOLLOWUP_UPDATED',
    entity: 'Enquiry',
    entityId: enquiry._id,
    afterSummary: { followUpAt, note },
    req,
  });

  return enquiry;
};

const scheduleFollowUp = async (id, { scheduledAt, note, assignedTo }, user, io, req) => {
  const enquiry = await Enquiry.findOne({ _id: id, isDeleted: false });
  if (!enquiry) {
    throw new ApiError(404, 'Enquiry not found');
  }
  ensureStaffAccess(enquiry, user);

  let targetAssignee = enquiry.assignedTo || user._id;
  if (assignedTo && String(assignedTo) !== String(targetAssignee)) {
    if (!checkUserPermission(user, 'enquiry:assign')) {
      throw new ApiError(403, 'You do not have permission to assign follow-ups to other staff');
    }
    const targetUser = await User.exists({ _id: assignedTo, isDeleted: false, isActive: true });
    if (!targetUser) throw new ApiError(404, 'Assigned staff member not found or inactive');
    targetAssignee = assignedTo;
  }

  let wasRescheduled = false;
  (enquiry.followUps || []).forEach((f) => {
    if (f.status === 'pending') {
      f.status = 'rescheduled';
      f.rescheduledTo = scheduledAt;
      wasRescheduled = true;
    }
  });

  enquiry.followUps.push({
    scheduledAt,
    note: note || '',
    status: 'pending',
    assignedTo: targetAssignee,
    createdBy: user._id,
    createdAt: new Date(),
  });
  enquiry.followUpAt = scheduledAt;

  enquiry.history.push({
    action: wasRescheduled ? 'FOLLOWUP_RESCHEDULED' : 'FOLLOWUP_SCHEDULED',
    details: `Scheduled for ${formatDateTimeIST(scheduledAt)}${note ? ` (${note})` : ''}`,
    by: user._id,
    at: new Date(),
  });

  await enquiry.save();
  emitEnquiryEvent(io, 'enquiry:updated', enquiry);

  await logAudit({
    actor: user._id,
    action: wasRescheduled ? 'FOLLOWUP_RESCHEDULED' : 'FOLLOWUP_SCHEDULED',
    entity: 'Enquiry',
    entityId: enquiry._id,
    afterSummary: { scheduledAt, assignedTo: targetAssignee },
    req,
  });

  return enquiry;
};

const updateFollowUpEntry = async (id, followUpId, { action, scheduledAt, note }, user, io, req) => {
  const enquiry = await Enquiry.findOne({ _id: id, isDeleted: false });
  if (!enquiry) {
    throw new ApiError(404, 'Enquiry not found');
  }
  ensureStaffAccess(enquiry, user);

  const entry = enquiry.followUps.id(followUpId);
  if (!entry) {
    throw new ApiError(404, 'Follow-up entry not found');
  }

  if (action === 'complete') {
    entry.status = 'completed';
    entry.completedAt = new Date();
    entry.completedBy = user._id;
    entry.completionNote = note || '';

    const nextPending = enquiry.followUps
      .filter((f) => String(f._id) !== String(followUpId) && f.status === 'pending')
      .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))[0];
    enquiry.followUpAt = nextPending ? nextPending.scheduledAt : null;

    enquiry.history.push({
      action: 'FOLLOWUP_COMPLETED',
      details: `Completed follow-up${note ? `: ${note}` : ''}`,
      by: user._id,
      at: new Date(),
    });
  } else if (action === 'miss') {
    entry.status = 'missed';
    entry.completionNote = note || entry.completionNote || '';
    enquiry.history.push({
      action: 'FOLLOWUP_MISSED',
      details: `Marked missed${note ? `: ${note}` : ''}`,
      by: user._id,
      at: new Date(),
    });
  } else if (action === 'reschedule') {
    if (!scheduledAt) {
      throw new ApiError(400, 'New scheduledAt date is required to reschedule');
    }
    entry.status = 'rescheduled';
    entry.rescheduledTo = scheduledAt;
    enquiry.followUps.push({
      scheduledAt,
      note: note || entry.note || '',
      status: 'pending',
      assignedTo: entry.assignedTo || enquiry.assignedTo || user._id,
      createdBy: user._id,
      createdAt: new Date(),
    });
    enquiry.followUpAt = scheduledAt;
    enquiry.history.push({
      action: 'FOLLOWUP_RESCHEDULED',
      details: `Rescheduled to ${formatDateTimeIST(scheduledAt)}${note ? ` (${note})` : ''}`,
      by: user._id,
      at: new Date(),
    });
  }

  await enquiry.save();
  emitEnquiryEvent(io, 'enquiry:updated', enquiry);

  await logAudit({
    actor: user._id,
    action: `FOLLOWUP_${action.toUpperCase()}`,
    entity: 'Enquiry',
    entityId: enquiry._id,
    afterSummary: { followUpId, action, scheduledAt: scheduledAt || null },
    req,
  });

  return enquiry;
};

const exportEnquiries = async (user, query = {}, format = 'csv') => {
  const filter = buildEnquiryFilter(user, { ...query, includeWhatsappClicks: query.includeWhatsappClicks || 'false' });
  const sortSpec = resolveEnquirySort(query.sort);

  const MAX_EXPORT_ROWS = 5000;
  const items = await Enquiry.find(filter)
    .select(
      'enquiryId customerName mobile email type source status preferredContact preferredTimeSlot vehicleSnapshot assignedTo followUpAt createdAt updatedAt'
    )
    .populate('assignedTo', 'name')
    .sort(sortSpec)
    .limit(MAX_EXPORT_ROWS)
    .lean();

  const columns = [
    { key: 'enquiryId', label: 'Enquiry ID', width: 18 },
    { key: 'customerName', label: 'Customer Name', width: 22 },
    { key: 'mobile', label: 'Mobile (+91)', width: 15 },
    { key: 'email', label: 'Email', width: 24 },
    { key: 'type', label: 'Enquiry Type', width: 16 },
    { key: 'channel', label: 'Source', width: 14, value: (r) => r.source?.channel || 'website' },
    { key: 'vehicle', label: 'Vehicle', width: 28, value: (r) => r.vehicleSnapshot?.title || 'General' },
    { key: 'status', label: 'Status', width: 18 },
    { key: 'assignedTo', label: 'Assigned Staff', width: 20, value: (r) => r.assignedTo?.name || 'Unassigned' },
    { key: 'preferredContact', label: 'Preferred Contact', width: 16 },
    { key: 'followUpAt', label: 'Next Follow-up (IST)', width: 20, value: (r) => formatDateTimeIST(r.followUpAt) },
    { key: 'createdAt', label: 'Created Date (IST)', width: 16, value: (r) => formatDateIST(r.createdAt) },
  ];

  const filterParts = [];
  if (query.status) filterParts.push(`Status: ${query.status}`);
  if (query.type) filterParts.push(`Type: ${query.type}`);
  if (query.from || query.to) filterParts.push(`Date: ${query.from || '...'} to ${query.to || '...'}`);
  if (query.search) filterParts.push(`Search: ${query.search}`);
  const filterSummary = filterParts.join(' | ') || 'All permitted enquiries';

  if (format === 'xlsx') {
    const buffer = await generateXlsxBuffer({
      title: 'SHREE SHAYONA AUTO POINT — Enquiry CRM Export',
      sheetName: 'Enquiries',
      columns,
      rows: items,
      filterSummary,
    });
    return {
      buffer,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `ssap-enquiries-${new Date().toISOString().slice(0, 10)}.xlsx`,
    };
  }

  const buffer = generateCsvBuffer({
    title: 'SHREE SHAYONA AUTO POINT — Enquiry CRM Export',
    columns,
    rows: items,
    filterSummary,
  });
  return {
    buffer,
    contentType: 'text/csv; charset=utf-8',
    filename: `ssap-enquiries-${new Date().toISOString().slice(0, 10)}.csv`,
  };
};

const softDeleteEnquiry = async (id, actorId, req) => {
  const enquiry = await Enquiry.findOne({ _id: id, isDeleted: false });
  if (!enquiry) {
    throw new ApiError(404, 'Enquiry not found');
  }

  enquiry.isDeleted = true;
  enquiry.deletedAt = new Date();
  await enquiry.save();

  await logAudit({
    actor: actorId,
    action: 'DELETE',
    entity: 'Enquiry',
    entityId: enquiry._id,
    beforeSummary: { enquiryId: enquiry.enquiryId },
    req,
  });

  return enquiry;
};

module.exports = {
  submitCustomerEnquiry,
  trackWhatsAppClick,
  createPublicEnquiry,
  createAdminEnquiry,
  listEnquiries,
  getEnquiryById,
  getEnquiryHistory,
  assignEnquiry,
  updateEnquiryStatus,
  addEnquiryNote,
  updateEnquiryFollowUp,
  scheduleFollowUp,
  updateFollowUpEntry,
  exportEnquiries,
  softDeleteEnquiry,
};
