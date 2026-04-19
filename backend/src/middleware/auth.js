const { verifyToken, verifyVisitorToken } = require('../utils/helpers')
const { User, Admin } = require('../models')
const logger = require('../utils/logger')
const { HTTP_STATUS, ERROR_MESSAGES } = require('../constants')
const { UNAUTHORIZED, INTERNAL_SERVER_ERROR, FORBIDDEN } = HTTP_STATUS
const {
  TOKEN_NOT_PROVIDED, INVALID_TOKEN,
  INTERNAL_SERVER_ERROR: INTERNAL_ERR_MSG,
  TOKEN_EXPIRED_OR_INVALID, ADMIN_ACCOUNT_INVALID,
  PERMISSION_DENIED_SUPERADMIN_ONLY
} = ERROR_MESSAGES

// 验证访客Token
async function validateVisitorToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(UNAUTHORIZED).json({ code: UNAUTHORIZED, message: TOKEN_NOT_PROVIDED })
    }

    const token = authHeader.replace('Bearer ', '')
    let visitorId = verifyVisitorToken(token)

    if (!visitorId) {
      visitorId = token
    }

    const user = await User.findOne({ where: { visitorId } })

    if (!user) {
      return res.status(UNAUTHORIZED).json({ code: UNAUTHORIZED, message: INVALID_TOKEN })
    }

    req.user = user
    req.visitorId = visitorId
    next()
  } catch (error) {
    logger.error('Visitor token validation error:', error)
    res.status(INTERNAL_SERVER_ERROR).json({ code: INTERNAL_SERVER_ERROR, message: INTERNAL_ERR_MSG })
  }
}

// 验证管理员Token
async function validateAdminToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(UNAUTHORIZED).json({ code: UNAUTHORIZED, message: TOKEN_NOT_PROVIDED })
    }

    const token = authHeader.replace('Bearer ', '')
    const decoded = verifyToken(token)

    if (!decoded) {
      return res.status(UNAUTHORIZED).json({ code: UNAUTHORIZED, message: TOKEN_EXPIRED_OR_INVALID })
    }

    const admin = await Admin.findByPk(decoded.adminId)
    if (!admin || !admin.isActive) {
      return res.status(UNAUTHORIZED).json({ code: UNAUTHORIZED, message: ADMIN_ACCOUNT_INVALID })
    }

    req.admin = decoded
    next()
  } catch (error) {
    logger.error('Admin token validation error:', error)
    res.status(INTERNAL_SERVER_ERROR).json({ code: INTERNAL_SERVER_ERROR, message: INTERNAL_ERR_MSG })
  }
}

async function requireSuperAdmin(req, res, next) {
  try {
    const admin = await Admin.findByPk(req.admin.adminId)
    if (!admin || !admin.isSuperAdmin) {
      return res.status(FORBIDDEN).json({ code: FORBIDDEN, message: PERMISSION_DENIED_SUPERADMIN_ONLY })
    }
    next()
  } catch (error) {
    logger.error('Super admin check error:', error)
    res.status(INTERNAL_SERVER_ERROR).json({ code: INTERNAL_SERVER_ERROR, message: INTERNAL_ERR_MSG })
  }
}

module.exports = {
  validateVisitorToken,
  validateAdminToken,
  requireSuperAdmin
}