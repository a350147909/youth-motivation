const logger = require('../utils/logger')
const { formatResponse } = require('../utils/helpers')
const { HTTP_STATUS } = require('../constants')

// Base error class
class AppError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message)
    this.statusCode = statusCode
    this.code = code
    this.message = message
    this.details = details
    Error.captureStackTrace(this, this.constructor)
  }
}

// Specific error classes
class ValidationError extends AppError {
  constructor(message, details = null) {
    super(HTTP_STATUS.BAD_REQUEST, HTTP_STATUS.BAD_REQUEST, message, details)
  }
}

class NotFoundError extends AppError {
  constructor(message = '资源不存在') {
    super(HTTP_STATUS.NOT_FOUND, HTTP_STATUS.NOT_FOUND, message)
  }
}

class AuthError extends AppError {
  constructor(message = '认证失败') {
    super(HTTP_STATUS.UNAUTHORIZED, HTTP_STATUS.UNAUTHORIZED, message)
  }
}

class BusinessError extends AppError {
  constructor(message, statusCode = HTTP_STATUS.BAD_REQUEST) {
    super(statusCode, statusCode, message)
  }
}

// Express error middleware
function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    logger.error(`[${err.constructor.name}] ${err.message}`, {
      statusCode: err.statusCode,
      code: err.code,
      details: err.details
    })
    res.status(err.statusCode).json(
      formatResponse(err.code, err.message, err.details)
    )
  } else {
    logger.error('Unhandled error:', err)
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json(
      formatResponse(HTTP_STATUS.INTERNAL_SERVER_ERROR, '服务器内部错误')
    )
  }
}

module.exports = {
  AppError,
  ValidationError,
  NotFoundError,
  AuthError,
  BusinessError,
  errorHandler
}
