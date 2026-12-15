const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const saleService = require('../services/saleService');

const listSales = asyncHandler(async (req, res) => {
  const { items, summary, meta } = await saleService.listSales(req.query);
  return sendResponse(res, {
    statusCode: 200,
    data: items,
    meta: { ...meta, summary },
    message: 'Sales records fetched',
  });
});

const getSale = asyncHandler(async (req, res) => {
  const sale = await saleService.getSaleById(req.params.id);
  return sendResponse(res, {
    statusCode: 200,
    data: sale,
    message: 'Sale record fetched',
  });
});

const recordSale = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const sale = await saleService.recordSale(req.body, req.user, io, req);
  return sendResponse(res, {
    statusCode: 201,
    data: sale,
    message: 'Sale recorded successfully',
  });
});

const reverseSale = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const sale = await saleService.reverseSale(req.params.id, req.body, req.user.id, io, req);
  return sendResponse(res, {
    statusCode: 200,
    data: sale,
    message: 'Sale reversed and vehicle restored safely',
  });
});

const exportSales = asyncHandler(async (req, res) => {
  const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
  const { buffer, contentType, filename } = await saleService.exportSales(req.query, format);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(buffer);
});

module.exports = {
  listSales,
  getSale,
  recordSale,
  reverseSale,
  exportSales,
};
