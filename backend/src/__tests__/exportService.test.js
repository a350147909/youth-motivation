const { Assessment, AuthCode, User, AuditLog } = require('../models')
const { col } = require('sequelize')
const XLSX = require('xlsx')

jest.mock('sequelize', () => ({
  ...jest.requireActual('sequelize'),
  col: jest.fn((name) => name),
  Op: jest.requireActual('sequelize').Op
}))

jest.mock('../models', () => ({
  Assessment: {
    findAll: jest.fn()
  },
  AuthCode: {
    findAll: jest.fn()
  },
  User: {
    findByPk: jest.fn()
  },
  AuditLog: {
    create: jest.fn()
  }
}))

// Mock XLSX
jest.mock('xlsx', () => ({
  utils: {
    book_new: jest.fn(() => ({})),
    json_to_sheet: jest.fn(() => ({})),
    book_append_sheet: jest.fn()
  },
  write: jest.fn(() => Buffer.from('mock-xlsx'))
}))

// Mock assessmentMeta
jest.mock('../data/assessmentMeta', () => ({
  versionCodeNames: { E: '儿童版', T: '青少年版', P: '家长版', C: '组合版' },
  versionKeyNames: { child: '儿童版', teen: '青少年版', parent: '家长版' },
  getTypeName: jest.fn((version, type) => {
    const map = {
      child: { task_driven: '任务驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者' }
    }
    return (map[version] && map[version][type]) || type
  })
}))

const { exportAssessments, exportAuthCodes, exportUserData } = require('../services/exportService')

beforeEach(() => {
  jest.clearAllMocks()
})

