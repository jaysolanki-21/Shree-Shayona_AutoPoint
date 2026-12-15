const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const enquiryService = require('../services/enquiryService');
const User = require('../models/User');

const listAssignableStaff = asyncHandler(async (req, res) => {
  const users = await User.find({ isDeleted: false, isActive: true })
    .select('name email role')
    .sort({ name: 1 })
    .lean();
  return sendResponse(res, {
    statusCode: 200,
    data: users.map((u) => ({ id: u._id, name: u.name, email: u.email, role: u.role })),
    message: 'Assignable staff fetched',
  });
});

const listEnquiries = asyncHandler(async (req, res) => {
  const { items, meta } = await enquiryService.listEnquiries(req.user, req.query);
  return sendResponse(res, {
    statusCode: 200,
    data: items,
    meta,
    message: 'Enquiries fetched',
  });
});

const getEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await enquiryService.getEnquiryById(req.params.id, req.user);
  return sendResponse(res, {
    statusCode: 200,
    data: enquiry,
    message: 'Enquiry fetched',
  });
});

const createEnquiry = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const enquiry = await enquiryService.createAdminEnquiry(req.body, req.user.id, io, req);
  return sendResponse(res, {
    statusCode: 201,
    data: enquiry,
    message: 'Enquiry created successfully',
  });
});

const assignEnquiry = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const enquiry = await enquiryService.assignEnquiry(
    req.params.id,
    req.body.assignedTo,
    req.user.id,
    io,
    req
  );
  return sendResponse(res, {
    statusCode: 200,
    data: enquiry,
    message: 'Enquiry assignment updated',
  });
});

const updateStatus = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const enquiry = await enquiryService.updateEnquiryStatus(req.params.id, req.body, req.user, req, io);
  return sendResponse(res, {
    statusCode: 200,
    data: enquiry,
    message: 'Enquiry status updated',
  });
});

const addNote = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const enquiry = await enquiryService.addEnquiryNote(req.params.id, req.body.text, req.user, req, io);
  return sendResponse(res, {
    statusCode: 201,
    data: enquiry,
    message: 'Note added to enquiry',
  });
});

const updateFollowUp = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const enquiry = await enquiryService.updateEnquiryFollowUp(
    req.params.id,
    req.body.followUpAt,
    req.body.note || '',
    req.user,
    req,
    io
  );
  return sendResponse(res, {
    statusCode: 200,
    data: enquiry,
    message: 'Follow-up date updated',
  });
});

const scheduleFollowUp = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const enquiry = await enquiryService.scheduleFollowUp(req.params.id, req.body, req.user, io, req);
  return sendResponse(res, {
    statusCode: 201,
    data: enquiry,
    message: 'Follow-up scheduled',
  });
});

const updateFollowUpEntry = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const enquiry = await enquiryService.updateFollowUpEntry(
    req.params.id,
    req.params.followUpId,
    req.body,
    req.user,
    io,
    req
  );
  return sendResponse(res, {
    statusCode: 200,
    data: enquiry,
    message: 'Follow-up updated',
  });
});

const getHistory = asyncHandler(async (req, res) => {
  const data = await enquiryService.getEnquiryHistory(req.params.id, req.user);
  return sendResponse(res, {
    statusCode: 200,
    data,
    message: 'Enquiry history fetched',
  });
});

const exportEnquiries = asyncHandler(async (req, res) => {
  const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
  const { buffer, contentType, filename } = await enquiryService.exportEnquiries(
    req.user,
    req.query,
    format
  );
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(buffer);
});

const deleteEnquiry = asyncHandler(async (req, res) => {
  await enquiryService.softDeleteEnquiry(req.params.id, req.user.id, req);
  return sendResponse(res, {
    statusCode: 200,
    data: null,
    message: 'Enquiry deleted successfully',
  });
});

module.exports = {
  listAssignableStaff,
  listEnquiries,
  getEnquiry,
  createEnquiry,
  assignEnquiry,
  updateStatus,
  addNote,
  updateFollowUp,
  scheduleFollowUp,
  updateFollowUpEntry,
  getHistory,
  exportEnquiries,
  deleteEnquiry,
};
