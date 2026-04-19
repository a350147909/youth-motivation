const { AuthCode, Assessment } = require('../models')
const { col, Op } = require('sequelize')
const { getComboReport: getComboReportData } = require('../data/reports')
const { versionCodeNames, getTypeName, VERSION_MAP } = require('../data/assessmentMeta')
const { HTTP_STATUS, ERROR_MESSAGES } = require('../constants')
const { AppError, NotFoundError } = require('../middleware/errorHandler')
const { txUpdate } = require('../utils/txHelpers')

const { BAD_REQUEST, NOT_FOUND, INTERNAL_SERVER_ERROR, FORBIDDEN } = HTTP_STATUS

// ─── Internal helpers ────────────────────────────────────────────────────────

// ─── Exported service functions ──────────────────────────────────────────────

async function checkComboUnlockStatus(assessment, userId) {
  const result = {
    canUnlock: false,
    currentVersion: assessment.version,
    siblingVersion: null,
    siblingCompleted: false,
    hasComboReport: false
  }

  let targetVersions
  if (['child', 'teen'].includes(assessment.version)) {
    targetVersions = ['parent']
    result.siblingVersion = 'parent'
  } else {
    targetVersions = ['child', 'teen']
    result.siblingVersion = 'child_or_teen'
  }

  const siblingAssessment = await Assessment.findOne({
    where: {
      userId,
      version: targetVersions,
      isDeleted: false,
      score: { [Op.ne]: null },
      typeResult: { [Op.ne]: null },
      authCodeId: { [Op.ne]: null }
    },
    order: [[col('Assessment.created_at'), 'DESC']]
  })

  if (siblingAssessment) {
    result.siblingCompleted = true
    result.siblingVersion = siblingAssessment.version
    result.siblingAssessmentId = siblingAssessment.id

    if (assessment.score && assessment.typeResult) {
      result.canUnlock = true
      result.hasComboReport = assessment.hasComboReport || siblingAssessment.hasComboReport
    }
  }

  return result
}

function buildComboReportData(childAssessment, parentAssessment) {
  const parentType = parentAssessment.typeResult
  const childType = childAssessment.typeResult

  const comboReport = getComboReportData(parentType, childType)

  return {
    title: '亲子组合测评报告',
    child: {
      version: childAssessment.version,
      type: childType,
      typeName: getTypeName(childAssessment.version, childType) || childType,
      score: childAssessment.score
    },
    parent: {
      type: parentType,
      typeName: getTypeName(parentAssessment.version, parentType) || parentType,
      score: parentAssessment.score
    },
    report: comboReport,
    generatedAt: new Date().toISOString()
  }
}

async function generateComboReportPair(assessment1, assessment2, t) {
  let childAssessment, parentAssessment

  if (['child', 'teen'].includes(assessment1.version)) {
    childAssessment = assessment1
    parentAssessment = assessment2
  } else {
    childAssessment = assessment2
    parentAssessment = assessment1
  }

  const comboReportContent = buildComboReportData(childAssessment, parentAssessment)

  await txUpdate(assessment1, {
    comboChildId: childAssessment.id,
    comboParentId: parentAssessment.id,
    hasComboReport: true
  }, t)

  await txUpdate(assessment2, {
    comboChildId: childAssessment.id,
    comboParentId: parentAssessment.id,
    hasComboReport: true
  }, t)

  return {
    childAssessmentId: childAssessment.id,
    parentAssessmentId: parentAssessment.id,
    childType: childAssessment.typeResult,
    parentType: parentAssessment.typeResult,
    report: comboReportContent
  }
}

