const { validationResult } = require('express-validator')
const { User, AuthCode, Assessment, Question } = require('../models')
const models = require('../models')
const { col, Op } = require('sequelize')
const logger = require('../utils/logger')
const {
  calculateChildResult,
  calculateTeenResult,
  calculateParentResult,
  generateReport,
  formatResponse,
  signVisitorToken
} = require('../utils/helpers')
const { versionCodeNames, getTypeName, getPortrait } = require('../data/assessmentMeta')
const { getComboReport: getComboReportData } = require('../data/reports')
const { HTTP_STATUS, ERROR_MESSAGES, AUTH_CODE_PATTERN, VALID_VERSIONS } = require('../constants')
const { BAD_REQUEST, NOT_FOUND, INTERNAL_SERVER_ERROR, CONFLICT, FORBIDDEN } = HTTP_STATUS
const {
  REQUEST_PARAM_ERROR, INVALID_VERSION, ASSESSMENT_NOT_EXIST, AUTH_CODE_INVALID,
  AUTH_CODE_NOT_FOUND, AUTH_CODE_VERSION_MISMATCH, ASSESSMENT_INCOMPLETE,
  AUTH_CODE_USED, INTERNAL_SERVER_ERROR: INTERNAL_ERR_MSG,
  INVALID_ASSESSMENT_VERSION, C_CODE_SAME_VERSION, SIBLING_NOT_COMPLETED,
  ASSESSMENT_NOT_COMPLETED, AUTH_CODE_INVALID_STATUS, AUTH_CODE_ASSESSMENT_NOT_FOUND,
  AUTH_CODE_NOT_USED, AUTH_CODE_NOT_EXIST, AUTH_CODE_ASSESSMENT_BINDING_NOT_EXIST,
  C_CODE_REQUIRED, SIBLING_NOT_FOUND, UNABLE_TO_GENERATE_COMBO_REPORT,
  NO_PERMISSION_TO_ACCESS_ASSESSMENT
} = ERROR_MESSAGES

function txUpdate(instance, data, t) {
  return t ? instance.update(data, { transaction: t }) : instance.update(data)
}

// 设备认证
exports.deviceAuth = async (req, res) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
    }

    const { visitorId } = req.body
    const ip = req.ip
    const userAgent = req.headers['user-agent']

    let user = await User.findOne({ where: { visitorId } })
    const isNew = !user

    if (isNew) {
      user = await User.create({
        visitorId,
        ip,
        userAgent,
        source: req.body.source || req.query.source || 'direct'
      })
    } else {
      await user.update({ lastActiveAt: new Date(), ip, userAgent })
    }

    res.json(formatResponse(0, 'success', {
      visitorToken: signVisitorToken(visitorId),
      isNew
    }))
  } catch (error) {
    logger.error('Device auth error:', error)
    res.status(INTERNAL_SERVER_ERROR).json(formatResponse(INTERNAL_SERVER_ERROR, INTERNAL_ERR_MSG))
  }
}

// 获取题目
exports.getQuestions = async (req, res) => {
  try {
    const { version } = req.params

    if (!VALID_VERSIONS.includes(version)) {
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, INVALID_VERSION))
    }

    const questions = await Question.findAll({
      where: { version },
      order: [['questionNo', 'ASC']],
      attributes: ['id', 'questionNo', 'content', 'options', 'illustration']
    })

    let instruction
    if (version === 'child') {
      instruction = '欢迎，探险家！你将前往一座未知的岛屿。前方的道路由你的选择塑造。请凭第一感觉，从以下情境中选出你最自然的做法。记住，这关乎你的探险风格，没有对错之分。'
    } else if (version === 'teen') {
      instruction = '同学你好，我们即将开始一次特别的挑战。请想象你正在参与一个闯关游戏，请根据你的第一感觉，在以下情境中做出你的选择。你的选择没有对错之分，仅用于帮助我们为你安排更合适的挑战任务。'
    } else {
      instruction = '尊敬的家长，您好！为更好地帮助您的孩子激发学习动力，促进家校共育，我们诚挚地邀请您参与本次匿名调研。本问卷旨在了解家庭教育的普遍现状，所有问题无对错之分，您的坦诚回答将为我们的工作提供巨大价值。感谢您的支持！'
    }

    res.json(formatResponse(0, 'success', {
      version,
      instruction,
      questions
    }))
  } catch (error) {
    logger.error('Get questions error:', error)
    res.status(INTERNAL_SERVER_ERROR).json(formatResponse(INTERNAL_SERVER_ERROR, INTERNAL_ERR_MSG))
  }
}

