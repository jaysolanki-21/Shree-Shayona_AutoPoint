const cron = require('node-cron');
const crypto = require('crypto');
const Enquiry = require('../models/Enquiry');
const JobLock = require('../models/JobLock');
const { createNotification } = require('../services/notificationService');

const CLOSED_STATUSES = ['Converted', 'Closed', 'Closed / Lost', 'Not Interested', 'Spam'];
const LOCK_KEY = 'followup_due_checker';
const INSTANCE_ID = `${process.pid}-${crypto.randomBytes(4).toString('hex')}`;

const getISTDateKey = (date = new Date()) => {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
};

const getISTEndOfToday = () => {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const nowIST = new Date(Date.now() + IST_OFFSET_MS);
  const endUTC = Date.UTC(
    nowIST.getUTCFullYear(),
    nowIST.getUTCMonth(),
    nowIST.getUTCDate(),
    23,
    59,
    59,
    999
  );
  return new Date(endUTC - IST_OFFSET_MS);
};

const acquireDistributedLock = async (ttlMs = 4 * 60 * 1000) => {
  const now = new Date();
  const lockedUntil = new Date(now.getTime() + ttlMs);
  try {
    const lock = await JobLock.findOneAndUpdate(
      {
        key: LOCK_KEY,
        $or: [{ lockedUntil: { $lt: now } }, { owner: INSTANCE_ID }],
      },
      {
        $set: { key: LOCK_KEY, owner: INSTANCE_ID, lockedUntil },
      },
      { new: true, upsert: true }
    );
    return lock?.owner === INSTANCE_ID;
  } catch (err) {
    if (err?.code === 11000) return false;
    throw err;
  }
};

const releaseDistributedLock = async () => {
  await JobLock.deleteOne({ key: LOCK_KEY, owner: INSTANCE_ID }).catch(() => {});
};

/**
 * Checks for enquiries whose follow-up is due today or overdue and creates deduplicated
 * persistent notifications + Socket.IO `followup:due` reminders.
 */
const runFollowUpCheck = async (io = null, { skipLock = false } = {}) => {
  let locked = false;
  if (!skipLock) {
    locked = await acquireDistributedLock();
    if (!locked) return { checked: 0, notified: 0, skippedLock: true };
  }

  try {
    const now = new Date();
    const endOfTodayIST = getISTEndOfToday();
    const dayKey = getISTDateKey(now);

    const dueEnquiries = await Enquiry.find({
      isDeleted: false,
      isWhatsAppClick: { $ne: true },
      status: { $nin: CLOSED_STATUSES },
      followUpAt: { $ne: null, $lte: endOfTodayIST },
    })
      .select('enquiryId customerName mobile followUpAt assignedTo vehicleSnapshot followUps')
      .limit(200)
      .lean();

    let notifiedCount = 0;

    for (const enquiry of dueEnquiries) {
      const dueTime = new Date(enquiry.followUpAt);
      const isOverdue = dueTime.getTime() < now.getTime();
      const dedupeKey = `followup_${isOverdue ? 'overdue' : 'due'}_${enquiry._id}_${dayKey}`;
      const vehicleLabel = enquiry.vehicleSnapshot?.title || 'Showroom Enquiry';

      const notification = await createNotification({
        type: 'follow_up_due',
        title: isOverdue
          ? `Overdue Follow-up: ${enquiry.enquiryId}`
          : `Follow-up Due Today: ${enquiry.enquiryId}`,
        body: `${enquiry.customerName || 'Customer'} (+91 ${enquiry.mobile || 'N/A'}) — ${vehicleLabel}`,
        link: `/admin/enquiries/${enquiry._id}`,
        recipients: enquiry.assignedTo ? [enquiry.assignedTo] : [],
        targetRoles: enquiry.assignedTo ? ['super_admin'] : ['super_admin', 'admin'],
        relatedEntityType: 'Enquiry',
        relatedEntityId: String(enquiry._id),
        dedupeKey,
        io,
      });

      if (notification) {
        notifiedCount += 1;
        if (io) {
          const eventPayload = {
            enquiryId: enquiry.enquiryId,
            id: enquiry._id,
            customerName: enquiry.customerName,
            followUpAt: enquiry.followUpAt,
            isOverdue,
          };
          if (enquiry.assignedTo) {
            io.to(`user:${String(enquiry.assignedTo)}`).emit('followup:due', eventPayload);
          } else {
            io.to('role:super_admin').to('role:admin').emit('followup:due', eventPayload);
          }
        }
      }
    }

    return { checked: dueEnquiries.length, notified: notifiedCount, skippedLock: false };
  } finally {
    if (locked) {
      await releaseDistributedLock();
    }
  }
};

const startFollowUpScheduler = (io) => {
  // Run once 15s after boot and then every 5 minutes
  const initialTimer = setTimeout(() => {
    runFollowUpCheck(io).catch(() => {});
  }, 15000);

  const task = cron.schedule('*/5 * * * *', () => {
    runFollowUpCheck(io).catch(() => {});
  });

  return () => {
    clearTimeout(initialTimer);
    task.stop();
  };
};

module.exports = {
  runFollowUpCheck,
  startFollowUpScheduler,
};
