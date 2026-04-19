const { formatResponse, generateUUID, generateAuthCode } = require('../utils/helpers')

describe('响应格式化测试', () => {
  test('成功响应格式', () => {
    const response = formatResponse(0, 'success', { id: 1 })
    expect(response.code).toBe(0)
    expect(response.message).toBe('success')
    expect(response.data).toEqual({ id: 1 })
  })

  test('错误响应格式', () => {
    const response = formatResponse(400, '参数错误')
    expect(response.code).toBe(400)
    expect(response.message).toBe('参数错误')
  })
})

describe('UUID生成测试', () => {
  test('应生成有效的UUID格式', () => {
    const uuid = generateUUID()
    expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/)
  })

  test('生成的UUID应唯一', () => {
    const uuids = new Set()
    for (let i = 0; i < 1000; i++) {
      uuids.add(generateUUID())
    }
    expect(uuids.size).toBe(1000)
  })
})

describe('AuthCode生成测试', () => {
  test('应生成指定版本的授权码', () => {
    const code = generateAuthCode('E')
    expect(code).toMatch(/^E[A-Za-z0-9]{12}$/)
  })

  test('应生成正确长度的授权码', () => {
    const code = generateAuthCode('T', 8)
    expect(code).toMatch(/^T[A-Za-z0-9]{8}$/)
  })
})

describe('formatResponse边界测试', () => {
  test('data为undefined时不应包含data字段', () => {
    const response = formatResponse(0, 'success', undefined)
    expect(response).not.toHaveProperty('data')
  })

  test('data为null时不应包含data字段', () => {
    const response = formatResponse(0, 'success', null)
    expect(response).not.toHaveProperty('data')
  })

  test('data为0时应包含data字段', () => {
    const response = formatResponse(0, 'success', 0)
    expect(response.data).toBe(0)
  })

  test('data为空字符串时应包含data字段', () => {
    const response = formatResponse(0, 'success', '')
    expect(response.data).toBe('')
  })

  test('data为false时应包含data字段', () => {
    const response = formatResponse(0, 'success', false)
    expect(response.data).toBe(false)
  })

  test('只传两个参数时不应包含data字段', () => {
    const response = formatResponse(200, 'ok')
    expect(response).not.toHaveProperty('data')
  })
})