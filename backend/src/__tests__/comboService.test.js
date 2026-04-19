const {
  checkComboUnlockStatus,
  buildComboReportData,
  generateComboReportPair,
  handleCCodeValidation,
  getComboReport,
  canUnlockCombo
} = require('../services/comboService')

jest.mock('../models', () => ({
  User: {},
  AuthCode: {},
  Assessment: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    update: jest.fn()
  },
  sequelize: {}
}))

jest.mock('../data/reports', () => ({
  getComboReport: jest.fn(() => ({ title: '组合报告', content: '测试报告内容' }))
}))

jest.mock('../data/assessmentMeta', () => ({
  versionCodeNames: { E: '儿童版', T: '青少年版', P: '家长版', C: '组合版' },
  VERSION_MAP: { child: 'E', teen: 'T', parent: 'P' },
  getTypeName: jest.fn((version, type) => {
    const names = {
      child: { task_driven: '任务驱动型探险家', interest_driven: '兴趣驱动型探险家', value_driven: '价值驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者', interest_driven: '兴趣驱动型闯关者', value_driven: '价值驱动型闯关者' },
      parent: { coach: '教练支持型家长', supervisor: '监工型家长', emotional: '悲情型家长', laissez_faire: '放任无力型家长' }
    }
    return (names[version] && names[version][type]) || type
  }),
  getPortrait: jest.fn(() => '')
}))

jest.mock('../utils/txHelpers', () => ({
  txUpdate: jest.fn(async (instance, data) => {
    if (instance && typeof instance.update === 'function') {
      return instance.update(data)
    }
    return Promise.resolve()
  })
}))

const { Assessment } = require('../models')
const { txUpdate } = require('../utils/txHelpers')

