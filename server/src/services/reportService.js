const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const Enquiry = require('../models/Enquiry');
const Sale = require('../models/Sale');
const WebsiteSettings = require('../models/WebsiteSettings');
const ApiError = require('../utils/ApiError');
const {
  formatDateIST,
  formatDateTimeIST,
  formatINR,
  generateCsvBuffer,
  generateXlsxBuffer,
  generatePdfBuffer,
} = require('../utils/exportUtils');

const CLOSED_STATUSES = ['Converted', 'Closed', 'Closed / Lost', 'Not Interested', 'Spam'];

const buildDateRange = (from, to) => {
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

const getDealershipInfo = async () => {
  const settings = await WebsiteSettings.findOne({ singletonKey: 'main' })
    .select('shopName address phone')
    .lean();
  return {
    name: settings?.shopName || 'SHREE SHAYONA AUTO POINT',
    address: settings?.address || 'Katargam, Surat, Gujarat, India',
    phone: settings?.phone || '',
  };
};

const buildFilterSummary = (query = {}) => {
  const parts = [];
  if (query.from || query.to) parts.push(`Date: ${query.from || '...'} to ${query.to || '...'}`);
  if (query.status) parts.push(`Status: ${query.status}`);
  if (query.brand) parts.push(`Brand Filtered`);
  if (query.category) parts.push(`Category Filtered`);
  if (query.search) parts.push(`Search: ${query.search}`);
  return parts.join(' | ') || 'All records';
};

const queryVehicleReport = async ({ statusFilter = null, title, reportKey, query = {} }) => {
  const filter = { isDeleted: false };
  if (statusFilter) {
    filter.status = statusFilter;
  } else if (query.status) {
    filter.status = query.status;
  }
  if (query.brand && mongoose.Types.ObjectId.isValid(query.brand)) {
    filter.brand = query.brand;
  }
  if (query.category && mongoose.Types.ObjectId.isValid(query.category)) {
    filter.category = query.category;
  }
  const range = buildDateRange(query.from, query.to);
  if (range) filter.createdAt = range;

  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(
      String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
    filter.$or = [{ model: regex }, { variant: regex }, { slug: regex }];
  }

  const docs = await Vehicle.find(filter)
    .select('model variant manufactureYear price kmDriven fuelType ownership status isPublished createdAt brand category')
    .populate('brand', 'name')
    .populate('category', 'name')
    .sort({ createdAt: -1 })
    .limit(3000)
    .lean();

  const rows = docs.map((v) => ({
    vehicleName: `${v.brand?.name || ''} ${v.model}${v.variant ? ` ${v.variant}` : ''}`.trim(),
    category: v.category?.name || '—',
    brand: v.brand?.name || '—',
    year: v.manufactureYear,
    price: v.price,
    kmDriven: v.kmDriven,
    fuelType: v.fuelType || '—',
    ownership: v.ownership,
    status: v.status,
    published: v.isPublished ? 'Published' : 'Unpublished',
    addedOn: formatDateIST(v.createdAt),
  }));

  const totalAskingValue = docs.reduce((s, v) => s + (Number(v.price) || 0), 0);
  const avgPrice = docs.length ? Math.round(totalAskingValue / docs.length) : 0;

  return {
    reportKey,
    title,
    subtitle: 'Stock inventory snapshot with live publication and asking value metrics',
    filterSummary: buildFilterSummary(query),
    kpis: [
      { label: 'Total Vehicles', value: String(docs.length) },
      { label: 'Published', value: String(docs.filter((v) => v.isPublished).length) },
      { label: 'Avg Asking Price', value: formatINR(avgPrice, { ascii: true }), displayValue: formatINR(avgPrice) },
      { label: 'Total Asking Value', value: formatINR(totalAskingValue, { ascii: true }), displayValue: formatINR(totalAskingValue) },
    ],
    columns: [
      { key: 'vehicleName', label: 'Vehicle', width: 28 },
      { key: 'category', label: 'Category', width: 14 },
      { key: 'year', label: 'Year', width: 8, type: 'number', align: 'right' },
      { key: 'price', label: 'Asking Price', width: 16, type: 'currency', align: 'right' },
      { key: 'kmDriven', label: 'KM Driven', width: 13, type: 'number', align: 'right' },
      { key: 'ownership', label: 'Owner', width: 9, type: 'number', align: 'right' },
      { key: 'status', label: 'Status', width: 12 },
      { key: 'published', label: 'Visibility', width: 13 },
      { key: 'addedOn', label: 'Added On', width: 13 },
    ],
    rows,
  };
};

const querySoldVehiclesReport = async (query = {}) => {
  const filter = { isDeleted: false, isReversed: { $ne: true } };
  const range = buildDateRange(query.from, query.to);
  if (range) filter.saleDate = range;

  if (query.soldBy && mongoose.Types.ObjectId.isValid(query.soldBy)) {
    filter.soldBy = query.soldBy;
  }
  if (query.brand || query.category) {
    const vMatch = {};
    if (query.brand && mongoose.Types.ObjectId.isValid(query.brand)) vMatch.brand = query.brand;
    if (query.category && mongoose.Types.ObjectId.isValid(query.category)) vMatch.category = query.category;
    if (Object.keys(vMatch).length > 0) {
      filter.vehicle = { $in: await Vehicle.find(vMatch).distinct('_id') };
    }
  }
  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(
      String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
    filter.$or = [
      { saleId: regex },
      { 'vehicleSnapshot.title': regex },
      { 'buyer.name': regex },
    ];
  }

  const docs = await Sale.find(filter)
    .populate('soldBy', 'name')
    .populate('enquiry', 'enquiryId')
    .sort({ saleDate: -1 })
    .limit(3000)
    .lean();

  const rows = docs.map((s) => ({
    saleId: s.saleId,
    saleDate: formatDateIST(s.saleDate),
    vehicleTitle: s.vehicleSnapshot?.title || '—',
    askingPrice: s.vehicleSnapshot?.askingPrice ?? null,
    finalPrice: s.finalPrice,
    paymentMethod: s.paymentMethod || '—',
    buyerName: s.buyer?.name || '—',
    buyerMobile: s.buyer?.mobile || '—',
    enquiryRef: s.enquiry?.enquiryId || 'Direct',
    soldBy: s.soldBy?.name || '—',
  }));

  const totalRevenue = docs.reduce((sum, s) => sum + (Number(s.finalPrice) || 0), 0);
  const avgSellingPrice = docs.length ? Math.round(totalRevenue / docs.length) : 0;

  return {
    reportKey: 'sold-vehicles',
    title: 'Sold Vehicle Report',
    subtitle: 'Completed showroom sales with final selling price and linked CRM enquiries',
    filterSummary: buildFilterSummary(query),
    kpis: [
      { label: 'Vehicles Sold', value: String(docs.length) },
      { label: 'Total Revenue', value: formatINR(totalRevenue, { ascii: true }), displayValue: formatINR(totalRevenue) },
      { label: 'Avg Selling Price', value: formatINR(avgSellingPrice, { ascii: true }), displayValue: formatINR(avgSellingPrice) },
      { label: 'Enquiry Linked', value: String(docs.filter((s) => Boolean(s.enquiry)).length) },
    ],
    columns: [
      { key: 'saleId', label: 'Sale ID', width: 18 },
      { key: 'saleDate', label: 'Sale Date', width: 13 },
      { key: 'vehicleTitle', label: 'Vehicle', width: 28 },
      { key: 'askingPrice', label: 'Asking Price', width: 15, type: 'currency', align: 'right' },
      { key: 'finalPrice', label: 'Final Price', width: 15, type: 'currency', align: 'right' },
      { key: 'paymentMethod', label: 'Payment Mode', width: 14 },
      { key: 'buyerName', label: 'Buyer', width: 20 },
      { key: 'enquiryRef', label: 'Enquiry Ref', width: 16 },
      { key: 'soldBy', label: 'Sold By', width: 16 },
    ],
    rows,
  };
};

const queryEnquiryReport = async (query = {}) => {
  const filter = { isDeleted: false, isWhatsAppClick: { $ne: true } };
  const range = buildDateRange(query.from, query.to);
  if (range) filter.createdAt = range;
  if (query.status) filter.status = query.status;
  if (query.type) filter.type = query.type;
  if (query.assignedTo && mongoose.Types.ObjectId.isValid(query.assignedTo)) {
    filter.assignedTo = query.assignedTo;
  }
  if (query.search && String(query.search).trim()) {
    const regex = new RegExp(
      String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
    filter.$or = [{ enquiryId: regex }, { customerName: regex }, { mobile: regex }, { 'vehicleSnapshot.title': regex }];
  }

  const docs = await Enquiry.find(filter)
    .populate('assignedTo', 'name')
    .sort({ createdAt: -1 })
    .limit(3000)
    .lean();

  const rows = docs.map((e) => ({
    enquiryId: e.enquiryId,
    createdOn: formatDateIST(e.createdAt),
    customerName: e.customerName || '—',
    mobile: e.mobile || '—',
    type: e.type,
    channel: e.source?.channel || 'website',
    vehicle: e.vehicleSnapshot?.title || 'General Enquiry',
    status: e.status,
    assignedTo: e.assignedTo?.name || 'Unassigned',
    followUpAt: e.followUpAt ? formatDateIST(e.followUpAt) : '—',
  }));

  const convertedCount = docs.filter((d) => d.status === 'Converted').length;

  return {
    reportKey: 'enquiries',
    title: 'Customer Enquiry Report',
    subtitle: 'Submitted showroom leads (WhatsApp clicks excluded from lead totals)',
    filterSummary: buildFilterSummary(query),
    kpis: [
      { label: 'Total Leads', value: String(docs.length) },
      { label: 'New', value: String(docs.filter((d) => d.status === 'New').length) },
      { label: 'Converted', value: String(convertedCount) },
      {
        label: 'Conversion Rate',
        value: `${docs.length ? ((convertedCount / docs.length) * 100).toFixed(1) : '0.0'}%`,
      },
    ],
    columns: [
      { key: 'enquiryId', label: 'Enquiry ID', width: 17 },
      { key: 'createdOn', label: 'Date (IST)', width: 13 },
      { key: 'customerName', label: 'Customer', width: 20 },
      { key: 'mobile', label: 'Mobile', width: 14 },
      { key: 'type', label: 'Type', width: 15 },
      { key: 'vehicle', label: 'Vehicle', width: 26 },
      { key: 'status', label: 'Status', width: 15 },
      { key: 'assignedTo', label: 'Assigned To', width: 18 },
      { key: 'followUpAt', label: 'Follow-up', width: 13 },
    ],
    rows,
  };
};

const queryLeadConversionReport = async (query = {}) => {
  const match = { isDeleted: false, isWhatsAppClick: { $ne: true } };
  const range = buildDateRange(query.from, query.to);
  if (range) match.createdAt = range;

  const [byMonth, overall] = await Promise.all([
    Enquiry.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: '+05:30' } },
          totalLeads: { $sum: 1 },
          contacted: { $sum: { $cond: [{ $ne: ['$status', 'New'] }, 1, 0] } },
          interestedOrNeg: {
            $sum: { $cond: [{ $in: ['$status', ['Interested', 'Negotiation']] }, 1, 0] },
          },
          converted: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
          closedLost: {
            $sum: { $cond: [{ $in: ['$status', ['Closed', 'Closed / Lost', 'Not Interested']] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: -1 } },
    ]),
    Enquiry.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalLeads: { $sum: 1 },
          converted: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const rows = byMonth.map((m) => ({
    month: m._id,
    totalLeads: m.totalLeads,
    contacted: m.contacted,
    activePipeline: m.interestedOrNeg,
    converted: m.converted,
    closedLost: m.closedLost,
    conversionRate: m.totalLeads ? `${((m.converted / m.totalLeads) * 100).toFixed(1)}%` : '0.0%',
  }));

  const totals = overall[0] || { totalLeads: 0, converted: 0 };
  const overallRate = totals.totalLeads
    ? ((totals.converted / totals.totalLeads) * 100).toFixed(1)
    : '0.0';

  return {
    reportKey: 'lead-conversion',
    title: 'Lead Conversion Report',
    subtitle: 'Month-by-month enquiry funnel conversion rate',
    filterSummary: buildFilterSummary(query),
    kpis: [
      { label: 'Total Leads', value: String(totals.totalLeads) },
      { label: 'Converted Sales', value: String(totals.converted) },
      { label: 'Overall Conversion', value: `${overallRate}%` },
      { label: 'Months Covered', value: String(rows.length) },
    ],
    columns: [
      { key: 'month', label: 'Month (IST)', width: 14 },
      { key: 'totalLeads', label: 'Total Leads', width: 14, type: 'number', align: 'right' },
      { key: 'contacted', label: 'Engaged', width: 14, type: 'number', align: 'right' },
      { key: 'activePipeline', label: 'Interested/Neg.', width: 16, type: 'number', align: 'right' },
      { key: 'converted', label: 'Converted', width: 14, type: 'number', align: 'right' },
      { key: 'closedLost', label: 'Closed / Lost', width: 15, type: 'number', align: 'right' },
      { key: 'conversionRate', label: 'Conversion %', width: 15, align: 'right' },
    ],
    rows,
  };
};

const queryMonthlySalesReport = async (query = {}) => {
  const match = { isDeleted: false, isReversed: { $ne: true } };
  const range = buildDateRange(query.from, query.to);
  if (range) match.saleDate = range;

  const agg = await Sale.aggregate([
    { $match: match },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$saleDate', timezone: '+05:30' } },
        vehiclesSold: { $sum: 1 },
        totalRevenue: { $sum: '$finalPrice' },
        avgPrice: { $avg: '$finalPrice' },
        minPrice: { $min: '$finalPrice' },
        maxPrice: { $max: '$finalPrice' },
      },
    },
    { $sort: { _id: -1 } },
  ]);

  const rows = agg.map((m) => ({
    month: m._id,
    vehiclesSold: m.vehiclesSold,
    totalRevenue: Math.round(m.totalRevenue),
    avgPrice: Math.round(m.avgPrice),
    minPrice: Math.round(m.minPrice),
    maxPrice: Math.round(m.maxPrice),
  }));

  const totalSold = rows.reduce((s, r) => s + r.vehiclesSold, 0);
  const totalRevenue = rows.reduce((s, r) => s + r.totalRevenue, 0);
  const avgSale = totalSold ? Math.round(totalRevenue / totalSold) : 0;

  return {
    reportKey: 'monthly-sales',
    title: 'Monthly Sales & Revenue Report',
    subtitle: 'Showroom sales volume and gross selling value grouped by month (IST)',
    filterSummary: buildFilterSummary(query),
    kpis: [
      { label: 'Total Vehicles Sold', value: String(totalSold) },
      { label: 'Total Revenue', value: formatINR(totalRevenue, { ascii: true }), displayValue: formatINR(totalRevenue) },
      { label: 'Avg Selling Price', value: formatINR(avgSale, { ascii: true }), displayValue: formatINR(avgSale) },
      { label: 'Months Active', value: String(rows.length) },
    ],
    columns: [
      { key: 'month', label: 'Month (IST)', width: 15 },
      { key: 'vehiclesSold', label: 'Vehicles Sold', width: 15, type: 'number', align: 'right' },
      { key: 'totalRevenue', label: 'Total Revenue', width: 18, type: 'currency', align: 'right' },
      { key: 'avgPrice', label: 'Avg Selling Price', width: 18, type: 'currency', align: 'right' },
      { key: 'minPrice', label: 'Lowest Sale', width: 16, type: 'currency', align: 'right' },
      { key: 'maxPrice', label: 'Highest Sale', width: 16, type: 'currency', align: 'right' },
    ],
    rows,
  };
};

