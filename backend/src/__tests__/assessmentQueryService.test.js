const { User, AuthCode, Assessment } = require('../models')
const { col } = require('sequelize')
const { NotFoundError, BusinessError } = require('../middleware/errorHandler')
const { ERROR_MESSAGES } = require('../constants')

jest.mock('sequelize', () => ({
  ...jest.requireActual('sequelize'),
  col: jest.fn((name) => name),
  Op: jest.requireActual('sequelize').Op
}))

jest.mock('../models', () => ({
  User: { findAll: jest.fn(), findByPk: jest.fn() },
  AuthCode: { findOne: jest.fn() },
  Assessment: { findOne: jest.fn(), findAll: jest.fn(), findByPk: jest.fn() },
  sequelize: {}
}))

jest.mock('../services/reportService', () => ({
  generateReport: jest.fn((version, data) => ({ mockReport: true, version, type: data.type, score: data.score }))
}))

jest.mock('../data/assessmentMeta', () => ({
  getTypeName: jest.fn((version, type) => {
    const map = {
      child: { task_driven: '任务驱动型探险家', interest_driven: '兴趣驱动型探险家', value_driven: '价值驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者', interest_driven: '兴趣驱动型闯关者', value_driven: '价值驱动型闯关者' },
      parent: { coach: '教练型家长', supervisor: '监工型家长', supporter: '支持型家长', bystander: '旁观型家长' }
    }
    return (map[version] && map[version][type]) || type
  }),
  getPortrait: jest.fn((type) => ({ mockPortrait: true, type }))
}))

const {
  getAssessmentWithCombo,
  getAssessmentHistory,
  getSiblingAssessment,
  getAssessmentByAuthCode
} = require('../services/assessmentQueryService')

beforeEach(() => {
  jest.clearAllMocks()
})

// ============================================================
// getAssessmentWithCombo
// ============================================================
describe('assessmentQueryService.getAssessmentWithCombo', () => {
  const mockId = 1
  const mockUserId = 'user-1'

  test('测评不存在 → 抛出 NotFoundError', async () => {
    Assessment.findOne.mockResolvedValue(null)

    await expect(getAssessmentWithCombo(mockId, mockUserId)).rejects.toThrow(NotFoundError)
  })

  test('未授权用户 → 返回无报告内容', async () => {
    Assessment.findOne.mockResolvedValue({
      id: mockId,
      userId: mockUserId,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      createdAt: new Date('2026-01-01'),
      authCodeId: null,
      authCode: null
    })

    const result = await getAssessmentWithCombo(mockId, mockUserId)

    expect(result.isAuthorized).toBe(false)
    expect(result.canViewCombo).toBe(false)
    expect(result.reportContent).toBeUndefined()
    expect(result.id).toBe(mockId)
    expect(result.version).toBe('child')
    expect(result.typeName).toBeDefined()
    expect(result.portrait).toBeDefined()
  })

  test('已授权但非C码 → 返回报告内容，canViewCombo=false', async () => {
    Assessment.findOne.mockResolvedValue({
      id: mockId,
      userId: mockUserId,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      createdAt: new Date('2026-01-01'),
      authCodeId: 1,
      authCode: { id: 1, code: 'E-TEST', version: 'E' }
    })

    const result = await getAssessmentWithCombo(mockId, mockUserId)

    expect(result.isAuthorized).toBe(true)
    expect(result.canViewCombo).toBe(false)
    expect(result.reportContent).toBeDefined()
  })

  test('C码 + 已完成 + 有兄弟测评 → canViewCombo=true', async () => {
    Assessment.findOne
      .mockResolvedValueOnce({
        id: mockId,
        userId: mockUserId,
        version: 'child',
        score: 20,
        typeResult: 'task_driven',
        createdAt: new Date('2026-01-01'),
        authCodeId: 1,
        authCode: { id: 1, code: 'C-TEST', version: 'C' }
      })
      .mockResolvedValueOnce({
        id: 2,
        version: 'parent',
        score: 6,
        typeResult: 'coach'
      })

    const result = await getAssessmentWithCombo(mockId, mockUserId)

    expect(result.canViewCombo).toBe(true)
  })

  test('C码 + 已完成 + 无兄弟测评 → canViewCombo=false', async () => {
    Assessment.findOne
      .mockResolvedValueOnce({
        id: mockId,
        userId: mockUserId,
        version: 'child',
        score: 20,
        typeResult: 'task_driven',
        createdAt: new Date('2026-01-01'),
        authCodeId: 1,
        authCode: { id: 1, code: 'C-TEST', version: 'C' }
      })
      .mockResolvedValueOnce(null)

    const result = await getAssessmentWithCombo(mockId, mockUserId)

    expect(result.canViewCombo).toBe(false)
  })

  test('C码 + 未完成（无score）→ canViewCombo=false', async () => {
    Assessment.findOne.mockResolvedValue({
      id: mockId,
      userId: mockUserId,
      version: 'child',
      score: null,
      typeResult: null,
      createdAt: new Date('2026-01-01'),
      authCodeId: 1,
      authCode: { id: 1, code: 'C-TEST', version: 'C' }
    })

    const result = await getAssessmentWithCombo(mockId, mockUserId)

    expect(result.canViewCombo).toBe(false)
    expect(Assessment.findOne).toHaveBeenCalledTimes(1)
  })
})

