const { AuditLog } = require('../models')
const logger = require('./logger')

async function logAdminAction(adminId, action, req, details = {}) {
  try {
    await AuditLog.create({
      adminId,
      action,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      details
    })
  } catch (error) {
    logger.error('审计日志记录失败:', error)
  }
}

module.exports = { logAdminAction }
