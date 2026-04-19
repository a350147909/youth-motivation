const { Admin, AuditLog, User, Assessment, AuthCode } = require('../models')
const { generateTokens, verifyPassword, hashPassword, generateAuthCode, generateReport } = require('../utils/helpers')
const { col, fn, literal, Op } = require('sequelize')
const dayjs = require('dayjs')
const { versionCodeNames, versionKeyNames, getTypeName } = require('../data/assessmentMeta')
const { HTTP_STATUS, ERROR_MESSAGES } = require('../constants')
const { FORBIDDEN, BAD_REQUEST, LOCKED } = HTTP_STATUS
const {
  USERNAME_OR_PASSWORD_ERROR, ACCOUNT_LOCKED,
  USERNAME_ALREADY_EXISTS, ADMIN_NOT_EXIST, ORIGINAL_PASSWORD_ERROR,
  CANNOT_DELETE_SELF, CANNOT_DELETE_SUPERADMIN, USER_NOT_EXIST,
  PASSWORD_VERIFICATION_FAILED, ASSESSMENT_NOT_EXIST,
  RECORD_NOT_EXIST_OR_NOT_DELETED, AUTH_CODE_NOT_EXIST,
  AUTH_CODE_ALREADY_USED
} = ERROR_MESSAGES
const { AppError, AuthError, BusinessError, NotFoundError } = require('../middleware/errorHandler')

async function login(username, password, ip) {
  const admin = await Admin.findOne({ where: { username, isActive: 1 } })
  if (!admin) {
    throw new AuthError(USERNAME_OR_PASSWORD_ERROR)
  }

  if (admin.lockedUntil && new Date(admin.lockedUntil) > new Date()) {
    throw new AppError(LOCKED, LOCKED, ACCOUNT_LOCKED)
  }

  const isValid = await verifyPassword(password, admin.passwordHash)
  if (!isValid) {
    const newAttempts = (admin.loginAttempts || 0) + 1
    const updateData = { loginAttempts: newAttempts }
    if (newAttempts >= 5) {
      updateData.lockedUntil = new Date(Date.now() + 15 * 60 * 1000)
    }
    await admin.update(updateData)

    await AuditLog.create({
      adminId: admin.id,
      action: 'LOGIN_FAILED',
      targetType: 'admin',
      targetId: String(admin.id),
      details: { method: 'password', attempts: newAttempts },
      ip
    })

    throw new AuthError(USERNAME_OR_PASSWORD_ERROR)
  }

  await admin.update({ lastLoginAt: new Date(), loginAttempts: 0, lockedUntil: null })

  await AuditLog.create({
    adminId: admin.id,
    action: 'LOGIN',
    targetType: 'admin',
    targetId: String(admin.id),
    details: { method: 'password' },
    ip
  })

  const tokens = generateTokens({ adminId: admin.id, username: admin.username, isSuperAdmin: admin.isSuperAdmin })

  return {
    id: admin.id,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresIn: 7200,
    isSuperAdmin: admin.isSuperAdmin
  }
}

async function logout(adminId, ip) {
  await AuditLog.create({
    adminId,
    action: 'LOGOUT',
    targetType: 'admin',
    targetId: String(adminId),
    ip
  })
}

