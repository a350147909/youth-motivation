const { Admin, Assessment, User, AuthCode, AuditLog } = require('../models')
const { col, Op } = require('sequelize')
const { verifyPassword } = require('../utils/crypto')
const { versionKeyNames, getTypeName } = require('../data/assessmentMeta')
const { generateReport } = require('./reportService')
const { HTTP_STATUS, ERROR_MESSAGES } = require('../constants')
const { FORBIDDEN } = HTTP_STATUS
const {
  ADMIN_NOT_EXIST,
  PASSWORD_VERIFICATION_FAILED,
  ASSESSMENT_NOT_EXIST,
  RECORD_NOT_EXIST_OR_NOT_DELETED,
  USER_NOT_EXIST
} = ERROR_MESSAGES
const { BusinessError, NotFoundError } = require('../middleware/errorHandler')

async function _queryAssessments(filters, pagination, deleted = false) {
  const { version, type, typeResult, startDate, endDate, keyword } = filters
  const { page, pageSize, offset, limit } = pagination
  const where = { isDeleted: deleted }

  if (version) where.version = version
  const typeFilter = typeResult || type
  if (typeFilter) where.typeResult = typeFilter
  if (startDate && endDate) {
    where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] }
  }

  if (keyword) {
    where[Op.or] = [
      { userId: { [Op.like]: `%${keyword}%` } },
      { id: { [Op.like]: `%${keyword}%` } },
      { '$user.visitor_id$': { [Op.like]: `%${keyword}%` } },
      { '$authCode.code$': { [Op.like]: `%${keyword}%` } }
    ]
  }

  const { count, rows } = await Assessment.findAndCountAll({
    where,
    limit,
    offset,
    order: [[col('Assessment.created_at'), 'DESC']],
    subQuery: false,
    include: [
      { model: User, as: 'user', required: false },
      { model: AuthCode, as: 'authCode', required: false }
    ]
  })

  return {
    total: count,
    page,
    pageSize,
    assessments: rows.map(a => ({
      id: a.id,
      userId: a.userId,
      visitorId: a.user?.visitorId,
      version: a.version,
      versionName: versionKeyNames[a.version],
      score: a.score,
      typeResult: a.typeResult,
      typeName: getTypeName(a.version, a.typeResult) || a.typeResult,
      authCode: a.authCode?.code,
      isDeleted: a.isDeleted,
      createdAt: a.createdAt
    }))
  }
}

async function getAssessments(filters, pagination) {
  return _queryAssessments(filters, pagination, false)
}

async function getDeletedAssessments(filters, pagination) {
  return _queryAssessments(filters, pagination, true)
}

async function deleteAssessment(adminId, password, assessmentId, reason) {
  const admin = await Admin.findByPk(adminId)
  if (!admin) {
    throw new NotFoundError(ADMIN_NOT_EXIST)
  }
  const isValid = await verifyPassword(password, admin.passwordHash)
  if (!isValid) {
    throw new BusinessError(PASSWORD_VERIFICATION_FAILED, FORBIDDEN)
  }

  const assessment = await Assessment.findByPk(assessmentId)
  if (!assessment) {
    throw new NotFoundError(ASSESSMENT_NOT_EXIST)
  }

  await assessment.update({ isDeleted: 1 })

  await AuditLog.create({
    adminId,
    action: 'DELETE_ASSESSMENT',
    targetType: 'assessment',
    targetId: assessmentId,
    details: { reason }
  })
}

async function restoreAssessment(assessmentId, adminId) {
  const assessment = await Assessment.findByPk(assessmentId)
  if (!assessment || !assessment.isDeleted) {
    throw new NotFoundError(RECORD_NOT_EXIST_OR_NOT_DELETED)
  }

  await assessment.update({ isDeleted: 0 })

  await AuditLog.create({
    adminId,
    action: 'RESTORE_ASSESSMENT',
    targetType: 'assessment',
    targetId: assessmentId
  })

  return {
    id: assessment.id,
    userId: assessment.userId,
    version: assessment.version,
    score: assessment.score,
    typeResult: assessment.typeResult,
    isDeleted: false,
    createdAt: assessment.createdAt
  }
}

async function getUser(userId) {
  const user = await User.findByPk(userId, {
    include: [{ model: Assessment, as: 'assessments', where: { isDeleted: false }, required: false }]
  })

  if (!user) {
    throw new NotFoundError(USER_NOT_EXIST)
  }

  const assessments = await Assessment.findAll({
    where: { userId, isDeleted: false },
    order: [[col('Assessment.created_at'), 'DESC']]
  })

  return {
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
  }
}

async function getUserAssessments(userId, pagination) {
  const { page, pageSize, offset, limit } = pagination

  const user = await User.findByPk(userId)
  if (!user) {
    throw new NotFoundError(USER_NOT_EXIST)
  }

  const { count, rows } = await Assessment.findAndCountAll({
    where: { userId, isDeleted: false },
    limit,
    offset,
    order: [[col('Assessment.created_at'), 'DESC']],
    include: [{ model: AuthCode, as: 'authCode', required: false }]
  })

  return {
    total: count,
    page,
    pageSize,
    userId,
    visitorId: user.visitorId,
    assessments: rows.map(a => ({
      id: a.id,
      version: a.version,
      versionName: versionKeyNames[a.version],
      score: a.score,
      typeResult: a.typeResult,
      typeName: getTypeName(a.version, a.typeResult) || a.typeResult,
      authCode: a.authCode?.code,
      answers: a.answers,
      createdAt: a.createdAt
    }))
  }
}

async function getAssessment(assessmentId, isSuperAdmin) {
  const assessment = await Assessment.findByPk(assessmentId, {
    include: [
      { model: User, as: 'user', required: false },
      { model: AuthCode, as: 'authCode', required: false }
    ]
  })

  if (!assessment || (assessment.isDeleted && !isSuperAdmin)) {
    throw new NotFoundError(ASSESSMENT_NOT_EXIST)
  }

  return {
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
  }
}

module.exports = {
  getAssessments,
  getDeletedAssessments,
  getAssessment,
  deleteAssessment,
  restoreAssessment,
  getUser,
  getUserAssessments
}
