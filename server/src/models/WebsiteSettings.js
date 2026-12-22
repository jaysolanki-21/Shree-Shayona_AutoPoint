const mongoose = require('mongoose');

const imageAssetSchema = new mongoose.Schema(
  {
    url: { type: String, trim: true, default: '' },
    fileId: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 140, default: '' },
    subtitle: { type: String, trim: true, maxlength: 280, default: '' },
    image: { type: imageAssetSchema, default: () => ({ url: '', fileId: '' }) },
    link: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
  },
  { _id: true }
);

const testimonialSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, trim: true, maxlength: 100 },
    text: { type: String, required: true, trim: true, maxlength: 600 },
    image: { type: imageAssetSchema, default: () => ({ url: '', fileId: '' }) },
    consentGiven: { type: Boolean, required: true, default: false },
    isApproved: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { _id: true }
);

const websiteSettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'main',
      unique: true,
      immutable: true,
    },
    shopName: {
      type: String,
      trim: true,
      default: 'SHREE SHAYONA AUTO POINT',
    },
    heroTitle: {
      type: String,
      trim: true,
      default: 'Find Your Perfect Ride.',
    },
    heroDescription: {
      type: String,
      trim: true,
      default:
        'Explore new and second-hand motorcycles and scooters at SHREE SHAYONA AUTO POINT, Katargam, Surat.',
    },
    logo: {
      type: imageAssetSchema,
      default: () => ({ url: '', fileId: '' }),
    },
    logoDisplayMode: {
      type: String,
      enum: ['logo_only', 'wordmark_only', 'both'],
      default: 'both',
    },
    theme: {
      type: String,
      enum: ['default_red', 'dark_premium', 'light_modern', 'sporty'],
      default: 'default_red',
    },
    sectionVisibility: {
      headerLogo: { type: Boolean, default: true },
      headerWordmark: { type: Boolean, default: true },
      heroSection: { type: Boolean, default: true },
      heroBackgroundImage: { type: Boolean, default: true },
      heroTitle: { type: Boolean, default: true },
      heroDescription: { type: Boolean, default: true },
      heroCtaButtons: { type: Boolean, default: true },
      trustStrip: { type: Boolean, default: true },
      featuredVehicles: { type: Boolean, default: true },
      categoriesSection: { type: Boolean, default: true },
      recentVehicles: { type: Boolean, default: true },
      whyChooseUs: { type: Boolean, default: true },
      howItWorks: { type: Boolean, default: true },
      aboutSection: { type: Boolean, default: true },
      contactSection: { type: Boolean, default: true },
      footerSection: { type: Boolean, default: true },
    },
    maintenanceMode: {
      enabled: { type: Boolean, default: false },
      message: {
        type: String,
        trim: true,
        maxlength: 400,
        default: 'We are currently upgrading our website to serve you better. Please visit us again shortly.',
      },
      updatedAt: { type: Date, default: null },
      updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    },
    heroCtaLabel: {
      type: String,
      trim: true,
      default: 'Browse Inventory',
    },
    heroCtaLink: {
      type: String,
      trim: true,
      default: '/vehicles',
    },
    heroImage: {
      type: imageAssetSchema,
      default: () => ({ url: '', fileId: '' }),
    },
    heroMobileImage: {
      type: imageAssetSchema,
      default: () => ({ url: '', fileId: '' }),
    },
    heroFocalPoint: {
      type: String,
      enum: ['center', 'top', 'bottom', 'left', 'right'],
      default: 'center',
    },
    heroIsActive: {
      type: Boolean,
      default: true,
    },
    banners: {
      type: [bannerSchema],
      default: [],
    },
    featuredVehicleIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' }],
      default: [],
    },
    testimonials: {
      type: [testimonialSchema],
      default: [],
    },
    aboutContent: {
      heading: {
        type: String,
        trim: true,
        default: 'Decades of Neighbourhood Two-Wheeler Dealing in Katargam',
      },
      body: {
        type: String,
        trim: true,
        default:
          'Shree Shayona Auto Point is a two-wheeler dealership in Katargam, Surat, operating since 1996. Explore available motorcycles and scooters online and visit our showroom to inspect vehicles and complete deals in person.',
      },
      establishedYear: {
        type: Number,
        default: 1996,
      },
      highlights: {
        type: [String],
        default: [
          'Two-wheeler dealership in Katargam, Surat since 1996',
          'In-person vehicle viewing and showroom test rides',
          'Direct dealing with our showroom team — no online payments',
        ],
      },
      images: {
        type: [imageAssetSchema],
        default: [],
      },
    },
    approvedClaims: {
      vehicleInspection: { type: Boolean, default: false },
      rcVerification: { type: Boolean, default: false },
      insuranceVerification: { type: Boolean, default: false },
      pucVerification: { type: Boolean, default: false },
      rtoTransferSupport: { type: Boolean, default: false },
      newVehicleWarranty: { type: Boolean, default: false },
      authorisedDealerStatus: { type: Boolean, default: false },
      customerTestimonials: { type: Boolean, default: false },
    },
    phone: {
      type: String,
      trim: true,
      default: '8000877000',
    },
    secondaryPhone: {
      type: String,
      trim: true,
      default: '',
    },
    whatsapp: {
      type: String,
      trim: true,
      default: '8000877000',
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default:
        'Shop No. 2/4, Sardar Complex, Near New Police Station, Near Vrundavandham Society, Katargam, Surat, Gujarat – 395004, India.',
    },
    hours: {
      type: String,
      trim: true,
      default: 'Monday – Sunday: 10:00 AM – 8:00 PM',
    },
    openingTime: {
      type: String,
      trim: true,
      default: '10:00 AM',
    },
    closingTime: {
      type: String,
      trim: true,
      default: '8:00 PM',
    },
    weeklyOffDays: {
      type: String,
      trim: true,
      default: '',
    },
    mapLink: {
      type: String,
      trim: true,
      default: 'https://maps.app.goo.gl/NBeC8tydDzuSniTC8',
    },
    mapEmbedUrl: {
      type: String,
      trim: true,
      default:
        'https://www.google.com/maps?q=loc:21.2172325,72.8307148+(Shree%20Shayona%20Auto%20Point)&z=17&output=embed',
    },
    whatsappEnabled: {
      type: Boolean,
      default: true,
    },
    floatingWhatsappEnabled: {
      type: Boolean,
      default: true,
    },
    callbackEnabled: {
      type: Boolean,
      default: true,
    },
    responseTimeMessage: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    showContactPageMap: {
      type: Boolean,
      default: true,
    },
    showContactPageHours: {
      type: Boolean,
      default: true,
    },
    socialLinks: {
      instagram: { type: String, trim: true, default: '' },
      facebook: { type: String, trim: true, default: '' },
      youtube: { type: String, trim: true, default: '' },
    },
    seoDefaults: {
      title: {
        type: String,
        trim: true,
        default: 'Shree Shayona Auto Point | Two-Wheelers in Katargam, Surat',
      },
      description: {
        type: String,
        trim: true,
        default:
          'Explore new and second-hand motorcycles and scooters at Shree Shayona Auto Point, Katargam, Surat.',
      },
      keywords: {
        type: [String],
        default: ['used bikes surat', 'second hand scooter katargam', 'shree shayona auto point'],
      },
      ogImage: {
        type: imageAssetSchema,
        default: () => ({ url: '', fileId: '' }),
      },
      canonicalDomain: {
        type: String,
        trim: true,
        default: '',
      },
    },
    notificationPrefs: {
      emailOnEnquiry: { type: Boolean, default: false },
      soundEnabled: { type: Boolean, default: true },
    },
    securityPrefs: {
      maxLoginAttempts: { type: Number, default: 5, min: 3, max: 15 },
      lockMinutes: { type: Number, default: 15, min: 5, max: 60 },
    },
    // CMS Draft / Publish workflow
    cmsStatus: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
    },
    cmsDraft: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    cmsPreviousVersion: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    cmsPublishedAt: {
      type: Date,
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('WebsiteSettings', websiteSettingsSchema);
