const { validationResult } = require('express-validator')
const { formatResponse } = require('../utils/helpers')
const { HTTP_STATUS, ERROR_MESSAGES, AUTH_CODE_PATTERN, VALID_VERSIONS } = require('../constants')
const assessmentService = require('../services/assessmentService')
const { AppError } = require('../middleware/errorHandler')

const { BAD_REQUEST } = HTTP_STATUS
const { REQUEST_PARAM_ERROR, INVALID_VERSION, AUTH_CODE_INVALID } = ERROR_MESSAGES

async function handleResult(promise, res) {
  try {
    const data = await promise
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.statusCode).json(formatResponse(err.code, err.message, err.details))
    } else {
      throw err
    }
  }
}

exports.deviceAuth = async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  const { visitorId, source } = req.body
  return handleResult(
    assessmentService.authenticateDevice(visitorId, req.ip, req.headers['user-agent'], source || req.query.source || 'direct'),
    res
  )
}

exports.getQuestions = async (req, res) => {
  const { version } = req.params

  if (!VALID_VERSIONS.includes(version)) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, INVALID_VERSION))
  }

  return handleResult(
    assessmentService.getQuestionsByVersion(version),
    res
  )
}

exports.submitAssessment = async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  const { version, answers } = req.body
  if (!VALID_VERSIONS.includes(version)) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, INVALID_VERSION))
  }

  return handleResult(
    assessmentService.submitAssessment(req.user.id, version, answers),
    res
  )
}

exports.getAssessment = async (req, res) => {
  return handleResult(
    assessmentService.getAssessmentWithCombo(req.params.id, req.user.id),
    res
  )
}

exports.validateAuthCode = async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  const { code, assessmentId } = req.body

  if (!code || !AUTH_CODE_PATTERN.test(code)) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, AUTH_CODE_INVALID, { error: 'AUTH_CODE_INVALID' }))
  }

  return handleResult(
    assessmentService.validateAuthCode(code, assessmentId, req.user.id),
    res
  )
}

exports.getAssessmentHistory = async (req, res) => {
  return handleResult(
    assessmentService.getAssessmentHistory(req.user.id),
    res
  )
}

exports.getSiblingAssessment = async (req, res) => {
  return handleResult(
    assessmentService.getSiblingAssessment(req.user.id, req.user.visitorId, req.params.id),
    res
  )
}

exports.canUnlockCombo = async (req, res) => {
  return handleResult(
    assessmentService.canUnlockCombo(req.params.id, req.user.id),
    res
  )
}

exports.getAssessmentByAuthCode = async (req, res) => {
  const { code } = req.params

  if (!code || !AUTH_CODE_PATTERN.test(code)) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, AUTH_CODE_INVALID))
  }

  return handleResult(
    assessmentService.getAssessmentByAuthCode(code, req.user.id),
    res
  )
}

exports.getComboReport = async (req, res) => {
  return handleResult(
    assessmentService.getComboReport(req.params.id, req.user.id),
    res
  )
}

exports.generateShareImage = async (req, res) => {
  const { id } = req.params
  const { type = 'single' } = req.query

  return handleResult(
    assessmentService.generateShareData(id, req.visitorId, req.protocol, req.get && req.get('host'), type),
    res
  )
}