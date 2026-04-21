/**
 * @fileoverview Assessment Service Facade
 *
 * 此模块作为测评服务的统一入口（Facade 模式），整合以下子服务：
 * - scoringService: 计算测评结果（儿童/青少年/家长版）
 * - reportService: 生成报告内容
 * - comboService: 亲子组合报告逻辑
 * - assessmentQueryService: 测评记录查询
 * - authValidationService: 授权码验证
 * - shareService: 分享数据生成
 *
 * 调用方应通过此模块访问上述服务，而非直接调用子服务。
 *
 * @module services/assessmentService
 */

const { User, Assessment, Question } = require('../models')
const {
  calculateChildResult,
  calculateTeenResult,
  calculateParentResult
} = require('./scoringService')
const { generateReport } = require('./reportService')
const { signVisitorToken } = require('../utils/jwt')
const { getPortrait } = require('../data/assessmentMeta')

const {
  getComboReport,
  canUnlockCombo
} = require('./comboService')
const { validateAuthCode } = require('./authValidationService')
const {
  getAssessmentWithCombo,
  getAssessmentHistory,
  getSiblingAssessment,
  getAssessmentByAuthCode
} = require('./assessmentQueryService')
const { generateShareData } = require('./shareService')

const QUESTION_INSTRUCTIONS = {
  child: '欢迎，探险家！你将前往一座未知的岛屿。前方的道路由你的选择塑造。请凭第一感觉，从以下情境中选出你最自然的做法。记住，这关乎你的探险风格，没有对错之分。',
  teen: '同学你好，我们即将开始一次特别的挑战。请想象你正在参与一个闯关游戏，请根据你的第一感觉，在以下情境中做出你的选择。你的选择没有对错之分，仅用于帮助我们为你安排更合适的挑战任务。',
  parent: '尊敬的家长，您好！为更好地帮助您的孩子激发学习动力，促进家校共育，我们诚挚地邀请您参与本次匿名调研。本问卷旨在了解家庭教育的普遍现状，所有问题无对错之分，您的坦诚回答将为我们的工作提供巨大价值。感谢您的支持！'
}

async function authenticateDevice(visitorId, ip, userAgent, source) {
  let user = await User.findOne({ where: { visitorId } })
  const isNew = !user

  if (isNew) {
    user = await User.create({ visitorId, ip, userAgent, source })
  } else {
    await user.update({ lastActiveAt: new Date(), ip, userAgent })
  }

  return {
    visitorToken: signVisitorToken(visitorId),
    isNew
  }
}

async function getQuestionsByVersion(version) {
  const questions = await Question.findAll({
    where: { version },
    order: [['questionNo', 'ASC']],
    attributes: ['id', 'questionNo', 'content', 'options', 'illustration']
  })

  const instruction = QUESTION_INSTRUCTIONS[version]

  return { version, instruction, questions }
}

async function submitAssessment(userId, version, answers) {
  let result
  if (version === 'child') {
    result = calculateChildResult(answers)
  } else if (version === 'teen') {
    result = calculateTeenResult(answers)
  } else if (version === 'parent') {
    result = calculateParentResult(answers)
  }

  const assessment = await Assessment.create({
    userId,
    version,
    answers,
    score: result.score,
    typeResult: result.type,
    reportContent: JSON.stringify(generateReport(version, result))
  })

  return {
    assessmentId: assessment.id,
    score: result.score,
    typeResult: result.type,
    typeName: result.typeName,
    portrait: getPortrait(result.type),
    isAuthorized: false
  }
}

module.exports = {
  authenticateDevice,
  getQuestionsByVersion,
  submitAssessment,
  getAssessmentWithCombo,
  validateAuthCode,
  getAssessmentHistory,
  getSiblingAssessment,
  canUnlockCombo,
  getAssessmentByAuthCode,
  getComboReport,
  generateShareData
}