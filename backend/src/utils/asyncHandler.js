const logger = require('./logger')
const { formatResponse } = require('./helpers')

const asyncHandler = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next)
  } catch (error) {
    logger.error('请求处理错误:', error)
    res.status(500).json(formatResponse(500, '服务器内部错误'))
  }
}

module.exports = asyncHandler