async function getStats() {
  const totalAssessments = await Assessment.count({ where: { isDeleted: false } })
  const totalUsers = await User.count()

  const today = dayjs().startOf('day').toDate()
  const todayAssessments = await Assessment.count({
    where: { createdAt: { [Op.gte]: today }, isDeleted: false }
  })

  const versionDistribution = await Assessment.findAll({
    where: { isDeleted: false },
    attributes: ['version', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
    group: ['version']
  })

  const typeDistribution = await Assessment.findAll({
    where: { isDeleted: false },
    attributes: ['typeResult', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
    group: ['typeResult']
  })

  const authCodeStats = await AuthCode.findAll({
    attributes: ['status', [AuthCode.sequelize.fn('COUNT', '*'), 'count']],
    group: ['status']
  })

  const shareUsers = await User.count({
    where: { source: { [Op.ne]: 'direct' } }
  })
  const directUsers = totalUsers - shareUsers
  const shareConversionRate = totalUsers > 0
    ? Math.round((shareUsers / totalUsers) * 1000) / 10
    : 0

  return {
    totalAssessments,
    totalUsers,
    todayAssessments,
    shareConversionRate,
    shareUsers,
    directUsers,
    versionDistribution: versionDistribution.reduce((acc, item) => {
      acc[item.version] = parseInt(item.get('count'))
      return acc
    }, {}),
    typeDistribution: typeDistribution.reduce((acc, item) => {
      acc[item.typeResult] = parseInt(item.get('count'))
      return acc
    }, {}),
    authCodeStats: {
      total: authCodeStats.reduce((sum, item) => sum + parseInt(item.get('count')), 0),
      used: parseInt(authCodeStats.find(i => i.status === 'used')?.get('count') || 0),
      unused: parseInt(authCodeStats.find(i => i.status === 'unused')?.get('count') || 0)
    }
  }
}

async function getTrends(query) {
  const { startDate, endDate, version } = query

  const start = dayjs(startDate || dayjs().subtract(30, 'day')).startOf('day')
  const end = dayjs(endDate || dayjs()).endOf('day')

  const where = {
    createdAt: { [Op.between]: [start.toDate(), end.toDate()] },
    isDeleted: false
  }
  if (version) where.version = version

  const assessments = await Assessment.findAll({
    where,
    attributes: [
      [fn('DATE', col('Assessment.created_at')), 'date'],
      [fn('COUNT', col('Assessment.id')), 'count'],
      [fn('SUM', literal("CASE WHEN `authCode`.`version` = 'E' THEN 1 ELSE 0 END")), 'eCount'],
      [fn('SUM', literal("CASE WHEN `authCode`.`version` = 'T' THEN 1 ELSE 0 END")), 'tCount'],
      [fn('SUM', literal("CASE WHEN `authCode`.`version` = 'P' THEN 1 ELSE 0 END")), 'pCount'],
      [fn('SUM', literal("CASE WHEN `authCode`.`version` = 'C' THEN 1 ELSE 0 END")), 'cCount']
    ],
    include: [{ model: AuthCode, as: 'authCode', attributes: [], required: false }],
    group: [fn('DATE', col('Assessment.created_at'))],
    order: [[fn('DATE', col('Assessment.created_at')), 'ASC']],
    raw: true
  })

  const comboCounts = await Assessment.findAll({
    where: {
      ...where,
      hasComboReport: { [Op.or]: [true, 1] }
    },
    attributes: [
      [fn('DATE', col('Assessment.created_at')), 'date'],
      [fn('COUNT', col('Assessment.id')), 'comboCount']
    ],
    group: [fn('DATE', col('Assessment.created_at'))],
    raw: true
  })

  const comboByDate = {}
  for (const row of comboCounts) {
    comboByDate[row.date] = parseInt(row.comboCount)
  }

  const dateMap = {}
  for (const row of assessments) {
    dateMap[row.date] = {
      count: parseInt(row.count),
      E: parseInt(row.eCount),
      T: parseInt(row.tCount),
      P: parseInt(row.pCount),
      C: parseInt(row.cCount),
      comboReport: comboByDate[row.date] || 0
    }
  }

  const dates = []
  const counts = []
  const versionBreakdown = { E: [], T: [], P: [], C: [], comboReport: [] }

  let currentDate = start
  while (currentDate.isBefore(end) || currentDate.isSame(end, 'day')) {
    const dateStr = currentDate.format('YYYY-MM-DD')
    dates.push(dateStr)

    const dayData = dateMap[dateStr] || { count: 0, E: 0, T: 0, P: 0, C: 0, comboReport: 0 }
    counts.push(dayData.count)
    versionBreakdown.E.push(dayData.E)
    versionBreakdown.T.push(dayData.T)
    versionBreakdown.P.push(dayData.P)
    versionBreakdown.C.push(dayData.C)
    versionBreakdown.comboReport.push(dayData.comboReport)

    currentDate = currentDate.add(1, 'day')
  }

  dates.reverse()
  counts.reverse()
  versionBreakdown.E.reverse()
  versionBreakdown.T.reverse()
  versionBreakdown.P.reverse()
  versionBreakdown.C.reverse()
  versionBreakdown.comboReport.reverse()

  return { dates, counts, versionBreakdown }
}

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

async function getUsers(filters, pagination) {
  const { keyword, startDate, endDate } = filters
  const { page, pageSize, offset, limit } = pagination
  const where = {}

  if (keyword) {
    where[Op.or] = [
      { visitorId: { [Op.like]: `%${keyword}%` } },
      { id: { [Op.like]: `%${keyword}%` } }
    ]
  }
  if (startDate && endDate) {
    where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] }
  }

  const { count, rows } = await User.findAndCountAll({
    where,
    limit,
    offset,
    order: [[col('User.created_at'), 'DESC']]
  })

  const usersWithCount = await Promise.all(rows.map(async user => {
    const assessmentCount = await Assessment.count({ where: { userId: user.id } })
    return {
      id: user.id,
      visitorId: user.visitorId,
      ip: user.ip,
      source: user.source,
      assessmentCount,
      createdAt: user.createdAt,
      lastActiveAt: user.lastActiveAt
    }
  }))

  return {
    total: count,
    page,
    pageSize,
    users: usersWithCount
  }
}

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

