import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { storageGet, storageSet, storageRemove } from '../utils/storage'

function safeParse(value) {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

export const useAdminStore = defineStore('admin', () => {
  const token = ref(storageGet('admin_token') || '')
  const userInfo = ref(safeParse(storageGet('admin_user')))

  const isAuthenticated = computed(() => !!token.value)

  function setAuth(newToken, user) {
    token.value = newToken
    userInfo.value = user
    storageSet('admin_token', newToken)
    storageSet('admin_user', JSON.stringify(user))
  }

  function logout() {
    token.value = ''
    userInfo.value = null
    storageRemove('admin_token')
    storageRemove('admin_user')
  }

  return {
    token,
    userInfo,
    isAuthenticated,
    setAuth,
    logout
  }
})