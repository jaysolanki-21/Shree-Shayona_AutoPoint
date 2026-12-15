const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['new_enquiry', 'enquiry_assigned', 'follow_up_due', 'vehicle_reserved', 'vehicle_sold', 'system'],
      default: 'system',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    link: {
      type: String,
      trim: true,
      default: '',
    },
    recipients: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
      index: true,
    },
    targetRoles: {
      type: [String],
      enum: ['super_admin', 'admin', 'staff'],
      default: [],
      index: true,
    },
    readBy: {
      type: [
        {
          user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
          readAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    relatedEntityType: {
      type: String,
      trim: true,
      default: '',
    },
    relatedEntityId: {
      type: String,
      trim: true,
      default: '',
    },
    dedupeKey: {
      type: String,
      trim: true,
      default: undefined,
    },
    deliveredViaSocket: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ targetRoles: 1, createdAt: -1 });
notificationSchema.index({ recipients: 1, createdAt: -1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Notification', notificationSchema);
