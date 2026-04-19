const { validationResult } = require('express-validator')
const { Admin, AuditLog, User, Assessment, AuthCode } = require('../models')
const { verifyPassword, formatResponse, generateReport } = require('../utils/helpers')
const { col, Op } = require('sequelize')
const dayjs = require('dayjs')
const XLSX = require('xlsx')
const { versionCodeNames, versionKeyNames, getTypeName } = require('../data/assessmentMeta')
const { HTTP_STATUS, ERROR_MESSAGES } = require('../constants')
const { BAD_REQUEST, FORBIDDEN, NOT_FOUND } = HTTP_STATUS
const {
  REQUEST_PARAM_ERROR, PASSWORD_REQUIRED,
  PASSWORD_VERIFICATION_FAILED, ASSESSMENT_NOT_EXIST,
  RECORD_NOT_EXIST_OR_NOT_DELETED, AUTH_CODE_NOT_EXIST,
  AUTH_CODE_ALREADY_USED, USER_NOT_EXIST
} = ERROR_MESSAGES
const { parsePagination } = require('../utils/pagination')
const { AppError } = require('../middleware/errorHandler')
const adminService = require('../services/adminService')

function handleServiceError(err, res) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json(formatResponse(err.code, err.message, err.details))
  }
  throw err
}

exports.login = async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  try {
    const data = await adminService.login(req.body.username, req.body.password, req.ip)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res)
  }
}

exports.logout = async (req, res) => {
  await adminService.logout(req.admin.adminId, req.ip)
  res.json(formatResponse(0, 'success'))
}

exports.getOverview = async (req, res) => {
  const data = await adminService.getStats()
  res.json(formatResponse(0, 'success', data))
}

exports.getTrends = async (req, res) => {
  const data = await adminService.getTrends(req.query)
  res.json(formatResponse(0, 'success', data))
}

exports.generateAuthCodes = async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  const data = await adminService.generateAuthCodes(req.admin.adminId, req.body.version, req.body.count)
  res.json(formatResponse(0, 'success', data))
}

exports.getAuthCodes = async (req, res) => {
  const { version, status, keyword, startDate, endDate } = req.query
  const pagination = parsePagination(req.query)
  const data = await adminService.getAuthCodes({ version, status, keyword, startDate, endDate }, pagination)
  res.json(formatResponse(0, 'success', data))
}

exports.getUsers = async (req, res) => {
  const { keyword, startDate, endDate } = req.query
  const pagination = parsePagination(req.query)
  const data = await adminService.getUsers({ keyword, startDate, endDate }, pagination)
  res.json(formatResponse(0, 'success', data))
}

exports.getAssessments = async (req, res) => {
  const { version, type, typeResult, startDate, endDate, keyword } = req.query
  const pagination = parsePagination(req.query)
  const data = await adminService.getAssessments({ version, type, typeResult, startDate, endDate, keyword }, pagination)
  res.json(formatResponse(0, 'success', data))
}

exports.getDeletedAssessments = async (req, res) => {
  const { version, type, typeResult, startDate, endDate, keyword } = req.query
  const pagination = parsePagination(req.query)
  const filters = { version, type, typeResult, startDate, endDate, keyword }
  const data = await adminService.getDeletedAssessments(filters, pagination)
  res.json(formatResponse(0, 'success', data))
}

exports.deleteAssessment = async (req, res) => {
  const { id } = req.params
  const { password, reason } = req.body

  if (!password) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, PASSWORD_REQUIRED))
  }

  const admin = await Admin.findByPk(req.admin.adminId)
  const isValid = await verifyPassword(password, admin.passwordHash)

  if (!isValid) {
    return res.status(FORBIDDEN).json(formatResponse(FORBIDDEN, PASSWORD_VERIFICATION_FAILED))
  }

  const assessment = await Assessment.findByPk(id)
  if (!assessment) {
    return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, ASSESSMENT_NOT_EXIST))
  }

  await assessment.update({ isDeleted: 1 })

  await AuditLog.create({
    adminId: req.admin.adminId,
    action: 'DELETE_ASSESSMENT',
    targetType: 'assessment',
    targetId: id,
    details: { reason }
  })

  res.json(formatResponse(0, 'success'))
}

