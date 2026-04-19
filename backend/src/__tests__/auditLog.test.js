const { AuditLog } = require('../models')

jest.mock('../models', () => ({
  AuditLog: {
    create: jest.fn()
  }
}))

jest.mock('../utils/logger', () => ({
  error: jest.fn()
}))

const { logAdminAction } = require('../utils/auditLog')
const logger = require('../utils/logger')

beforeEach(() => {
  jest.clearAllMocks()
})

describe('auditLog.logAdminAction', () => {
  const mockReq = {
    ip: '127.0.0.1',
    headers: { 'user-agent': 'Mozilla/5.0' }
  }

  test('成功记录审计日志', async () => {
    AuditLog.create.mockResolvedValue({ id: 1 })

    await logAdminAction(1, 'LOGIN', mockReq, { extra: 'info' })

    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'LOGIN',
      ip: '127.0.0.1',
      userAgent: 'Mozilla/5.0',
      details: { extra: 'info' }
    })
    expect(logger.error).not.toHaveBeenCalled()
  })

  test('成功记录审计日志 - 无details参数使用默认空对象', async () => {
    AuditLog.create.mockResolvedValue({ id: 1 })

    await logAdminAction(1, 'LOGOUT', mockReq)

    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'LOGOUT',
      ip: '127.0.0.1',
      userAgent: 'Mozilla/5.0',
      details: {}
    })
  })

  test('AuditLog.create失败时捕获错误并记录日志', async () => {
    const dbError = new Error('DB connection failed')
    AuditLog.create.mockRejectedValue(dbError)

    await expect(logAdminAction(1, 'LOGIN', mockReq)).resolves.toBeUndefined()

    expect(logger.error).toHaveBeenCalledWith('审计日志记录失败:', dbError)
  })

  test('使用自定义details对象', async () => {
    AuditLog.create.mockResolvedValue({ id: 1 })

    const details = { targetId: 5, targetType: 'assessment' }
    await logAdminAction(2, 'DELETE_ASSESSMENT', mockReq, details)

    expect(AuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ details: { targetId: 5, targetType: 'assessment' } })
    )
  })
})
