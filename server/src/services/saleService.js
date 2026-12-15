const mongoose = require('mongoose');
const Sale = require('../models/Sale');
const Vehicle = require('../models/Vehicle');
const Enquiry = require('../models/Enquiry');
const Counter = require('../models/Counter');
const ApiError = require('../utils/ApiError');
const { hasPermission } = require('../config/permissions');
const { createNotification } = require('./notificationService');
const { logAudit } = require('./auditService');
const {
  formatDateIST,
  generateCsvBuffer,
  generateXlsxBuffer,
} = require('../utils/exportUtils');

const generateSaleId = async () => {
  const year = new Date().getFullYear();
  const seq = await Counter.nextSequence(`sale_${year}`);
  return `SAS-SALE-${year}-${String(seq).padStart(5, '0')}`;
};

const buildSaleVehicleSnapshot = (vehicleDoc) => {
  const brandName = vehicleDoc.brand?.name || '';
  const title = `${brandName} ${vehicleDoc.model}${
    vehicleDoc.variant ? ` ${vehicleDoc.variant}` : ''
  } (${vehicleDoc.manufactureYear})`.trim();
  const thumbnailUrl =
    (vehicleDoc.images || []).find((img) => img.isMain)?.url ||
    vehicleDoc.images?.[0]?.url ||
    '';

  return {
    title,
    brand: brandName,
    model: vehicleDoc.model,
    variant: vehicleDoc.variant || '',
    manufactureYear: vehicleDoc.manufactureYear || null,
    registrationYear: vehicleDoc.registrationYear || null,
    kmDriven: typeof vehicleDoc.kmDriven === 'number' ? vehicleDoc.kmDriven : null,
    colour: vehicleDoc.colour || '',
    slug: vehicleDoc.slug || '',
    thumbnailUrl,
    askingPrice: typeof vehicleDoc.price === 'number' ? vehicleDoc.price : null,
  };
};

const buildSaleFilter = async (query = {}) => {
  const {
    from,
    to,
    soldBy,
    brand,
    category,
    minPrice,
    maxPrice,
    paymentMethod,
    includeReversed = 'false',
    search,
  } = query;

  const filter = { isDeleted: false };
  if (includeReversed !== 'true') {
    filter.isReversed = { $ne: true };
  }

  if (soldBy && mongoose.Types.ObjectId.isValid(soldBy)) {
    filter.soldBy = new mongoose.Types.ObjectId(soldBy);
  }

  if (paymentMethod) {
    filter.paymentMethod = paymentMethod;
  }

  if (from || to) {
    filter.saleDate = {};
    if (from) filter.saleDate.$gte = new Date(from);
    if (to) {
      const endDate = new Date(to);
      if (String(to).length <= 10) endDate.setUTCHours(23, 59, 59, 999);
      filter.saleDate.$lte = endDate;
    }
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.finalPrice = {};
    if (minPrice !== undefined && minPrice !== '') filter.finalPrice.$gte = Number(minPrice);
    if (maxPrice !== undefined && maxPrice !== '') filter.finalPrice.$lte = Number(maxPrice);
  }

  if (brand || category) {
    const vMatch = {};
    if (brand && mongoose.Types.ObjectId.isValid(brand)) {
      vMatch.brand = new mongoose.Types.ObjectId(brand);
    }
    if (category && mongoose.Types.ObjectId.isValid(category)) {
      vMatch.category = new mongoose.Types.ObjectId(category);
    }
    if (Object.keys(vMatch).length > 0) {
      const matchingVehicles = await Vehicle.find(vMatch).distinct('_id');
      filter.vehicle = { $in: matchingVehicles };
    }
  }

  if (search && String(search).trim()) {
    const escaped = String(search)
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { saleId: regex },
      { 'vehicleSnapshot.title': regex },
      { 'vehicleSnapshot.brand': regex },
      { 'vehicleSnapshot.model': regex },
      { 'buyer.name': regex },
      { 'buyer.mobile': regex },
    ];
  }

  return filter;
};

