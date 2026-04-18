import axios from 'axios'
import { ElMessage } from 'element-plus'
import { useAdminStore } from '@/stores/admin'
import router from '@/router'

const api = axios.create({
  baseURL: '/api/v1/admin',
  timeout: 10000
})

api.interceptors.request.use(
  (config) => {
    const adminStore = useAdminStore()
    if (adminStore.token) {
      config.headers.Authorization = `Bearer ${adminStore.token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401) {
      const adminStore = useAdminStore()
      adminStore.logout()
      router.push('/login')
      ElMessage.error('登录已过期，请重新登录')
    } else {
      ElMessage.error(error.response?.data?.message || '请求失败')
    }
    return Promise.reject(error)
  }
)

export default {
  login(username, password) {
    return api.post('/login', { username, password })
  },
  logout() {
    return api.post('/logout')
  },
  getDashboardStats() {
    return api.get('/dashboard/stats')
  },
  getDashboardTrends(params) {
    return api.get('/dashboard/trends', { params })
  },
  getDistribution() {
    return api.get('/dashboard/distribution')
  },
  getAuthCodes(params) {
    return api.get('/auth-codes', { params })
  },
  createAuthCode(data) {
    return api.post('/auth-codes', data)
  },
  deleteAuthCode(id) {
    return api.delete(`/auth-codes/${id}`)
  },
  getUsers(params) {
    return api.get('/users', { params })
  },
  getUser(id) {
    return api.get(`/users/${id}`)
  },
  getAssessments(params) {
    return api.get('/assessments', { params })
  },
  getDeletedAssessments(params) {
    return api.get('/assessments/deleted', { params })
  },
  getAssessment(id) {
    return api.get(`/assessments/${id}`)
  },
  deleteAssessment(id, data) {
    return api.delete(`/assessments/${id}`, { data })
  },
  restoreAssessment(id) {
    return api.put(`/assessments/${id}/restore`)
  },
  exportAssessments(params) {
    return api.get('/export/assessments', { 
      params,
      responseType: 'blob'
    })
  },
  exportAuthCodes(params) {
    return api.get('/export/auth-codes', { 
      params,
      responseType: 'blob'
    })
  },
  exportUserData(userId) {
    return api.get(`/export/users/${userId}`, { 
      responseType: 'blob'
    })
  },
  createAdmin(data) {
    return api.post('/admins', data)
  },
  getAdmins() {
    return api.get('/admins')
  },
  deleteAdmin(id) {
    return api.delete(`/admins/${id}`)
  },
  changeOwnPassword(data) {
    return api.put('/admins/me/password', data)
  },
  changeAdminPassword(id, data) {
    return api.put(`/admins/${id}/password`, data)
  }
}