exports.restoreAssessment = async (req, res) => {
  const { id } = req.params

  const assessment = await Assessment.findByPk(id)
  if (!assessment || !assessment.isDeleted) {
    return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, RECORD_NOT_EXIST_OR_NOT_DELETED))
  }

  await assessment.update({ isDeleted: 0 })

  await AuditLog.create({
    adminId: req.admin.adminId,
    action: 'RESTORE_ASSESSMENT',
    targetType: 'assessment',
    targetId: id
  })

  res.json(formatResponse(0, 'success', {
    id: assessment.id,
    userId: assessment.userId,
    version: assessment.version,
    score: assessment.score,
    typeResult: assessment.typeResult,
    isDeleted: false,
    createdAt: assessment.createdAt
  }))
}

exports.deleteAuthCode = async (req, res) => {
  const { id } = req.params

  const authCode = await AuthCode.findByPk(id)
  if (!authCode) {
    return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, AUTH_CODE_NOT_EXIST))
  }

  if (authCode.status === 'used') {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, AUTH_CODE_ALREADY_USED))
  }

  await authCode.destroy()

  await AuditLog.create({
    adminId: req.admin.adminId,
    action: 'DELETE_AUTH_CODE',
    targetType: 'auth_code',
    targetId: id
  })

  res.json(formatResponse(0, 'success'))
}

exports.getUser = async (req, res) => {
  const { id } = req.params

  const user = await User.findByPk(id, {
    include: [{ model: Assessment, as: 'assessments', where: { isDeleted: false }, required: false }]
  })

  if (!user) {
    return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, USER_NOT_EXIST))
  }

  const assessments = await Assessment.findAll({
    where: { userId: id, isDeleted: false },
    order: [[col('Assessment.created_at'), 'DESC']]
  })

  res.json(formatResponse(0, 'success', {
    id: user.id,
    visitorId: user.visitorId,
    ip: user.ip,
    source: user.source,
    assessmentCount: assessments.length,
    assessments: assessments.map(a => ({
      id: a.id,
      version: a.version,
      score: a.score,
      typeResult: a.typeResult,
      createdAt: a.createdAt
    })),
    createdAt: user.createdAt,
    lastActiveAt: user.lastActiveAt
  }))
}

exports.getDistribution = async (req, res) => {
  const data = await adminService.getDistribution()
  res.json(formatResponse(0, 'success', data))
}

exports.getUserAssessments = async (req, res) => {
  try {
    const pagination = parsePagination(req.query)
    const data = await adminService.getUserAssessments(req.params.id, pagination)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res)
  }
}

exports.getAssessment = async (req, res) => {
  const { id } = req.params

  const assessment = await Assessment.findByPk(id, {
    include: [
      { model: User, as: 'user', required: false },
      { model: AuthCode, as: 'authCode', required: false }
    ]
  })

  if (!assessment || (assessment.isDeleted && !req.admin.isSuperAdmin)) {
    return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, ASSESSMENT_NOT_EXIST))
  }

  res.json(formatResponse(0, 'success', {
    id: assessment.id,
    userId: assessment.userId,
    visitorId: assessment.user?.visitorId,
    version: assessment.version,
    versionName: versionKeyNames[assessment.version],
    score: assessment.score,
    typeResult: assessment.typeResult,
    typeName: getTypeName(assessment.version, assessment.typeResult) || assessment.typeResult,
    answers: assessment.answers,
    reportContent: generateReport(assessment.version, { type: assessment.typeResult, score: assessment.score }),
    authCode: assessment.authCode?.code,
    isDeleted: assessment.isDeleted,
    createdAt: assessment.createdAt
  }))
}

