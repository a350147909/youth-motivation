import { describe, it, expect, beforeEach } from 'vitest'
import MockAdapter from 'axios-mock-adapter'

import api, { authService, assessmentService } from '../services/api.service'

describe('api.service', () => {
  let mock

  beforeEach(() => {
    mock = new MockAdapter(api)
  })

  describe('Request Interceptor', () => {
    it('should not attach Authorization header when no token exists', async () => {
      localStorage.removeItem('visitorToken')
      mock.onPost('/auth/device').reply((config) => {
        expect(config.headers.Authorization).toBeUndefined()
        return [200, {}]
      })
      await authService.deviceAuth('test-visitor')
    })

    it('should attach Bearer token from localStorage', async () => {
      const testToken = 'test-token-123'
      localStorage.setItem('visitorToken', testToken)
      mock.onPost('/auth/device').reply((config) => {
        expect(config.headers.Authorization).toBe(`Bearer ${testToken}`)
        return [200, {}]
      })
      await authService.deviceAuth('test-visitor')
      localStorage.removeItem('visitorToken')
    })
  })

  describe('Response Interceptor', () => {
    it('should map 401 error to user-friendly message', async () => {
      mock.onPost('/auth/device').reply(401, { message: 'Unauthorized' })
      try {
        await authService.deviceAuth('test-visitor')
      } catch (error) {
        expect(error.message).toBe('未授权，请重新认证')
      }
    })

    it('should map 404 error to user-friendly message', async () => {
      mock.onGet('/questions/v1').reply(404, { message: 'Not Found' })
      try {
        await assessmentService.getQuestions('v1')
      } catch (error) {
        expect(error.message).toBe('资源不存在')
      }
    })

    it('should map 409 error to user-friendly message', async () => {
      mock.onPost('/assessments').reply(409, { message: 'Conflict' })
      try {
        await assessmentService.submitAssessment('v1', [])
      } catch (error) {
        expect(error.message).toBe('资源冲突')
      }
    })

    it('should map 429 error to user-friendly message', async () => {
      mock.onPost('/assessments').reply(429, { message: 'Too Many Requests' })
      try {
        await assessmentService.submitAssessment('v1', [])
      } catch (error) {
        expect(error.message).toBe('操作过于频繁，请稍后再试')
      }
    })

    it('should pass through successful responses unchanged', async () => {
      const responseData = { success: true, data: { id: '123' } }
      mock.onGet('/assessments/123').reply(200, responseData)
      const result = await assessmentService.getAssessment('123')
      expect(result.data).toEqual(responseData)
    })
  })

  describe('authService', () => {
    it('should call POST /auth/device with visitorId', async () => {
      mock.onPost('/auth/device', { visitorId: 'visitor-abc' }).reply(200, {
        token: 'new-token'
      })
      const result = await authService.deviceAuth('visitor-abc')
      expect(result.data.token).toBe('new-token')
    })

    it('should call POST /auth/device with visitorId and source', async () => {
      mock.onPost('/auth/device', { visitorId: 'visitor-abc', source: 'share' }).reply(200, {
        token: 'new-token'
      })
      const result = await authService.deviceAuth('visitor-abc', 'share')
      expect(result.data.token).toBe('new-token')
    })

    it('should call POST /auth-codes/validate with code and assessmentId', async () => {
      mock.onPost('/auth-codes/validate', { code: 'CODE123', assessmentId: 'assess-1' }).reply(200, {
        valid: true
      })
      const result = await authService.validateAuthCode('CODE123', 'assess-1')
      expect(result.data.valid).toBe(true)
    })
  })

  describe('assessmentService', () => {
    it('should call GET /questions/:version', async () => {
      mock.onGet('/questions/v2').reply(200, { questions: [] })
      const result = await assessmentService.getQuestions('v2')
      expect(result.status).toBe(200)
    })

    it('should call POST /assessments with version and answers', async () => {
      const payload = { version: 'v1', answers: [{ q: 1, a: 2 }] }
      mock.onPost('/assessments', payload).reply(201, { id: 'new-assessment' })
      const result = await assessmentService.submitAssessment('v1', [{ q: 1, a: 2 }])
      expect(result.data.id).toBe('new-assessment')
    })

    it('should call GET /assessments/:id', async () => {
      mock.onGet('/assessments/abc').reply(200, { id: 'abc', status: 'completed' })
      const result = await assessmentService.getAssessment('abc')
      expect(result.data.id).toBe('abc')
    })

    it('should call GET /assessments/history', async () => {
      mock.onGet('/assessments/history').reply(200, { history: [] })
      const result = await assessmentService.getHistory()
      expect(result.data.history).toEqual([])
    })
  })
})