import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAdminStore } from '../stores/admin'

vi.mock('@/utils/storage', () => ({
  storageGet: vi.fn(),
  storageSet: vi.fn(),
  storageRemove: vi.fn()
}))

import { storageGet, storageSet, storageRemove } from '@/utils/storage'

describe('stores/admin.js', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
  })

  describe('Initial state from storage', () => {
    it('should initialize token from storage', () => {
      storageGet.mockReturnValueOnce('stored-token').mockReturnValueOnce(null)
      
      const store = useAdminStore()
      
      expect(storageGet).toHaveBeenCalledWith('admin_token')
      expect(store.token).toBe('stored-token')
    })

    it('should initialize userInfo from parsed storage', () => {
      storageGet.mockReturnValueOnce(null).mockReturnValueOnce('{"username":"admin"}')
      
      const store = useAdminStore()
      
      expect(storageGet).toHaveBeenCalledWith('admin_user')
      expect(store.userInfo).toEqual({ username: 'admin' })
    })

    it('should initialize with empty values when storage is empty', () => {
      storageGet.mockReturnValueOnce(null).mockReturnValueOnce(null)
      
      const store = useAdminStore()
      
      expect(store.token).toBe('')
      expect(store.userInfo).toBeNull()
    })

    it('should parse invalid JSON userInfo to null', () => {
      storageGet.mockReturnValueOnce(null).mockReturnValueOnce('invalid-json')
      
      const store = useAdminStore()
      
      expect(store.userInfo).toBeNull()
    })
  })

  describe('isAuthenticated computed property', () => {
    it('should return true when token exists', () => {
      storageGet.mockReturnValueOnce('valid-token').mockReturnValueOnce(null)
      
      const store = useAdminStore()
      
      expect(store.isAuthenticated).toBe(true)
    })

    it('should return false when token is empty', () => {
      storageGet.mockReturnValueOnce('').mockReturnValueOnce(null)
      
      const store = useAdminStore()
      
      expect(store.isAuthenticated).toBe(false)
    })
  })

  describe('setAuth action', () => {
    it('should update token and userInfo state', () => {
      storageGet.mockReturnValueOnce(null).mockReturnValueOnce(null)
      
      const store = useAdminStore()
      const newToken = 'new-token'
      const newUser = { username: 'new', isSuperAdmin: true }
      
      store.setAuth(newToken, newUser)
      
      expect(store.token).toBe(newToken)
      expect(store.userInfo).toEqual(newUser)
    })

    it('should persist token and userInfo to storage', () => {
      storageGet.mockReturnValueOnce(null).mockReturnValueOnce(null)
      
      const store = useAdminStore()
      const newToken = 'new-token'
      const newUser = { username: 'new' }
      
      store.setAuth(newToken, newUser)
      
      expect(storageSet).toHaveBeenCalledWith('admin_token', newToken)
      expect(storageSet).toHaveBeenCalledWith('admin_user', JSON.stringify(newUser))
    })
  })

  describe('logout action', () => {
    it('should clear token and userInfo state', () => {
      storageGet.mockReturnValueOnce('token').mockReturnValueOnce('{"username":"admin"}')
      
      const store = useAdminStore()
      expect(store.token).toBe('token')
      expect(store.userInfo).toEqual({ username: 'admin' })
      
      store.logout()
      
      expect(store.token).toBe('')
      expect(store.userInfo).toBeNull()
    })

    it('should remove token and userInfo from storage', () => {
      storageGet.mockReturnValueOnce(null).mockReturnValueOnce(null)
      
      const store = useAdminStore()
      store.logout()
      
      expect(storageRemove).toHaveBeenCalledWith('admin_token')
      expect(storageRemove).toHaveBeenCalledWith('admin_user')
    })
  })
})
