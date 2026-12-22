const env = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const settingsService = require('../services/settingsService');
const catalogService = require('../services/catalogService');
const vehicleService = require('../services/vehicleService');
const enquiryService = require('../services/enquiryService');
const cataloguePdfService = require('../services/cataloguePdfService');

const getSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.getPublicSettings();
  return sendResponse(res, {
    statusCode: 200,
    data: settings,
    message: 'Showroom settings fetched',
  });
});

const getBrands = asyncHandler(async (req, res) => {
  const brands = await catalogService.listPublicCatalog('brand');
  return sendResponse(res, {
    statusCode: 200,
    data: brands,
    message: 'Brands fetched',
  });
});

const getCategories = asyncHandler(async (req, res) => {
  const categories = await catalogService.listPublicCatalog('category');
  return sendResponse(res, {
    statusCode: 200,
    data: categories,
    message: 'Categories fetched',
  });
});

const getVehicles = asyncHandler(async (req, res) => {
  const { items, pagination, meta, facets } = await vehicleService.listPublicVehicles(req.query);
  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
  return res.status(200).json({
    success: true,
    data: items,
    message: 'Vehicles fetched',
    meta,
    pagination,
    facets,
  });
});

const getVehicleBySlug = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.getPublicVehicleBySlug(req.params.slug);
  res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
  return sendResponse(res, {
    statusCode: 200,
    data: vehicle,
    message: 'Vehicle details fetched',
  });
});

const getSimilarVehicles = asyncHandler(async (req, res) => {
  const vehicles = await vehicleService.getSimilarVehicles(req.params.id);
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
  return sendResponse(res, {
    statusCode: 200,
    data: vehicles,
    message: 'Similar vehicles fetched',
  });
});

const getVehiclesBatch = asyncHandler(async (req, res) => {
  const vehicles = await vehicleService.getPublicVehiclesByIds(req.query.ids);
  return sendResponse(res, {
    statusCode: 200,
    data: vehicles,
    message: 'Vehicles batch fetched',
  });
});

const resolveCanonicalOrigin = (req) => {
  if (env.isProduction && env.frontendUrl) {
    return env.frontendUrl;
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  return `${proto}://${req.get('host')}`;
};

const getSitemap = asyncHandler(async (req, res) => {
  const baseUrl = resolveCanonicalOrigin(req);
  const vehicles = await vehicleService.getPublicSitemapEntries();

  const staticPaths = ['/', '/vehicles', '/about', '/contact'];
  const urls = [
    ...staticPaths.map(
      (p) => `<url><loc>${baseUrl}${p === '/' ? '/' : p}</loc><changefreq>daily</changefreq></url>`
    ),
    ...vehicles.map(
      (v) =>
        `<url><loc>${baseUrl}/vehicles/${v.slug}</loc><lastmod>${new Date(
          v.updatedAt
        ).toISOString()}</lastmod><changefreq>daily</changefreq></url>`
    ),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
  ].join('\n');

  res.set('Content-Type', 'application/xml; charset=utf-8');
  res.set('Cache-Control', 'public, max-age=300');
  return res.status(200).send(xml);
});

const getRobotsTxt = (req, res) => {
  const baseUrl = resolveCanonicalOrigin(req);
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /admin/',
    'Disallow: /api/',
    'Disallow: /compare',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');

  res.set('Content-Type', 'text/plain; charset=utf-8');
  res.set('Cache-Control', 'public, max-age=3600');
  return res.status(200).send(body);
};

const getSeoMeta = asyncHandler(async (req, res) => {
  const origin = resolveCanonicalOrigin(req);
  const path = String(req.query.path || '/');
  const meta = await vehicleService.getPublicSeoMeta(path, origin);
  res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
  return sendResponse(res, {
    statusCode: 200,
    data: meta,
    message: 'SEO metadata resolved',
  });
});

const respondEnquiry = (res, result) => {
  const message = result.isDuplicate
    ? 'Your enquiry is already registered. Please keep this reference number for future communication.'
    : 'Your enquiry has been submitted successfully. Our team will contact you using your preferred contact method.';

  return res.status(result.isDuplicate ? 200 : 201).json({
    success: true,
    message,
    enquiryId: result.enquiryId,
    duplicate: result.isDuplicate,
    data: result.enquiry,
    meta: { isDuplicate: result.isDuplicate },
  });
};

const submitVehicleEnquiry = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const result = await enquiryService.submitCustomerEnquiry({
    type: 'vehicle_enquiry',
    payload: req.body,
    io,
    req,
  });
  return respondEnquiry(res, result);
});

const submitContactEnquiry = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const result = await enquiryService.submitCustomerEnquiry({
    type: 'contact',
    payload: req.body,
    io,
    req,
  });
  return respondEnquiry(res, result);
});

const submitCallbackEnquiry = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const result = await enquiryService.submitCustomerEnquiry({
    type: 'callback',
    payload: req.body,
    io,
    req,
  });
  return respondEnquiry(res, result);
});

const trackWhatsAppClick = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const result = await enquiryService.trackWhatsAppClick({
    payload: req.body,
    io,
    req,
  });
  return res.status(201).json({
    success: true,
    message: 'WhatsApp click logged',
    enquiryId: result.enquiryId,
    duplicate: false,
    data: result.enquiry,
    meta: { isDuplicate: false },
  });
});

const submitEnquiry = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const result = await enquiryService.createPublicEnquiry(req.body, io, req);
  return respondEnquiry(res, result);
});

const getVehiclesCataloguePdf = asyncHandler(async (req, res) => {
  const buffer = await cataloguePdfService.generateVehicleCataloguePdf();
  const filename = 'Shree-Shayona-Auto-Point-Vehicle-Catalogue.pdf';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', String(buffer.length));
  res.setHeader('Cache-Control', 'no-store');
  res.send(buffer);
});

module.exports = {
  getSettings,
  getBrands,
  getCategories,
  getVehicles,
  getVehicleBySlug,
  getSimilarVehicles,
  getVehiclesBatch,
  getVehiclesCataloguePdf,
  getSitemap,
  getRobotsTxt,
  getSeoMeta,
  submitVehicleEnquiry,
  submitContactEnquiry,
  submitCallbackEnquiry,
  trackWhatsAppClick,
  submitEnquiry,
};