// ============================================================
// getAssessmentHistory
// ============================================================
describe('assessmentQueryService.getAssessmentHistory', () => {
  const mockUserId = 'user-1'

  test('无测评记录 → 返回空数组', async () => {
    Assessment.findAll.mockResolvedValue([])

    const result = await getAssessmentHistory(mockUserId)

    expect(result.assessments).toEqual([])
    expect(Assessment.findAll).toHaveBeenCalledWith({
      where: { userId: mockUserId, isDeleted: false },
      order: [[col('Assessment.created_at'), 'DESC']],
      include: [{ model: AuthCode, as: 'authCode', required: false }]
    })
  })

  test('有测评记录 → 返回格式化列表', async () => {
    const mockAssessments = [
      {
        id: 1,
        version: 'child',
        score: 20,
        typeResult: 'task_driven',
        authCodeId: 1,
        authCode: { id: 1, code: 'E-TEST', version: 'E' },
        createdAt: new Date('2026-01-01'),
        comboChildId: null,
        comboParentId: null,
        hasComboReport: false
      },
      {
        id: 2,
        version: 'teen',
        score: null,
        typeResult: null,
        authCodeId: null,
        authCode: null,
        createdAt: new Date('2026-02-01'),
        comboChildId: null,
        comboParentId: null,
        hasComboReport: false
      }
    ]
    Assessment.findAll.mockResolvedValue(mockAssessments)

    const result = await getAssessmentHistory(mockUserId)

    expect(result.assessments).toHaveLength(2)
    expect(result.assessments[0]).toEqual({
      id: 1,
      version: 'child',
      typeName: '任务驱动型探险家',
      score: 20,
      isAuthorized: true,
      createdAt: mockAssessments[0].createdAt,
      comboChildId: null,
      comboParentId: null,
      hasComboReport: false,
      isComboCode: false
    })
    expect(result.assessments[1].isAuthorized).toBe(false)
  })

  test('C码测评 → isComboCode=true', async () => {
    Assessment.findAll.mockResolvedValue([{
      id: 3,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      authCodeId: 1,
      authCode: { id: 1, code: 'C-TEST', version: 'C' },
      createdAt: new Date('2026-01-01'),
      comboChildId: null,
      comboParentId: null,
      hasComboReport: false
    }])

    const result = await getAssessmentHistory(mockUserId)

    expect(result.assessments[0].isComboCode).toBe(true)
  })
})