const queryGroupedVehicleReport = async (groupByField, reportKey, title, query = {}) => {
  const match = { isDeleted: false };
  const range = buildDateRange(query.from, query.to);
  if (range) match.createdAt = range;

  const lookupCollection = groupByField === 'category' ? 'categories' : 'brands';

  const agg = await Vehicle.aggregate([
    { $match: match },
    {
      $lookup: {
        from: lookupCollection,
        localField: groupByField,
        foreignField: '_id',
        as: 'groupDoc',
      },
    },
    { $unwind: { path: '$groupDoc', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: { $ifNull: ['$groupDoc.name', 'Unspecified'] },
        total: { $sum: 1 },
        available: { $sum: { $cond: [{ $eq: ['$status', 'available'] }, 1, 0] } },
        reserved: { $sum: { $cond: [{ $eq: ['$status', 'reserved'] }, 1, 0] } },
        sold: { $sum: { $cond: [{ $eq: ['$status', 'sold'] }, 1, 0] } },
        avgAskingPrice: { $avg: '$price' },
        availableStockValue: {
          $sum: { $cond: [{ $in: ['$status', ['available', 'reserved']] }, '$price', 0] },
        },
      },
    },
    { $sort: { total: -1, _id: 1 } },
  ]);

  const rows = agg.map((g) => ({
    name: g._id,
    total: g.total,
    available: g.available,
    reserved: g.reserved,
    sold: g.sold,
    avgAskingPrice: Math.round(g.avgAskingPrice || 0),
    availableStockValue: Math.round(g.availableStockValue || 0),
  }));

  const totalVehicles = rows.reduce((s, r) => s + r.total, 0);
  const totalAvailableValue = rows.reduce((s, r) => s + r.availableStockValue, 0);

  return {
    reportKey,
    title,
    subtitle: `Inventory distribution and asking value breakdown by ${groupByField}`,
    filterSummary: buildFilterSummary(query),
    kpis: [
      { label: `${groupByField === 'category' ? 'Categories' : 'Brands'}`, value: String(rows.length) },
      { label: 'Total Units', value: String(totalVehicles) },
      { label: 'Active Units', value: String(rows.reduce((s, r) => s + r.available + r.reserved, 0)) },
      { label: 'Active Stock Value', value: formatINR(totalAvailableValue, { ascii: true }), displayValue: formatINR(totalAvailableValue) },
    ],
    columns: [
      { key: 'name', label: groupByField === 'category' ? 'Category' : 'Brand', width: 22 },
      { key: 'total', label: 'Total', width: 10, type: 'number', align: 'right' },
      { key: 'available', label: 'Available', width: 12, type: 'number', align: 'right' },
      { key: 'reserved', label: 'Reserved', width: 12, type: 'number', align: 'right' },
      { key: 'sold', label: 'Sold', width: 10, type: 'number', align: 'right' },
      { key: 'avgAskingPrice', label: 'Avg Price', width: 16, type: 'currency', align: 'right' },
      { key: 'availableStockValue', label: 'Active Stock Value', width: 20, type: 'currency', align: 'right' },
    ],
    rows,
  };
};

