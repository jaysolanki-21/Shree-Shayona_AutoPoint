const express = require('express');
const publicController = require('../controllers/publicController');
const requireNotInMaintenance = require('../middleware/maintenance');
const validate = require('../middleware/validate');
const {
  publicVehicleQuerySchema,
  batchVehicleQuerySchema,
} = require('../validators/vehicleValidator');

const router = express.Router();

router.use(requireNotInMaintenance);

router.get('/', validate({ query: publicVehicleQuerySchema }), publicController.getVehicles);
router.get('/catalogue.pdf', publicController.getVehiclesCataloguePdf);
router.get('/batch', validate({ query: batchVehicleQuerySchema }), publicController.getVehiclesBatch);
router.get('/:id/similar', publicController.getSimilarVehicles);
router.get('/:slug', publicController.getVehicleBySlug);

module.exports = router;