// ============================================================
// exportAssessments
// ============================================================
describe('exportService.exportAssessments', () => {
  const mockAssessments = [
    {
      id: 1,
      userId: 10,
      version: 'child',
      typeResult: 'task_driven',
      score: 85,
      createdAt: '2025-01-15T10:30:00Z',
      user: { visitorId: 'v1' },
      authCode: { code: 'E-ABC123', status: 'used' }
    },
    {
      id: 2,
      userId: 11,
      version: 'teen',
      typeResult: 'interest_driven',
      score: 70,
      createdAt: '2025-01-16T11:00:00Z',
      user: { visitorId: 'v2' },
      authCode: { code: 'T-DEF456', status: 'unused' }
    },
    {
      id: 3,
      userId: 12,
      version: 'unknown',
      typeResult: 'unknown_type',
      score: 50,
      createdAt: '2025-01-17T12:00:00Z',
      user: null,
      authCode: null
    }
  ]

  test('无筛选条件 - 导出所有测评记录', async () => {
    Assessment.findAll
      .mockResolvedValueOnce(mockAssessments)
      .mockResolvedValueOnce([])

    const result = await exportAssessments({}, 1)

    expect(Assessment.findAll).toHaveBeenCalledWith({
      where: { isDeleted: false },
      limit: 5000,
      offset: 0,
      order: [[col('Assessment.created_at'), 'DESC']],
      include: [
        { model: User, as: 'user', required: false },
        { model: AuthCode, as: 'authCode', required: false }
      ]
    })
    expect(XLSX.utils.book_new).toHaveBeenCalled()
    expect(XLSX.utils.json_to_sheet).toHaveBeenCalled()
    expect(XLSX.write).toHaveBeenCalledWith({}, { type: 'buffer', bookType: 'xlsx' })
    expect(AuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        adminId: 1,
        action: 'EXPORT_ASSESSMENTS',
        targetType: 'assessment'
      })
    )
    expect(result.contentType).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    expect(result.filename).toMatch(/^assessments_.*\.xlsx$/)
    expect(result.buffer).toBeInstanceOf(Buffer)
  })

  test('带版本筛选条件', async () => {
    Assessment.findAll
      .mockResolvedValueOnce(mockAssessments)
      .mockResolvedValueOnce([])

    await exportAssessments({ version: 'child' }, 1)

    expect(Assessment.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isDeleted: false, version: 'child' }
      })
    )
  })

  test('带类型筛选条件', async () => {
    Assessment.findAll
      .mockResolvedValueOnce(mockAssessments)
      .mockResolvedValueOnce([])

    await exportAssessments({ type: 'task_driven' }, 1)

    expect(Assessment.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isDeleted: false, typeResult: 'task_driven' }
      })
    )
  })

  test('带日期范围筛选条件', async () => {
    Assessment.findAll
      .mockResolvedValueOnce(mockAssessments)
      .mockResolvedValueOnce([])

    await exportAssessments({ startDate: '2025-01-01', endDate: '2025-01-31' }, 1)

    const call = Assessment.findAll.mock.calls[0][0]
    expect(call.where.createdAt).toBeDefined()
    expect(call.where.createdAt[Symbol.for('between')]).toBeDefined()
  })

  test('带全部筛选条件', async () => {
    Assessment.findAll
      .mockResolvedValueOnce(mockAssessments)
      .mockResolvedValueOnce([])

    await exportAssessments({
      version: 'child',
      type: 'task_driven',
      startDate: '2025-01-01',
      endDate: '2025-01-31'
    }, 1)

    const call = Assessment.findAll.mock.calls[0][0]
    expect(call.where.version).toBe('child')
    expect(call.where.typeResult).toBe('task_driven')
    expect(call.where.createdAt).toBeDefined()
  })

  test('空结果 - 生成空Excel', async () => {
    Assessment.findAll.mockResolvedValue([])

    const result = await exportAssessments({}, 1)

    expect(result.filename).toMatch(/^assessments_.*\.xlsx$/)
    expect(AuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        details: expect.objectContaining({ count: 0 })
      })
    )
  })

  test('测评记录中authCode状态为used映射为已使用', async () => {
    Assessment.findAll
      .mockResolvedValueOnce([mockAssessments[0]])
      .mockResolvedValueOnce([])

    await exportAssessments({}, 1)

    const sheetData = XLSX.utils.json_to_sheet.mock.calls[0][0]
    expect(sheetData[0]['授权码状态']).toBe('已使用')
  })

  test('测评记录中authCode状态为unused映射为未使用', async () => {
    Assessment.findAll
      .mockResolvedValueOnce([mockAssessments[1]])
      .mockResolvedValueOnce([])

    await exportAssessments({}, 1)

    const sheetData = XLSX.utils.json_to_sheet.mock.calls[0][0]
    expect(sheetData[0]['授权码状态']).toBe('未使用')
  })

  test('测评记录中无authCode时状态为空', async () => {
    Assessment.findAll
      .mockResolvedValueOnce([mockAssessments[2]])
      .mockResolvedValueOnce([])

    await exportAssessments({}, 1)

    const sheetData = XLSX.utils.json_to_sheet.mock.calls[0][0]
    expect(sheetData[0]['授权码']).toBe('')
    expect(sheetData[0]['授权码状态']).toBe('')
  })
})