// 提交测评
exports.submitAssessment = async (req, res) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
    }

    const { version, answers } = req.body
    const user = req.user


    let result
    if (version === 'child') {
      result = calculateChildResult(answers)
    } else if (version === 'teen') {
      result = calculateTeenResult(answers)
    } else if (version === 'parent') {
      result = calculateParentResult(answers)
    } else {
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, INVALID_VERSION))
    }

    const assessment = await Assessment.create({
      userId: user.id,
      version,
      answers,
      score: result.score,
      typeResult: result.type,
      reportContent: JSON.stringify(generateReport(version, result))
    })

    res.json(formatResponse(0, 'success', {
      assessmentId: assessment.id,
      score: result.score,
      typeResult: result.type,
      typeName: result.typeName,
      portrait: getPortrait(result.type),
      isAuthorized: false
    }))
  } catch (error) {
    logger.error('Submit assessment error:', error)
    res.status(INTERNAL_SERVER_ERROR).json(formatResponse(INTERNAL_SERVER_ERROR, INTERNAL_ERR_MSG))
  }
}

// 获取测评结果
exports.getAssessment = async (req, res) => {
  try {
    const { id } = req.params
    const user = req.user

    const assessment = await Assessment.findOne({
      where: { id, userId: user.id, isDeleted: false },
      include: [{ model: AuthCode, as: 'authCode' }]
    })

    if (!assessment) {
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, ASSESSMENT_NOT_EXIST))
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
      response.reportContent = generateReport(assessment.version, {
        type: assessment.typeResult,
        score: assessment.score
      })
    }

    res.json(formatResponse(0, 'success', response))
  } catch (error) {
    logger.error('Get assessment error:', error)
    res.status(INTERNAL_SERVER_ERROR).json(formatResponse(INTERNAL_SERVER_ERROR, INTERNAL_ERR_MSG))
  }
}

