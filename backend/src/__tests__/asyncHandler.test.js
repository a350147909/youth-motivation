const logger = require('../utils/logger')
const { formatResponse } = require('../utils/helpers')

jest.mock('../utils/logger', () => ({
  error: jest.fn()
}))

jest.mock('../utils/helpers', () => ({
  formatResponse: jest.fn((code, message) => ({ code, message }))
}))

const asyncHandler = require('../utils/asyncHandler')

beforeEach(() => {
  jest.clearAllMocks()
})

function createMockRes() {
  const res = {}
  res.status = jest.fn().mockReturnValue(res)
  res.json = jest.fn().mockReturnValue(res)
  return res
}

describe('asyncHandler', () => {
  test('成功执行包装的异步函数', async () => {
    const handler = jest.fn().mockResolvedValue(undefined)
    const wrapped = asyncHandler(handler)
    const req = {}
    const res = createMockRes()
    const next = jest.fn()

    await wrapped(req, res, next)

    expect(handler).toHaveBeenCalledWith(req, res, next)
    expect(res.status).not.toHaveBeenCalled()
    expect(res.json).not.toHaveBeenCalled()
  })

  test('异步函数抛出错误 - 返回500响应', async () => {
    const handler = jest.fn().mockRejectedValue(new Error('数据库错误'))
    const wrapped = asyncHandler(handler)
    const req = {}
    const res = createMockRes()
    const next = jest.fn()

    await wrapped(req, res, next)

    expect(logger.error).toHaveBeenCalledWith('请求处理错误:', expect.any(Error))
    expect(res.status).toHaveBeenCalledWith(500)
    expect(formatResponse).toHaveBeenCalledWith(500, '服务器内部错误')
    expect(res.json).toHaveBeenCalledWith({ code: 500, message: '服务器内部错误' })
  })

  test('同步抛出错误 - 返回500响应', async () => {
    const handler = jest.fn().mockImplementation(() => {
      throw new Error('同步错误')
    })
    const wrapped = asyncHandler(handler)
    const req = {}
    const res = createMockRes()
    const next = jest.fn()

    await wrapped(req, res, next)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(formatResponse).toHaveBeenCalledWith(500, '服务器内部错误')
  })

  test('正确传递req, res, next参数', async () => {
    const handler = jest.fn().mockResolvedValue(undefined)
    const wrapped = asyncHandler(handler)
    const req = { body: { test: true } }
    const res = createMockRes()
    const next = jest.fn()

    await wrapped(req, res, next)

    expect(handler).toHaveBeenCalledWith(req, res, next)
  })
})