async function getDistribution() {
  const versionDistribution = await Assessment.findAll({
    where: { isDeleted: false },
    attributes: ['version', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
    group: ['version']
  })

  const typeDistribution = await Assessment.findAll({
    where: { isDeleted: false },
    attributes: ['version', 'typeResult', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
    group: ['version', 'typeResult']
  })

  const scoreDistribution = await Assessment.findAll({
    where: { isDeleted: false },
    attributes: [
      'version',
      [Assessment.sequelize.fn('MIN', Assessment.sequelize.col('score')), 'minScore'],
      [Assessment.sequelize.fn('MAX', Assessment.sequelize.col('score')), 'maxScore'],
      [Assessment.sequelize.fn('AVG', Assessment.sequelize.col('score')), 'avgScore']
    ],
    group: ['version']
  })

  return {
    versionDistribution: versionDistribution.reduce((acc, item) => {
      acc[item.version] = parseInt(item.get('count'))
      return acc
    }, {}),
    typeDistribution: typeDistribution.reduce((acc, item) => {
      if (!acc[item.version]) acc[item.version] = {}
      acc[item.version][item.typeResult] = parseInt(item.get('count'))
      return acc
    }, {}),
    scoreDistribution: scoreDistribution.reduce((acc, item) => {
      acc[item.version] = {
        min: parseInt(item.get('minScore')),
        max: parseInt(item.get('maxScore')),
        avg: parseFloat(parseFloat(item.get('avgScore')).toFixed(1))
      }
      return acc
    }, {})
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

async function getAdmins() {
  const admins = await Admin.findAll({
    attributes: ['id', 'username', 'isSuperAdmin', 'isActive', 'lastLoginAt', 'createdAt'],
    order: [[col('Admin.created_at'), 'DESC']]
  })

  return admins.map(a => ({
    id: a.id,
    username: a.username,
    isSuperAdmin: a.isSuperAdmin,
    isActive: a.isActive,
    lastLoginAt: a.lastLoginAt,
    createdAt: a.createdAt
  }))
}

async function createAdmin(requestingAdminId, username, password, isSuperAdmin) {
  const existingAdmin = await Admin.findOne({ where: { username } })
  if (existingAdmin) {
    throw new BusinessError(USERNAME_ALREADY_EXISTS)
  }

  const passwordHash = await hashPassword(password)
  const newAdmin = await Admin.create({
    username,
    passwordHash,
    isSuperAdmin: isSuperAdmin || false,
    isActive: true
  })

  await AuditLog.create({
    adminId: requestingAdminId,
    action: 'CREATE_ADMIN',
    targetType: 'admin',
    targetId: newAdmin.id,
    details: { username, isSuperAdmin: isSuperAdmin || false }
  })

  return {
    id: newAdmin.id,
    username: newAdmin.username,
    isSuperAdmin: newAdmin.isSuperAdmin
  }
}

async function changePassword(adminId, oldPassword, newPassword) {
  const admin = await Admin.findByPk(adminId)
  if (!admin) {
    throw new NotFoundError(ADMIN_NOT_EXIST)
  }

  const isValid = await verifyPassword(oldPassword, admin.passwordHash)
  if (!isValid) {
    throw new BusinessError(ORIGINAL_PASSWORD_ERROR)
  }

  const passwordHash = await hashPassword(newPassword)
  await admin.update({ passwordHash })

  await AuditLog.create({
    adminId,
    action: 'CHANGE_OWN_PASSWORD',
    targetType: 'admin',
    targetId: admin.id,
    details: { username: admin.username }
  })
}

async function deleteAdmin(adminId, targetAdminId) {
  const currentAdmin = await Admin.findByPk(adminId)

  if (targetAdminId === currentAdmin.id) {
    throw new BusinessError(CANNOT_DELETE_SELF)
  }

  const targetAdmin = await Admin.findByPk(targetAdminId)
  if (!targetAdmin) {
    throw new NotFoundError(ADMIN_NOT_EXIST)
  }

  if (targetAdmin.isSuperAdmin) {
    throw new BusinessError(CANNOT_DELETE_SUPERADMIN)
  }

  await targetAdmin.destroy()

  await AuditLog.create({
    adminId,
    action: 'DELETE_ADMIN',
    targetType: 'admin',
    targetId: targetAdminId,
    details: { username: targetAdmin.username }
  })
}

async function resetPassword(adminId, targetAdminId, newPassword) {
  const targetAdmin = await Admin.findByPk(targetAdminId)
  if (!targetAdmin) {
    throw new NotFoundError(ADMIN_NOT_EXIST)
  }

  const passwordHash = await hashPassword(newPassword)
  await targetAdmin.update({ passwordHash })

  await AuditLog.create({
    adminId,
    action: 'CHANGE_ADMIN_PASSWORD',
    targetType: 'admin',
    targetId: targetAdminId,
    details: { username: targetAdmin.username }
  })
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
  login,
  logout,
  getStats,
  getTrends,
  generateAuthCodes,
  getAuthCodes,
  getUsers,
  getAssessments,
  getDeletedAssessments,
  getDistribution,
  getUserAssessments,
  getAdmins,
  createAdmin,
  changePassword,
  deleteAdmin,
  resetPassword,
  deleteAssessment,
  restoreAssessment,
  deleteAuthCode,
  getUser,
  getAssessment
}
