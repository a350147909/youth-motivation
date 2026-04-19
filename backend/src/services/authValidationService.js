const { AuthCode, Assessment, sequelize } = require('../models')
const { versionCodeNames, VERSION_MAP } = require('../data/assessmentMeta')
const { txUpdate } = require('../utils/txHelpers')
const { HTTP_STATUS, ERROR_MESSAGES } = require('../constants')
const { AppError, NotFoundError } = require('../middleware/errorHandler')
const { handleCCodeValidation } = require('./comboService')

const { BAD_REQUEST, NOT_FOUND, CONFLICT } = HTTP_STATUS

async function validateAuthCode(code, assessmentId, userId) {
  const useTransaction = sequelize && typeof sequelize.transaction === 'function'
  const t = useTransaction ? await sequelize.transaction() : null

  try {
    const findOpt = { where: { code } }
    if (t) { findOpt.transaction = t; findOpt.lock = true }
    const authCode = await AuthCode.findOne(findOpt)

    if (!authCode) {
      if (t) await t.rollback()
      throw new AppError(NOT_FOUND, NOT_FOUND, ERROR_MESSAGES.AUTH_CODE_NOT_FOUND, { error: 'AUTH_CODE_NOT_FOUND' })
    }

    const assessOpt = { where: { id: assessmentId, userId } }
    if (t) assessOpt.transaction = t
    const assessment = await Assessment.findOne(assessOpt)

    if (!assessment) {
      if (t) await t.rollback()
      throw new NotFoundError(ERROR_MESSAGES.ASSESSMENT_NOT_EXIST)
    }

    if (!assessment.score || !assessment.typeResult) {
      if (t) await t.rollback()
      throw new AppError(BAD_REQUEST, BAD_REQUEST, ERROR_MESSAGES.ASSESSMENT_INCOMPLETE, { error: 'ASSESSMENT_INCOMPLETE' })
    }

    if (authCode.version === 'C') {
      return await handleCCodeValidation(authCode, assessment, userId, t)
    }

    if (authCode.status === 'used') {
      if (authCode.assessmentId !== parseInt(assessmentId)) {
        if (t) await t.rollback()
        throw new AppError(CONFLICT, CONFLICT, ERROR_MESSAGES.AUTH_CODE_USED, { error: 'AUTH_CODE_USED' })
      }
      if (t) await t.commit()
      return {
        valid: true,
        version: authCode.version,
        versionName: versionCodeNames[authCode.version],
        canViewCombo: false
      }
    }

    if (authCode.version !== VERSION_MAP[assessment.version]) {
      if (t) await t.rollback()
      throw new AppError(BAD_REQUEST, BAD_REQUEST, ERROR_MESSAGES.AUTH_CODE_VERSION_MISMATCH, { error: 'AUTH_CODE_VERSION_MISMATCH' })
    }

    await txUpdate(authCode, {
      status: 'used',
      assessmentId: assessment.id,
      usedAt: new Date()
    }, t)

    await txUpdate(assessment, { authCodeId: authCode.id }, t)

    if (t) await t.commit()
    return {
      valid: true,
      version: authCode.version,
      versionName: versionCodeNames[authCode.version],
      canViewCombo: false,
      assessmentId: assessment.id
    }
  } catch (error) {
    try { if (t) await t.rollback() } catch (e) { /* no-op */ }
    throw error
  }
}

module.exports = {
  validateAuthCode
}