// ============================================================
// exportAuthCodes
// ============================================================
describe('exportService.exportAuthCodes', () => {
  const mockAuthCodes = [
    {
      code: 'E-ABC123',
      version: 'E',
      status: 'used',
      createdAt: '2025-01-15T10:00:00Z',
      usedAt: '2025-01-16T10:00:00Z',
      childUsedAt: '2025-01-16T10:00:00Z',
      parentUsedAt: '2025-01-17T10:00:00Z',
      assessment: { id: 1 }
    },
    {
      code: 'T-DEF456',
      version: 'T',
      status: 'unused',
      createdAt: '2025-01-15T11:00:00Z',
      usedAt: null,
      childUsedAt: null,
      parentUsedAt: null,
      assessment: null
    }
  ]

  test('无筛选条件 - 导出所有授权码', async () => {
    AuthCode.findAll
      .mockResolvedValueOnce(mockAuthCodes)
      .mockResolvedValueOnce([])

    const result = await exportAuthCodes({}, 1)

    expect(AuthCode.findAll).toHaveBeenCalledWith({
      where: {},
      limit: 5000,
      offset: 0,
      order: [[col('AuthCode.created_at'), 'DESC']],
      include: [{ model: Assessment, as: 'assessment', required: false }]
    })
    expect(XLSX.utils.book_new).toHaveBeenCalled()
    expect(XLSX.write).toHaveBeenCalled()
    expect(AuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        adminId: 1,
        action: 'EXPORT_AUTH_CODES',
        targetType: 'auth_code'
      })
    )
    expect(result.contentType).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    expect(result.filename).toMatch(/^auth-codes_.*\.xlsx$/)
  })

  test('带版本筛选条件', async () => {
    AuthCode.findAll
      .mockResolvedValueOnce(mockAuthCodes)
      .mockResolvedValueOnce([])

    await exportAuthCodes({ version: 'E' }, 1)

    expect(AuthCode.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { version: 'E' }
      })
    )
  })

  test('带状态筛选条件', async () => {
    AuthCode.findAll
      .mockResolvedValueOnce(mockAuthCodes)
      .mockResolvedValueOnce([])

    await exportAuthCodes({ status: 'used' }, 1)

    expect(AuthCode.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'used' }
      })
    )
  })

  test('带日期范围筛选条件', async () => {
    AuthCode.findAll
      .mockResolvedValueOnce(mockAuthCodes)
      .mockResolvedValueOnce([])

    await exportAuthCodes({ startDate: '2025-01-01', endDate: '2025-01-31' }, 1)

    const call = AuthCode.findAll.mock.calls[0][0]
    expect(call.where.createdAt).toBeDefined()
  })

  test('带全部筛选条件', async () => {
    AuthCode.findAll
      .mockResolvedValueOnce(mockAuthCodes)
      .mockResolvedValueOnce([])

    await exportAuthCodes({ version: 'E', status: 'used', startDate: '2025-01-01', endDate: '2025-01-31' }, 1)

    const call = AuthCode.findAll.mock.calls[0][0]
    expect(call.where.version).toBe('E')
    expect(call.where.status).toBe('used')
    expect(call.where.createdAt).toBeDefined()
  })

  test('已使用的授权码状态映射为已使用', async () => {
    AuthCode.findAll
      .mockResolvedValueOnce([mockAuthCodes[0]])
      .mockResolvedValueOnce([])

    await exportAuthCodes({}, 1)

    const sheetData = XLSX.utils.json_to_sheet.mock.calls[0][0]
    expect(sheetData[0]['状态']).toBe('已使用')
  })

  test('未使用的授权码状态映射为未使用', async () => {
    AuthCode.findAll
      .mockResolvedValueOnce([mockAuthCodes[1]])
      .mockResolvedValueOnce([])

    await exportAuthCodes({}, 1)

    const sheetData = XLSX.utils.json_to_sheet.mock.calls[0][0]
    expect(sheetData[0]['状态']).toBe('未使用')
  })

  test('授权码有使用时间时正确格式化', async () => {
    AuthCode.findAll
      .mockResolvedValueOnce([mockAuthCodes[0]])
      .mockResolvedValueOnce([])

    await exportAuthCodes({}, 1)

    const sheetData = XLSX.utils.json_to_sheet.mock.calls[0][0]
    expect(sheetData[0]['使用时间']).toBeTruthy()
    expect(sheetData[0]['儿童/青少年使用时间']).toBeTruthy()
    expect(sheetData[0]['家长使用时间']).toBeTruthy()
  })

  test('授权码无使用时间时显示空', async () => {
    AuthCode.findAll
      .mockResolvedValueOnce([mockAuthCodes[1]])
      .mockResolvedValueOnce([])

    await exportAuthCodes({}, 1)

    const sheetData = XLSX.utils.json_to_sheet.mock.calls[0][0]
    expect(sheetData[0]['使用时间']).toBe('')
    expect(sheetData[0]['儿童/青少年使用时间']).toBe('')
    expect(sheetData[0]['家长使用时间']).toBe('')
  })

  test('无关联测评时绑定测评ID为空', async () => {
    AuthCode.findAll
      .mockResolvedValueOnce([mockAuthCodes[1]])
      .mockResolvedValueOnce([])

    await exportAuthCodes({}, 1)

    const sheetData = XLSX.utils.json_to_sheet.mock.calls[0][0]
    expect(sheetData[0]['绑定测评ID']).toBe('')
  })
})

