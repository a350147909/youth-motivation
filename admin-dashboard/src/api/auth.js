import api from './index'

export function login(username, password) {
  return api.post('/login', { username, password })
}

export function logout() {
  return api.post('/logout')
}
