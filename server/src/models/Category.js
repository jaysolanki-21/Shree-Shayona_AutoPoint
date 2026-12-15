const mongoose = require('mongoose');

const imageAssetSchema = new mongoose.Schema(
  {
    url: { type: String, trim: true, default: '' },
    fileId: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    logo: {
      type: imageAssetSchema,
      default: () => ({ url: '', fileId: '' }),
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    order: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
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

categorySchema.index({ isDeleted: 1, isActive: 1, order: 1 });
categorySchema.index({ isPopular: 1, isFeatured: 1 });

module.exports = mongoose.model('Category', categorySchema);
