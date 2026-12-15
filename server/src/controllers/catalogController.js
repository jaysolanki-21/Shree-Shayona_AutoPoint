const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const catalogService = require('../services/catalogService');

const makeCatalogController = (type) => ({
  list: asyncHandler(async (req, res) => {
    const { items, meta } = await catalogService.listAdminCatalog(type, req.query);
    return sendResponse(res, {
      statusCode: 200,
      data: items,
      meta,
      message: `${type} list fetched`,
    });
  }),
  create: asyncHandler(async (req, res) => {
    const item = await catalogService.createCatalogItem(type, req.body, req.user.id, req);
    return sendResponse(res, {
      statusCode: 201,
      data: item,
      message: `${type} created successfully`,
    });
  }),
  update: asyncHandler(async (req, res) => {
    const item = await catalogService.updateCatalogItem(
      type,
      req.params.id,
      req.body,
      req.user.id,
      req
    );
    return sendResponse(res, {
      statusCode: 200,
      data: item,
      message: `${type} updated successfully`,
    });
  }),
  remove: asyncHandler(async (req, res) => {
    await catalogService.softDeleteCatalogItem(type, req.params.id, req.user.id, req);
    return sendResponse(res, {
      statusCode: 200,
      data: null,
      message: `${type} deleted successfully`,
    });
  }),
});

module.exports = {
  brandController: makeCatalogController('brand'),
  categoryController: makeCatalogController('category'),
};
