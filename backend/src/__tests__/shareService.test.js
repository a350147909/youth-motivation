const { Assessment, User, AuthCode } = require('../models')
const { ERROR_MESSAGES } = require('../constants')
const { AppError, NotFoundError } = require('../middleware/errorHandler')

jest.mock('../models', () => ({
  Assessment: { findByPk: jest.fn() },
  User: {},
  AuthCode: {}
}))

const { generateShareData } = require('../services/shareService')

beforeEach(() => {
  jest.clearAllMocks()
})

// ============================================================
// generateShareData
// ============================================================
describe('shareService.generateShareData', () => {
  const mockAssessmentId = 'assessment-123'
  const mockVisitorId = 'visitor-abc'
  const mockProtocol = 'https'
  const mockHost = 'example.com'
  const mockType = 'child'

  const mockAssessment = {
    id: mockAssessmentId,
    version: 'child',
    typeResult: 'task_driven',
    score: 20,
    createdAt: new Date('2026-01-01'),
    user: { id: 'user-1', visitorId: mockVisitorId },
    authCode: { id: 1, code: 'E-TEST', version: 'E' }
  }

  test('正常路径 — 返回分享数据含 URL', async () => {
    Assessment.findByPk.mockResolvedValue(mockAssessment)

    const result = await generateShareData(mockAssessmentId, mockVisitorId, mockProtocol, mockHost, mockType)

    expect(Assessment.findByPk).toHaveBeenCalledWith(mockAssessmentId, {
      include: [
        { model: User, as: 'user', attributes: ['id', 'visitorId'] },
        { model: AuthCode, as: 'authCode', attributes: ['id', 'code', 'version'] }
      ]
    })
    expect(result).toEqual({
      assessmentId: mockAssessmentId,
      version: 'child',
      typeResult: 'task_driven',
      score: 20,
      createdAt: mockAssessment.createdAt,
      shareUrl: `${mockProtocol}://${mockHost}/report/${mockAssessmentId}`,
      type: mockType
    })
  })

  test('测评不存在 → 抛出 NotFoundError', async () => {
    Assessment.findByPk.mockResolvedValue(null)

    await expect(
      generateShareData(mockAssessmentId, mockVisitorId, mockProtocol, mockHost, mockType)
    ).rejects.toThrow(NotFoundError)

    await expect(
      generateShareData(mockAssessmentId, mockVisitorId, mockProtocol, mockHost, mockType)
    ).rejects.toThrow(ERROR_MESSAGES.ASSESSMENT_NOT_EXIST)
  })

  test('visitorId 不匹配 → 抛出 NO_PERMISSION 错误', async () => {
    Assessment.findByPk.mockResolvedValue({
      ...mockAssessment,
      user: { id: 'user-1', visitorId: 'different-visitor' }
    })

    await expect(
      generateShareData(mockAssessmentId, mockVisitorId, mockProtocol, mockHost, mockType)
    ).rejects.toThrow(AppError)

    await expect(
      generateShareData(mockAssessmentId, mockVisitorId, mockProtocol, mockHost, mockType)
    ).rejects.toThrow(ERROR_MESSAGES.NO_PERMISSION_TO_ACCESS_ASSESSMENT)
  })

  test('assessment.user 为空 → 抛出 NO_PERMISSION 错误', async () => {
    Assessment.findByPk.mockResolvedValue({
      ...mockAssessment,
      user: null
    })

    await expect(
      generateShareData(mockAssessmentId, mockVisitorId, mockProtocol, mockHost, mockType)
    ).rejects.toThrow(AppError)
  })

  test('URL 构造 — 使用 http 协议', async () => {
    Assessment.findByPk.mockResolvedValue(mockAssessment)

    const result = await generateShareData(mockAssessmentId, mockVisitorId, 'http', 'localhost:3001', mockType)

    expect(result.shareUrl).toBe(`http://localhost:3001/report/${mockAssessmentId}`)
  })
})
