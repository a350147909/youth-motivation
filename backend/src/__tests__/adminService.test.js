const { Admin, AuditLog, User, Assessment, AuthCode } = require('../models')
const { col } = require('sequelize')

jest.mock('sequelize', () => ({
  ...jest.requireActual('sequelize'),
  col: jest.fn((name) => name),
  Op: jest.requireActual('sequelize').Op
}))

jest.mock('../models', () => ({
  Admin: {
    findByPk: jest.fn()
  },
  Assessment: {
    findByPk: jest.fn(),
    findAll: jest.fn()
  },
  AuthCode: {
    findByPk: jest.fn()
  },
  User: {
    findByPk: jest.fn()
  },
  AuditLog: {
    create: jest.fn()
  }
}))

jest.mock('../utils/helpers', () => ({}))

jest.mock('../utils/crypto', () => ({
  verifyPassword: jest.fn(),
  hashPassword: jest.fn()
}))

jest.mock('../services/reportService', () => ({
  generateReport: jest.fn((version, data) => ({ mockReport: true, version, type: data.type, score: data.score }))
}))

jest.mock('../data/assessmentMeta', () => ({
  versionKeyNames: { child: '儿童版', teen: '青少年版', parent: '家长版' },
  getTypeName: jest.fn((version, type) => {
    const map = {
      child: { task_driven: '任务驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者' },
      parent: { supervisor: '监工型家长' }
    }
    return (map[version] && map[version][type]) || type
  })
}))

const {
  deleteAssessment,
  restoreAssessment,
  getUser,
  getAssessment
} = require('../services/assessmentManagementService')
const { deleteAuthCode } = require('../services/authCodeService')
const { NotFoundError, BusinessError } = require('../middleware/errorHandler')

beforeEach(() => {
  jest.clearAllMocks()
})

// ============================================================
// deleteAssessment
// ============================================================
describe('adminService.deleteAssessment', () => {
  const mockAdmin = { id: 1, username: 'admin', passwordHash: 'hashed_pw' }
  const mockAssessment = { id: 99, userId: 10, update: jest.fn() }

  test('管理员不存在 → 抛出 NotFoundError', async () => {
    Admin.findByPk.mockResolvedValue(null)

    await expect(deleteAssessment(999, 'any', 1, 'reason')).rejects.toThrow(NotFoundError)
    expect(Admin.findByPk).toHaveBeenCalledWith(999)
  })

  test('密码错误 → 抛出 BusinessError (FORBIDDEN)', async () => {
    Admin.findByPk.mockResolvedValue(mockAdmin)
    const { verifyPassword } = require('../utils/crypto')
    verifyPassword.mockResolvedValue(false)

    await expect(deleteAssessment(1, 'wrong_pw', 1, 'reason')).rejects.toThrow(BusinessError)
  })

  test('测评记录不存在 → 抛出 NotFoundError', async () => {
    Admin.findByPk.mockResolvedValue(mockAdmin)
    Assessment.findByPk.mockResolvedValue(null)
    const { verifyPassword } = require('../utils/crypto')
    verifyPassword.mockResolvedValue(true)

    await expect(deleteAssessment(999, 'any', 1, 'reason')).rejects.toThrow(NotFoundError)
    expect(Admin.findByPk).toHaveBeenCalledWith(999)
  })

  test('成功删除测评记录 → 软删除 + 创建审计日志', async () => {
    Admin.findByPk.mockResolvedValue(mockAdmin)
    Assessment.findByPk.mockResolvedValue(mockAssessment)
    const { verifyPassword } = require('../utils/crypto')
    verifyPassword.mockResolvedValue(true)
    mockAssessment.update.mockResolvedValue()

    await deleteAssessment(1, 'correct_pw', 99, 'test cleanup')

    expect(mockAssessment.update).toHaveBeenCalledWith({ isDeleted: 1 })
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'DELETE_ASSESSMENT',
      targetType: 'assessment',
      targetId: 99,
      details: { reason: 'test cleanup' }
    })
  })
})

// ============================================================
// restoreAssessment
// ============================================================
describe('adminService.restoreAssessment', () => {
  const deletedAssessment = {
    id: 50,
    userId: 20,
    version: 'child',
    score: 72,
    typeResult: 'interest_driven',
    isDeleted: 1,
    createdAt: new Date('2026-01-01'),
    update: jest.fn()
  }

  test('测评记录不存在 → 抛出 NotFoundError', async () => {
    Assessment.findByPk.mockResolvedValue(null)

    await expect(restoreAssessment(999, 1)).rejects.toThrow(NotFoundError)
  })

  test('测评记录未被删除 → 抛出 NotFoundError', async () => {
    Assessment.findByPk.mockResolvedValue({ id: 50, isDeleted: 0 })

    await expect(restoreAssessment(50, 1)).rejects.toThrow(NotFoundError)
  })

  test('成功恢复已删除的测评记录 → 恢复 + 审计日志 + 返回数据', async () => {
    Assessment.findByPk.mockResolvedValue(deletedAssessment)
    deletedAssessment.update.mockResolvedValue()

    const result = await restoreAssessment(50, 1)

    expect(deletedAssessment.update).toHaveBeenCalledWith({ isDeleted: 0 })
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'RESTORE_ASSESSMENT',
      targetType: 'assessment',
      targetId: 50
    })
    expect(result).toEqual({
      id: 50,
      userId: 20,
      version: 'child',
      score: 72,
      typeResult: 'interest_driven',
      isDeleted: false,
      createdAt: deletedAssessment.createdAt
    })
  })
})

