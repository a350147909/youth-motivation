import axios from 'axios'
import { storageGet, storageSet } from '../utils/storage'

const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1'

const api = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' }
})

// Request interceptor - add token
api.interceptors.request.use(config => {
  const token = storageGet('visitorToken')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Response interceptor - error handling + 401 token refresh
api.interceptors.response.use(
  response => response,
  async (error) => {
    const { response } = error
    if (response) {
      if (response.status === 401 && !error.config._retry) {
        error.config._retry = true
        try {
          const visitorId = storageGet('visitorId')
          if (visitorId) {
            const res = await api.post('/auth/device', { visitorId })
            if (res.data?.data?.visitorToken) {
              storageSet('visitorToken', res.data.data.visitorToken)
              error.config.headers.Authorization = `Bearer ${res.data.data.visitorToken}`
              return api(error.config)
            }
          }
        } catch (refreshError) {
          window.location.href = '/'
          return Promise.reject(refreshError)
        }
      }
      const errorMessages = {
        400: '请求参数错误',
        401: '未授权，请重新认证',
        404: '资源不存在',
        409: '资源冲突',
        429: '操作过于频繁，请稍后再试',
        500: '服务器内部错误'
      }
      error.message = errorMessages[response.status] || error.message
    }
    return Promise.reject(error)
  }
)

export const authService = {
  deviceAuth: (visitorId, source) => {
    const data = { visitorId }
    if (source) data.source = source
    return api.post('/auth/device', data)
  },
  validateAuthCode: (code, assessmentId) =>
    api.post('/auth-codes/validate', { code, assessmentId })
}

export const assessmentService = {
  getQuestions: (version) => api.get(`/questions/${version}`),
  submitAssessment: (version, answers) =>
    api.post('/assessments', { version, answers }),
  getAssessment: (id) => api.get(`/assessments/${id}`),
  getAssessmentByAuthCode: (code) => api.get(`/assessments/by-auth-code/${code}`),
  getHistory: () => api.get('/assessments/history'),
  getSiblingAssessment: (id) => api.get(`/assessments/${id}/sibling`),
  canUnlockCombo: (id) => api.get(`/assessments/${id}/can-unlock-combo`),
  getComboReport: (id) => api.get(`/assessments/${id}/combo-report`),
  generateShareImage: (id, type = 'single') =>
    api.post(`/assessments/${id}/share-image`, { type })
}

export default api