async function handleCCodeValidation(authCode, assessment, userId, t) {
  const now = new Date()
  const isChildOrTeen = ['child', 'teen'].includes(assessment.version)

  if (authCode.status === 'unused') {
    if (!VERSION_MAP[assessment.version]) {
      if (t) await t.rollback()
      throw new AppError(BAD_REQUEST, BAD_REQUEST, ERROR_MESSAGES.INVALID_ASSESSMENT_VERSION, { error: 'INVALID_VERSION' })
    }

    const updateData = {
      status: 'used',
      assessmentId: assessment.id,
      usedAt: now
    }

    if (isChildOrTeen) {
      updateData.childUsedAt = now
    } else {
      updateData.parentUsedAt = now
    }

    await txUpdate(authCode, updateData, t)
    await txUpdate(assessment, { authCodeId: authCode.id }, t)

    if (t) await t.commit()
    return {
      valid: true,
      version: 'C',
      versionName: versionCodeNames['C'],
      unlockType: 'single',
      message: 'C码首次使用，已解锁当前版本报告'
    }
  }

  if (authCode.status === 'used') {
    if (authCode.assessmentId === assessment.id) {
      const comboStatus = await checkComboUnlockStatus(assessment, userId)

      if (t) await t.commit()
      return {
        valid: true,
        version: 'C',
        versionName: versionCodeNames['C'],
        unlockType: comboStatus.canUnlock ? 'combo' : 'single',
        canUnlockCombo: comboStatus.canUnlock,
        comboStatus
      }
    }

    const originalAssessment = t
      ? await Assessment.findByPk(authCode.assessmentId, { transaction: t })
      : await Assessment.findByPk(authCode.assessmentId)

    if (!originalAssessment) {
      if (t) await t.rollback()
      throw new NotFoundError(ERROR_MESSAGES.AUTH_CODE_ASSESSMENT_NOT_FOUND)
    }

    const currentIsChildOrTeen = ['child', 'teen'].includes(assessment.version)
    const currentIsParent = assessment.version === 'parent'
    const originalIsChildOrTeen = ['child', 'teen'].includes(originalAssessment.version)
    const originalIsParent = originalAssessment.version === 'parent'

    const isComplementaryVersion = (currentIsChildOrTeen && originalIsParent) ||
                                    (currentIsParent && originalIsChildOrTeen)

    if (!isComplementaryVersion) {
      if (t) await t.rollback()
      throw new AppError(BAD_REQUEST, BAD_REQUEST, ERROR_MESSAGES.C_CODE_SAME_VERSION, { error: 'C_CODE_SAME_VERSION' })
    }

    if (!originalAssessment.score || !originalAssessment.typeResult) {
      if (t) await t.rollback()
      throw new AppError(BAD_REQUEST, BAD_REQUEST, ERROR_MESSAGES.SIBLING_NOT_COMPLETED, { error: 'SIBLING_NOT_COMPLETED' })
    }

    if (!assessment.score || !assessment.typeResult) {
      if (t) await t.rollback()
      throw new AppError(BAD_REQUEST, BAD_REQUEST, ERROR_MESSAGES.ASSESSMENT_NOT_COMPLETED, { error: 'ASSESSMENT_NOT_COMPLETED' })
    }

    await txUpdate(assessment, { authCodeId: authCode.id }, t)

    const updateData = {}
    if (isChildOrTeen) {
      updateData.childUsedAt = now
    } else {
      updateData.parentUsedAt = now
    }
    await txUpdate(authCode, updateData, t)

    const comboResult = await generateComboReportPair(originalAssessment, assessment, t)

    if (t) await t.commit()
    return {
      valid: true,
      version: 'C',
      versionName: versionCodeNames['C'],
      unlockType: 'combo',
      message: '双版本测评完成，已解锁组合报告',
      comboReport: comboResult
    }
  }

  if (t) await t.rollback()
  throw new AppError(BAD_REQUEST, BAD_REQUEST, ERROR_MESSAGES.AUTH_CODE_INVALID_STATUS, { error: 'AUTH_CODE_INVALID_STATUS' })
}

