const express = require('express');
const publicController = require('../controllers/publicController');
const vehiclePublicRoutes = require('./vehiclePublicRoutes');
const enquiryPublicRoutes = require('./enquiryPublicRoutes');

const router = express.Router();

const publicCacheHeaders = (req, res, next) => {
  if (req.method === 'GET') {
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
  }
  next();
};

router.get('/settings', publicCacheHeaders, publicController.getSettings);
router.get('/brands', publicCacheHeaders, publicController.getBrands);
router.get('/categories', publicCacheHeaders, publicController.getCategories);
router.get('/seo/meta', publicCacheHeaders, publicController.getSeoMeta);
router.use('/vehicles', vehiclePublicRoutes);
router.use('/enquiries', enquiryPublicRoutes);

module.exports = router;