const queryPendingFollowUpsReport = async (query = {}) => {
  const now = new Date();
  const filter = {
    isDeleted: false,
    isWhatsAppClick: { $ne: true },
    status: { $nin: CLOSED_STATUSES },
    followUpAt: { $ne: null },
  };
  if (query.assignedTo && mongoose.Types.ObjectId.isValid(query.assignedTo)) {
    filter.assignedTo = query.assignedTo;
  }
  const range = buildDateRange(query.from, query.to);
  if (range) filter.followUpAt = { ...filter.followUpAt, ...range };

  const docs = await Enquiry.find(filter)
    .populate('assignedTo', 'name role')
    .sort({ followUpAt: 1 })
    .limit(2000)
    .lean();

  const rows = docs.map((e) => {
    const overdue = new Date(e.followUpAt).getTime() < now.getTime();
    return {
      enquiryId: e.enquiryId,
      customerName: e.customerName || '—',
      mobile: e.mobile || '—',
      vehicle: e.vehicleSnapshot?.title || 'General',
      status: e.status,
      assignedTo: e.assignedTo?.name || 'Unassigned',
      scheduledIST: formatDateTimeIST(e.followUpAt),
      urgency: overdue ? 'OVERDUE' : 'UPCOMING',
    };
  });

  const overdueCount = rows.filter((r) => r.urgency === 'OVERDUE').length;

  return {
    reportKey: 'pending-followups',
    title: 'Pending & Overdue Follow-ups Report',
    subtitle: 'Open customer enquiries with scheduled follow-up commitments ordered by due date',
    filterSummary: buildFilterSummary(query),
    kpis: [
      { label: 'Total Pending', value: String(rows.length) },
      { label: 'Overdue Now', value: String(overdueCount) },
      { label: 'Upcoming', value: String(rows.length - overdueCount) },
      { label: 'Unassigned', value: String(rows.filter((r) => r.assignedTo === 'Unassigned').length) },
    ],
    columns: [
      { key: 'urgency', label: 'Priority', width: 12 },
      { key: 'scheduledIST', label: 'Scheduled (IST)', width: 22 },
      { key: 'enquiryId', label: 'Enquiry ID', width: 17 },
      { key: 'customerName', label: 'Customer', width: 20 },
      { key: 'mobile', label: 'Mobile', width: 14 },
      { key: 'vehicle', label: 'Vehicle', width: 24 },
      { key: 'status', label: 'CRM Status', width: 15 },
      { key: 'assignedTo', label: 'Assigned Staff', width: 17 },
    ],
    rows,
  };
};

