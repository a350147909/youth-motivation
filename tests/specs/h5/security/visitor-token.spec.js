const { test, expect } = require('@playwright/test')

test.describe('访客 Token 安全', () => {
  test('无效 token 应返回 401', async ({ request }) => {
    const response = await request.get('/api/v1/assessments/history', {
      headers: {
        'Authorization': 'Bearer invalid-token'
      }
    })

    expect(response.status()).toBe(401)
    const body = await response.json()
    expect(body.code).toBe(401)
  })

  test('缺少 token 应返回 401', async ({ request }) => {
    const response = await request.get('/api/v1/assessments/history')

    expect(response.status()).toBe(401)
    const body = await response.json()
    expect(body.code).toBe(401)
  })
})