// ============================================================
// getSiblingAssessment
// ============================================================
describe('assessmentQueryService.getSiblingAssessment', () => {
  const mockUserId = 'user-1'
  const mockVisitorId = 'visitor-abc'
  const mockCurrentId = 1

  test('当前测评不存在 → 抛出 NotFoundError', async () => {
    Assessment.findOne.mockResolvedValue(null)

    await expect(getSiblingAssessment(mockUserId, mockVisitorId, mockCurrentId)).rejects.toThrow(NotFoundError)
  })

  test('当前版本为parent → 查找child/teen兄弟', async () => {
    Assessment.findOne.mockResolvedValue({
      id: mockCurrentId,
      userId: mockUserId,
      version: 'parent',
      isDeleted: false
    })
    User.findAll.mockResolvedValue([{ id: 'user-2' }, { id: 'user-3' }])
    Assessment.findOne.mockResolvedValueOnce({
      id: mockCurrentId,
      userId: mockUserId,
      version: 'parent',
      isDeleted: false
    }).mockResolvedValue(null)

    const result = await getSiblingAssessment(mockUserId, mockVisitorId, mockCurrentId)

    expect(result).toBeNull()
    expect(User.findAll).toHaveBeenCalledWith({ where: { visitorId: mockVisitorId } })
  })

  test('当前版本为child → 查找parent兄弟', async () => {
    Assessment.findOne
      .mockResolvedValueOnce({
        id: mockCurrentId,
        userId: mockUserId,
        version: 'child',
        isDeleted: false
      })
      .mockResolvedValueOnce(null)
    User.findAll.mockResolvedValue([{ id: 'user-2' }])

    const result = await getSiblingAssessment(mockUserId, mockVisitorId, mockCurrentId)

    expect(result).toBeNull()
  })

  test('找到兄弟测评 → 返回格式化数据', async () => {
    const mockSibling = {
      id: 2,
      version: 'parent',
      score: 6,
      typeResult: 'coach',
      authCodeId: 1,
      authCode: { id: 1, code: 'P-TEST', version: 'P' },
      createdAt: new Date('2026-02-01')
    }
    Assessment.findOne
      .mockResolvedValueOnce({
        id: mockCurrentId,
        userId: mockUserId,
        version: 'child',
        isDeleted: false
      })
      .mockResolvedValueOnce(mockSibling)
    User.findAll.mockResolvedValue([{ id: 'user-2' }])

    const result = await getSiblingAssessment(mockUserId, mockVisitorId, mockCurrentId)

    expect(result).toEqual({
      id: 2,
      version: 'parent',
      typeName: '教练型家长',
      score: 6,
      isAuthorized: true,
      createdAt: mockSibling.createdAt
    })
  })

  test('兄弟测评未授权 → isAuthorized=false', async () => {
    const mockSibling = {
      id: 2,
      version: 'parent',
      score: 6,
      typeResult: 'coach',
      authCodeId: null,
      authCode: null,
      createdAt: new Date('2026-02-01')
    }
    Assessment.findOne
      .mockResolvedValueOnce({
        id: mockCurrentId,
        userId: mockUserId,
        version: 'child',
        isDeleted: false
      })
      .mockResolvedValueOnce(mockSibling)
    User.findAll.mockResolvedValue([{ id: 'user-2' }])

    const result = await getSiblingAssessment(mockUserId, mockVisitorId, mockCurrentId)

    expect(result.isAuthorized).toBe(false)
  })
})