const REPORT_HANDLERS = {
  inventory: (q) =>
    queryVehicleReport({
      statusFilter: null,
      reportKey: 'inventory',
      title: 'Complete Vehicle Inventory Report',
      query: q,
    }),
  'available-vehicles': (q) =>
    queryVehicleReport({
      statusFilter: 'available',
      reportKey: 'available-vehicles',
      title: 'Available Vehicle Stock Report',
      query: q,
    }),
  'sold-vehicles': (q) => querySoldVehiclesReport(q),
  'reserved-vehicles': (q) =>
    queryVehicleReport({
      statusFilter: 'reserved',
      reportKey: 'reserved-vehicles',
      title: 'Reserved Vehicle Report',
      query: q,
    }),
  enquiries: (q) => queryEnquiryReport(q),
  'lead-conversion': (q) => queryLeadConversionReport(q),
  'monthly-sales': (q) => queryMonthlySalesReport(q),
  'vehicle-categories': (q) =>
    queryGroupedVehicleReport(
      'category',
      'vehicle-categories',
      'Vehicle Category Inventory Report',
      q
    ),
  'brand-inventory': (q) =>
    queryGroupedVehicleReport(
      'brand',
      'brand-inventory',
      'Brand-Wise Inventory Report',
      q
    ),
  'pending-followups': (q) => queryPendingFollowUpsReport(q),
};

