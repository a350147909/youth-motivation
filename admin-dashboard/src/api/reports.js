import api from './index'

export function getDashboardStats() {
  return api.get('/dashboard/stats')
}

export function getDashboardTrends(params) {
  return api.get('/dashboard/trends', { params })
}

export function getDistribution() {
  return api.get('/dashboard/distribution')
}

export function getAuthCodes(params) {
  return api.get('/auth-codes', { params })
}

export function createAuthCode(data) {
  return api.post('/auth-codes', data)
}

export function deleteAuthCode(id) {
  return api.delete(`/auth-codes/${id}`)
}

export function getAssessments(params) {
  return api.get('/assessments', { params })
}

export function getDeletedAssessments(params) {
  return api.get('/assessments/deleted', { params })
}

export function getAssessment(id) {
  return api.get(`/assessments/${id}`)
}

export function deleteAssessment(id, data) {
  return api.delete(`/assessments/${id}`, { data })
}

export function restoreAssessment(id) {
  return api.put(`/assessments/${id}/restore`)
}

export function exportAssessments(params) {
  return api.get('/export/assessments', {
    params,
    responseType: 'blob'
  })
}

export function exportAuthCodes(params) {
  return api.get('/export/auth-codes', {
    params,
    responseType: 'blob'
  })
}

export function exportUserData(userId) {
  return api.get(`/export/users/${userId}`, {
    responseType: 'blob'
  })
}