// ============================================================
// getAssessmentByAuthCode
// ============================================================
describe('assessmentQueryService.getAssessmentByAuthCode', () => {
  const mockCode = 'E-TESTCODE'
  const mockUserId = 'user-1'

  test('授权码不存在 → 抛出 NotFoundError', async () => {
    AuthCode.findOne.mockResolvedValue(null)

    await expect(getAssessmentByAuthCode(mockCode, mockUserId)).rejects.toThrow(NotFoundError)
    await expect(getAssessmentByAuthCode(mockCode, mockUserId)).rejects.toThrow(ERROR_MESSAGES.AUTH_CODE_NOT_EXIST)
  })

  test('授权码未使用 → 抛出 BusinessError', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 1, code: mockCode, status: 'unused' })

    await expect(getAssessmentByAuthCode(mockCode, mockUserId)).rejects.toThrow(BusinessError)
    await expect(getAssessmentByAuthCode(mockCode, mockUserId)).rejects.toThrow(ERROR_MESSAGES.AUTH_CODE_NOT_USED)
  })

  test('绑定的测评不存在 → 抛出 NotFoundError', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 1, code: mockCode, status: 'used', assessmentId: 999 })
    Assessment.findOne.mockResolvedValue(null)

    await expect(getAssessmentByAuthCode(mockCode, mockUserId)).rejects.toThrow(NotFoundError)
  })

  test('userId 不匹配 → isReclaimed=true', async () => {
    const mockAuthCode = { id: 1, code: mockCode, status: 'used', assessmentId: 1, version: 'E' }
    const mockAssessment = {
      id: 1,
      userId: 'different-user',
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      createdAt: new Date('2026-01-01'),
      authCode: mockAuthCode
    }
    AuthCode.findOne.mockResolvedValue(mockAuthCode)
    Assessment.findOne.mockResolvedValue(mockAssessment)

    const result = await getAssessmentByAuthCode(mockCode, mockUserId)

    expect(result.isReclaimed).toBe(true)
    expect(result.reportContent).toBeDefined()
  })

  test('userId 匹配 → isReclaimed=false', async () => {
    const mockAuthCode = { id: 1, code: mockCode, status: 'used', assessmentId: 1, version: 'E' }
    const mockAssessment = {
      id: 1,
      userId: mockUserId,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      createdAt: new Date('2026-01-01'),
      authCode: mockAuthCode
    }
    AuthCode.findOne.mockResolvedValue(mockAuthCode)
    Assessment.findOne.mockResolvedValue(mockAssessment)

    const result = await getAssessmentByAuthCode(mockCode, mockUserId)

    expect(result.isReclaimed).toBe(false)
    expect(result.isAuthorized).toBe(true)
    expect(result.reportContent).toBeDefined()
  })

  test('C码 + 有兄弟测评 + 当前已完成 → canViewCombo=true', async () => {
    const mockAuthCode = { id: 1, code: 'C-TEST', status: 'used', assessmentId: 1, version: 'C' }
    const mockAssessment = {
      id: 1,
      userId: mockUserId,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      createdAt: new Date('2026-01-01'),
      authCode: mockAuthCode
    }
    const mockSibling = {
      id: 2,
      version: 'parent',
      score: 6,
      typeResult: 'coach',
      authCodeId: 1,
      authCode: mockAuthCode
    }
    AuthCode.findOne.mockResolvedValue(mockAuthCode)
    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce(mockSibling)

    const result = await getAssessmentByAuthCode('C-TEST', mockUserId)

    expect(result.isComboCode).toBe(true)
    expect(result.canViewCombo).toBe(true)
    expect(result.siblingAssessmentId).toBe(2)
    expect(result.siblingReport).toBeDefined()
  })

  test('C码 + 无兄弟测评 → canViewCombo=false', async () => {
    const mockAuthCode = { id: 1, code: 'C-TEST', status: 'used', assessmentId: 1, version: 'C' }
    const mockAssessment = {
      id: 1,
      userId: mockUserId,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      createdAt: new Date('2026-01-01'),
      authCode: mockAuthCode
    }
    AuthCode.findOne.mockResolvedValue(mockAuthCode)
    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce(null)

    const result = await getAssessmentByAuthCode('C-TEST', mockUserId)

    expect(result.isComboCode).toBe(true)
    expect(result.canViewCombo).toBe(false)
    expect(result.siblingAssessmentId).toBeNull()
  })

  test('非C码 → isComboCode=false', async () => {
    const mockAuthCode = { id: 1, code: mockCode, status: 'used', assessmentId: 1, version: 'E' }
    const mockAssessment = {
      id: 1,
      userId: mockUserId,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      createdAt: new Date('2026-01-01'),
      authCode: mockAuthCode
    }
    AuthCode.findOne.mockResolvedValue(mockAuthCode)
    Assessment.findOne.mockResolvedValue(mockAssessment)

    const result = await getAssessmentByAuthCode(mockCode, mockUserId)

    expect(result.isComboCode).toBe(false)
    expect(result.canViewCombo).toBeUndefined()
  })

  test('C码 + 兄弟测评已授权 + 非reclaimed → 包含兄弟报告内容', async () => {
    const mockAuthCode = { id: 1, code: 'C-TEST', status: 'used', assessmentId: 1, version: 'C' }
    const mockAssessment = {
      id: 1,
      userId: mockUserId,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      createdAt: new Date('2026-01-01'),
      authCode: mockAuthCode
    }
    const mockSibling = {
      id: 2,
      version: 'parent',
      score: 6,
      typeResult: 'coach',
      authCodeId: 1,
      authCode: mockAuthCode
    }
    AuthCode.findOne.mockResolvedValue(mockAuthCode)
    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce(mockSibling)

    const result = await getAssessmentByAuthCode('C-TEST', mockUserId)

    expect(result.siblingReport.reportContent).toBeDefined()
  })

  test('C码 + 兄弟测评已授权 + reclaimed → 不包含兄弟报告内容', async () => {
    const mockAuthCode = { id: 1, code: 'C-TEST', status: 'used', assessmentId: 1, version: 'C' }
    const mockAssessment = {
      id: 1,
      userId: 'different-user',
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      createdAt: new Date('2026-01-01'),
      authCode: mockAuthCode
    }
    const mockSibling = {
      id: 2,
      version: 'parent',
      score: 6,
      typeResult: 'coach',
      authCodeId: 1,
      authCode: mockAuthCode
    }
    AuthCode.findOne.mockResolvedValue(mockAuthCode)
    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce(mockSibling)

    const result = await getAssessmentByAuthCode('C-TEST', mockUserId)

    expect(result.isReclaimed).toBe(true)
    expect(result.siblingReport.reportContent).toBeUndefined()
  })
})