// 验证授权码
exports.validateAuthCode = async (req, res) => {
  const sequelizeInstance = models.sequelize
  const useTransaction = sequelizeInstance && typeof sequelizeInstance.transaction === 'function'
  const t = useTransaction ? await sequelizeInstance.transaction() : null
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      if (t) await t.rollback()
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, REQUEST_PARAM_ERROR, { errors: errors.array() }))
    }

    const { code, assessmentId } = req.body
    const user = req.user

    if (!code || !AUTH_CODE_PATTERN.test(code)) {
      if (t) await t.rollback()
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, AUTH_CODE_INVALID, { error: 'AUTH_CODE_INVALID' }))
    }

    const findOpt = { where: { code } }
    if (t) { findOpt.transaction = t; findOpt.lock = true }
    const authCode = await AuthCode.findOne(findOpt)

    if (!authCode) {
      if (t) await t.rollback()
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, AUTH_CODE_NOT_FOUND, { error: 'AUTH_CODE_NOT_FOUND' }))
    }

    const assessOpt = { where: { id: assessmentId, userId: user.id } }
    if (t) assessOpt.transaction = t
    const assessment = await Assessment.findOne(assessOpt)

    if (!assessment) {
      if (t) await t.rollback()
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, ASSESSMENT_NOT_EXIST))
    }

    if (!assessment.score || !assessment.typeResult) {
      if (t) await t.rollback()
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, ASSESSMENT_INCOMPLETE, { error: 'ASSESSMENT_INCOMPLETE' }))
    }

    const versionMap = { child: 'E', teen: 'T', parent: 'P' }

    if (authCode.version === 'C') {
      return await handleCCodeValidation(authCode, assessment, user, versionMap, res, t)
    }

    if (authCode.status === 'used') {
      if (authCode.assessmentId !== parseInt(assessmentId)) {
        if (t) await t.rollback()
        return res.status(CONFLICT).json(formatResponse(CONFLICT, AUTH_CODE_USED, { error: 'AUTH_CODE_USED' }))
      }
      if (t) await t.commit()
      return res.json(formatResponse(0, 'success', {
        valid: true,
        version: authCode.version,
        versionName: versionCodeNames[authCode.version],
        canViewCombo: false
      }))
    }

    if (authCode.version !== versionMap[assessment.version]) {
      if (t) await t.rollback()
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, AUTH_CODE_VERSION_MISMATCH, { error: 'AUTH_CODE_VERSION_MISMATCH' }))
    }

    await txUpdate(authCode, {
      status: 'used',
      assessmentId: assessment.id,
      usedAt: new Date()
    }, t)

    await txUpdate(assessment, { authCodeId: authCode.id }, t)

    if (t) await t.commit()
    res.json(formatResponse(0, 'success', {
      valid: true,
      version: authCode.version,
      versionName: versionCodeNames[authCode.version],
      canViewCombo: false,
      assessmentId: assessment.id
    }))
  } catch (error) {
    try { if (t) await t.rollback() } catch (e) { /* no-op */ }
    logger.error('Validate auth code error:', error)
    res.status(INTERNAL_SERVER_ERROR).json(formatResponse(INTERNAL_SERVER_ERROR, INTERNAL_ERR_MSG))
  }
}

async function handleCCodeValidation(authCode, assessment, user, versionMap, res, t) {
  const now = new Date()
  const isChildOrTeen = ['child', 'teen'].includes(assessment.version)

  if (authCode.status === 'unused') {
    if (!versionMap[assessment.version]) {
      if (t) await t.rollback()
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, INVALID_ASSESSMENT_VERSION, { error: 'INVALID_VERSION' }))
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
    return res.json(formatResponse(0, 'success', {
      valid: true,
      version: 'C',
      versionName: versionCodeNames['C'],
      unlockType: 'single',
      message: 'C码首次使用，已解锁当前版本报告'
    }))
  }

  if (authCode.status === 'used') {
    if (authCode.assessmentId === assessment.id) {
      const comboStatus = await checkComboUnlockStatus(assessment, user)

      if (t) await t.commit()
      return res.json(formatResponse(0, 'success', {
        valid: true,
        version: 'C',
        versionName: versionCodeNames['C'],
        unlockType: comboStatus.canUnlock ? 'combo' : 'single',
        canUnlockCombo: comboStatus.canUnlock,
        comboStatus: comboStatus
      }))
    }

    const originalAssessment = t
      ? await Assessment.findByPk(authCode.assessmentId, { transaction: t })
      : await Assessment.findByPk(authCode.assessmentId)

    if (!originalAssessment) {
      if (t) await t.rollback()
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, AUTH_CODE_ASSESSMENT_NOT_FOUND))
    }

    const currentIsChildOrTeen = ['child', 'teen'].includes(assessment.version)
    const currentIsParent = assessment.version === 'parent'
    const originalIsChildOrTeen = ['child', 'teen'].includes(originalAssessment.version)
    const originalIsParent = originalAssessment.version === 'parent'

    const isComplementaryVersion = (currentIsChildOrTeen && originalIsParent) ||
                                    (currentIsParent && originalIsChildOrTeen)

    if (!isComplementaryVersion) {
      if (t) await t.rollback()
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, C_CODE_SAME_VERSION, { error: 'C_CODE_SAME_VERSION' }))
    }

    if (!originalAssessment.score || !originalAssessment.typeResult) {
      if (t) await t.rollback()
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, SIBLING_NOT_COMPLETED, { error: 'SIBLING_NOT_COMPLETED' }))
    }

    if (!assessment.score || !assessment.typeResult) {
      if (t) await t.rollback()
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, ASSESSMENT_NOT_COMPLETED, { error: 'ASSESSMENT_NOT_COMPLETED' }))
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
    return res.json(formatResponse(0, 'success', {
      valid: true,
      version: 'C',
      versionName: versionCodeNames['C'],
      unlockType: 'combo',
      message: '双版本测评完成，已解锁组合报告',
      comboReport: comboResult
    }))
  }

  if (t) await t.rollback()
  return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, AUTH_CODE_INVALID_STATUS, { error: 'AUTH_CODE_INVALID_STATUS' }))
}

