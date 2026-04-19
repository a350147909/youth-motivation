const { validationResult } = require('express-validator')
const models = require('../models')
const { formatResponse } = require('../utils/helpers')
const { HTTP_STATUS, ERROR_MESSAGES, AUTH_CODE_PATTERN, VALID_VERSIONS } = require('../constants')
const assessmentService = require('../services/assessmentService')
const { AppError } = require('../middleware/errorHandler')

const { BAD_REQUEST } = HTTP_STATUS
const { REQUEST_PARAM_ERROR, INVALID_VERSION, AUTH_CODE_INVALID } = ERROR_MESSAGES

function handleServiceResult(promise, res) {
  return promise.then(data => {
    res.json(formatResponse(0, 'success', data))
  }).catch(err => {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json(formatResponse(err.code, err.message, err.details))
    }
    throw err
  })
}

// 设备认证
exports.deviceAuth = async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  const { visitorId, source } = req.body
  return handleServiceResult(
    assessmentService.authenticateDevice(visitorId, req.ip, req.headers['user-agent'], source || req.query.source || 'direct'),
    res
  )
}

// 获取题目
exports.getQuestions = async (req, res) => {
  const { version } = req.params

  if (!VALID_VERSIONS.includes(version)) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, INVALID_VERSION))
  }

  return handleServiceResult(
    assessmentService.getQuestionsByVersion(version),
    res
  )
}

// 提交测评
exports.submitAssessment = async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  const { version, answers } = req.body
  if (!VALID_VERSIONS.includes(version)) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, INVALID_VERSION))
  }

  return handleServiceResult(
    assessmentService.submitAssessment(req.user.id, version, answers),
    res
  )
}

// 获取测评结果
exports.getAssessment = async (req, res) => {
  return handleServiceResult(
    assessmentService.getAssessmentWithCombo(req.params.id, req.user.id),
    res
  )
}

// 验证授权码
exports.validateAuthCode = async (req, res) => {
  const sequelizeInstance = models.sequelize
  const useTransaction = sequelizeInstance && typeof sequelizeInstance.transaction === 'function'
  const t = useTransaction ? await sequelizeInstance.transaction() : null

  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      if (t) await t.rollback()
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
    }

    const { code, assessmentId } = req.body

    if (!code || !AUTH_CODE_PATTERN.test(code)) {
      if (t) await t.rollback()
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, AUTH_CODE_INVALID, { error: 'AUTH_CODE_INVALID' }))
    }

    const result = await assessmentService.validateAuthCode(code, assessmentId, req.user.id, t)
    res.json(formatResponse(0, 'success', result))
  } catch (err) {
    if (err instanceof AppError) {
      return res.status(err.statusCode).json(formatResponse(err.code, err.message, err.details))
    }
    throw err
  }
}

// 获取历史测评记录
exports.getAssessmentHistory = async (req, res) => {
  return handleServiceResult(
    assessmentService.getAssessmentHistory(req.user.id),
    res
  )
}

// 查询同设备上另一版本的测评记录
exports.getSiblingAssessment = async (req, res) => {
  return handleServiceResult(
    assessmentService.getSiblingAssessment(req.user.id, req.user.visitorId, req.params.id),
    res
  )
}

exports.canUnlockCombo = async (req, res) => {
  return handleServiceResult(
    assessmentService.canUnlockCombo(req.params.id, req.user.id),
    res
  )
}

// 通过授权码查找已绑定的报告
exports.getAssessmentByAuthCode = async (req, res) => {
  const { code } = req.params

  if (!code || !AUTH_CODE_PATTERN.test(code)) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, AUTH_CODE_INVALID))
  }

  return handleServiceResult(
    assessmentService.getAssessmentByAuthCode(code, req.user.id),
    res
  )
}

// 获取组合报告
exports.getComboReport = async (req, res) => {
  return handleServiceResult(
    assessmentService.getComboReport(req.params.id, req.user.id),
    res
  )
}

exports.generateShareImage = async (req, res) => {
  const { id } = req.params
  const { type = 'single' } = req.query

  return handleServiceResult(
    assessmentService.generateShareData(id, req.visitorId, req.protocol, req.get && req.get('host'), type),
    res
  )
}
