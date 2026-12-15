const Notification = require('../models/Notification');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');

const buildVisibilityFilter = (user) => ({
  $or: [{ recipients: user._id }, { targetRoles: user.role }],
});

const listNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const skip = (page - 1) * limit;

  const baseFilter = buildVisibilityFilter(req.user);
  const filter = { ...baseFilter };
  if (req.query.unreadOnly === 'true') {
    filter['readBy.user'] = { $ne: req.user._id };
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({
      ...baseFilter,
      'readBy.user': { $ne: req.user._id },
    }),
  ]);

  const enriched = items.map((n) => ({
    ...n,
    isRead: (n.readBy || []).some((r) => String(r.user) === req.user.id),
  }));

  return sendResponse(res, {
    statusCode: 200,
    data: enriched,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      unreadCount,
    },
    message: 'Notifications fetched',
  });
});

const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await Notification.countDocuments({
    ...buildVisibilityFilter(req.user),
    'readBy.user': { $ne: req.user._id },
  });

  return sendResponse(res, {
    statusCode: 200,
    data: { unreadCount },
    message: 'Unread notification count fetched',
  });
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOne({
    _id: req.params.id,
    ...buildVisibilityFilter(req.user),
  });

  if (!notification) {
    throw new ApiError(404, 'Notification not found');
  }

  const alreadyRead = notification.readBy.some((r) => String(r.user) === req.user.id);
  if (!alreadyRead) {
    notification.readBy.push({ user: req.user._id, readAt: new Date() });
    await notification.save();
  }

  const io = req.app.get('io');
  if (io) {
    io.to(`user:${req.user.id}`).emit('notification:read', { id: notification._id });
  }

  return sendResponse(res, {
    statusCode: 200,
    data: { ...notification.toObject(), isRead: true },
    message: 'Notification marked as read',
  });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const filter = {
    ...buildVisibilityFilter(req.user),
    'readBy.user': { $ne: req.user._id },
  };

  const result = await Notification.updateMany(filter, {
    $push: {
      readBy: { user: req.user._id, readAt: new Date() },
    },
  });

  const io = req.app.get('io');
  if (io) {
    io.to(`user:${req.user.id}`).emit('notification:read-all', { readAt: new Date() });
  }

  return sendResponse(res, {
    statusCode: 200,
    data: { updatedCount: result.modifiedCount || 0 },
    message: 'All notifications marked as read',
  });
});

const updatePreferences = asyncHandler(async (req, res) => {
  const soundEnabled = Boolean(req.body?.soundEnabled);
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { 'notificationPreferences.soundEnabled': soundEnabled } },
    { new: true }
  ).select('notificationPreferences');

  return sendResponse(res, {
    statusCode: 200,
    data: user?.notificationPreferences || { soundEnabled },
    message: 'Notification preferences updated',
  });
});

module.exports = {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  updatePreferences,
};
