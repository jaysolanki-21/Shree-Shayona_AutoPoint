const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const Enquiry = require('../models/Enquiry');
const Sale = require('../models/Sale');
const AuditLog = require('../models/AuditLog');
const { checkUserPermission } = require('../middleware/rbac');

const CLOSED_STATUSES = ['Converted', 'Closed', 'Closed / Lost', 'Not Interested', 'Spam'];

const getISTDayBounds = () => {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const nowIST = new Date(Date.now() + IST_OFFSET_MS);
  const startUTC = Date.UTC(
    nowIST.getUTCFullYear(),
    nowIST.getUTCMonth(),
    nowIST.getUTCDate(),
    0,
    0,
    0,
    0
  );
  const endUTC = Date.UTC(
    nowIST.getUTCFullYear(),
    nowIST.getUTCMonth(),
    nowIST.getUTCDate(),
    23,
    59,
    59,
    999
  );
  return {
    start: new Date(startUTC - IST_OFFSET_MS),
    end: new Date(endUTC - IST_OFFSET_MS),
  };
};

const buildDateMatch = (from, to) => {
  if (!from && !to) return null;
  const range = {};
  if (from) range.$gte = new Date(from);
  if (to) {
    const endDate = new Date(to);
    if (String(to).length <= 10) endDate.setUTCHours(23, 59, 59, 999);
    range.$lte = endDate;
  }
  return range;
};

const getDashboardStats = async (user, query = {}) => {
  const canReadAllEnquiries = checkUserPermission(user, 'enquiry:read');
  const canReadSales = checkUserPermission(user, 'sale:read');

  const vehicleMatch = { isDeleted: false };
  if (query.category && mongoose.Types.ObjectId.isValid(query.category)) {
    vehicleMatch.category = new mongoose.Types.ObjectId(query.category);
  }

  const enquiryMatch = { isDeleted: false, isWhatsAppClick: { $ne: true } };
  if (!canReadAllEnquiries) {
    enquiryMatch.assignedTo = user._id;
  } else if (query.assignedTo && mongoose.Types.ObjectId.isValid(query.assignedTo)) {
    enquiryMatch.assignedTo = new mongoose.Types.ObjectId(query.assignedTo);
  }
  const enquiryDateRange = buildDateMatch(query.from, query.to);
  if (enquiryDateRange) {
    enquiryMatch.createdAt = enquiryDateRange;
  }

  const saleMatch = { isDeleted: false, isReversed: { $ne: true } };
  const saleDateRange = buildDateMatch(query.from, query.to);
  if (saleDateRange) {
    saleMatch.saleDate = saleDateRange;
  }

  const now = new Date();
  const { start: todayStart, end: todayEnd } = getISTDayBounds();

  const [
    vehicleCounts,
    inventoryBreakdown,
    enquiryCounts,
    enquiryBreakdown,
    salesAgg,
    followUpDueCount,
    overdueFollowUpCount,
  ] = await Promise.all([
    Vehicle.aggregate([
      { $match: vehicleMatch },
      {
        $group: {
          _id: null,
          totalVehicles: { $sum: 1 },
          availableVehicles: { $sum: { $cond: [{ $eq: ['$status', 'available'] }, 1, 0] } },
          reservedVehicles: { $sum: { $cond: [{ $eq: ['$status', 'reserved'] }, 1, 0] } },
          soldVehicles: { $sum: { $cond: [{ $eq: ['$status', 'sold'] }, 1, 0] } },
          publishedVehicles: { $sum: { $cond: [{ $eq: ['$isPublished', true] }, 1, 0] } },
          unpublishedVehicles: { $sum: { $cond: [{ $eq: ['$isPublished', false] }, 1, 0] } },
        },
      },
    ]),
    Vehicle.aggregate([
      { $match: vehicleMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } },
    ]),
    Enquiry.aggregate([
      { $match: enquiryMatch },
      {
        $group: {
          _id: null,
          totalEnquiries: { $sum: 1 },
          newEnquiries: { $sum: { $cond: [{ $eq: ['$status', 'New'] }, 1, 0] } },
          followUpEnquiries: {
            $sum: {
              $cond: [{ $in: ['$status', ['Follow-up', 'Follow-up Required']] }, 1, 0],
            },
          },
          convertedEnquiries: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
        },
      },
    ]),
    Enquiry.aggregate([
      { $match: enquiryMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $project: { _id: 0, status: '$_id', count: 1 } },
    ]),
    canReadSales
      ? Sale.aggregate([
          { $match: saleMatch },
          {
            $group: {
              _id: null,
              salesCompleted: { $sum: 1 },
              totalRevenue: { $sum: '$finalPrice' },
              avgSellingPrice: { $avg: '$finalPrice' },
            },
          },
        ])
      : Promise.resolve([]),
    Enquiry.countDocuments({
      ...enquiryMatch,
      status: { $nin: CLOSED_STATUSES },
      followUpAt: { $gte: todayStart, $lte: todayEnd },
    }),
    Enquiry.countDocuments({
      ...enquiryMatch,
      status: { $nin: CLOSED_STATUSES },
      followUpAt: { $ne: null, $lt: now },
    }),
  ]);

  const vStats = vehicleCounts[0] || {
    totalVehicles: 0,
    availableVehicles: 0,
    reservedVehicles: 0,
    soldVehicles: 0,
    publishedVehicles: 0,
    unpublishedVehicles: 0,
  };

  const eStats = enquiryCounts[0] || {
    totalEnquiries: 0,
    newEnquiries: 0,
    followUpEnquiries: 0,
    convertedEnquiries: 0,
  };

  const sStats = salesAgg[0] || {
    salesCompleted: 0,
    totalRevenue: 0,
    avgSellingPrice: 0,
  };

  const conversionRate =
    eStats.totalEnquiries > 0
      ? Number(((eStats.convertedEnquiries / eStats.totalEnquiries) * 100).toFixed(1))
      : 0;

  return {
    ...vStats,
    ...eStats,
    conversionRate,
    followUpDueToday: followUpDueCount,
    overdueFollowUps: overdueFollowUpCount,
    ...(canReadSales
      ? {
          salesCompleted: sStats.salesCompleted,
          totalRevenue: Math.round(sStats.totalRevenue || 0),
          avgSellingPrice: Math.round(sStats.avgSellingPrice || 0),
        }
      : {}),
    inventoryStatusBreakdown: inventoryBreakdown,
    enquiryStatusBreakdown: enquiryBreakdown,
  };
};

