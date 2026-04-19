const express = require('express')
const { body } = require('express-validator')
const adminController = require('../controllers/adminController')
const { validateAdminToken, requireSuperAdmin } = require('../middleware/auth')
const { adminLoginLimiter } = require('../middleware/rateLimit')
const asyncHandler = require('../utils/asyncHandler')

const router = express.Router()

router.post('/login', [
  adminLoginLimiter,
  body('username').notEmpty().withMessage('用户名不能为空'),
  body('password').notEmpty().withMessage('密码不能为空')
], asyncHandler(adminController.login))

router.post('/logout', validateAdminToken, asyncHandler(adminController.logout))

// 数据统计
router.get('/dashboard/stats', validateAdminToken, asyncHandler(adminController.getOverview))
router.get('/dashboard/trends', validateAdminToken, asyncHandler(adminController.getTrends))
router.get('/dashboard/distribution', validateAdminToken, asyncHandler(adminController.getDistribution))

// 授权码管理
router.post('/auth-codes', [
  validateAdminToken,
  body('version').isIn(['E', 'T', 'P', 'C']).withMessage('版本无效'),
  body('count').isInt({ min: 1, max: 1000 }).withMessage('数量必须在1-1000之间')
], asyncHandler(adminController.generateAuthCodes))

router.get('/auth-codes', validateAdminToken, asyncHandler(adminController.getAuthCodes))
router.delete('/auth-codes/:id', validateAdminToken, asyncHandler(adminController.deleteAuthCode))

// 用户管理
router.get('/users', validateAdminToken, asyncHandler(adminController.getUsers))
router.get('/users/:id', validateAdminToken, asyncHandler(adminController.getUser))
router.get('/users/:id/assessments', validateAdminToken, asyncHandler(adminController.getUserAssessments))

// 测评记录管理
router.get('/assessments', validateAdminToken, asyncHandler(adminController.getAssessments))
router.get('/assessments/deleted', validateAdminToken, requireSuperAdmin, asyncHandler(adminController.getDeletedAssessments))
router.get('/assessments/:id', validateAdminToken, asyncHandler(adminController.getAssessment))
router.delete('/assessments/:id', validateAdminToken, asyncHandler(adminController.deleteAssessment))
router.put('/assessments/:id/restore', validateAdminToken, requireSuperAdmin, asyncHandler(adminController.restoreAssessment))

router.get('/export/assessments', validateAdminToken, asyncHandler(adminController.exportAssessments))
router.get('/export/auth-codes', validateAdminToken, asyncHandler(adminController.exportAuthCodes))
router.get('/export/users/:id', validateAdminToken, asyncHandler(adminController.exportUserData))

// 管理员管理（仅超级管理员可用）
router.get('/admins', validateAdminToken, requireSuperAdmin, asyncHandler(adminController.getAdmins))

router.post('/admins', [
  validateAdminToken, requireSuperAdmin,
  body('username').notEmpty().withMessage('用户名不能为空').isLength({ min: 3, max: 50 }).withMessage('用户名长度必须在3-50之间'),
  body('password').notEmpty().withMessage('密码不能为空').isLength({ min: 6 }).withMessage('密码长度至少6位')
], asyncHandler(adminController.createAdmin))

router.put('/admins/me/password', [
  validateAdminToken,
  body('oldPassword').notEmpty().withMessage('原密码不能为空'),
  body('newPassword').notEmpty().withMessage('新密码不能为空').isLength({ min: 6 }).withMessage('新密码长度至少6位')
], asyncHandler(adminController.changeOwnPassword))

router.delete('/admins/:id', validateAdminToken, requireSuperAdmin, asyncHandler(adminController.deleteAdmin))

router.put('/admins/:id/password', [
  validateAdminToken, requireSuperAdmin,
  body('newPassword').notEmpty().withMessage('新密码不能为空').isLength({ min: 6 }).withMessage('新密码长度至少6位')
], asyncHandler(adminController.changeAdminPassword))

module.exports = router
