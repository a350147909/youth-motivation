const logger = require('../utils/logger')
const { formatResponse } = require('../utils/helpers')

jest.mock('../utils/logger', () => ({
  error: jest.fn()
}))

jest.mock('../utils/helpers', () => ({
  formatResponse: jest.fn((code, message, data) => {
    const r = { code, message }
    if (data !== null && data !== undefined) r.data = data
    return r
  })
}))

const {
  AppError,
  ValidationError,
  NotFoundError,
  AuthError,
  BusinessError,
  errorHandler
} = require('../middleware/errorHandler')

beforeEach(() => {
  jest.clearAllMocks()
})

function createMockReq() {
  return {}
}

function createMockRes() {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}

// ============================================================
// AppError
// ============================================================
describe('AppError', () => {
  test('创建AppError实例 - 包含所有属性', () => {
    const err = new AppError(400, 400, '参数错误', { field: 'email' })

    expect(err).toBeInstanceOf(Error)
    expect(err).toBeInstanceOf(AppError)
    expect(err.statusCode).toBe(400)
    expect(err.code).toBe(400)
    expect(err.message).toBe('参数错误')
    expect(err.details).toEqual({ field: 'email' })
  })

  test('创建AppError实例 - 无details默认为null', () => {
    const err = new AppError(500, 500, '服务器错误')

    expect(err.details).toBeNull()
  })

  test('AppError有stack trace', () => {
    const err = new AppError(400, 400, 'test')
    expect(err.stack).toBeDefined()
    expect(err.stack).toContain('test')
  })
})

// ============================================================
// ValidationError
// ============================================================
describe('ValidationError', () => {
  test('创建ValidationError实例', () => {
    const err = new ValidationError('参数验证失败', { fields: ['name', 'email'] })

    expect(err).toBeInstanceOf(AppError)
    expect(err).toBeInstanceOf(ValidationError)
    expect(err.statusCode).toBe(400)
    expect(err.code).toBe(400)
    expect(err.message).toBe('参数验证失败')
    expect(err.details).toEqual({ fields: ['name', 'email'] })
  })

  test('创建ValidationError实例 - 无details', () => {
    const err = new ValidationError('参数验证失败')

    expect(err.statusCode).toBe(400)
    expect(err.details).toBeNull()
  })
})

// ============================================================
// NotFoundError
// ============================================================
describe('NotFoundError', () => {
  test('创建NotFoundError实例 - 使用默认消息', () => {
    const err = new NotFoundError()

    expect(err).toBeInstanceOf(AppError)
    expect(err).toBeInstanceOf(NotFoundError)
    expect(err.statusCode).toBe(404)
    expect(err.code).toBe(404)
    expect(err.message).toBe('资源不存在')
    expect(err.details).toBeNull()
  })

  test('创建NotFoundError实例 - 自定义消息', () => {
    const err = new NotFoundError('用户不存在')

    expect(err.message).toBe('用户不存在')
  })
})

// ============================================================
// AuthError
// ============================================================
describe('AuthError', () => {
  test('创建AuthError实例 - 使用默认消息', () => {
    const err = new AuthError()

    expect(err).toBeInstanceOf(AppError)
    expect(err).toBeInstanceOf(AuthError)
    expect(err.statusCode).toBe(401)
    expect(err.code).toBe(401)
    expect(err.message).toBe('认证失败')
  })

  test('创建AuthError实例 - 自定义消息', () => {
    const err = new AuthError('Token已过期')

    expect(err.message).toBe('Token已过期')
  })
})

// ============================================================
// BusinessError
// ============================================================
describe('BusinessError', () => {
  test('创建BusinessError实例 - 默认状态码400', () => {
    const err = new BusinessError('余额不足')

    expect(err).toBeInstanceOf(AppError)
    expect(err).toBeInstanceOf(BusinessError)
    expect(err.statusCode).toBe(400)
    expect(err.code).toBe(400)
    expect(err.message).toBe('余额不足')
  })

  test('创建BusinessError实例 - 自定义状态码', () => {
    const err = new BusinessError('冲突', 409)

    expect(err.statusCode).toBe(409)
    expect(err.code).toBe(409)
    expect(err.message).toBe('冲突')
  })
})

// ============================================================
// errorHandler middleware
// ============================================================
describe('errorHandler middleware', () => {
  test('处理AppError实例 - 返回对应状态码和消息', () => {
    const err = new ValidationError('参数错误', { field: 'name' })
    const req = createMockReq()
    const res = createMockRes()
    const next = jest.fn()

    errorHandler(err, req, res, next)

    expect(logger.error).toHaveBeenCalledWith('[ValidationError] 参数错误', {
      statusCode: 400,
      code: 400,
      details: { field: 'name' }
    })
    expect(res.status).toHaveBeenCalledWith(400)
    expect(formatResponse).toHaveBeenCalledWith(400, '参数错误', { field: 'name' })
    expect(res.json).toHaveBeenCalled()
  })

  test('处理NotFoundError', () => {
    const err = new NotFoundError('用户不存在')
    const req = createMockReq()
    const res = createMockRes()
    const next = jest.fn()

    errorHandler(err, req, res, next)

    expect(logger.error).toHaveBeenCalledWith('[NotFoundError] 用户不存在', expect.any(Object))
    expect(res.status).toHaveBeenCalledWith(404)
    expect(formatResponse).toHaveBeenCalledWith(404, '用户不存在', null)
  })

  test('处理AuthError', () => {
    const err = new AuthError('Token无效')
    const req = createMockReq()
    const res = createMockRes()
    const next = jest.fn()

    errorHandler(err, req, res, next)

    expect(res.status).toHaveBeenCalledWith(401)
    expect(formatResponse).toHaveBeenCalledWith(401, 'Token无效', null)
  })

  test('处理BusinessError', () => {
    const err = new BusinessError('操作不允许', 403)
    const req = createMockReq()
    const res = createMockRes()
    const next = jest.fn()

    errorHandler(err, req, res, next)

    expect(res.status).toHaveBeenCalledWith(403)
    expect(formatResponse).toHaveBeenCalledWith(403, '操作不允许', null)
  })

  test('处理普通Error - 返回500', () => {
    const err = new Error('Something went wrong')
    const req = createMockReq()
    const res = createMockRes()
    const next = jest.fn()

    errorHandler(err, req, res, next)

    expect(logger.error).toHaveBeenCalledWith('Unhandled error:', err)
    expect(res.status).toHaveBeenCalledWith(500)
    expect(formatResponse).toHaveBeenCalledWith(500, '服务器内部错误')
  })

  test('处理非Error对象 - 返回500', () => {
    const err = 'string error'
    const req = createMockReq()
    const res = createMockRes()
    const next = jest.fn()

    errorHandler(err, req, res, next)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(formatResponse).toHaveBeenCalledWith(500, '服务器内部错误')
  })

  test('next未被调用', () => {
    const err = new Error('test')
    const req = createMockReq()
    const res = createMockRes()
    const next = jest.fn()

    errorHandler(err, req, res, next)

    expect(next).not.toHaveBeenCalled()
  })
})
