const mongoose = require('mongoose');

const ENQUIRY_TYPES = ['vehicle_enquiry', 'vehicle', 'contact', 'callback', 'whatsapp_click'];
const ENQUIRY_STATUSES = [
  'New',
  'Contacted',
  'Follow-up',
  'Follow-up Required',
  'Interested',
  'Negotiation',
  'Converted',
  'Closed',
  'Closed / Lost',
  'Not Interested',
  'Spam',
];
const PREFERRED_CONTACTS = ['Phone', 'WhatsApp', 'Email'];
const TIME_SLOTS = ['Morning', 'Afternoon', 'Evening', 'Any time'];
const PAGE_TYPES = ['home', 'inventory', 'vehicle_detail', 'contact', 'other'];

const noteSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: true }
);

const historySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true, maxlength: 120 },
    details: { type: String, trim: true, maxlength: 500, default: '' },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const followUpSchema = new mongoose.Schema(
  {
    scheduledAt: { type: Date, required: true },
    note: { type: String, trim: true, maxlength: 500, default: '' },
    status: {
      type: String,
      enum: ['pending', 'completed', 'missed', 'rescheduled'],
      default: 'pending',
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    completionNote: { type: String, trim: true, maxlength: 500, default: '' },
    rescheduledTo: { type: Date, default: null },
    reminderSentAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const vehicleSnapshotSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: '' },
    brand: { type: String, trim: true, default: '' },
    model: { type: String, trim: true, default: '' },
    year: { type: Number, default: null },
    slug: { type: String, trim: true, default: '' },
    priceAtEnquiry: { type: Number, default: null },
    thumbnailUrl: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const sourceSchema = new mongoose.Schema(
  {
    pageUrl: { type: String, trim: true, maxlength: 500, default: '' },
    pageType: { type: String, enum: PAGE_TYPES, default: 'other' },
    referrer: { type: String, trim: true, maxlength: 500, default: '' },
    campaign: { type: String, trim: true, maxlength: 200, default: '' },
    channel: {
      type: String,
      enum: ['website', 'whatsapp', 'walk_in', 'phone', 'admin'],
      default: 'website',
    },
    clickSource: { type: String, trim: true, maxlength: 80, default: '' },
  },
  { _id: false }
);

const enquirySchema = new mongoose.Schema(
  {
    enquiryId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ENQUIRY_TYPES,
      default: 'vehicle_enquiry',
      required: true,
    },
    status: {
      type: String,
      enum: ENQUIRY_STATUSES,
      default: 'New',
    },
    customerName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    mobile: {
      type: String,
      trim: true,
      maxlength: 20,
      default: '',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 160,
      default: '',
    },
    // Backward-compatible nested customer object kept synced with top-level fields
    customer: {
      name: { type: String, trim: true, maxlength: 120, default: '' },
      mobile: { type: String, trim: true, maxlength: 20, default: '' },
      email: { type: String, trim: true, lowercase: true, maxlength: 160, default: '' },
    },
    message: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    preferredContact: {
      type: String,
      enum: PREFERRED_CONTACTS,
      default: 'Phone',
    },
    preferredTimeSlot: {
      type: String,
      enum: [...TIME_SLOTS, ''],
      default: '',
    },
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      default: null,
    },
    vehicleSnapshot: {
      type: vehicleSnapshotSchema,
      default: undefined,
    },
    source: {
      type: sourceSchema,
      default: () => ({}),
    },
    isWhatsAppClick: {
      type: Boolean,
      default: false,
    },
    ipHash: {
      type: String,
      trim: true,
      default: '',
      select: false,
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
      select: false,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: 120,
      default: undefined,
    },
    duplicateKey: {
      type: String,
      trim: true,
      default: '',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: [noteSchema],
      default: [],
    },
    followUpAt: {
      type: Date,
      default: null,
    },
    followUps: {
      type: [followUpSchema],
      default: [],
    },
    linkedSale: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sale',
      default: null,
    },
    convertedAt: {
      type: Date,
      default: null,
    },
    history: {
      type: [historySchema],
      default: [],
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

enquirySchema.pre('validate', function syncCustomerFields(next) {
  if (!this.customerName && this.customer?.name) {
    this.customerName = this.customer.name;
  }
  if (!this.mobile && this.customer?.mobile) {
    this.mobile = this.customer.mobile;
  }
  if (!this.email && this.customer?.email) {
    this.email = this.customer.email;
  }

  this.customer = {
    name: this.customerName || '',
    mobile: this.mobile || '',
    email: this.email || '',
  };

  if (this.type === 'whatsapp_click') {
    this.isWhatsAppClick = true;
  }

  next();
});

enquirySchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });
enquirySchema.index({ mobile: 1, vehicle: 1, createdAt: -1 });
enquirySchema.index({ type: 1, createdAt: -1 });
enquirySchema.index({ status: 1, createdAt: -1 });
enquirySchema.index({ createdAt: -1 });
enquirySchema.index({ vehicle: 1, createdAt: -1 });
enquirySchema.index({ assignedTo: 1, status: 1, followUpAt: 1 });
enquirySchema.index({ followUpAt: 1, isDeleted: 1 });
enquirySchema.index({ 'source.pageType': 1, createdAt: -1 });
enquirySchema.index({ 'followUps.status': 1, 'followUps.scheduledAt': 1 });

enquirySchema.statics.ENQUIRY_TYPES = ENQUIRY_TYPES;
enquirySchema.statics.ENQUIRY_STATUSES = ENQUIRY_STATUSES;
enquirySchema.statics.PREFERRED_CONTACTS = PREFERRED_CONTACTS;
enquirySchema.statics.TIME_SLOTS = TIME_SLOTS;

module.exports = mongoose.model('Enquiry', enquirySchema);
