const express = require('express')
const { body } = require('express-validator')
const assessmentController = require('../controllers/assessmentController')
const { validateVisitorToken } = require('../middleware/auth')
const { authCodeLimiter, dailyDeviceLimiter, submitAssessmentLimiter } = require('../middleware/rateLimit')
const asyncHandler = require('../utils/asyncHandler')

const router = express.Router()

// 设备认证
router.post('/auth/device', [
  body('visitorId').notEmpty().withMessage('visitorId不能为空')
], asyncHandler(assessmentController.deviceAuth))

// 获取题目（需要访客Token）
router.get('/questions/:version', validateVisitorToken, asyncHandler(assessmentController.getQuestions))

router.post('/assessments', [
  validateVisitorToken,
  dailyDeviceLimiter,
  submitAssessmentLimiter,
  body('version').isIn(['child', 'teen', 'parent']).withMessage('版本无效'),
  body('answers').isObject().withMessage('answers必须是对象')
], asyncHandler(assessmentController.submitAssessment))

// 获取历史测评记录 (MUST be before /:id to avoid "history" matching as id param)
router.get('/assessments/history', validateVisitorToken, asyncHandler(assessmentController.getAssessmentHistory))

// 获取测评结果
router.get('/assessments/:id', validateVisitorToken, asyncHandler(assessmentController.getAssessment))

// 通过授权码查找已绑定的报告（用于清除数据后恢复报告查看）
router.get('/assessments/by-auth-code/:code', validateVisitorToken, asyncHandler(assessmentController.getAssessmentByAuthCode))

router.post('/auth-codes/validate', [
  authCodeLimiter,
  validateVisitorToken,
  body('code').notEmpty().withMessage('授权码不能为空'),
  body('assessmentId').notEmpty().withMessage('测评ID不能为空')
], asyncHandler(assessmentController.validateAuthCode))

// 查询同设备上另一版本的测评记录
router.get('/assessments/:id/sibling', validateVisitorToken, asyncHandler(assessmentController.getSiblingAssessment))

// 检查是否可以解锁组合报告
router.get('/assessments/:id/can-unlock-combo', validateVisitorToken, asyncHandler(assessmentController.canUnlockCombo))

router.get('/assessments/:id/combo-report', validateVisitorToken, asyncHandler(assessmentController.getComboReport))

router.post('/assessments/:id/share-image', validateVisitorToken, asyncHandler(assessmentController.generateShareImage))

module.exports = router