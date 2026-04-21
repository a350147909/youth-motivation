const { Assessment, AuthCode, User, AuditLog } = require('../models')
const { col, Op } = require('sequelize')
const dayjs = require('dayjs')
const XLSX = require('xlsx')
const { versionCodeNames, versionKeyNames, getTypeName } = require('../data/assessmentMeta')
const logger = require('../utils/logger')

const EXPORT_BATCH_SIZE = 5000
const EXPORT_MAX_RECORDS = 50000

/**
 * 导出测评记录为 Excel
 * @param {Object} filters - { version, type, startDate, endDate }
 * @param {number} adminId - 操作管理员ID
 * @returns {{ filename: string, buffer: Buffer, contentType: string }}
 */
async function exportAssessments(filters, adminId) {
  const { version, type, startDate, endDate } = filters
  const where = { isDeleted: false }

  if (version) where.version = version
  if (type) where.typeResult = type
  if (startDate && endDate) {
    where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] }
  }

  let offset = 0
  let allAssessments = []
  let hasMore = true

  while (hasMore) {
    const batch = await Assessment.findAll({
      where,
      limit: EXPORT_BATCH_SIZE,
      offset,
      order: [[col('Assessment.created_at'), 'DESC']],
      include: [
        { model: User, as: 'user', required: false },
        { model: AuthCode, as: 'authCode', required: false }
      ]
    })

    if (batch.length === 0) {
      hasMore = false
    } else {
      allAssessments = allAssessments.concat(batch)
      offset += batch.length

      if (allAssessments.length >= EXPORT_MAX_RECORDS) {
        logger.warn('Export limit reached (50000 records)')
        break
      }
    }
  }

  const excelData = allAssessments.map(a => ({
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
    adminId,
    action: 'EXPORT_ASSESSMENTS',
    targetType: 'assessment',
    details: { count: allAssessments.length, filters: { startDate, endDate, version, type } }
  })

  return {
    filename,
    buffer,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  }
}

/**
 * 导出授权码为 Excel
 * @param {Object} filters - { version, status, startDate, endDate }
 * @param {number} adminId - 操作管理员ID
 * @returns {{ filename: string, buffer: Buffer, contentType: string }}
 */
async function exportAuthCodes(filters, adminId) {
  const { version, status, startDate, endDate } = filters
  const where = {}

  if (version) where.version = version
  if (status) where.status = status
  if (startDate && endDate) {
    where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] }
  }

  let offset = 0
  let allAuthCodes = []
  let hasMore = true

  while (hasMore) {
    const batch = await AuthCode.findAll({
      where,
      limit: EXPORT_BATCH_SIZE,
      offset,
      order: [[col('AuthCode.created_at'), 'DESC']],
      include: [{ model: Assessment, as: 'assessment', required: false }]
    })

    if (batch.length === 0) {
      hasMore = false
    } else {
      allAuthCodes = allAuthCodes.concat(batch)
      offset += batch.length

      if (allAuthCodes.length >= EXPORT_MAX_RECORDS) {
        logger.warn('Export limit reached (50000 records)')
        break
      }
    }
  }

  const excelData = allAuthCodes.map(code => ({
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
    adminId,
    action: 'EXPORT_AUTH_CODES',
    targetType: 'auth_code',
    details: { count: allAuthCodes.length, filters: { version, status, startDate, endDate } }
  })

  return {
    filename,
    buffer,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  }
}

/**
 * 导出用户数据（Excel 或 JSON）
 * @param {string} userId - 用户ID
 * @param {string} format - 'excel' | 'json'
 * @param {number} adminId - 操作管理员ID
 * @returns {{ filename: string, buffer: Buffer, contentType: string, userNotFound: boolean }}
 */
async function exportUserData(userId, format, adminId) {
  const user = await User.findByPk(userId)
  if (!user) {
    return { userNotFound: true }
  }

  const assessments = await Assessment.findAll({
    where: { userId, isDeleted: false },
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

    const filename = `user-${userId}-data_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.json`
    const buffer = Buffer.from(JSON.stringify(userData, null, 2), 'utf-8')

    await AuditLog.create({
      adminId,
      action: 'EXPORT_USER_DATA',
      targetType: 'user',
      targetId: userId,
      details: { format: 'json', userId }
    })

    return {
      filename,
      buffer,
      contentType: 'application/json'
    }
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

  const filename = `user-${userId}-data_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.xlsx`
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

  await AuditLog.create({
    adminId,
    action: 'EXPORT_USER_DATA',
    targetType: 'user',
    targetId: userId,
    details: { format: 'excel', userId }
  })

  return {
    filename,
    buffer,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  }
}

module.exports = {
  exportAssessments,
  exportAuthCodes,
  exportUserData
}