const getInventoryDistribution = async (query = {}) => {
  const match = { isDeleted: false };
  if (query.category && mongoose.Types.ObjectId.isValid(query.category)) {
    match.category = new mongoose.Types.ObjectId(query.category);
  }

  const [byStatus, byCategory, byFuelType] = await Promise.all([
    Vehicle.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $project: { _id: 0, label: '$_id', count: 1 } },
    ]),
    Vehicle.aggregate([
      { $match: match },
      {
        $lookup: {
          from: 'categories',
          localField: 'category',
          foreignField: '_id',
          as: 'catDoc',
        },
      },
      { $unwind: { path: '$catDoc', preserveNullAndEmptyArrays: true } },
      { $group: { _id: '$catDoc.name', count: { $sum: 1 } } },
      { $project: { _id: 0, label: { $ifNull: ['$_id', 'Uncategorized'] }, count: 1 } },
      { $sort: { count: -1 } },
    ]),
    Vehicle.aggregate([
      { $match: match },
      { $group: { _id: '$fuelType', count: { $sum: 1 } } },
      { $project: { _id: 0, label: { $ifNull: ['$_id', 'Other'] }, count: 1 } },
    ]),
  ]);

  return { byStatus, byCategory, byFuelType };
};

const buildLastMonthsBuckets = (months = 6) => {
  const buckets = [];
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const nowIST = new Date(Date.now() + IST_OFFSET_MS);
  const year = nowIST.getUTCFullYear();
  const month = nowIST.getUTCMonth();

  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(year, month - i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const key = `${y}-${String(m).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en-IN', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    }).format(d);
    buckets.push({ key, label });
  }
  return buckets;
};

const getMonthlyEnquiries = async (user, query = {}) => {
  const months = Math.min(24, Math.max(1, Number(query.months) || 6));
  const buckets = buildLastMonthsBuckets(months);
  const canReadAll = checkUserPermission(user, 'enquiry:read');

  const firstKey = buckets[0].key;
  const [y, m] = firstKey.split('-').map(Number);
  const startDate = new Date(Date.UTC(y, m - 1, 1) - 5.5 * 60 * 60 * 1000);

  const match = {
    isDeleted: false,
    isWhatsAppClick: { $ne: true },
    createdAt: { $gte: startDate },
  };
  if (!canReadAll) {
    match.assignedTo = user._id;
  } else if (query.assignedTo && mongoose.Types.ObjectId.isValid(query.assignedTo)) {
    match.assignedTo = new mongoose.Types.ObjectId(query.assignedTo);
  }

  const agg = await Enquiry.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: '+05:30' },
        },
        total: { $sum: 1 },
        converted: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
      },
    },
  ]);

  const map = new Map(agg.map((item) => [item._id, item]));
  return buckets.map((b) => ({
    month: b.key,
    label: b.label,
    total: map.get(b.key)?.total || 0,
    converted: map.get(b.key)?.converted || 0,
  }));
};

const getMonthlySales = async (query = {}) => {
  const months = Math.min(24, Math.max(1, Number(query.months) || 6));
  const buckets = buildLastMonthsBuckets(months);

  const [y, m] = buckets[0].key.split('-').map(Number);
  const startDate = new Date(Date.UTC(y, m - 1, 1) - 5.5 * 60 * 60 * 1000);

  const match = {
    isDeleted: false,
    isReversed: { $ne: true },
    saleDate: { $gte: startDate },
  };

  const agg = await Sale.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m', date: '$saleDate', timezone: '+05:30' },
        },
        count: { $sum: 1 },
        revenue: { $sum: '$finalPrice' },
      },
    },
  ]);

  const map = new Map(agg.map((item) => [item._id, item]));
  return buckets.map((b) => ({
    month: b.key,
    label: b.label,
    count: map.get(b.key)?.count || 0,
    revenue: Math.round(map.get(b.key)?.revenue || 0),
  }));
};

const getRecentEnquiries = async (user, limit = 8) => {
  const canReadAll = checkUserPermission(user, 'enquiry:read');
  const filter = { isDeleted: false, isWhatsAppClick: { $ne: true } };
  if (!canReadAll) {
    filter.assignedTo = user._id;
  }

  return Enquiry.find(filter)
    .select('enquiryId type status customerName mobile vehicleSnapshot assignedTo followUpAt createdAt')
    .populate('assignedTo', 'name')
    .sort({ createdAt: -1 })
    .limit(Math.min(25, Math.max(1, Number(limit) || 8)))
    .lean();
};

const getDashboardFollowUps = async (user, limit = 10) => {
  const canReadAll = checkUserPermission(user, 'enquiry:read');
  const { end: todayEnd } = getISTDayBounds();
  const now = new Date();

  const filter = {
    isDeleted: false,
    isWhatsAppClick: { $ne: true },
    status: { $nin: CLOSED_STATUSES },
    followUpAt: { $ne: null, $lte: todayEnd },
  };
  if (!canReadAll) {
    filter.assignedTo = user._id;
  }

  const items = await Enquiry.find(filter)
    .select('enquiryId customerName mobile status vehicleSnapshot followUpAt assignedTo')
    .populate('assignedTo', 'name role')
    .sort({ followUpAt: 1 })
    .limit(Math.min(50, Math.max(1, Number(limit) || 10)))
    .lean();

  return items.map((item) => ({
    ...item,
    isOverdue: item.followUpAt && new Date(item.followUpAt).getTime() < now.getTime(),
  }));
};

const getRecentActivity = async (user) => {
  const canReadAllEnquiries = checkUserPermission(user, 'enquiry:read');
  const canReadSales = checkUserPermission(user, 'sale:read');
  const canReadAudit = checkUserPermission(user, 'audit:read');

  const enquiryFilter = { isDeleted: false, isWhatsAppClick: { $ne: true } };
  if (!canReadAllEnquiries) {
    enquiryFilter.assignedTo = user._id;
  }

  const [recentlyAddedVehicles, recentlyUpdatedVehicles, latestEnquiries, recentSales, recentAudit] =
    await Promise.all([
      Vehicle.find({ isDeleted: false })
        .select('model variant manufactureYear price status isPublished isFeatured images slug createdAt brand')
        .populate('brand', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Vehicle.find({ isDeleted: false })
        .select('model variant manufactureYear price status isPublished isFeatured slug updatedAt brand')
        .populate('brand', 'name')
        .sort({ updatedAt: -1 })
        .limit(5)
        .lean(),
      Enquiry.find(enquiryFilter)
        .select('enquiryId type status customerName mobile vehicleSnapshot followUpAt createdAt')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      canReadSales
        ? Sale.find({ isDeleted: false, isReversed: { $ne: true } })
            .select('saleId finalPrice saleDate vehicle vehicleSnapshot soldBy')
            .populate({ path: 'vehicle', select: 'model manufactureYear brand', populate: { path: 'brand', select: 'name' } })
            .sort({ saleDate: -1 })
            .limit(5)
            .lean()
        : Promise.resolve([]),
      canReadAudit
        ? AuditLog.find({})
            .select('action entity entityId actor userAt')
            .populate('actor', 'name role')
            .sort({ createdAt: -1 })
            .limit(8)
            .lean()
        : Promise.resolve([]),
    ]);

  return {
    recentlyAddedVehicles,
    recentlyUpdatedVehicles,
    latestEnquiries,
    ...(canReadSales ? { recentSales } : {}),
    ...(canReadAudit ? { recentAudit } : {}),
  };
};

const globalAdminSearch = async (user, q = '') => {
  const trimmed = String(q || '').trim();
  if (trimmed.length < 2) {
    return { vehicles: [], enquiries: [] };
  }
  const regex = new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

  const canReadVehicles = checkUserPermission(user, 'vehicle:read');
  const canReadSensitive = checkUserPermission(user, 'vehicle:read:sensitive');
  const canReadAllEnquiries = checkUserPermission(user, 'enquiry:read');
  const canReadAssignedEnquiries = checkUserPermission(user, 'enquiry:read:assigned');

  const vehicleOr = [{ model: regex }, { variant: regex }, { slug: regex }, { title: regex }];
  if (canReadSensitive) {
    vehicleOr.push({ registrationNumberFull: regex });
  }

  const enquiryFilter = {
    isDeleted: false,
    $or: [{ enquiryId: regex }, { customerName: regex }, { mobile: regex }],
  };
  if (!canReadAllEnquiries) {
    enquiryFilter.assignedTo = user._id;
  }

  const [vehicles, enquiries] = await Promise.all([
    canReadVehicles
      ? Vehicle.find({ isDeleted: false, $or: vehicleOr })
          .select('model variant manufactureYear price status isPublished slug brand')
          .populate('brand', 'name')
          .limit(6)
          .lean()
      : Promise.resolve([]),
    canReadAllEnquiries || canReadAssignedEnquiries
      ? Enquiry.find(enquiryFilter)
          .select('enquiryId type status customerName mobile createdAt')
          .limit(6)
          .lean()
      : Promise.resolve([]),
  ]);

  return { vehicles, enquiries };
};

module.exports = {
  getDashboardStats,
  getInventoryDistribution,
  getMonthlyEnquiries,
  getMonthlySales,
  getRecentEnquiries,
  getDashboardFollowUps,
  getRecentActivity,
  globalAdminSearch,
};
