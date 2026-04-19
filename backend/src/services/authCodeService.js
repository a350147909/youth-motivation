const { AuthCode, Assessment, AuditLog } = require('../models')
const { Op, col } = require('sequelize')
const { generateAuthCode } = require('../utils/helpers')
const { versionCodeNames } = require('../data/assessmentMeta')
const { HTTP_STATUS, ERROR_MESSAGES } = require('../constants')
const { BAD_REQUEST } = HTTP_STATUS
const { AUTH_CODE_NOT_EXIST, AUTH_CODE_ALREADY_USED } = ERROR_MESSAGES
const { NotFoundError, BusinessError } = require('../middleware/errorHandler')

async function generateAuthCodes(adminId, version, count) {
  const codes = []
  for (let i = 0; i < count; i++) {
    let code
    let attempts = 0
    let existing = null
    do {
      code = generateAuthCode(version)
      attempts++
      existing = await AuthCode.findOne({ where: { code } })
    } while (existing && attempts < 10)

    if (existing) {
      continue
    }
    codes.push(code)
    await AuthCode.create({ code, version })
  }

  await AuditLog.create({
    adminId,
    action: 'GENERATE_AUTH_CODES',
    targetType: 'auth_code',
    details: { version, count }
  })

  return { generated: count, codes }
}

async function getAuthCodes(filters, pagination) {
  const { version, status, keyword, startDate, endDate } = filters
  const { page, pageSize, offset, limit } = pagination
  const where = {}

  if (version) where.version = version
  if (status) where.status = status
  if (keyword) where.code = { [Op.like]: `%${keyword}%` }
  if (startDate && endDate) {
    where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] }
  }

  const { count, rows } = await AuthCode.findAndCountAll({
    where,
    limit,
    offset,
    order: [[col('AuthCode.created_at'), 'DESC']],
    include: [{ model: Assessment, as: 'assessment', required: false }]
  })

  return {
    total: count,
    page,
    pageSize,
    codes: rows.map(code => ({
      id: code.id,
      code: code.code,
      version: code.version,
      versionName: versionCodeNames[code.version],
      status: code.status,
      assessmentId: code.assessmentId,
      usedAt: code.usedAt,
      childUsedAt: code.childUsedAt,
      parentUsedAt: code.parentUsedAt,
      createdAt: code.createdAt
    }))
  }
}

async function deleteAuthCode(authCodeId, adminId) {
  const authCode = await AuthCode.findByPk(authCodeId)
  if (!authCode) {
    throw new NotFoundError(AUTH_CODE_NOT_EXIST)
  }

  if (authCode.status === 'used') {
    throw new BusinessError(AUTH_CODE_ALREADY_USED, BAD_REQUEST)
  }

  await authCode.destroy()

  await AuditLog.create({
    adminId,
    action: 'DELETE_AUTH_CODE',
    targetType: 'auth_code',
    targetId: authCodeId
  })
}

module.exports = {
  generateAuthCodes,
  getAuthCodes,
  deleteAuthCode
}