// ============================================================
// deleteAuthCode
// ============================================================
describe('adminService.deleteAuthCode', () => {
  test('授权码不存在 → 抛出 NotFoundError', async () => {
    AuthCode.findByPk.mockResolvedValue(null)

    await expect(deleteAuthCode(999, 1)).rejects.toThrow(NotFoundError)
  })

  test('授权码已被使用 → 抛出 BusinessError (BAD_REQUEST)', async () => {
    AuthCode.findByPk.mockResolvedValue({ id: 5, status: 'used', destroy: jest.fn() })

    await expect(deleteAuthCode(5, 1)).rejects.toThrow(BusinessError)
  })

  test('成功删除未使用的授权码 → 物理删除 + 审计日志', async () => {
    const mockAuthCode = { id: 5, status: 'unused', destroy: jest.fn() }
    AuthCode.findByPk.mockResolvedValue(mockAuthCode)

    await deleteAuthCode(5, 1)

    expect(mockAuthCode.destroy).toHaveBeenCalled()
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'DELETE_AUTH_CODE',
      targetType: 'auth_code',
      targetId: 5
    })
  })
})

// ============================================================
// getUser
// ============================================================
describe('adminService.getUser', () => {
  const mockUser = {
    id: 'uuid-1',
    visitorId: 'visitor-abc',
    ip: '192.168.1.1',
    source: 'direct',
    createdAt: new Date('2026-01-01'),
    lastActiveAt: new Date('2026-03-15'),
    assessments: []
  }
  const mockAssessments = [
    { id: 1, version: 'child', score: 80, typeResult: 'task_driven', createdAt: new Date('2026-02-01') },
    { id: 2, version: 'teen', score: 65, typeResult: 'interest_driven', createdAt: new Date('2026-02-15') }
  ]

  test('用户不存在 → 抛出 NotFoundError', async () => {
    User.findByPk.mockResolvedValue(null)

    await expect(getUser('nonexistent-uuid')).rejects.toThrow(NotFoundError)
  })

  test('成功获取用户详情 → 返回格式化的用户数据和测评列表', async () => {
    User.findByPk.mockResolvedValue(mockUser)
    Assessment.findAll.mockResolvedValue(mockAssessments)

    const result = await getUser('uuid-1')

    expect(User.findByPk).toHaveBeenCalledWith('uuid-1', {
      include: [{ model: Assessment, as: 'assessments', where: { isDeleted: false }, required: false }]
    })
    expect(Assessment.findAll).toHaveBeenCalledWith({
      where: { userId: 'uuid-1', isDeleted: false },
      order: [[col('Assessment.created_at'), 'DESC']]
    })
    expect(result).toEqual({
      id: 'uuid-1',
      visitorId: 'visitor-abc',
      ip: '192.168.1.1',
      source: 'direct',
      assessmentCount: 2,
      assessments: [
        { id: 1, version: 'child', score: 80, typeResult: 'task_driven', createdAt: mockAssessments[0].createdAt },
        { id: 2, version: 'teen', score: 65, typeResult: 'interest_driven', createdAt: mockAssessments[1].createdAt }
      ],
      createdAt: mockUser.createdAt,
      lastActiveAt: mockUser.lastActiveAt
    })
  })
})

// ============================================================
// getAssessment
// ============================================================
describe('adminService.getAssessment', () => {
  const mockAssessment = {
    id: 100,
    userId: 50,
    version: 'child',
    score: 90,
    typeResult: 'task_driven',
    answers: [1, 2, 3],
    isDeleted: false,
    createdAt: new Date('2026-02-01'),
    user: { visitorId: 'visitor-xyz' },
    authCode: { code: 'E-TESTCODE1' }
  }

  test('测评记录不存在 → 抛出 NotFoundError', async () => {
    Assessment.findByPk.mockResolvedValue(null)

    await expect(getAssessment(999, false)).rejects.toThrow(NotFoundError)
  })

  test('测评已删除 + 非 superadmin → 抛出 NotFoundError', async () => {
    Assessment.findByPk.mockResolvedValue({ ...mockAssessment, isDeleted: true })

    await expect(getAssessment(100, false)).rejects.toThrow(NotFoundError)
  })

  test('测评已删除 + superadmin → 可以查看', async () => {
    Assessment.findByPk.mockResolvedValue({ ...mockAssessment, isDeleted: true })
    const { generateReport } = require('../services/reportService')
    generateReport.mockReturnValue({ mockReport: true })

    const result = await getAssessment(100, true)

    expect(result.isDeleted).toBe(true)
    expect(result.id).toBe(100)
  })

  test('成功获取测评记录 → 返回格式化数据含报告内容', async () => {
    Assessment.findByPk.mockResolvedValue(mockAssessment)
    const { generateReport } = require('../services/reportService')
    generateReport.mockReturnValue({ mockReport: true, version: 'child', type: 'task_driven', score: 90 })

    const result = await getAssessment(100, false)

    expect(Assessment.findByPk).toHaveBeenCalledWith(100, {
      include: [
        { model: User, as: 'user', required: false },
        { model: AuthCode, as: 'authCode', required: false }
      ]
    })
    expect(result).toEqual({
      id: 100,
      userId: 50,
      visitorId: 'visitor-xyz',
      version: 'child',
      versionName: '儿童版',
      score: 90,
      typeResult: 'task_driven',
      typeName: '任务驱动型探险家',
      answers: [1, 2, 3],
      reportContent: { mockReport: true, version: 'child', type: 'task_driven', score: 90 },
      authCode: 'E-TESTCODE1',
      isDeleted: false,
      createdAt: mockAssessment.createdAt
    })
  })
})
