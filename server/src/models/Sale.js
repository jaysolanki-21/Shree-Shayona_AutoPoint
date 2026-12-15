const mongoose = require('mongoose');

const vehicleSnapshotSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: '' },
    brand: { type: String, trim: true, default: '' },
    model: { type: String, trim: true, default: '' },
    variant: { type: String, trim: true, default: '' },
    manufactureYear: { type: Number, default: null },
    registrationYear: { type: Number, default: null },
    kmDriven: { type: Number, default: null },
    colour: { type: String, trim: true, default: '' },
    slug: { type: String, trim: true, default: '' },
    thumbnailUrl: { type: String, trim: true, default: '' },
    askingPrice: { type: Number, default: null },
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema(
  {
    saleId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      required: true,
      index: true,
    },
    vehicleSnapshot: {
      type: vehicleSnapshotSchema,
      default: () => ({}),
    },
    enquiry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Enquiry',
      default: null,
      index: true,
    },
    finalPrice: {
      type: Number,
      required: true,
      min: 1,
    },
    saleDate: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Other', ''],
      default: '',
    },
    buyer: {
      name: { type: String, required: true, trim: true, maxlength: 120 },
      mobile: { type: String, required: true, trim: true, maxlength: 20 },
      email: { type: String, trim: true, lowercase: true, maxlength: 160, default: '' },
      address: { type: String, trim: true, maxlength: 400, default: '' },
      remarks: { type: String, trim: true, maxlength: 600, default: '' },
    },
    soldBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },
    isReversed: {
      type: Boolean,
      default: false,
      index: true,
    },
    reversedAt: {
      type: Date,
      default: null,
    },
    reversedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reversalReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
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

saleSchema.index(
  { vehicle: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false, isReversed: false } }
);
saleSchema.index({ isDeleted: 1, isReversed: 1, saleDate: -1 });
saleSchema.index({ soldBy: 1, saleDate: -1 });

module.exports = mongoose.model('Sale', saleSchema);
