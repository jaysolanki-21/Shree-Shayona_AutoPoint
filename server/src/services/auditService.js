const AuditLog = require('../models/AuditLog');

const logAudit = async ({
  actor = null,
  action,
  entity,
  entityId = '',
  beforeSummary = null,
  afterSummary = null,
  req = null,
}) => {
  try {
    await AuditLog.create({
      actor,
      action,
      entity,
      entityId: entityId ? String(entityId) : '',
      beforeSummary,
      afterSummary,
      ip: req ? req.ip || req.headers['x-forwarded-for'] || '' : '',
      userAgent: req ? req.get('user-agent') || '' : '',
      userAt: new Date(),
    });
  } catch (err) {
    // Audit logging should not crash the request flow
  }
};

module.exports = {
  logAudit,
};