const listSales = async (query = {}) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;
  const filter = await buildSaleFilter(query);

  let sortSpec = { saleDate: -1, createdAt: -1 };
  if (query.sort === 'oldest') sortSpec = { saleDate: 1 };
  else if (query.sort === 'price_desc') sortSpec = { finalPrice: -1 };
  else if (query.sort === 'price_asc') sortSpec = { finalPrice: 1 };

  const [items, total, summaryAgg] = await Promise.all([
    Sale.find(filter)
      .populate({
        path: 'vehicle',
        select: 'model variant manufactureYear slug price status images brand category',
        populate: [
          { path: 'brand', select: 'name slug' },
          { path: 'category', select: 'name slug' },
        ],
      })
      .populate('enquiry', 'enquiryId status customerName mobile')
      .populate('soldBy', 'name email role')
      .populate('reversedBy', 'name role')
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .lean(),
    Sale.countDocuments(filter),
    Sale.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$finalPrice' },
          averagePrice: { $avg: '$finalPrice' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const summary = summaryAgg[0] || { totalRevenue: 0, averagePrice: 0, count: 0 };

  return {
    items,
    summary: {
      totalSales: summary.count,
      totalRevenue: Math.round(summary.totalRevenue || 0),
      averageSellingPrice: Math.round(summary.averagePrice || 0),
    },
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getSaleById = async (id) => {
  const sale = await Sale.findOne({ _id: id, isDeleted: false })
    .populate({
      path: 'vehicle',
      select: 'model variant manufactureYear registrationYear kmDriven colour slug price status images brand category',
      populate: [
        { path: 'brand', select: 'name slug' },
        { path: 'category', select: 'name slug' },
      ],
    })
    .populate('enquiry', 'enquiryId status customerName mobile type createdAt')
    .populate('soldBy', 'name email role')
    .populate('reversedBy', 'name email role')
    .lean();

  if (!sale) {
    throw new ApiError(404, 'Sale record not found');
  }
  return sale;
};

/**
 * Executes a function inside a MongoDB transaction if supported (replica set / mongos),
 * otherwise falls back transparently to non-transactional atomic operations + rollback.
 */
const runWithOptionalTransaction = async (fn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session, true);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    const isStandaloneError =
      err?.code === 20 ||
      msg.includes('Transaction numbers are only allowed on a replica set') ||
      msg.includes('does not support transactions');
    if (!isStandaloneError) {
      throw err;
    }
    // Fallback for standalone MongoDB
    return fn(null, false);
  } finally {
    await session.endSession();
  }
};

const recordSale = async (payload, user, io, req) => {
  const actorId = user._id || user.id || user;
  const actorRole = user.role || 'admin';

  if (!(payload.finalPrice > 0)) {
    throw new ApiError(400, 'Final selling price must be greater than zero');
  }

  let linkedEnquirySnapshot = null;

  const result = await runWithOptionalTransaction(async (session, inTransaction) => {
    const sessionOpt = session ? { session } : {};

    // Check existing active sale first
    const existingSale = await Sale.exists({
      vehicle: payload.vehicleId,
      isDeleted: false,
      isReversed: false,
    });
    if (existingSale) {
      throw new ApiError(409, 'A completed sale record already exists for this vehicle');
    }

    // Validate linked enquiry before updating vehicle
    let linkedEnquiry = null;
    if (payload.enquiryId) {
      linkedEnquiry = await Enquiry.findOne(
        { _id: payload.enquiryId, isDeleted: false },
        null,
        sessionOpt
      );
      if (!linkedEnquiry) {
        throw new ApiError(404, 'Linked enquiry not found');
      }
      if (!hasPermission(actorRole, 'enquiry:read') && String(linkedEnquiry.assignedTo) !== String(actorId)) {
        throw new ApiError(403, 'You do not have access to link this enquiry');
      }
      if (
        linkedEnquiry.vehicle &&
        String(linkedEnquiry.vehicle) !== String(payload.vehicleId)
      ) {
        throw new ApiError(400, 'Selected enquiry belongs to a different vehicle');
      }
      if (linkedEnquiry.linkedSale) {
        throw new ApiError(409, 'This enquiry is already linked to another sale');
      }
    }

    // Atomic conditional update on Vehicle to prevent concurrent duplicate sales
    const previousVehicle = await Vehicle.findOneAndUpdate(
      {
        _id: payload.vehicleId,
        isDeleted: false,
        status: { $ne: 'sold' },
      },
      {
        $set: {
          status: 'sold',
          isPublished: false,
        },
      },
      { new: false, ...sessionOpt }
    )
      .populate('brand', 'name')
      .lean();

    if (!previousVehicle) {
      const checkVehicle = await Vehicle.findOne({ _id: payload.vehicleId, isDeleted: false })
        .select('status')
        .lean();
      if (!checkVehicle) {
        throw new ApiError(404, 'Vehicle not found');
      }
      throw new ApiError(409, 'This vehicle has already been marked as sold');
    }

    const saleId = await generateSaleId();
    const vehicleSnapshot = buildSaleVehicleSnapshot(previousVehicle);

    let sale;
    try {
      const createdDocs = await Sale.create(
        [
          {
            saleId,
            vehicle: previousVehicle._id,
            vehicleSnapshot,
            enquiry: linkedEnquiry ? linkedEnquiry._id : null,
            finalPrice: Number(payload.finalPrice),
            saleDate: payload.saleDate || new Date(),
            paymentMethod: payload.paymentMethod || '',
            buyer: {
              name: payload.buyer.name,
              mobile: payload.buyer.mobile,
              email: payload.buyer.email || '',
              address: payload.buyer.address || '',
              remarks: payload.buyer.remarks || '',
            },
            soldBy: actorId,
            notes: payload.notes || '',
          },
        ],
        sessionOpt
      );
      sale = createdDocs[0];

      if (linkedEnquiry) {
        const prevEnquiryStatus = linkedEnquiry.status;
        linkedEnquiry.status = 'Converted';
        linkedEnquiry.linkedSale = sale._id;
        linkedEnquiry.convertedAt = new Date();
        linkedEnquiry.history.push(
          {
            action: 'SALE_CREATED',
            details: `Sale ${saleId} created for ₹${Number(payload.finalPrice).toLocaleString('en-IN')}`,
            by: actorId,
            at: new Date(),
          },
          {
            action: 'CONVERTED_TO_SALE',
            details: `${prevEnquiryStatus} -> Converted (${saleId})`,
            by: actorId,
            at: new Date(),
          }
        );
        await linkedEnquiry.save(sessionOpt);
        linkedEnquirySnapshot = linkedEnquiry;
      }

      return { sale, vehicle: previousVehicle, vehicleSnapshot };
    } catch (innerErr) {
      // Compensating rollback when running without multi-document transaction
      if (!inTransaction) {
        await Vehicle.updateOne(
          { _id: previousVehicle._id },
          {
            $set: {
              status: previousVehicle.status,
              isPublished: previousVehicle.isPublished,
            },
          }
        ).catch(() => {});
        if (sale?._id) {
          await Sale.deleteOne({ _id: sale._id }).catch(() => {});
        }
      }
      if (innerErr?.code === 11000) {
        throw new ApiError(409, 'A sale record already exists for this vehicle');
      }
      throw innerErr;
    }
  });

  const { sale, vehicle, vehicleSnapshot } = result;

  // Post-commit non-blocking audit log, persistent notification, and Socket.IO broadcasts
  await logAudit({
    actor: actorId,
    action: 'SALE_RECORDED',
    entity: 'Sale',
    entityId: sale._id,
    afterSummary: {
      saleId: sale.saleId,
      vehicleId: vehicle._id,
      vehicleTitle: vehicleSnapshot.title,
      finalPrice: sale.finalPrice,
      saleDate: sale.saleDate,
      enquiryId: sale.enquiry || null,
    },
    req,
  }).catch(() => {});

  try {
    await createNotification({
      type: 'vehicle_sold',
      title: `Vehicle Sold: ${vehicleSnapshot.title}`,
      body: `${sale.saleId} closed at ₹${Number(sale.finalPrice).toLocaleString('en-IN')}`,
      link: `/admin/sales?id=${sale._id}`,
      targetRoles: ['super_admin', 'admin'],
      relatedEntityType: 'Sale',
      relatedEntityId: String(sale._id),
      io,
    });

    if (io) {
      io.to('role:super_admin')
        .to('role:admin')
        .emit('vehicle:sold', {
          saleId: sale.saleId,
          id: sale._id,
          vehicleId: vehicle._id,
          vehicleTitle: vehicleSnapshot.title,
          finalPrice: sale.finalPrice,
          saleDate: sale.saleDate,
        });

      if (linkedEnquirySnapshot) {
        const enqPayload = {
          id: linkedEnquirySnapshot._id,
          enquiryId: linkedEnquirySnapshot.enquiryId,
          status: 'Converted',
          linkedSale: sale._id,
          updatedAt: new Date(),
        };
        io.to('role:super_admin').to('role:admin').emit('enquiry:updated', enqPayload);
        if (linkedEnquirySnapshot.assignedTo) {
          io.to(`user:${String(linkedEnquirySnapshot.assignedTo)}`).emit('enquiry:updated', enqPayload);
        }
      }
    }
  } catch {
    // Do not roll back a committed sale if notification or socket fails
  }

  return getSaleById(sale._id);
};

const reverseSale = async (id, { reason, restoreStatus = 'available' }, actorId, io, req) => {
  const sale = await Sale.findOne({ _id: id, isDeleted: false });
  if (!sale) {
    throw new ApiError(404, 'Sale record not found');
  }
  if (sale.isReversed) {
    throw new ApiError(409, 'This sale has already been reversed');
  }

  sale.isReversed = true;
  sale.reversedAt = new Date();
  sale.reversedBy = actorId;
  sale.reversalReason = reason;
  await sale.save();

  await Vehicle.updateOne(
    { _id: sale.vehicle, isDeleted: false },
    { $set: { status: restoreStatus, isPublished: false } }
  );

  if (sale.enquiry) {
    const enquiry = await Enquiry.findOne({ _id: sale.enquiry, isDeleted: false });
    if (enquiry) {
      enquiry.status = 'Negotiation';
      enquiry.linkedSale = null;
      enquiry.convertedAt = null;
      enquiry.history.push({
        action: 'SALE_REVERSED',
        details: `Sale ${sale.saleId} reversed: ${reason}`,
        by: actorId,
        at: new Date(),
      });
      await enquiry.save();
    }
  }

  await logAudit({
    actor: actorId,
    action: 'SALE_REVERSED',
    entity: 'Sale',
    entityId: sale._id,
    beforeSummary: { isReversed: false, finalPrice: sale.finalPrice },
    afterSummary: { isReversed: true, reason, restoreStatus },
    req,
  });

  await createNotification({
    type: 'system',
    title: `Sale Reversed: ${sale.saleId}`,
    body: `${sale.vehicleSnapshot?.title || 'Vehicle'} returned to ${restoreStatus} (unpublished).`,
    link: `/admin/sales?id=${sale._id}`,
    targetRoles: ['super_admin', 'admin'],
    relatedEntityType: 'Sale',
    relatedEntityId: String(sale._id),
    io,
  }).catch(() => {});

  return getSaleById(sale._id);
};

const exportSales = async (query = {}, format = 'csv') => {
  const filter = await buildSaleFilter(query);
  const items = await Sale.find(filter)
    .populate('enquiry', 'enquiryId')
    .populate('soldBy', 'name')
    .sort({ saleDate: -1 })
    .limit(5000)
    .lean();

  const columns = [
    { key: 'saleId', label: 'Sale Reference ID', width: 20 },
    { key: 'saleDate', label: 'Sale Date (IST)', width: 15, value: (r) => formatDateIST(r.saleDate) },
    { key: 'vehicle', label: 'Vehicle', width: 30, value: (r) => r.vehicleSnapshot?.title || '—' },
    { key: 'askingPrice', label: 'Asking Price (INR)', width: 18, type: 'currency', value: (r) => r.vehicleSnapshot?.askingPrice ?? '' },
    { key: 'finalPrice', label: 'Final Selling Price (INR)', width: 20, type: 'currency', value: (r) => r.finalPrice },
    { key: 'paymentMethod', label: 'Payment Mode', width: 15, value: (r) => r.paymentMethod || '—' },
    { key: 'buyerName', label: 'Buyer Name', width: 22, value: (r) => r.buyer?.name || '—' },
    { key: 'buyerMobile', label: 'Buyer Mobile', width: 15, value: (r) => r.buyer?.mobile || '—' },
    { key: 'enquiryId', label: 'Linked Enquiry', width: 18, value: (r) => r.enquiry?.enquiryId || 'Direct Walk-in' },
    { key: 'soldBy', label: 'Sold By', width: 18, value: (r) => r.soldBy?.name || '—' },
  ];

  const filterSummary = [
    query.from || query.to ? `Date: ${query.from || '...'} to ${query.to || '...'}` : 'All dates',
    query.search ? `Search: ${query.search}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  if (format === 'xlsx') {
    const totalRevenue = items.reduce((sum, r) => sum + (Number(r.finalPrice) || 0), 0);
    const buffer = await generateXlsxBuffer({
      title: 'SHREE SHAYONA AUTO POINT — Sales Export',
      sheetName: 'Sales',
      columns,
      rows: items,
      filterSummary,
      summaryRows: [
        { label: 'Total Sales Count', value: items.length },
        { label: 'Total Revenue (INR)', value: totalRevenue },
      ],
    });
    return {
      buffer,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `ssap-sales-${new Date().toISOString().slice(0, 10)}.xlsx`,
    };
  }

  const buffer = generateCsvBuffer({
    title: 'SHREE SHAYONA AUTO POINT — Sales Export',
    columns,
    rows: items,
    filterSummary,
  });
  return {
    buffer,
    contentType: 'text/csv; charset=utf-8',
    filename: `ssap-sales-${new Date().toISOString().slice(0, 10)}.csv`,
  };
};

module.exports = {
  listSales,
  getSaleById,
  recordSale,
  reverseSale,
  exportSales,
};