async function checkComboUnlockStatus(assessment, user) {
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
      userId: user.id,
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

async function generateComboReportPair(assessment1, assessment2, t) {
  require('../models')
  require('../utils/helpers')
  
  let childAssessment, parentAssessment
  
  if (['child', 'teen'].includes(assessment1.version)) {
    childAssessment = assessment1
    parentAssessment = assessment2
  } else {
    childAssessment = assessment2
    parentAssessment = assessment1
  }
  
  const comboReportContent = generateComboReport(childAssessment, parentAssessment)
  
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

function generateComboReport(childAssessment, parentAssessment) {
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

// 获取历史测评记录
exports.getAssessmentHistory = async (req, res) => {
  try {
    const user = req.user

    const assessments = await Assessment.findAll({
      where: { userId: user.id, isDeleted: false },
      order: [[col('Assessment.created_at'), 'DESC']],
      include: [{ model: AuthCode, as: 'authCode', required: false }]
    })

    const result = assessments.map(a => ({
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

    res.json(formatResponse(0, 'success', { assessments: result }))
  } catch (error) {
    logger.error('Get assessment history error:', error)
    res.status(INTERNAL_SERVER_ERROR).json(formatResponse(INTERNAL_SERVER_ERROR, INTERNAL_ERR_MSG))
  }
}

// 查询同设备上另一版本的测评记录
exports.getSiblingAssessment = async (req, res) => {
  try {
    const { id } = req.params
    const user = req.user

    const currentAssessment = await Assessment.findOne({
      where: { id, userId: user.id, isDeleted: false }
    })

    if (!currentAssessment) {
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, ASSESSMENT_NOT_EXIST))
    }

    let targetVersions
    if (currentAssessment.version === 'parent') {
      targetVersions = ['child', 'teen']
    } else {
      targetVersions = ['parent']
    }

    const siblings = await User.findAll({
      where: { visitorId: user.visitorId }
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
      return res.json(formatResponse(0, 'success', null))
    }

    const response = {
      id: siblingAssessment.id,
      version: siblingAssessment.version,
      typeName: getTypeName(siblingAssessment.version, siblingAssessment.typeResult),
      score: siblingAssessment.score,
      isAuthorized: !!siblingAssessment.authCodeId,
      createdAt: siblingAssessment.createdAt
    }

    res.json(formatResponse(0, 'success', response))
  } catch (error) {
    logger.error('Get sibling assessment error:', error)
    res.status(INTERNAL_SERVER_ERROR).json(formatResponse(INTERNAL_SERVER_ERROR, INTERNAL_ERR_MSG))
  }
}

exports.canUnlockCombo = async (req, res) => {
  try {
    const { id } = req.params
    const user = req.user

    const assessment = await Assessment.findOne({
      where: { id, userId: user.id, isDeleted: false },
      include: [{ model: AuthCode, as: 'authCode', required: false }]
    })

    if (!assessment) {
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, ASSESSMENT_NOT_EXIST))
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
        userId: user.id,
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

    res.json(formatResponse(0, 'success', result))
  } catch (error) {
    logger.error('Can unlock combo error:', error)
    res.status(INTERNAL_SERVER_ERROR).json(formatResponse(INTERNAL_SERVER_ERROR, INTERNAL_ERR_MSG))
  }
}

// 通过授权码查找已绑定的报告（用于清除数据后恢复报告查看）
exports.getAssessmentByAuthCode = async (req, res) => {
  try {
    const { code } = req.params
    const user = req.user

    if (!code || !AUTH_CODE_PATTERN.test(code)) {
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, AUTH_CODE_INVALID))
    }

    const authCode = await AuthCode.findOne({ where: { code } })

    if (!authCode) {
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, AUTH_CODE_NOT_EXIST))
    }

    if (authCode.status === 'unused') {
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, AUTH_CODE_NOT_USED))
    }

    const assessment = await Assessment.findOne({
      where: { id: authCode.assessmentId, isDeleted: false },
      include: [{ model: AuthCode, as: 'authCode' }]
    })

    if (!assessment) {
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, AUTH_CODE_ASSESSMENT_BINDING_NOT_EXIST))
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
      isReclaimed: assessment.userId !== user.id
    }

    response.reportContent = generateReport(assessment.version, {
      type: assessment.typeResult,
      score: assessment.score
    })

    // C-code combo logic: find sibling assessment from same user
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

        const siblingTypeNames = {
          task_driven: sibling.version === 'child' ? '任务驱动型探险家' : 
            sibling.version === 'teen' ? '任务驱动型闯关者' : '监工型家长',
          interest_driven: sibling.version === 'child' ? '兴趣驱动型探险家' :
            sibling.version === 'teen' ? '兴趣驱动型闯关者' : '悲情型家长',
          value_driven: sibling.version === 'child' ? '价值驱动型探险家' :
            sibling.version === 'teen' ? '价值驱动型闯关者' : '教练支持型家长',
          supervisor: '监工型家长',
          emotional: '悲情型家长',
          laissez_faire: '放任无力型家长',
          coach: '教练支持型家长'
        }
        const siblingPortraits = {
          task_driven: '你是稳妥靠谱的路线执行者，是探险队里最能守住计划、保障安全的核心成员！',
          interest_driven: '你是充满好奇心的奇遇发现者，是探险队里总能找到新鲜事、带来惊喜的快乐源泉！',
          value_driven: '你是善于钻研的岛屿研究者，是探险队里能解开谜题、发现规律的智慧核心！',
          supervisor: '您是严于律己也严于要求孩子的监工型家长，关注结果和效率，善于设定规则和目标。',
          emotional: '您是对孩子充满期望和付出的悲情型家长，习惯用情感和牺牲来激励孩子。',
          coach: '您是善于引导和支持的教练支持型家长，关注孩子的内在动力，用引导代替控制。',
          laissez_faire: '您是给孩子充分自由的放任无力型家长，对孩子的学习和成长基本放任自流。'
        }
        const siblingAuthorized = !!sibling.authCodeId
        response.siblingReport = {
          id: sibling.id,
          version: sibling.version,
          score: sibling.score,
          typeResult: sibling.typeResult,
          typeName: siblingTypeNames[sibling.typeResult] || sibling.typeResult,
          portrait: siblingPortraits[sibling.typeResult] || '',
          isAuthorized: siblingAuthorized
        }
        if (siblingAuthorized && !response.isReclaimed) {
          response.siblingReport.reportContent = generateReport(sibling.version, {
            type: sibling.typeResult,
            score: sibling.score
          })
        }
      } else {
        response.siblingAssessmentId = null
        response.siblingVersion = null
        response.canViewCombo = false
      }
    } else {
      response.isComboCode = false
    }

    res.json(formatResponse(0, 'success', response))
  } catch (error) {
    logger.error('Get assessment by auth code error:', error)
    res.status(INTERNAL_SERVER_ERROR).json(formatResponse(INTERNAL_SERVER_ERROR, INTERNAL_ERR_MSG))
  }
}

