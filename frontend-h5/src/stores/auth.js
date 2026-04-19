import { defineStore } from 'pinia'
import { authService } from '../services/api.service'
import { storageGet, storageSet } from '../utils/storage'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    visitorToken: storageGet('visitorToken'),
    isAuthenticated: !!storageGet('visitorToken')
  }),

  actions: {
    async initDeviceAuth(visitorId, source) {
      const response = await authService.deviceAuth(visitorId, source)
      const { visitorToken } = response.data.data
      this.visitorToken = visitorToken
      this.isAuthenticated = true
      storageSet('visitorToken', visitorToken)
      return response.data.data
    }
  }
})