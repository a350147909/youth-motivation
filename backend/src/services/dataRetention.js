const { Assessment, User, AuditLog } = require('../models')
const { Op } = require('sequelize')
const config = require('../config')
const logger = require('../utils/logger')

const LOGICAL_DELETE_DAYS = config.assessment.anonymousRetentionDays || 30
const PHYSICAL_DELETE_DAYS = config.assessment.physicalRetentionDays || 90
const REFERRED_USER_RETENTION_DAYS = 90
const AUDIT_RETENTION_MONTHS = 6

async function logicalDeleteExpired() {
  const directCutoff = new Date()
  directCutoff.setDate(directCutoff.getDate() - LOGICAL_DELETE_DAYS)

  const referredCutoff = new Date()
  referredCutoff.setDate(referredCutoff.getDate() - REFERRED_USER_RETENTION_DAYS)

  const directUserIds = await User.findAll({
    attributes: ['id'],
    where: {
      [Op.or]: [
        { source: 'direct' },
        { source: null }
      ]
    },
    raw: true
  })

  let directCount = 0
  if (directUserIds.length > 0) {
    const ids = directUserIds.map(u => u.id)
    ;[directCount] = await Assessment.update(
      { isDeleted: true, updatedAt: new Date() },
      {
        where: {
          isDeleted: false,
          createdAt: { [Op.lt]: directCutoff },
          userId: { [Op.in]: ids }
        }
      }
    )
  }

  const referredUserIds = await User.findAll({
    attributes: ['id'],
    where: {
      source: { [Op.ne]: 'direct' },
      [Op.and]: [
        { source: { [Op.ne]: null } }
      ]
    },
    raw: true
  })

  let referredCount = 0
  if (referredUserIds.length > 0) {
    const ids = referredUserIds.map(u => u.id)
    ;[referredCount] = await Assessment.update(
      { isDeleted: true, updatedAt: new Date() },
      {
        where: {
          isDeleted: false,
          createdAt: { [Op.lt]: referredCutoff },
          userId: { [Op.in]: ids }
        }
      }
    )
  }

  return {
    logicalDeleted: directCount + referredCount,
    directCutoff,
    referredCutoff
  }
}

async function physicalDeleteExpired() {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - PHYSICAL_DELETE_DAYS)

  const count = await Assessment.destroy({
    where: {
      isDeleted: true,
      updatedAt: { [Op.lt]: cutoff }
    }
  })

  return { physicalDeleted: count, cutoff }
}

async function cleanExpiredUsers() {
  const assessmentCutOff = new Date()
  assessmentCutOff.setDate(assessmentCutOff.getDate() - PHYSICAL_DELETE_DAYS)

  const usersWithAssessments = await Assessment.findAll({
    attributes: ['userId'],
    where: { createdAt: { [Op.gte]: assessmentCutOff }, isDeleted: false },
    group: ['userId'],
    raw: true
  })

  const activeUserIds = usersWithAssessments.map(a => a.userId)

  const count = await User.destroy({
    where: {
      id: { [Op.notIn]: activeUserIds.length > 0 ? activeUserIds : [0] },
      lastActiveAt: { [Op.lt]: assessmentCutOff }
    }
  })

  return { deletedUsers: count, cutoff: assessmentCutOff }
}

async function cleanExpiredAuditLogs() {
  const cutoff = new Date()
  cutoff.setMonth(cutoff.getMonth() - AUDIT_RETENTION_MONTHS)

  const count = await AuditLog.destroy({
    where: { createdAt: { [Op.lt]: cutoff } }
  })

  return { deletedAuditLogs: count, cutoff }
}

async function runRetentionCleanup() {
  const results = {}

  results.logicalDelete = await logicalDeleteExpired()
  results.physicalDelete = await physicalDeleteExpired()
  results.userCleanup = await cleanExpiredUsers()
  results.auditCleanup = await cleanExpiredAuditLogs()

  logger.info('[DataRetention] Cleanup completed:', JSON.stringify(results))
  return results
}

module.exports = {
  logicalDeleteExpired,
  physicalDeleteExpired,
  cleanExpiredUsers,
  cleanExpiredAuditLogs,
  runRetentionCleanup
}
