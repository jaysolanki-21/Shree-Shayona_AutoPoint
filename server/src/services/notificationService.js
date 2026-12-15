const Notification = require('../models/Notification');

const createNotification = async ({
  type = 'system',
  title,
  body,
  link = '',
  recipients = [],
  targetRoles = [],
  relatedEntityType = '',
  relatedEntityId = '',
  dedupeKey = undefined,
  io = null,
}) => {
  let notification;
  try {
    notification = await Notification.create({
      type,
      title,
      body,
      link,
      recipients,
      targetRoles,
      relatedEntityType,
      relatedEntityId,
      dedupeKey,
      deliveredViaSocket: Boolean(io),
    });
  } catch (err) {
    if (err?.code === 11000 && dedupeKey) {
      return Notification.findOne({ dedupeKey }).lean();
    }
    throw err;
  }

  if (io) {
    try {
      for (const role of targetRoles) {
        io.to(`role:${role}`).emit('notification:new', notification);
      }
      for (const recipientId of recipients) {
        io.to(`user:${String(recipientId)}`).emit('notification:new', notification);
      }
    } catch {
      // Persistent DB notification remains stored even if socket emission fails
    }
  }

  return notification;
};

module.exports = {
  createNotification,
};