// 获取组合报告
exports.getComboReport = async (req, res) => {
  try {
    const { id } = req.params
    const user = req.user

    const currentAssessment = await Assessment.findOne({
      where: { id, userId: user.id, isDeleted: false },
      include: [{ model: AuthCode, as: 'authCode', required: false }]
    })

    if (!currentAssessment) {
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, ASSESSMENT_NOT_EXIST))
    }

    const authCode = currentAssessment.authCode
    if (!authCode || authCode.version !== 'C') {
      return res.status(FORBIDDEN).json(formatResponse(FORBIDDEN, C_CODE_REQUIRED, { error: 'C_CODE_REQUIRED' }))
    }

    if (!currentAssessment.score || !currentAssessment.typeResult) {
      return res.status(BAD_REQUEST).json(formatResponse(BAD_REQUEST, ASSESSMENT_NOT_COMPLETED, { error: 'ASSESSMENT_NOT_COMPLETED' }))
    }

    let targetVersions
    if (['child', 'teen'].includes(currentAssessment.version)) {
      targetVersions = ['parent']
    } else {
      targetVersions = ['child', 'teen']
    }

    const siblingAssessment = await Assessment.findOne({
      where: {
        userId: user.id,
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
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, SIBLING_NOT_FOUND, { error: 'SIBLING_NOT_FOUND' }))
    }

    let childAssessment, parentAssessment
    if (['child', 'teen'].includes(currentAssessment.version)) {
      childAssessment = currentAssessment
      parentAssessment = siblingAssessment
    } else {
      childAssessment = siblingAssessment
      parentAssessment = currentAssessment
    }

    const { getComboReport } = require('../data/reports')
    const comboReport = getComboReport(parentAssessment.typeResult, childAssessment.typeResult)

    if (!comboReport) {
      return res.status(INTERNAL_SERVER_ERROR)
        .json(formatResponse(INTERNAL_SERVER_ERROR, UNABLE_TO_GENERATE_COMBO_REPORT))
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

    res.json(formatResponse(0, 'success', {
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
    }))
  } catch (error) {
    logger.error('Get combo report error:', error)
    res.status(500).json(formatResponse(500, '服务器内部错误'))
  }
}

