const { generateTokens, verifyToken, signVisitorToken, verifyVisitorToken } = require('../utils/jwt')

describe('JWT Token测试', () => {
  test('应能生成token', () => {
    const payload = { adminId: 1, username: 'admin' }
    const tokens = generateTokens(payload)

    expect(tokens).toBeDefined()
    expect(tokens.accessToken).toBeDefined()
    expect(tokens.refreshToken).toBeDefined()
    expect(typeof tokens.accessToken).toBe('string')
    expect(typeof tokens.refreshToken).toBe('string')
  })

  test('应能验证有效的accessToken', () => {
    const payload = { adminId: 1, username: 'admin' }
    const tokens = generateTokens(payload)
    const decoded = verifyToken(tokens.accessToken)

    expect(decoded).toBeDefined()
    expect(decoded.adminId).toBe(1)
    expect(decoded.username).toBe('admin')
  })

  test('应返回null对于无效token', () => {
    const result = verifyToken('invalid-token')
    expect(result).toBeNull()
  })

  test('应返回null对于过期token', () => {
    const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhZG1pbklkIjoxLCJ1c2VybmFtZSI6ImFkbWluIiwiaWF0IjoxNjAwMDAwMDAwLCJleHAiOjE2MDAwMDAxMDB9.invalid_signature'
    const result = verifyToken(expiredToken)
    expect(result).toBeNull()
  })
})

describe('访客Token测试', () => {
  test('应能生成访客token', () => {
    const visitorId = 'test-visitor-123'
    const token = signVisitorToken(visitorId)
    expect(token).toBeDefined()
    expect(typeof token).toBe('string')
  })

  test('应能验证有效的访客token并返回visitorId', () => {
    const visitorId = 'test-visitor-123'
    const token = signVisitorToken(visitorId)
    const result = verifyVisitorToken(token)
    expect(result).toBe(visitorId)
  })

  test('无效token应返回null', () => {
    const result = verifyVisitorToken('invalid-token')
    expect(result).toBeNull()
  })

  test('过期token应返回null', () => {
    const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ2aXNpdG9ySWQiOiJ0ZXN0IiwiaWF0IjoxNjAwMDAwMDAwLCJleHAiOjE2MDAwMDAxMDB9.invalid'
    const result = verifyVisitorToken(expiredToken)
    expect(result).toBeNull()
  })

  test('有效token但无visitorId时应返回null', () => {
    const tokens = generateTokens({ adminId: 1 })
    const result = verifyVisitorToken(tokens.accessToken)
    expect(result).toBeNull()
  })
})