exports.exportAssessments = async (req, res) => {
  const { startDate, endDate, version, type } = req.query
  const where = { isDeleted: false }

  if (version) where.version = version
  if (type) where.typeResult = type
  if (startDate && endDate) {
    where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] }
  }

  const assessments = await Assessment.findAll({
    where,
    order: [[col('Assessment.created_at'), 'DESC']],
    include: [
      { model: User, as: 'user', required: false },
      { model: AuthCode, as: 'authCode', required: false }
    ]
  })

  const excelData = assessments.map(a => ({
    '测评ID': a.id,
    '用户ID': a.userId,
    '访客ID': a.user?.visitorId || '',
    '版本': versionKeyNames[a.version] || a.version,
    '类型': getTypeName(a.version, a.typeResult) || a.typeResult,
    '分数': a.score,
    '授权码': a.authCode?.code || '',
    '授权码状态': a.authCode?.status === 'used' ? '已使用' : (a.authCode?.status === 'unused' ? '未使用' : ''),
    '测评时间': dayjs(a.createdAt).format('YYYY-MM-DD HH:mm:ss')
  }))

  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.json_to_sheet(excelData)

  ws['!cols'] = [
    { wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 12 },
    { wch: 20 }, { wch: 10 }, { wch: 16 }, { wch: 12 }, { wch: 20 }
  ]

  XLSX.utils.book_append_sheet(wb, ws, '测评记录')

  const filename = `assessments_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

  await AuditLog.create({
    adminId: req.admin.adminId,
    action: 'EXPORT_ASSESSMENTS',
    targetType: 'assessment',
    details: { count: assessments.length, filters: { startDate, endDate, version, type } }
  })

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.setHeader('Content-Length', buffer.length)

  res.send(buffer)
}

exports.exportAuthCodes = async (req, res) => {
  const { version, status, startDate, endDate } = req.query
  const where = {}

  if (version) where.version = version
  if (status) where.status = status
  if (startDate && endDate) {
    where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] }
  }

  const authCodes = await AuthCode.findAll({
    where,
    order: [[col('AuthCode.created_at'), 'DESC']],
    include: [{ model: Assessment, as: 'assessment', required: false }]
  })

  const excelData = authCodes.map(code => ({
    '授权码': code.code,
    '版本': versionCodeNames[code.version] || code.version,
    '状态': code.status === 'used' ? '已使用' : '未使用',
    '创建时间': dayjs(code.createdAt).format('YYYY-MM-DD HH:mm:ss'),
    '使用时间': code.usedAt ? dayjs(code.usedAt).format('YYYY-MM-DD HH:mm:ss') : '',
    '儿童/青少年使用时间': code.childUsedAt ? dayjs(code.childUsedAt).format('YYYY-MM-DD HH:mm:ss') : '',
    '家长使用时间': code.parentUsedAt ? dayjs(code.parentUsedAt).format('YYYY-MM-DD HH:mm:ss') : '',
    '绑定测评ID': code.assessment?.id || ''
  }))

  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.json_to_sheet(excelData)

  ws['!cols'] = [{ wch: 16 }, { wch: 12 }, { wch: 10 }, { wch: 20 }, { wch: 20 }, { wch: 22 }, { wch: 20 }, { wch: 12 }]

  XLSX.utils.book_append_sheet(wb, ws, '授权码')

  const filename = `auth-codes_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

  await AuditLog.create({
    adminId: req.admin.adminId,
    action: 'EXPORT_AUTH_CODES',
    targetType: 'auth_code',
    details: { count: authCodes.length, filters: { version, status, startDate, endDate } }
  })

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.setHeader('Content-Length', buffer.length)

  res.send(buffer)
}