const generateReport = async (reportKey, query = {}) => {
  const handler = REPORT_HANDLERS[reportKey];
  if (!handler) {
    throw new ApiError(404, `Unknown report type: ${reportKey}`);
  }

  const reportData = await handler(query);
  const format = String(query.format || 'json').toLowerCase();

  if (format === 'json') {
    return {
      format: 'json',
      data: {
        ...reportData,
        generatedAt: new Date().toISOString(),
      },
    };
  }

  const fileSlug = `ssap-${reportKey}-${new Date().toISOString().slice(0, 10)}`;

  if (format === 'csv') {
    const buffer = generateCsvBuffer({
      title: `SHREE SHAYONA AUTO POINT — ${reportData.title}`,
      columns: reportData.columns,
      rows: reportData.rows,
      filterSummary: reportData.filterSummary,
    });
    return {
      format: 'csv',
      buffer,
      contentType: 'text/csv; charset=utf-8',
      filename: `${fileSlug}.csv`,
    };
  }

  if (format === 'xlsx') {
    const buffer = await generateXlsxBuffer({
      title: `SHREE SHAYONA AUTO POINT — ${reportData.title}`,
      sheetName: reportData.title.slice(0, 30),
      columns: reportData.columns,
      rows: reportData.rows,
      filterSummary: reportData.filterSummary,
      summaryRows: reportData.kpis.map((k) => ({
        label: k.label,
        value: k.displayValue || k.value,
      })),
    });
    return {
      format: 'xlsx',
      buffer,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `${fileSlug}.xlsx`,
    };
  }

  if (format === 'pdf') {
    const dealership = await getDealershipInfo();
    const buffer = await generatePdfBuffer({
      title: reportData.title,
      subtitle: reportData.subtitle,
      filterSummary: reportData.filterSummary,
      dealership,
      columns: reportData.columns,
      rows: reportData.rows,
      kpiSummary: reportData.kpis,
    });
    return {
      format: 'pdf',
      buffer,
      contentType: 'application/pdf',
      filename: `${fileSlug}.pdf`,
    };
  }

  throw new ApiError(400, 'Unsupported export format. Use json, csv, xlsx, or pdf.');
};

module.exports = {
  REPORT_KEYS: Object.keys(REPORT_HANDLERS),
  generateReport,
};
