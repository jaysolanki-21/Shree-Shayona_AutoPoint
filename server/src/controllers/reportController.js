const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const reportService = require('../services/reportService');

const buildReportHandler = (reportKey) =>
  asyncHandler(async (req, res) => {
    const result = await reportService.generateReport(reportKey, req.query);

    if (result.format === 'json') {
      return sendResponse(res, {
        statusCode: 200,
        data: result.data,
        message: `${result.data.title} generated`,
      });
    }

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(result.buffer);
  });

module.exports = {
  getInventoryReport: buildReportHandler('inventory'),
  getAvailableVehiclesReport: buildReportHandler('available-vehicles'),
  getSoldVehiclesReport: buildReportHandler('sold-vehicles'),
  getReservedVehiclesReport: buildReportHandler('reserved-vehicles'),
  getEnquiriesReport: buildReportHandler('enquiries'),
  getLeadConversionReport: buildReportHandler('lead-conversion'),
  getMonthlySalesReport: buildReportHandler('monthly-sales'),
  getVehicleCategoriesReport: buildReportHandler('vehicle-categories'),
  getBrandInventoryReport: buildReportHandler('brand-inventory'),
  getPendingFollowUpsReport: buildReportHandler('pending-followups'),
};
