const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const dashboardService = require('../services/dashboardService');

const getStats = asyncHandler(async (req, res) => {
  const stats = await dashboardService.getDashboardStats(req.user, req.query);
  return sendResponse(res, {
    statusCode: 200,
    data: stats,
    message: 'Dashboard statistics fetched',
  });
});

const getInventoryDistribution = asyncHandler(async (req, res) => {
  const data = await dashboardService.getInventoryDistribution(req.query);
  return sendResponse(res, {
    statusCode: 200,
    data,
    message: 'Inventory distribution fetched',
  });
});

const getMonthlyEnquiries = asyncHandler(async (req, res) => {
  const data = await dashboardService.getMonthlyEnquiries(req.user, req.query);
  return sendResponse(res, {
    statusCode: 200,
    data,
    message: 'Monthly enquiry chart data fetched',
  });
});

const getMonthlySales = asyncHandler(async (req, res) => {
  const data = await dashboardService.getMonthlySales(req.query);
  return sendResponse(res, {
    statusCode: 200,
    data,
    message: 'Monthly sales chart data fetched',
  });
});

const getRecentEnquiries = asyncHandler(async (req, res) => {
  const data = await dashboardService.getRecentEnquiries(req.user, req.query.limit);
  return sendResponse(res, {
    statusCode: 200,
    data,
    message: 'Recent enquiries fetched',
  });
});

const getFollowUps = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboardFollowUps(req.user, req.query.limit);
  return sendResponse(res, {
    statusCode: 200,
    data,
    message: 'Due and overdue follow-ups fetched',
  });
});

const getRecentActivity = asyncHandler(async (req, res) => {
  const activity = await dashboardService.getRecentActivity(req.user);
  return sendResponse(res, {
    statusCode: 200,
    data: activity,
    message: 'Recent activity fetched',
  });
});

const globalSearch = asyncHandler(async (req, res) => {
  const results = await dashboardService.globalAdminSearch(req.user, req.query.q);
  return sendResponse(res, {
    statusCode: 200,
    data: results,
    message: 'Search results fetched',
  });
});

module.exports = {
  getStats,
  getInventoryDistribution,
  getMonthlyEnquiries,
  getMonthlySales,
  getRecentEnquiries,
  getFollowUps,
  getRecentActivity,
  globalSearch,
};
