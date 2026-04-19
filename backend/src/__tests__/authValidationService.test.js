const { validateAuthCode } = require('../services/authValidationService')

jest.mock('../models', () => ({
  AuthCode: {
    findOne: jest.fn()
  },
  Assessment: {
    findOne: jest.fn()
  },
  sequelize: {
    transaction: jest.fn()
  }
}))

jest.mock('../data/assessmentMeta', () => ({
  versionCodeNames: { E: '儿童版', T: '青少年版', P: '家长版', C: '组合版' },
  VERSION_MAP: { child: 'E', teen: 'T', parent: 'P' }
}))

jest.mock('../utils/txHelpers', () => ({
  txUpdate: jest.fn(async (instance, data) => {
    if (instance && typeof instance.update === 'function') {
      return instance.update(data)
    }
    return Promise.resolve()
  })
}))

jest.mock('../services/comboService', () => ({
  handleCCodeValidation: jest.fn()
}))

const { AuthCode, Assessment, sequelize } = require('../models')
const { handleCCodeValidation } = require('../services/comboService')

describe('authValidationService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    sequelize.transaction.mockResolvedValue({
      commit: jest.fn(),
      rollback: jest.fn()
    })
  })

  describe('validateAuthCode', () => {
    const createMockAuthCode = (overrides = {}) => ({
      id: 100,
      code: 'E123456',
      version: 'E',
      status: 'unused',
      assessmentId: null,
      usedAt: null,
      update: jest.fn().mockResolvedValue(undefined),
      ...overrides
    })

    const createMockAssessment = (overrides = {}) => ({
      id: 1,
      version: 'child',
      userId: 'user-1',
      score: 20,
      typeResult: 'task_driven',
      update: jest.fn().mockResolvedValue(undefined),
      ...overrides
    })

    test('普通码首次使用 → 标记used并返回valid', async () => {
      const authCode = createMockAuthCode()
      const assessment = createMockAssessment()

      AuthCode.findOne.mockResolvedValue(authCode)
      Assessment.findOne.mockResolvedValue(assessment)

      const result = await validateAuthCode('E123456', 1, 'user-1')

      expect(result.valid).toBe(true)
      expect(result.version).toBe('E')
      expect(result.versionName).toBe('儿童版')
      expect(result.canViewCombo).toBe(false)
      expect(result.assessmentId).toBe(1)
    })

    test('授权码不存在 → 抛出 AUTH_CODE_NOT_FOUND', async () => {
      AuthCode.findOne.mockResolvedValue(null)

      await expect(validateAuthCode('INVALID', 1, 'user-1'))
        .rejects
        .toThrow('授权码无效')
    })

    test('测评不存在 → 抛出 ASSESSMENT_NOT_EXIST', async () => {
      AuthCode.findOne.mockResolvedValue(createMockAuthCode())
      Assessment.findOne.mockResolvedValue(null)

      await expect(validateAuthCode('E123456', 999, 'user-1'))
        .rejects
        .toThrow('测评记录不存在')
    })

    test('测评未完成 → 抛出 ASSESSMENT_INCOMPLETE', async () => {
      AuthCode.findOne.mockResolvedValue(createMockAuthCode())
      Assessment.findOne.mockResolvedValue(createMockAssessment({
        score: null,
        typeResult: null
      }))

      await expect(validateAuthCode('E123456', 1, 'user-1'))
        .rejects
        .toThrow('测评尚未完成')
    })

    test('C码 → 委托给 comboService.handleCCodeValidation', async () => {
      const authCode = createMockAuthCode({ version: 'C', code: 'C123456' })
      const assessment = createMockAssessment()

      AuthCode.findOne.mockResolvedValue(authCode)
      Assessment.findOne.mockResolvedValue(assessment)
      handleCCodeValidation.mockResolvedValue({
        valid: true,
        version: 'C',
        versionName: '组合版',
        unlockType: 'single',
        message: 'C码首次使用，已解锁当前版本报告'
      })

      const result = await validateAuthCode('C123456', 1, 'user-1')

      expect(handleCCodeValidation).toHaveBeenCalledWith(
        authCode,
        assessment,
        'user-1',
        expect.any(Object)
      )
      expect(result.valid).toBe(true)
      expect(result.version).toBe('C')
    })

    test('已使用的码用于不同测评 → 抛出 AUTH_CODE_USED', async () => {
      const authCode = createMockAuthCode({
        status: 'used',
        assessmentId: 5
      })
      const assessment = createMockAssessment({ id: 1 })

      AuthCode.findOne.mockResolvedValue(authCode)
      Assessment.findOne.mockResolvedValue(assessment)

      await expect(validateAuthCode('E123456', 1, 'user-1'))
        .rejects
        .toThrow('该授权码已被使用')
    })

    test('已使用的码用于同一测评 → 返回valid', async () => {
      const authCode = createMockAuthCode({
        status: 'used',
        assessmentId: 1
      })
      const assessment = createMockAssessment({ id: 1 })

      AuthCode.findOne.mockResolvedValue(authCode)
      Assessment.findOne.mockResolvedValue(assessment)

      const result = await validateAuthCode('E123456', 1, 'user-1')

      expect(result.valid).toBe(true)
      expect(result.version).toBe('E')
      expect(result.canViewCombo).toBe(false)
    })

    test('版本不匹配 → 抛出 AUTH_CODE_VERSION_MISMATCH', async () => {
      const authCode = createMockAuthCode({ version: 'P' })
      const assessment = createMockAssessment({ version: 'child' })

      AuthCode.findOne.mockResolvedValue(authCode)
      Assessment.findOne.mockResolvedValue(assessment)

      await expect(validateAuthCode('P123456', 1, 'user-1'))
        .rejects
        .toThrow('该授权码不适用于当前测评版本')
    })

    test('版本匹配正确: E码+child版', async () => {
      const authCode = createMockAuthCode({ version: 'E' })
      const assessment = createMockAssessment({ version: 'child' })

      AuthCode.findOne.mockResolvedValue(authCode)
      Assessment.findOne.mockResolvedValue(assessment)

      const result = await validateAuthCode('E123456', 1, 'user-1')

      expect(result.valid).toBe(true)
    })

    test('版本匹配正确: T码+teen版', async () => {
      const authCode = createMockAuthCode({ version: 'T' })
      const assessment = createMockAssessment({ version: 'teen' })

      AuthCode.findOne.mockResolvedValue(authCode)
      Assessment.findOne.mockResolvedValue(assessment)

      const result = await validateAuthCode('T123456', 1, 'user-1')

      expect(result.valid).toBe(true)
      expect(result.version).toBe('T')
    })

    test('版本匹配正确: P码+parent版', async () => {
      const authCode = createMockAuthCode({ version: 'P' })
      const assessment = createMockAssessment({ version: 'parent' })

      AuthCode.findOne.mockResolvedValue(authCode)
      Assessment.findOne.mockResolvedValue(assessment)

      const result = await validateAuthCode('P123456', 1, 'user-1')

      expect(result.valid).toBe(true)
      expect(result.version).toBe('P')
    })

    test('事务回滚在错误时被调用', async () => {
      const mockTx = { commit: jest.fn(), rollback: jest.fn() }
      sequelize.transaction.mockResolvedValue(mockTx)

      AuthCode.findOne.mockResolvedValue(null)

      await expect(validateAuthCode('INVALID', 1, 'user-1'))
        .rejects
        .toThrow()

      expect(mockTx.rollback).toHaveBeenCalled()
    })

    test('成功时事务commit被调用', async () => {
      const mockTx = { commit: jest.fn(), rollback: jest.fn() }
      sequelize.transaction.mockResolvedValue(mockTx)

      const authCode = createMockAuthCode()
      const assessment = createMockAssessment()

      AuthCode.findOne.mockResolvedValue(authCode)
      Assessment.findOne.mockResolvedValue(assessment)

      await validateAuthCode('E123456', 1, 'user-1')

      expect(mockTx.commit).toHaveBeenCalled()
    })
  })
})
