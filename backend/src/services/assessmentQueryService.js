const { User, AuthCode, Assessment } = require('../models')
const { col, Op } = require('sequelize')
const { generateReport } = require('./reportService')
const { getTypeName, getPortrait } = require('../data/assessmentMeta')
const { ERROR_MESSAGES } = require('../constants')
const { NotFoundError, BusinessError } = require('../middleware/errorHandler')

async function getAssessmentWithCombo(id, userId) {
  const assessment = await Assessment.findOne({
    where: { id, userId, isDeleted: false },
    include: [{ model: AuthCode, as: 'authCode' }]
  })

  if (!assessment) {
    throw new NotFoundError(ERROR_MESSAGES.ASSESSMENT_NOT_EXIST)
  }

  const isAuthorized = !!assessment.authCodeId

  let canViewCombo = false
  if (isAuthorized && assessment.authCode && assessment.authCode.version === 'C') {
    const currentCompleted = !!(assessment.score && assessment.typeResult)
    if (currentCompleted) {
      const isParent = assessment.version === 'parent'
      const siblingVersions = isParent ? ['child', 'teen'] : ['parent']
      const siblingAssessment = await Assessment.findOne({
        where: {
          userId: assessment.userId,
          version: { [Op.or]: siblingVersions },
          isDeleted: false,
          score: { [Op.ne]: null },
          typeResult: { [Op.ne]: null },
          authCodeId: { [Op.ne]: null },
          id: { [Op.ne]: assessment.id }
        },
        order: [['createdAt', 'DESC']]
      })
      canViewCombo = !!siblingAssessment
    }
  }

  const response = {
    id: assessment.id,
    version: assessment.version,
    score: assessment.score,
    typeResult: assessment.typeResult,
    typeName: getTypeName(assessment.version, assessment.typeResult),
    portrait: getPortrait(assessment.typeResult),
    createdAt: assessment.createdAt,
    isAuthorized,
    canViewCombo
  }

  if (isAuthorized) {
    response.reportContent = generateReport(assessment.version,
      { type: assessment.typeResult, score: assessment.score })
  }

  return response
}

async function getAssessmentHistory(userId) {
  const assessments = await Assessment.findAll({
    where: { userId, isDeleted: false },
    order: [[col('Assessment.created_at'), 'DESC']],
    include: [{ model: AuthCode, as: 'authCode', required: false }]
  })

  return {
    assessments: assessments.map(a => ({
      id: a.id,
      version: a.version,
      typeName: getTypeName(a.version, a.typeResult),
      score: a.score,
      isAuthorized: !!a.authCodeId,
      createdAt: a.createdAt,
      comboChildId: a.comboChildId || null,
      comboParentId: a.comboParentId || null,
      hasComboReport: !!a.hasComboReport,
      isComboCode: a.authCode && a.authCode.version === 'C'
    }))
  }
}

async function getSiblingAssessment(userId, visitorId, currentId) {
  const currentAssessment = await Assessment.findOne({
    where: { id: currentId, userId, isDeleted: false }
  })

  if (!currentAssessment) {
    throw new NotFoundError(ERROR_MESSAGES.ASSESSMENT_NOT_EXIST)
  }

  let targetVersions
  if (currentAssessment.version === 'parent') {
    targetVersions = ['child', 'teen']
  } else {
    targetVersions = ['parent']
  }

  const siblings = await User.findAll({
    where: { visitorId }
  })

  const siblingUserIds = siblings.map(u => u.id)

  const siblingAssessment = await Assessment.findOne({
    where: {
      userId: siblingUserIds,
      version: targetVersions,
      isDeleted: false,
      score: { [Op.ne]: null },
      typeResult: { [Op.ne]: null },
      authCodeId: { [Op.ne]: null }
    },
    include: [{ model: AuthCode, as: 'authCode', required: false }]
  })

  if (!siblingAssessment) {
    return null
  }

  return {
    id: siblingAssessment.id,
    version: siblingAssessment.version,
    typeName: getTypeName(siblingAssessment.version, siblingAssessment.typeResult),
    score: siblingAssessment.score,
    isAuthorized: !!siblingAssessment.authCodeId,
    createdAt: siblingAssessment.createdAt
  }
}

async function getAssessmentByAuthCode(code, userId) {
  const authCode = await AuthCode.findOne({ where: { code } })

  if (!authCode) {
    throw new NotFoundError(ERROR_MESSAGES.AUTH_CODE_NOT_EXIST)
  }

  if (authCode.status === 'unused') {
    throw new BusinessError(ERROR_MESSAGES.AUTH_CODE_NOT_USED)
  }

  const assessment = await Assessment.findOne({
    where: { id: authCode.assessmentId, isDeleted: false },
    include: [{ model: AuthCode, as: 'authCode' }]
  })

  if (!assessment) {
    throw new NotFoundError(ERROR_MESSAGES.AUTH_CODE_ASSESSMENT_BINDING_NOT_EXIST)
  }

  const response = {
    id: assessment.id,
    version: assessment.version,
    score: assessment.score,
    typeResult: assessment.typeResult,
    typeName: getTypeName(assessment.version, assessment.typeResult),
    portrait: getPortrait(assessment.typeResult),
    createdAt: assessment.createdAt,
    isAuthorized: true,
    isReclaimed: assessment.userId !== userId
  }

  response.reportContent = generateReport(assessment.version, { type: assessment.typeResult, score: assessment.score })

  if (authCode.version === 'C') {
    response.isComboCode = true

    const currentCompleted = !!(assessment.score && assessment.typeResult)
    const currentVersion = assessment.version
    const isParent = currentVersion === 'parent'
    const siblingVersions = isParent ? ['child', 'teen'] : ['parent']

    const sibling = await Assessment.findOne({
      where: {
        userId: assessment.userId,
        version: { [Op.or]: siblingVersions },
        isDeleted: false,
        score: { [Op.ne]: null },
        typeResult: { [Op.ne]: null },
        authCodeId: authCode.id,
        id: { [Op.ne]: assessment.id }
      },
      order: [['createdAt', 'DESC']]
    })

    if (sibling && currentCompleted) {
      response.siblingAssessmentId = sibling.id
      response.siblingVersion = sibling.version
      response.canViewCombo = true


      const siblingAuthorized = !!sibling.authCodeId
      response.siblingReport = {
        id: sibling.id,
        version: sibling.version,
        score: sibling.score,
        typeResult: sibling.typeResult,
        typeName: getTypeName(sibling.version, sibling.typeResult),
        portrait: getPortrait(sibling.typeResult),
        isAuthorized: siblingAuthorized
      }
      if (siblingAuthorized && !response.isReclaimed) {
        response.siblingReport.reportContent = generateReport(sibling.version,
          { type: sibling.typeResult, score: sibling.score })
      }
    } else {
      response.siblingAssessmentId = null
      response.siblingVersion = null
      response.canViewCombo = false
    }
  } else {
    response.isComboCode = false
  }

  return response
}

module.exports = {
  getAssessmentWithCombo,
  getAssessmentHistory,
  getSiblingAssessment,
  getAssessmentByAuthCode
}