exports.exportUserData = async (req, res) => {
  const { id } = req.params
  const { format = 'excel' } = req.query

  const user = await User.findByPk(id)
  if (!user) {
    return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, USER_NOT_EXIST))
  }

  const assessments = await Assessment.findAll({
    where: { userId: id, isDeleted: false },
    order: [[col('Assessment.created_at'), 'DESC']],
    include: [{ model: AuthCode, as: 'authCode', required: false }]
  })

  const usedAuthCodes = await AuthCode.findAll({
    where: { assessmentId: assessments.map(a => a.id) },
    order: [['usedAt', 'DESC']]
  })

  if (format === 'json') {
    const userData = {
      user: {
        id: user.id,
        visitorId: user.visitorId,
        ip: user.ip,
        source: user.source,
        createdAt: user.createdAt,
        lastActiveAt: user.lastActiveAt
      },
      assessments: assessments.map(a => ({
        id: a.id,
        version: a.version,
        score: a.score,
        typeResult: a.typeResult,
        answers: a.answers,
        authCode: a.authCode?.code,
        createdAt: a.createdAt
      })),
      authCodeUsage: usedAuthCodes.map(code => ({
        code: code.code,
        version: code.version,
        usedAt: code.usedAt,
        assessmentId: code.assessmentId
      }))
    }

    const filename = `user-${id}-data_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.json`
    const buffer = Buffer.from(JSON.stringify(userData, null, 2), 'utf-8')

    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'EXPORT_USER_DATA',
      targetType: 'user',
      targetId: id,
      details: { format: 'json', userId: id }
    })

    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
    res.setHeader('Content-Length', buffer.length)

    return res.send(buffer)
  }

  const wb = XLSX.utils.book_new()

  const userData = [{
    '用户ID': user.id,
    '访客ID': user.visitorId,
    'IP地址': user.ip || '',
    '来源': user.source || '',
    '注册时间': dayjs(user.createdAt).format('YYYY-MM-DD HH:mm:ss'),
    '最后活跃': user.lastActiveAt ? dayjs(user.lastActiveAt).format('YYYY-MM-DD HH:mm:ss') : '',
    '测评次数': assessments.length
  }]
  const wsUser = XLSX.utils.json_to_sheet(userData)
  wsUser['!cols'] = [{ wch: 12 }, { wch: 20 }, { wch: 15 }, { wch: 12 }, { wch: 20 }, { wch: 20 }, { wch: 10 }]
  XLSX.utils.book_append_sheet(wb, wsUser, '用户信息')

  const assessmentData = assessments.map(a => ({
    '测评ID': a.id,
    '版本': versionKeyNames[a.version] || a.version,
    '类型': getTypeName(a.version, a.typeResult) || a.typeResult,
    '分数': a.score,
    '授权码': a.authCode?.code || '',
    '测评时间': dayjs(a.createdAt).format('YYYY-MM-DD HH:mm:ss')
  }))
  const wsAssessments = XLSX.utils.json_to_sheet(assessmentData)
  wsAssessments['!cols'] = [{ wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 10 }, { wch: 16 }, { wch: 20 }]
  XLSX.utils.book_append_sheet(wb, wsAssessments, '测评记录')

  const authCodeData = usedAuthCodes.map(code => ({
    '授权码': code.code,
    '版本': versionCodeNames[code.version] || code.version,
    '使用时间': code.usedAt ? dayjs(code.usedAt).format('YYYY-MM-DD HH:mm:ss') : '',
    '绑定测评ID': code.assessmentId || ''
  }))
  const wsAuthCodes = XLSX.utils.json_to_sheet(authCodeData)
  wsAuthCodes['!cols'] = [{ wch: 16 }, { wch: 12 }, { wch: 20 }, { wch: 12 }]
  XLSX.utils.book_append_sheet(wb, wsAuthCodes, '授权码使用记录')

  const filename = `user-${id}-data_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

  await AuditLog.create({
    adminId: req.admin.adminId,
    action: 'EXPORT_USER_DATA',
    targetType: 'user',
    targetId: id,
    details: { format: 'excel', userId: id }
  })

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.setHeader('Content-Length', buffer.length)

  res.send(buffer)
}

exports.createAdmin = async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  try {
    const { username, password, isSuperAdmin } = req.body
    const data = await adminService.createAdmin(req.admin.adminId, username, password, isSuperAdmin)
    res.json(formatResponse(0, 'success', data))
  } catch (err) {
    handleServiceError(err, res)
  }
}

exports.getAdmins = async (req, res) => {
  const data = await adminService.getAdmins()
  res.json(formatResponse(0, 'success', data))
}

exports.changeOwnPassword = async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  try {
    await adminService.changePassword(req.admin.adminId, req.body.oldPassword, req.body.newPassword)
    res.json(formatResponse(0, 'success'))
  } catch (err) {
    handleServiceError(err, res)
  }
}

exports.deleteAdmin = async (req, res) => {
  try {
    await adminService.deleteAdmin(req.admin.adminId, parseInt(req.params.id))
    res.json(formatResponse(0, 'success'))
  } catch (err) {
    handleServiceError(err, res)
  }
}

exports.changeAdminPassword = async (req, res) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
  }

  try {
    await adminService.resetPassword(req.admin.adminId, parseInt(req.params.id), req.body.newPassword)
    res.json(formatResponse(0, 'success'))
  } catch (err) {
    handleServiceError(err, res)
  }
}