exports.generateShareImage = async (req, res) => {
  try {
    const { id } = req.params
    const { type = 'single' } = req.query

    const assessment = await Assessment.findByPk(id, {
      include: [
        { model: User, as: 'user', attributes: ['id', 'visitorId'] },
        { model: AuthCode, as: 'authCode', attributes: ['id', 'code', 'version'] }
      ]
    })

    if (!assessment) {
      return res.status(NOT_FOUND).json(formatResponse(NOT_FOUND, ASSESSMENT_NOT_EXIST))
    }

    if (!assessment.user || assessment.user.visitorId !== req.visitorId) {
      return res.status(FORBIDDEN).json(formatResponse(FORBIDDEN, NO_PERMISSION_TO_ACCESS_ASSESSMENT))
    }

    const shareData = {
      assessmentId: assessment.id,
      version: assessment.version,
      typeResult: assessment.typeResult,
      score: assessment.score,
      createdAt: assessment.createdAt,
      shareUrl: `${req.protocol}://${req.get('host')}/report/${id}`,
      type: type
    }

    res.json(formatResponse(0, 'success', shareData))
  } catch (error) {
    logger.error('Generate share image error:', error)
    res.status(INTERNAL_SERVER_ERROR).json(formatResponse(INTERNAL_SERVER_ERROR, INTERNAL_ERR_MSG))
  }
}