async function getComboReport(id, userId) {
  const currentAssessment = await Assessment.findOne({
    where: { id, userId, isDeleted: false },
    include: [{ model: AuthCode, as: 'authCode', required: false }]
  })

  if (!currentAssessment) {
    throw new NotFoundError(ERROR_MESSAGES.ASSESSMENT_NOT_EXIST)
  }

  const authCode = currentAssessment.authCode
  if (!authCode || authCode.version !== 'C') {
    throw new AppError(FORBIDDEN, FORBIDDEN, ERROR_MESSAGES.C_CODE_REQUIRED, { error: 'C_CODE_REQUIRED' })
  }

  if (!currentAssessment.score || !currentAssessment.typeResult) {
    throw new AppError(BAD_REQUEST, BAD_REQUEST, ERROR_MESSAGES.ASSESSMENT_NOT_COMPLETED, { error: 'ASSESSMENT_NOT_COMPLETED' })
  }

  let targetVersions
  if (['child', 'teen'].includes(currentAssessment.version)) {
    targetVersions = ['parent']
  } else {
    targetVersions = ['child', 'teen']
  }

  const siblingAssessment = await Assessment.findOne({
    where: {
      userId,
      version: targetVersions,
      isDeleted: false,
      score: { [Op.ne]: null },
      typeResult: { [Op.ne]: null },
      authCodeId: currentAssessment.authCodeId
    },
    include: [{ model: AuthCode, as: 'authCode', required: false }],
    order: [[col('Assessment.created_at'), 'DESC']]
  })

  if (!siblingAssessment) {
    throw new AppError(NOT_FOUND, NOT_FOUND, ERROR_MESSAGES.SIBLING_NOT_FOUND, { error: 'SIBLING_NOT_FOUND' })
  }

  let childAssessment, parentAssessment
  if (['child', 'teen'].includes(currentAssessment.version)) {
    childAssessment = currentAssessment
    parentAssessment = siblingAssessment
  } else {
    childAssessment = siblingAssessment
    parentAssessment = currentAssessment
  }

  const comboReport = getComboReportData(parentAssessment.typeResult, childAssessment.typeResult)

  if (!comboReport) {
    throw new AppError(INTERNAL_SERVER_ERROR, INTERNAL_SERVER_ERROR, ERROR_MESSAGES.UNABLE_TO_GENERATE_COMBO_REPORT)
  }

  if (!currentAssessment.comboChildId || !currentAssessment.comboParentId) {
    await currentAssessment.update({
      comboChildId: childAssessment.id,
      comboParentId: parentAssessment.id,
      hasComboReport: true
    })
  }

  if (!siblingAssessment.comboChildId || !siblingAssessment.comboParentId) {
    await siblingAssessment.update({
      comboChildId: childAssessment.id,
      comboParentId: parentAssessment.id,
      hasComboReport: true
    })
  }

  return {
    assessmentId: parseInt(id),
    comboReport,
    childAssessment: {
      id: childAssessment.id,
      version: childAssessment.version,
      type: childAssessment.typeResult,
      score: childAssessment.score
    },
    parentAssessment: {
      id: parentAssessment.id,
      version: parentAssessment.version,
      type: parentAssessment.typeResult,
      score: parentAssessment.score
    }
  }
}

async function canUnlockCombo(id, userId) {
  const assessment = await Assessment.findOne({
    where: { id, userId, isDeleted: false },
    include: [{ model: AuthCode, as: 'authCode', required: false }]
  })

  if (!assessment) {
    throw new NotFoundError(ERROR_MESSAGES.ASSESSMENT_NOT_EXIST)
  }

  const result = {
    canUnlock: false,
    hasCCode: false,
    currentVersion: assessment.version,
    currentCompleted: !!(assessment.score && assessment.typeResult),
    siblingVersion: null,
    siblingCompleted: false,
    siblingAuthorized: false,
    hasComboReport: assessment.hasComboReport === 1
  }

  if (assessment.authCode && assessment.authCode.version === 'C') {
    result.hasCCode = true
  }

  let targetVersions
  if (['child', 'teen'].includes(assessment.version)) {
    targetVersions = ['parent']
    result.siblingVersion = 'parent'
  } else {
    targetVersions = ['child', 'teen']
    result.siblingVersion = 'child_or_teen'
  }

  const siblingAssessment = await Assessment.findOne({
    where: {
      userId,
      version: targetVersions,
      isDeleted: false,
      score: { [Op.ne]: null },
      typeResult: { [Op.ne]: null },
      authCodeId: { [Op.ne]: null }
    },
    include: [{ model: AuthCode, as: 'authCode', required: false }],
    order: [[col('Assessment.created_at'), 'DESC']]
  })

  if (siblingAssessment) {
    result.siblingCompleted = true
    result.siblingVersion = siblingAssessment.version
    result.siblingAuthorized = !!siblingAssessment.authCodeId

    if (result.hasCCode && result.currentCompleted && result.siblingCompleted && result.siblingAuthorized) {
      result.canUnlock = true

      if (!assessment.hasComboReport) {
        await assessment.update({ hasComboReport: true })
        result.hasComboReport = true
      }
    }
  }

  return result
}

module.exports = {
  checkComboUnlockStatus,
  buildComboReportData,
  generateComboReportPair,
  handleCCodeValidation,
  getComboReport,
  canUnlockCombo
}
