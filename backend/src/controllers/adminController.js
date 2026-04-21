const { validationResult } = require('express-validator')
const { formatResponse } = require('../utils/helpers')
const { HTTP_STATUS, ERROR_MESSAGES } = require('../constants')
const { BAD_REQUEST, NOT_FOUND } = HTTP_STATUS
const { REQUEST_PARAM_ERROR, PASSWORD_REQUIRED, USER_NOT_EXIST } = ERROR_MESSAGES
const { parsePagination } = require('../utils/pagination')
const { AppError } = require('../middleware/errorHandler')
const adminService = require('../services/adminService')
const statsService = require('../services/statsService')
const authCodeService = require('../services/authCodeService')
const assessmentManagementService = require('../services/assessmentManagementService')
const exportService = require('../services/exportService')

function handleServiceError(err, res, next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json(formatResponse(err.code, err.message, err.details))
  }
  if (typeof next === 'function') {
    next(err)
  } else {
    throw err
  }
}

exports.login = async (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  try {
    const data = await adminService.login(req.body.username, req.body.password, req.ip)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.logout = async (req, res, next) => {
  try {
    await adminService.logout(req.admin.adminId, req.ip)
    res.json(formatResponse(0, 'success'))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getOverview = async (req, res, next) => {
  try {
    const data = await statsService.getStats()
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getTrends = async (req, res, next) => {
  try {
    const data = await statsService.getTrends(req.query)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.generateAuthCodes = async (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  try {
    const data = await authCodeService.generateAuthCodes(req.admin.adminId, req.body.version, req.body.count)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getAuthCodes = async (req, res, next) => {
  try {
    const { version, status, keyword, startDate, endDate } = req.query
    const pagination = parsePagination(req.query)
    const data = await authCodeService.getAuthCodes({ version, status, keyword, startDate, endDate }, pagination)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getUsers = async (req, res, next) => {
  try {
    const { keyword, startDate, endDate } = req.query
    const pagination = parsePagination(req.query)
    const data = await adminService.getUsers({ keyword, startDate, endDate }, pagination)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getAssessments = async (req, res, next) => {
  try {
    const { version, type, typeResult, startDate, endDate, keyword } = req.query
    const pagination = parsePagination(req.query)
    const data = await assessmentManagementService.getAssessments(
      { version, type, typeResult, startDate, endDate, keyword },
      pagination
    )
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getDeletedAssessments = async (req, res, next) => {
  try {
    const { version, type, typeResult, startDate, endDate, keyword } = req.query
    const pagination = parsePagination(req.query)
    const filters = { version, type, typeResult, startDate, endDate, keyword }
    const data = await assessmentManagementService.getDeletedAssessments(filters, pagination)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.deleteAssessment = async (req, res, next) => {
  const { id } = req.params
  const { password, reason } = req.body

  if (!password) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, PASSWORD_REQUIRED))
  }

  try {
    await assessmentManagementService.deleteAssessment(req.admin.adminId, password, id, reason)
    res.json(formatResponse(0, 'success'))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.restoreAssessment = async (req, res, next) => {
  try {
    const data = await assessmentManagementService.restoreAssessment(req.params.id, req.admin.adminId)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.deleteAuthCode = async (req, res, next) => {
  try {
    await authCodeService.deleteAuthCode(req.params.id, req.admin.adminId)
    res.json(formatResponse(0, 'success'))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getUser = async (req, res, next) => {
  try {
    const data = await assessmentManagementService.getUser(req.params.id)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getDistribution = async (req, res, next) => {
  try {
    const data = await statsService.getDistribution()
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getUserAssessments = async (req, res, next) => {
  try {
    const pagination = parsePagination(req.query)
    const data = await assessmentManagementService.getUserAssessments(req.params.id, pagination)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getAssessment = async (req, res, next) => {
  try {
    const data = await assessmentManagementService.getAssessment(req.params.id, req.admin.isSuperAdmin)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.exportAssessments = async (req, res, next) => {
  try {
    const { startDate, endDate, version, type } = req.query
    const result = await exportService.exportAssessments({ startDate, endDate, version, type }, req.admin.adminId)
    res.setHeader('Content-Type', result.contentType)
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
    res.setHeader('Content-Length', result.buffer.length)
    res.send(result.buffer)
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.exportAuthCodes = async (req, res, next) => {
  try {
    const { version, status, startDate, endDate } = req.query
    const result = await exportService.exportAuthCodes({ version, status, startDate, endDate }, req.admin.adminId)
    res.setHeader('Content-Type', result.contentType)
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
    res.setHeader('Content-Length', result.buffer.length)
    res.send(result.buffer)
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.exportUserData = async (req, res, next) => {
  try {
    const { format = 'excel' } = req.query
    const result = await exportService.exportUserData(req.params.id, format, req.admin.adminId)
    if (result.userNotFound) {
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, USER_NOT_EXIST))
    }
    res.setHeader('Content-Type', result.contentType)
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`)
    res.setHeader('Content-Length', result.buffer.length)
    res.send(result.buffer)
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.createAdmin = async (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  try {
    const { username, password, isSuperAdmin } = req.body
    const data = await adminService.createAdmin(req.admin.adminId, username, password, isSuperAdmin)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.getAdmins = async (req, res, next) => {
  try {
    const data = await adminService.getAdmins()
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.changeOwnPassword = async (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  try {
    await adminService.changePassword(req.admin.adminId, req.body.oldPassword, req.body.newPassword)
    res.json(formatResponse(0, 'success'))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.deleteAdmin = async (req, res, next) => {
  try {
    await adminService.deleteAdmin(req.admin.adminId, parseInt(req.params.id))
    res.json(formatResponse(0, 'success'))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}

exports.changeAdminPassword = async (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  try {
    await adminService.resetPassword(req.admin.adminId, parseInt(req.params.id), req.body.newPassword)
    res.json(formatResponse(0, 'success'))
  } catch (err) {
    handleServiceError(err, res, next)
  }
}
