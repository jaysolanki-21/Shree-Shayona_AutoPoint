const sendResponse = (res, { statusCode = 200, data = null, message = 'Success', meta = null } = {}) => {
  return res.status(statusCode).json({
    success: statusCode >= 200 && statusCode < 400,
    data,
    message,
    meta,
  });
};

module.exports = {
  sendResponse,
};
