import api from './index'

export function createAdmin(data) {
  return api.post('/admins', data)
}

export function getAdmins() {
  return api.get('/admins')
}

export function deleteAdmin(id) {
  return api.delete(`/admins/${id}`)
}

export function changeOwnPassword(data) {
  return api.put('/admins/me/password', data)
}

export function changeAdminPassword(id, data) {
  return api.put(`/admins/${id}/password`, data)
}