describe('comboService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  // ─── checkComboUnlockStatus ──────────────────────────────────────────────
  describe('checkComboUnlockStatus', () => {
    test('child版本无 sibling 时返回 canUnlock=false', async () => {
      const assessment = { version: 'child', score: 20, typeResult: 'task_driven' }
      Assessment.findOne.mockResolvedValue(null)

      const result = await checkComboUnlockStatus(assessment, 'user-1')

      expect(result.canUnlock).toBe(false)
      expect(result.currentVersion).toBe('child')
      expect(result.siblingVersion).toBe('parent')
      expect(result.siblingCompleted).toBe(false)
      expect(result.hasComboReport).toBe(false)
      expect(Assessment.findOne).toHaveBeenCalledWith({
        where: {
          userId: 'user-1',
          version: ['parent'],
          isDeleted: false,
          score: { [Symbol.for('ne')]: null },
          typeResult: { [Symbol.for('ne')]: null },
          authCodeId: { [Symbol.for('ne')]: null }
        },
        order: [expect.any(Array)]
      })
    })

    test('child版本有已完成 sibling 且自身完成时返回 canUnlock=true', async () => {
      const assessment = { version: 'child', score: 20, typeResult: 'task_driven' }
      Assessment.findOne.mockResolvedValue({
        id: 2,
        version: 'parent',
        score: 6,
        typeResult: 'coach',
        hasComboReport: false
      })

      const result = await checkComboUnlockStatus(assessment, 'user-1')

      expect(result.canUnlock).toBe(true)
      expect(result.siblingCompleted).toBe(true)
      expect(result.siblingVersion).toBe('parent')
      expect(result.siblingAssessmentId).toBe(2)
    })

    test('parent版本 sibling 为 child_or_teen', async () => {
      const assessment = { version: 'parent', score: 6, typeResult: 'coach' }
      Assessment.findOne.mockResolvedValue(null)

      const result = await checkComboUnlockStatus(assessment, 'user-1')

      expect(result.siblingVersion).toBe('child_or_teen')
      expect(Assessment.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ version: ['child', 'teen'] })
        })
      )
    })

    test('自身未完成时 canUnlock=false', async () => {
      const assessment = { version: 'child', score: null, typeResult: null }
      Assessment.findOne.mockResolvedValue({
        id: 2,
        version: 'parent',
        score: 6,
        typeResult: 'coach'
      })

      const result = await checkComboUnlockStatus(assessment, 'user-1')

      expect(result.canUnlock).toBe(false)
      expect(result.siblingCompleted).toBe(true)
    })

    test('hasComboReport 从 sibling 继承', async () => {
      const assessment = { version: 'child', score: 20, typeResult: 'task_driven' }
      Assessment.findOne.mockResolvedValue({
        id: 2,
        version: 'parent',
        score: 6,
        typeResult: 'coach',
        hasComboReport: true
      })

      const result = await checkComboUnlockStatus(assessment, 'user-1')

      expect(result.hasComboReport).toBe(true)
    })
  })

  // ─── buildComboReportData ────────────────────────────────────────────────
  describe('buildComboReportData', () => {
    test('构建组合报告数据结构', () => {
      const childAssessment = {
        version: 'child',
        typeResult: 'task_driven',
        score: 20
      }
      const parentAssessment = {
        version: 'parent',
        typeResult: 'coach',
        score: 6
      }

      const result = buildComboReportData(childAssessment, parentAssessment)

      expect(result.title).toBe('亲子组合测评报告')
      expect(result.child.version).toBe('child')
      expect(result.child.type).toBe('task_driven')
      expect(result.child.score).toBe(20)
      expect(result.parent.type).toBe('coach')
      expect(result.parent.score).toBe(6)
      expect(result.report).toBeDefined()
      expect(result.generatedAt).toBeDefined()
    })
  })

  // ─── generateComboReportPair ─────────────────────────────────────────────
  describe('generateComboReportPair', () => {
    test('child在前 parent在后时正确分配角色', async () => {
      const childAssessment = {
        id: 1,
        version: 'child',
        typeResult: 'task_driven',
        score: 20,
        update: jest.fn().mockResolvedValue(undefined)
      }
      const parentAssessment = {
        id: 2,
        version: 'parent',
        typeResult: 'coach',
        score: 6,
        update: jest.fn().mockResolvedValue(undefined)
      }
      const mockTx = { commit: jest.fn() }

      const result = await generateComboReportPair(childAssessment, parentAssessment, mockTx)

      expect(txUpdate).toHaveBeenCalledTimes(2)
      expect(txUpdate).toHaveBeenCalledWith(
        childAssessment,
        { comboChildId: 1, comboParentId: 2, hasComboReport: true },
        mockTx
      )
      expect(result.childAssessmentId).toBe(1)
      expect(result.parentAssessmentId).toBe(2)
      expect(result.childType).toBe('task_driven')
      expect(result.parentType).toBe('coach')
    })

    test('parent在前 child在后时正确分配角色', async () => {
      const childAssessment = {
        id: 3,
        version: 'teen',
        typeResult: 'value_driven',
        score: 25,
        update: jest.fn().mockResolvedValue(undefined)
      }
      const parentAssessment = {
        id: 4,
        version: 'parent',
        typeResult: 'supervisor',
        score: 5,
        update: jest.fn().mockResolvedValue(undefined)
      }

      const result = await generateComboReportPair(parentAssessment, childAssessment, null)

      expect(result.childAssessmentId).toBe(3)
      expect(result.parentAssessmentId).toBe(4)
      expect(result.childType).toBe('value_driven')
      expect(result.parentType).toBe('supervisor')
    })
  })

  // ─── handleCCodeValidation ───────────────────────────────────────────────
  describe('handleCCodeValidation', () => {
    const createMockAuthCode = (overrides = {}) => ({
      id: 100,
      code: 'C123456',
      version: 'C',
      status: 'unused',
      assessmentId: null,
      usedAt: null,
      childUsedAt: null,
      parentUsedAt: null,
      update: jest.fn().mockResolvedValue(undefined),
      ...overrides
    })

    const createMockAssessment = (overrides = {}) => ({
      id: 1,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      userId: 'user-1',
      authCodeId: null,
      hasComboReport: false,
      update: jest.fn().mockResolvedValue(undefined),
      ...overrides
    })

    describe('C码首次使用 (status=unused)', () => {
      test('child版本首次使用 → 标记为used并返回single解锁', async () => {
        const authCode = createMockAuthCode()
        const assessment = createMockAssessment({ version: 'child' })
        const mockTx = { commit: jest.fn() }

        const result = await handleCCodeValidation(authCode, assessment, 'user-1', mockTx)

        expect(result.valid).toBe(true)
        expect(result.version).toBe('C')
        expect(result.unlockType).toBe('single')
        expect(result.message).toBe('C码首次使用，已解锁当前版本报告')
        expect(txUpdate).toHaveBeenCalledWith(
          authCode,
          expect.objectContaining({ status: 'used', childUsedAt: expect.any(Date) }),
          mockTx
        )
        expect(txUpdate).toHaveBeenCalledWith(
          assessment,
          { authCodeId: 100 },
          mockTx
        )
        expect(mockTx.commit).toHaveBeenCalled()
      })

      test('parent版本首次使用 → 设置parentUsedAt', async () => {
        const authCode = createMockAuthCode()
        const assessment = createMockAssessment({ version: 'parent' })
        const mockTx = { commit: jest.fn() }

        const result = await handleCCodeValidation(authCode, assessment, 'user-1', mockTx)

        expect(result.valid).toBe(true)
        expect(result.unlockType).toBe('single')
        expect(txUpdate).toHaveBeenCalledWith(
          authCode,
          expect.objectContaining({ parentUsedAt: expect.any(Date) }),
          mockTx
        )
      })

      test('无效版本抛出 INVALID_VERSION 错误', async () => {
        const authCode = createMockAuthCode()
        const assessment = createMockAssessment({ version: 'invalid_version' })
        const mockTx = { commit: jest.fn(), rollback: jest.fn() }

        await expect(handleCCodeValidation(authCode, assessment, 'user-1', mockTx))
          .rejects
          .toThrow('无效的测评版本')

        expect(mockTx.rollback).toHaveBeenCalled()
      })

      test('无事务时也能正常工作', async () => {
        const authCode = createMockAuthCode()
        const assessment = createMockAssessment({ version: 'teen' })

        const result = await handleCCodeValidation(authCode, assessment, 'user-1', null)

        expect(result.valid).toBe(true)
        expect(result.unlockType).toBe('single')
      })
    })

    describe('C码复用 (status=used)', () => {
      test('同一测评复用 → 返回valid并检查combo状态', async () => {
        const authCode = createMockAuthCode({
          status: 'used',
          assessmentId: 1
        })
        const assessment = createMockAssessment({ id: 1 })
        const mockTx = { commit: jest.fn() }

        // checkComboUnlockStatus 内部会调用 Assessment.findOne
        Assessment.findOne.mockResolvedValue(null)

        const result = await handleCCodeValidation(authCode, assessment, 'user-1', mockTx)

        expect(result.valid).toBe(true)
        expect(result.unlockType).toBe('single')
        expect(result.canUnlockCombo).toBe(false)
        expect(mockTx.commit).toHaveBeenCalled()
      })

      test('互补版本(child+parent) → 生成组合报告', async () => {
        const authCode = createMockAuthCode({
          status: 'used',
          assessmentId: 2
        })
        const assessment = createMockAssessment({
          id: 1,
          version: 'child',
          score: 20,
          typeResult: 'task_driven'
        })
        const originalAssessment = {
          id: 2,
          version: 'parent',
          score: 6,
          typeResult: 'coach',
          update: jest.fn().mockResolvedValue(undefined)
        }
        const mockTx = { commit: jest.fn() }

        Assessment.findByPk.mockResolvedValue(originalAssessment)

        const result = await handleCCodeValidation(authCode, assessment, 'user-1', mockTx)

        expect(result.valid).toBe(true)
        expect(result.unlockType).toBe('combo')
        expect(result.message).toBe('双版本测评完成，已解锁组合报告')
        expect(result.comboReport).toBeDefined()
        expect(result.comboReport.childAssessmentId).toBe(1)
        expect(result.comboReport.parentAssessmentId).toBe(2)
        expect(mockTx.commit).toHaveBeenCalled()
      })

      test('同版本复用(child+child) → 抛出 C_CODE_SAME_VERSION', async () => {
        const authCode = createMockAuthCode({
          status: 'used',
          assessmentId: 2
        })
        const assessment = createMockAssessment({
          id: 1,
          version: 'child'
        })
        const originalAssessment = {
          id: 2,
          version: 'teen', // teen 和 child 都是 childOrTeen，不算互补
          score: 15,
          typeResult: 'task_driven'
        }
        const mockTx = { commit: jest.fn(), rollback: jest.fn() }

        Assessment.findByPk.mockResolvedValue(originalAssessment)

        await expect(handleCCodeValidation(authCode, assessment, 'user-1', mockTx))
          .rejects
          .toThrow('该C码已用于同版本测评')

        expect(mockTx.rollback).toHaveBeenCalled()
      })

      test('sibling测评未完成 → 抛出 SIBLING_NOT_COMPLETED', async () => {
        const authCode = createMockAuthCode({
          status: 'used',
          assessmentId: 2
        })
        const assessment = createMockAssessment({
          id: 1,
          version: 'child',
          score: 20,
          typeResult: 'task_driven'
        })
        const originalAssessment = {
          id: 2,
          version: 'parent',
          score: null, // 未完成
          typeResult: null
        }
        const mockTx = { commit: jest.fn(), rollback: jest.fn() }

        Assessment.findByPk.mockResolvedValue(originalAssessment)

        await expect(handleCCodeValidation(authCode, assessment, 'user-1', mockTx))
          .rejects
          .toThrow('请先完成另一版本的测评')

        expect(mockTx.rollback).toHaveBeenCalled()
      })

      test('当前测评未完成 → 抛出 ASSESSMENT_NOT_COMPLETED', async () => {
        const authCode = createMockAuthCode({
          status: 'used',
          assessmentId: 2
        })
        const assessment = createMockAssessment({
          id: 1,
          version: 'child',
          score: null,
          typeResult: null
        })
        const originalAssessment = {
          id: 2,
          version: 'parent',
          score: 6,
          typeResult: 'coach'
        }
        const mockTx = { commit: jest.fn(), rollback: jest.fn() }

        Assessment.findByPk.mockResolvedValue(originalAssessment)

        await expect(handleCCodeValidation(authCode, assessment, 'user-1', mockTx))
          .rejects
          .toThrow('请先完成当前测评')

        expect(mockTx.rollback).toHaveBeenCalled()
      })

      test('原始测评不存在 → 抛出 AUTH_CODE_ASSESSMENT_NOT_FOUND', async () => {
        const authCode = createMockAuthCode({
          status: 'used',
          assessmentId: 999
        })
        const assessment = createMockAssessment({ id: 1, version: 'child' })
        const mockTx = { commit: jest.fn(), rollback: jest.fn() }

        Assessment.findByPk.mockResolvedValue(null)

        await expect(handleCCodeValidation(authCode, assessment, 'user-1', mockTx))
          .rejects
          .toThrow('授权码绑定的测评记录不存在')

        expect(mockTx.rollback).toHaveBeenCalled()
      })

      test('parent+child互补 → 生成组合报告', async () => {
        const authCode = createMockAuthCode({
          status: 'used',
          assessmentId: 2
        })
        const assessment = createMockAssessment({
          id: 1,
          version: 'parent',
          score: 6,
          typeResult: 'coach'
        })
        const originalAssessment = {
          id: 2,
          version: 'child',
          score: 20,
          typeResult: 'task_driven',
          update: jest.fn().mockResolvedValue(undefined)
        }
        const mockTx = { commit: jest.fn() }

        Assessment.findByPk.mockResolvedValue(originalAssessment)

        const result = await handleCCodeValidation(authCode, assessment, 'user-1', mockTx)

        expect(result.valid).toBe(true)
        expect(result.unlockType).toBe('combo')
        expect(result.comboReport.childAssessmentId).toBe(2)
        expect(result.comboReport.parentAssessmentId).toBe(1)
      })
    })

    describe('C码状态异常', () => {
      test('status不是unused或used → 抛出 AUTH_CODE_INVALID_STATUS', async () => {
        const authCode = createMockAuthCode({ status: 'expired' })
        const assessment = createMockAssessment()
        const mockTx = { commit: jest.fn(), rollback: jest.fn() }

        await expect(handleCCodeValidation(authCode, assessment, 'user-1', mockTx))
          .rejects
          .toThrow('授权码状态异常')

        expect(mockTx.rollback).toHaveBeenCalled()
      })
    })
  })

  // ─── getComboReport ──────────────────────────────────────────────────────
  describe('getComboReport', () => {
    test('测评不存在 → 抛出 ASSESSMENT_NOT_EXIST', async () => {
      Assessment.findOne.mockResolvedValue(null)

      await expect(getComboReport(1, 'user-1'))
        .rejects
        .toThrow('测评记录不存在')
    })

    test('非C码 → 抛出 C_CODE_REQUIRED', async () => {
      Assessment.findOne.mockResolvedValue({
        id: 1,
        userId: 'user-1',
        version: 'child',
        score: 20,
        typeResult: 'task_driven',
        authCode: { id: 100, version: 'E', code: 'E123456' }
      })

      await expect(getComboReport(1, 'user-1'))
        .rejects
        .toThrow('请先使用C码解锁组合报告')
    })

    test('测评未完成 → 抛出 ASSESSMENT_NOT_COMPLETED', async () => {
      Assessment.findOne.mockResolvedValue({
        id: 1,
        userId: 'user-1',
        version: 'child',
        score: null,
        typeResult: null,
        authCode: { id: 100, version: 'C', code: 'C123456' }
      })

      await expect(getComboReport(1, 'user-1'))
        .rejects
        .toThrow('请先完成当前测评')
    })

    test('无sibling测评 → 抛出 SIBLING_NOT_FOUND', async () => {
      const currentAssessment = {
        id: 1,
        userId: 'user-1',
        version: 'child',
        score: 20,
        typeResult: 'task_driven',
        authCode: { id: 100, version: 'C', code: 'C123456' },
        authCodeId: 100,
        comboChildId: null,
        comboParentId: null,
        update: jest.fn().mockResolvedValue(undefined)
      }

      Assessment.findOne
        .mockResolvedValueOnce(currentAssessment)
        .mockResolvedValueOnce(null)

      await expect(getComboReport(1, 'user-1'))
        .rejects
        .toThrow('请先解锁另一版本的测评报告')
    })

    test('成功获取组合报告', async () => {
      const currentAssessment = {
        id: 1,
        userId: 'user-1',
        version: 'child',
        score: 20,
        typeResult: 'task_driven',
        authCode: { id: 100, version: 'C', code: 'C123456' },
        authCodeId: 100,
        comboChildId: null,
        comboParentId: null,
        update: jest.fn().mockResolvedValue(undefined)
      }
      const siblingAssessment = {
        id: 2,
        userId: 'user-1',
        version: 'parent',
        score: 6,
        typeResult: 'coach',
        authCode: { id: 100, version: 'C', code: 'C123456' },
        authCodeId: 100,
        comboChildId: null,
        comboParentId: null,
        update: jest.fn().mockResolvedValue(undefined)
      }

      Assessment.findOne
        .mockResolvedValueOnce(currentAssessment)
        .mockResolvedValueOnce(siblingAssessment)

      const result = await getComboReport(1, 'user-1')

      expect(result.assessmentId).toBe(1)
      expect(result.comboReport).toBeDefined()
      expect(result.childAssessment.id).toBe(1)
      expect(result.parentAssessment.id).toBe(2)
    })
  })

  // ─── canUnlockCombo ──────────────────────────────────────────────────────
  describe('canUnlockCombo', () => {
    test('测评不存在 → 抛出 ASSESSMENT_NOT_EXIST', async () => {
      Assessment.findOne.mockResolvedValue(null)

      await expect(canUnlockCombo(1, 'user-1'))
        .rejects
        .toThrow('测评记录不存在')
    })

    test('无sibling时 canUnlock=false', async () => {
      Assessment.findOne
        .mockResolvedValueOnce({
          id: 1,
          userId: 'user-1',
          version: 'child',
          score: 20,
          typeResult: 'task_driven',
          authCode: { id: 100, version: 'C' },
          hasComboReport: false
        })
        .mockResolvedValueOnce(null)

      const result = await canUnlockCombo(1, 'user-1')

      expect(result.canUnlock).toBe(false)
      expect(result.hasCCode).toBe(true)
      expect(result.currentCompleted).toBe(true)
      expect(result.siblingCompleted).toBe(false)
    })

    test('有C码+sibling完成+已授权 → canUnlock=true', async () => {
      const assessment = {
        id: 1,
        userId: 'user-1',
        version: 'child',
        score: 20,
        typeResult: 'task_driven',
        authCode: { id: 100, version: 'C' },
        hasComboReport: false,
        update: jest.fn().mockResolvedValue(undefined)
      }
      const sibling = {
        id: 2,
        version: 'parent',
        score: 6,
        typeResult: 'coach',
        authCodeId: 100,
        authCode: { id: 100, version: 'C' }
      }

      Assessment.findOne
        .mockResolvedValueOnce(assessment)
        .mockResolvedValueOnce(sibling)

      const result = await canUnlockCombo(1, 'user-1')

      expect(result.canUnlock).toBe(true)
      expect(result.hasCCode).toBe(true)
      expect(result.siblingCompleted).toBe(true)
      expect(result.siblingAuthorized).toBe(true)
      expect(result.hasComboReport).toBe(true)
    })

    test('无C码时即使sibling完成也不能解锁', async () => {
      Assessment.findOne
        .mockResolvedValueOnce({
          id: 1,
          userId: 'user-1',
          version: 'child',
          score: 20,
          typeResult: 'task_driven',
          authCode: null,
          hasComboReport: false
        })
        .mockResolvedValueOnce({
          id: 2,
          version: 'parent',
          score: 6,
          typeResult: 'coach',
          authCodeId: 100,
          authCode: { id: 100, version: 'C' }
        })

      const result = await canUnlockCombo(1, 'user-1')

      expect(result.canUnlock).toBe(false)
      expect(result.hasCCode).toBe(false)
    })

    test('已有combo报告时不重复更新', async () => {
      const assessment = {
        id: 1,
        userId: 'user-1',
        version: 'child',
        score: 20,
        typeResult: 'task_driven',
        authCode: { id: 100, version: 'C' },
        hasComboReport: 1,
        update: jest.fn().mockResolvedValue(undefined)
      }
      const sibling = {
        id: 2,
        version: 'parent',
        score: 6,
        typeResult: 'coach',
        authCodeId: 100,
        authCode: { id: 100, version: 'C' }
      }

      Assessment.findOne
        .mockResolvedValueOnce(assessment)
        .mockResolvedValueOnce(sibling)

      const result = await canUnlockCombo(1, 'user-1')

      expect(result.canUnlock).toBe(true)
      expect(result.hasComboReport).toBe(true)
      expect(assessment.update).not.toHaveBeenCalled()
    })
  })
})
