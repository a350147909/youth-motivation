const { Admin, AuditLog, User, Assessment } = require('../models')
const { col, Op, fn } = require('sequelize')
const { generateTokens } = require('../utils/jwt')
const { verifyPassword, hashPassword } = require('../utils/crypto')
const { HTTP_STATUS, ERROR_MESSAGES } = require('../constants')
const { LOCKED } = HTTP_STATUS
const {
  USERNAME_OR_PASSWORD_ERROR, ACCOUNT_LOCKED,
  USERNAME_ALREADY_EXISTS, ADMIN_NOT_EXIST, ORIGINAL_PASSWORD_ERROR,
  CANNOT_DELETE_SELF, CANNOT_DELETE_SUPERADMIN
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

  if (rows.length === 0) {
    return { total: count, page, pageSize, users: [] }
  }

  const userIds = rows.map(u => u.id)
  const assessmentCounts = await Assessment.findAll({
    attributes: ['userId', [fn('COUNT', '*'), 'count']],
    where: { userId: { [Op.in]: userIds } },
    group: ['userId'],
    raw: true
  }) || []

  const countMap = {}
  assessmentCounts.forEach(row => {
    countMap[row.userId] = parseInt(row.count, 10)
  })

  const usersWithCount = rows.map(user => ({
    id: user.id,
    visitorId: user.visitorId,
    ip: user.ip,
    source: user.source,
    assessmentCount: countMap[user.id] || 0,
    createdAt: user.createdAt,
    lastActiveAt: user.lastActiveAt
  }))

  return {
    total: count,
    page,
    pageSize,
    users: usersWithCount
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

module.exports = {
  login,
  logout,
  getUsers,
  getAdmins,
  createAdmin,
  changePassword,
  deleteAdmin,
  resetPassword
}
