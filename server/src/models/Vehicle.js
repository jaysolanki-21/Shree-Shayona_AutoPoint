const mongoose = require('mongoose');

const vehicleImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    fileId: { type: String, trim: true, default: '' },
    order: { type: Number, default: 0 },
    isMain: { type: Boolean, default: false },
  },
  { _id: false }
);

const conditionSchema = new mongoose.Schema(
  {
    overall: {
      type: String,
      enum: ['Excellent', 'Good', 'Fair'],
      default: 'Good',
    },
    mechanical: {
      type: String,
      enum: ['Excellent', 'Good', 'Fair'],
      default: 'Good',
    },
    exterior: {
      type: String,
      enum: ['Excellent', 'Good', 'Fair'],
      default: 'Good',
    },
    engine: {
      type: String,
      enum: ['Excellent', 'Good', 'Fair'],
      default: 'Good',
    },
    tyres: {
      type: String,
      enum: ['Excellent', 'Good', 'Fair'],
      default: 'Good',
    },
    battery: {
      type: String,
      enum: ['Excellent', 'Good', 'Fair'],
      default: 'Good',
    },
    serviceHistoryAvailable: {
      type: Boolean,
      default: false,
    },
    conditionDescription: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    // Admin-only inspection notes; never returned on public routes
    inspectionNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
      select: false,
    },
  },
  { _id: false }
);

const privateDocSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 80, default: '' },
    url: { type: String, trim: true, default: '' },
    fileId: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const documentsSchema = new mongoose.Schema(
  {
    insuranceStatus: {
      type: String,
      enum: ['Valid', 'Expired', 'Not Available'],
      default: 'Valid',
    },
    insuranceValidUntil: { type: Date, default: null },
    pucStatus: {
      type: String,
      enum: ['Valid', 'Expired', 'Not Available'],
      default: 'Valid',
    },
    pucValidUntil: { type: Date, default: null },
    registrationState: { type: String, trim: true, uppercase: true, default: 'GJ' },
    rtoCode: { type: String, trim: true, uppercase: true, default: 'GJ05' },
    registrationNumberMasked: { type: String, trim: true, default: 'GJ05 ••••' },
    documentsVerified: { type: Boolean, default: false },
    // Admin-only document references; never exposed publicly
    privateDocumentUrls: {
      type: [privateDocSchema],
      default: [],
      select: false,
    },
  },
  { _id: false }
);

const vehicleSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      required: true,
      index: true,
    },
    model: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    variant: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    previousSlugs: {
      type: [String],
      default: [],
      index: true,
      select: false,
    },
    manufactureYear: {
      type: Number,
      required: true,
      min: 1990,
      max: 2100,
    },
    registrationYear: {
      type: Number,
      required: true,
      min: 1990,
      max: 2100,
    },
    // Admin-only purchase cost; never exposed in public APIs
    purchasePrice: {
      type: Number,
      min: 0,
      default: null,
      select: false,
    },
    price: {
      type: Number,
      required: true,
      min: 1000,
    },
    isNegotiable: {
      type: Boolean,
      default: true,
    },
    discountNote: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    engineCC: {
      type: Number,
      required: true,
      min: 0,
      max: 2500,
    },
    engineType: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    kmDriven: {
      type: Number,
      required: true,
      min: 0,
    },
    fuelType: {
      type: String,
      enum: ['Petrol', 'Electric', 'CNG', 'Hybrid'],
      default: 'Petrol',
      required: true,
    },
    transmission: {
      type: String,
      enum: ['Manual', 'Automatic', 'Semi-Automatic'],
      default: 'Manual',
      required: true,
    },
    colour: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    ownership: {
      type: String,
      enum: ['1', '2', '3', '4', '5+'],
      default: '1',
      required: true,
    },
    mileage: {
      type: Number,
      min: 0,
      default: null,
    },
    condition: {
      type: conditionSchema,
      default: () => ({}),
    },
    description: {
      type: String,
      trim: true,
      maxlength: 4000,
      default: '',
    },
    highlights: {
      type: [String],
      default: [],
    },
    documents: {
      type: documentsSchema,
      default: () => ({}),
    },
    // Admin-only full registration number; never selected or returned on public routes
    registrationNumberFull: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      select: false,
    },
    images: {
      type: [vehicleImageSchema],
      default: [],
    },
    location: {
      type: String,
      trim: true,
      default: 'Katargam, Surat',
    },
    status: {
      type: String,
      enum: ['available', 'reserved', 'sold'],
      default: 'available',
      index: true,
    },
    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },
    isPublished: {
      type: Boolean,
      default: true,
      index: true,
    },
    seoTitle: {
      type: String,
      trim: true,
      maxlength: 160,
      default: '',
    },
    seoDescription: {
      type: String,
      trim: true,
      maxlength: 320,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

vehicleSchema.index({ isDeleted: 1, isPublished: 1, status: 1, createdAt: -1 });
vehicleSchema.index({ isDeleted: 1, isPublished: 1, status: 1, category: 1 });
vehicleSchema.index({ isDeleted: 1, isPublished: 1, status: 1, brand: 1 });
vehicleSchema.index({ isDeleted: 1, isPublished: 1, status: 1, price: 1 });
vehicleSchema.index({ isDeleted: 1, isPublished: 1, status: 1, manufactureYear: -1 });
vehicleSchema.index({ isDeleted: 1, isPublished: 1, status: 1, kmDriven: 1 });
vehicleSchema.index({ isDeleted: 1, isPublished: 1, status: 1, location: 1 });
vehicleSchema.index({ brand: 1, category: 1, manufactureYear: -1 });
vehicleSchema.index({ isFeatured: 1, isPublished: 1, status: 1 });
vehicleSchema.index({ model: 'text', variant: 'text', description: 'text', colour: 'text' });

module.exports = mongoose.model('Vehicle', vehicleSchema);