// ============================================================
// exportUserData
// ============================================================
describe('exportService.exportUserData', () => {
  const mockUser = {
    id: 10,
    visitorId: 'visitor-1',
    ip: '127.0.0.1',
    source: 'wechat',
    createdAt: '2025-01-10T08:00:00Z',
    lastActiveAt: '2025-01-20T08:00:00Z'
  }

  const mockAssessments = [
    {
      id: 1,
      version: 'child',
      score: 85,
      typeResult: 'task_driven',
      answers: [1, 2, 3],
      authCode: { code: 'E-ABC123' },
      createdAt: '2025-01-15T10:30:00Z'
    }
  ]

  const mockUsedAuthCodes = [
    {
      code: 'E-ABC123',
      version: 'E',
      usedAt: '2025-01-15T10:30:00Z',
      assessmentId: 1
    }
  ]

  test('用户不存在 - 返回userNotFound', async () => {
    User.findByPk.mockResolvedValue(null)

    const result = await exportUserData(999, 'json', 1)

    expect(result).toEqual({ userNotFound: true })
    expect(Assessment.findAll).not.toHaveBeenCalled()
  })

  test('JSON格式导出', async () => {
    User.findByPk.mockResolvedValue(mockUser)
    Assessment.findAll.mockResolvedValue(mockAssessments)
    AuthCode.findAll.mockResolvedValue(mockUsedAuthCodes)

    const result = await exportUserData(10, 'json', 1)

    expect(result.contentType).toBe('application/json')
    expect(result.filename).toMatch(/^user-10-data_.*\.json$/)

    const parsedData = JSON.parse(result.buffer.toString('utf-8'))
    expect(parsedData.user.id).toBe(10)
    expect(parsedData.user.visitorId).toBe('visitor-1')
    expect(parsedData.assessments).toHaveLength(1)
    expect(parsedData.authCodeUsage).toHaveLength(1)

    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'EXPORT_USER_DATA',
      targetType: 'user',
      targetId: 10,
      details: { format: 'json', userId: 10 }
    })
  })

  test('Excel格式导出', async () => {
    User.findByPk.mockResolvedValue(mockUser)
    Assessment.findAll.mockResolvedValue(mockAssessments)
    AuthCode.findAll.mockResolvedValue(mockUsedAuthCodes)

    const result = await exportUserData(10, 'excel', 1)

    expect(result.contentType).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    expect(result.filename).toMatch(/^user-10-data_.*\.xlsx$/)
    expect(result.buffer).toBeInstanceOf(Buffer)

    // Should create 3 sheets: user info, assessments, auth codes
    expect(XLSX.utils.book_append_sheet).toHaveBeenCalledTimes(3)
    expect(XLSX.utils.json_to_sheet).toHaveBeenCalledTimes(3)

    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'EXPORT_USER_DATA',
      targetType: 'user',
      targetId: 10,
      details: { format: 'excel', userId: 10 }
    })
  })

  test('Excel导出 - 用户无IP和来源', async () => {
    const userNoOptional = { ...mockUser, ip: null, source: null, lastActiveAt: null }
    User.findByPk.mockResolvedValue(userNoOptional)
    Assessment.findAll.mockResolvedValue([])
    AuthCode.findAll.mockResolvedValue([])

    await exportUserData(10, 'excel', 1)

    // Verify user sheet data
    const userSheetData = XLSX.utils.json_to_sheet.mock.calls[0][0]
    expect(userSheetData[0]['IP地址']).toBe('')
    expect(userSheetData[0]['来源']).toBe('')
    expect(userSheetData[0]['最后活跃']).toBe('')
    expect(userSheetData[0]['测评次数']).toBe(0)
  })

  test('JSON导出 - 评估无授权码', async () => {
    User.findByPk.mockResolvedValue(mockUser)
    Assessment.findAll.mockResolvedValue([{ ...mockAssessments[0], authCode: null }])
    AuthCode.findAll.mockResolvedValue([])

    const result = await exportUserData(10, 'json', 1)

    const parsedData = JSON.parse(result.buffer.toString('utf-8'))
    expect(parsedData.assessments[0].authCode).toBeUndefined()
  })

  test('Excel导出 - 授权码无usedAt', async () => {
    User.findByPk.mockResolvedValue(mockUser)
    Assessment.findAll.mockResolvedValue(mockAssessments)
    AuthCode.findAll.mockResolvedValue([{ ...mockUsedAuthCodes[0], usedAt: null, assessmentId: null }])

    await exportUserData(10, 'excel', 1)

    // auth code sheet is the 3rd call
    const authCodeSheetData = XLSX.utils.json_to_sheet.mock.calls[2][0]
    expect(authCodeSheetData[0]['使用时间']).toBe('')
    expect(authCodeSheetData[0]['绑定测评ID']).toBe('')
  })

  test('Excel导出 - 授权码空值处理', async () => {
    User.findByPk.mockResolvedValue(mockUser)
    Assessment.findAll.mockResolvedValue(mockAssessments)
    AuthCode.findAll.mockResolvedValue([])

    await exportUserData(10, 'excel', 1)

    const authCodeSheetData = XLSX.utils.json_to_sheet.mock.calls[2][0]
    expect(authCodeSheetData).toEqual([])
  })

  test('Excel导出 - 版本和类型使用回退值', async () => {
    User.findByPk.mockResolvedValue(mockUser)
    const unknownAssessment = {
      id: 1,
      version: 'unknown_version',
      score: 50,
      typeResult: 'unknown_type',
      answers: [],
      authCode: null,
      createdAt: '2025-01-15T10:30:00Z'
    }
    Assessment.findAll.mockResolvedValue([unknownAssessment])
    AuthCode.findAll.mockResolvedValue([])

    await exportUserData(10, 'excel', 1)

    // Assessment sheet is the 2nd call
    const assessmentSheetData = XLSX.utils.json_to_sheet.mock.calls[1][0]
    expect(assessmentSheetData[0]['版本']).toBe('unknown_version')
    expect(assessmentSheetData[0]['类型']).toBe('unknown_type')
  })

  test('Excel导出 - 授权码版本使用回退值', async () => {
    User.findByPk.mockResolvedValue(mockUser)
    Assessment.findAll.mockResolvedValue(mockAssessments)
    AuthCode.findAll.mockResolvedValue([{
      code: 'X-UNKNOWN',
      version: 'X',
      usedAt: '2025-01-15T10:30:00Z',
      assessmentId: 1
    }])

    await exportUserData(10, 'excel', 1)

    const authCodeSheetData = XLSX.utils.json_to_sheet.mock.calls[2][0]
    expect(authCodeSheetData[0]['版本']).toBe('X')
  })

  test('Excel导出 - 空评估和授权码', async () => {
    User.findByPk.mockResolvedValue(mockUser)
    Assessment.findAll.mockResolvedValue([])
    AuthCode.findAll.mockResolvedValue([])

    const result = await exportUserData(10, 'excel', 1)

    expect(result.filename).toMatch(/^user-10-data_.*\.xlsx$/)
    expect(XLSX.utils.book_append_sheet).toHaveBeenCalledTimes(3)
  })
})
