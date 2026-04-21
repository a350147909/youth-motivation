const { rateLimit, ipKeyGenerator } = require('express-rate-limit')
const { RateLimit: RateLimitModel } = require('../models')
const config = require('../config')
const logger = require('../utils/logger')
const { formatResponse } = require('../utils/helpers')
const { HTTP_STATUS } = require('../constants')

/**
 * 通用接口限流：单IP 60次/分钟
 * PRD 9.3: 接口级别限流：单IP 60次/分钟（通用接口）
 */
const generalLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  limit: config.rateLimit.max,
  message: formatResponse(HTTP_STATUS.TOO_MANY_REQUESTS, '操作过于频繁，请稍后再试'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return ipKeyGenerator(req, req.ip || req.connection.remoteAddress)
  }
})

/**
 * 授权码验证接口限流：单IP 30次/分钟
 * PRD 9.3: 授权码验证接口 30次/分钟
 * API限流表: 授权码验证 单IP 30次/分钟
 */
const authCodeLimiter = rateLimit({
  windowMs: config.rateLimit.authCode.windowMs,
  limit: config.rateLimit.authCode.max,
  message: formatResponse(HTTP_STATUS.TOO_MANY_REQUESTS, '操作过于频繁，请稍后再试'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return ipKeyGenerator(req, req.ip || req.connection.remoteAddress)
  }
})

/**
 * 提交测评限流：单设备 100次/天
 * PRD 6.1: 每日测评次数限制：每设备每天最多100次
 * API限流表: 提交测评 单设备 100次/天
 */
const submitAssessmentLimiter = rateLimit({
  windowMs: config.rateLimit.submitAssessment.windowMs,
  limit: config.rateLimit.submitAssessment.max,
  message: formatResponse(HTTP_STATUS.TOO_MANY_REQUESTS, '今日测评次数已达上限，请明天再试'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const visitorId = req.headers.authorization?.replace('Bearer ', '') || ipKeyGenerator(req, req.ip)
    return `submit_${visitorId}`
  }
})

/**
 * 管理员登录限流：5分钟内最多5次失败尝试
 * PRD 9.3: 登录失败限流：5分钟内最多5次失败尝试
 */
const adminLoginLimiter = rateLimit({
  windowMs: config.rateLimit.adminLogin.windowMs,
  limit: config.rateLimit.adminLogin.max,
  message: formatResponse(HTTP_STATUS.TOO_MANY_REQUESTS, '登录失败次数过多，请5分钟后再试'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return `login_${ipKeyGenerator(req, req.ip)}`
  },
  skipSuccessfulRequests: true // Only count failed attempts
})

/**
 * 临时ID限流：单IP 50次/天 + 单会话10次
 * PRD 6.2: 临时ID限流策略（组合限流）
 *   - IP维度：同一IP每天最多50次测评
 *   - 临时ID维度：每个临时ID会话最多10次测评
 */
const tempIdIpLimiter = rateLimit({
  windowMs: config.rateLimit.tempIdIp.windowMs,
  limit: config.assessment.ipLimit || config.rateLimit.tempIdIp.max,
  message: formatResponse(HTTP_STATUS.TOO_MANY_REQUESTS, '今日测评次数已达上限，请明天再试'),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return `tempip_${ipKeyGenerator(req, req.ip)}`
  }
})

/**
 * 基于数据库的设备每日限流检查
 * 使用rate_limits表跟踪每设备每天的测评提交次数
 * @param {string} keyType - 'visitor' | 'ip' | 'temp'
 * @param {string} keyValue - 设备ID或IP
 * @param {number} limit - 每日上限
 * @returns {Promise<{allowed: boolean, remaining: number}>}
 */
async function checkDailyLimit(keyType, keyValue, limit) {
  const now = new Date()
  const resetAt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)

  try {
    let record = await RateLimitModel.findOne({
      where: { keyType, keyValue }
    })

    if (!record) {
      record = await RateLimitModel.create({
        keyType,
        keyValue,
        count: 0,
        resetAt
      })
    }

    // 如果已过重置时间，重置计数
    if (record.resetAt && new Date(record.resetAt) < now) {
      await record.update({ count: 0, resetAt })
      record.count = 0
    }

    if (record.count >= limit) {
      return { allowed: false, remaining: 0 }
    }

    await record.update({ count: record.count + 1 })
    return { allowed: true, remaining: limit - record.count - 1 }
  } catch (error) {
    logger.error('Rate limit check error - failing open:', error)
    return { allowed: true, remaining: limit }
  }
}

/**
 * 提交测评的每日设备限流中间件
 * 检查visitorId对应的每日测评次数（100次/天）
 */
async function dailyDeviceLimiter(req, res, next) {
  try {
    const visitorId = req.visitorId
    if (!visitorId) {
      return res.status(HTTP_STATUS.UNAUTHORIZED).json(formatResponse(HTTP_STATUS.UNAUTHORIZED, '未提供认证Token'))
    }

    // 判断是否是临时ID
    const isTempId = visitorId.startsWith('temp_')
    const keyType = isTempId ? 'temp' : 'visitor'
    const limit = isTempId ? config.assessment.tempIdLimit || 10 : config.assessment.dailyLimit || 100

    // 临时ID需要同时检查IP限制和临时ID限制
    if (isTempId) {
      const ipKey = req.ip || req.connection.remoteAddress
      const [ipResult, tempResult] = await Promise.all([
        checkDailyLimit('ip', ipKey, config.assessment.ipLimit || 50),
        checkDailyLimit('temp', visitorId, config.assessment.tempIdLimit || 10)
      ])

      if (!ipResult.allowed) {
        return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json(
          formatResponse(HTTP_STATUS.TOO_MANY_REQUESTS, '今日测评次数已达上限，请明天再试')
        )
      }
      if (!tempResult.allowed) {
        return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json(
          formatResponse(HTTP_STATUS.TOO_MANY_REQUESTS, '当前会话测评次数已达上限')
        )
      }
      next()
    } else {
      const result = await checkDailyLimit(keyType, visitorId, limit)
      if (!result.allowed) {
        return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json(
          formatResponse(HTTP_STATUS.TOO_MANY_REQUESTS, '今日测评次数已达上限，请明天再试')
        )
      }
      next()
    }
  } catch (err) {
    logger.error('Daily device limiter error:', err)
    return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json(
      formatResponse(HTTP_STATUS.INTERNAL_SERVER_ERROR, '限流检查失败，请稍后重试')
    )
  }
}

module.exports = {
  generalLimiter,
  authCodeLimiter,
  submitAssessmentLimiter,
  adminLoginLimiter,
  tempIdIpLimiter,
  checkDailyLimit,
  dailyDeviceLimiter
}