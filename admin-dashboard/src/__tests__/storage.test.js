import { describe, it, expect, beforeEach } from 'vitest'
import { storageGet, storageSet, storageRemove } from '../utils/storage'

describe('utils/storage.js', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('storageGet', () => {
    it('should read value from localStorage normally', () => {
      localStorage.setItem('test-key', 'test-value')
      
      const result = storageGet('test-key')
      
      expect(result).toBe('test-value')
    })

    it('should return null for missing key', () => {
      const result = storageGet('nonexistent-key')
      
      expect(result).toBeNull()
    })

    it('should return null when localStorage throws error', () => {
      const originalGetItem = localStorage.getItem
      localStorage.getItem = () => {
        throw new Error('Storage error')
      }
      
      const result = storageGet('any-key')
      
      expect(result).toBeNull()
      
      localStorage.getItem = originalGetItem
    })
  })

  describe('storageSet', () => {
    it('should write value to localStorage normally', () => {
      storageSet('test-key', 'test-value')
      
      expect(localStorage.getItem('test-key')).toBe('test-value')
    })

    it('should handle errors silently', () => {
      const originalSetItem = localStorage.setItem
      localStorage.setItem = () => {
        throw new Error('Storage error')
      }
      
      expect(() => storageSet('test-key', 'test-value')).not.toThrow()
      
      localStorage.setItem = originalSetItem
    })
  })

  describe('storageRemove', () => {
    it('should remove key from localStorage normally', () => {
      localStorage.setItem('test-key', 'test-value')
      
      storageRemove('test-key')
      
      expect(localStorage.getItem('test-key')).toBeNull()
    })

    it('should handle errors silently', () => {
      const originalRemoveItem = localStorage.removeItem
      localStorage.removeItem = () => {
        throw new Error('Storage error')
      }
      
      expect(() => storageRemove('test-key')).not.toThrow()
      
      localStorage.removeItem = originalRemoveItem
    })
  })
})
