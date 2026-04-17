import { describe, it, expect } from 'vitest'
import {
  formatDate,
  formatDateOrDefault,
  getAuthCodeStatusText,
  getAuthCodeUsedAtDisplay,
  getAdminRoleText,
  getAdminStatusText
} from '../utils/formatters'

describe('utils/formatters.js', () => {
  describe('formatDate', () => {
    it('should format normal date string', () => {
      const result = formatDate('2024-01-15 10:30:00')
      
      expect(result).toMatch(/2024\/01\/15/)
      expect(result).toContain('10:30')
    })

    it('should return dash for null value', () => {
      const result = formatDate(null)
      
      expect(result).toBe('-')
    })

    it('should return dash for undefined value', () => {
      const result = formatDate(undefined)
      
      expect(result).toBe('-')
    })

    it('should return dash for empty string', () => {
      const result = formatDate('')
      
      expect(result).toBe('-')
    })
  })

  describe('formatDateOrDefault', () => {
    it('should use default value when date is null', () => {
      const result = formatDateOrDefault(null, '从未登录')
      
      expect(result).toBe('从未登录')
    })

    it('should format date when value exists', () => {
      const result = formatDateOrDefault('2024-01-15 10:30:00')
      
      expect(result).toMatch(/2024\/01\/15/)
      expect(result).toContain('10:30')
    })

    it('should use default dash when no default provided and date is null', () => {
      const result = formatDateOrDefault(null)
      
      expect(result).toBe('-')
    })
  })

  describe('getAuthCodeStatusText', () => {
    it('should return used text for used status', () => {
      const result = getAuthCodeStatusText('used')
      
      expect(result).toBe('已使用')
    })

    it('should return unused text for unused status', () => {
      const result = getAuthCodeStatusText('unused')
      
      expect(result).toBe('未使用')
    })

    it('should return unused text for unknown status', () => {
      const result = getAuthCodeStatusText('unknown')
      
      expect(result).toBe('未使用')
    })
  })

  describe('getAuthCodeUsedAtDisplay', () => {
    it('should return formatted date when usedAt exists', () => {
      const result = getAuthCodeUsedAtDisplay('2024-01-15 10:30:00', 'used')
      
      expect(result).toMatch(/2024\/01\/15/)
      expect(result).toContain('10:30')
    })

    it('should return unused text when no usedAt but status is used', () => {
      const result = getAuthCodeUsedAtDisplay(null, 'used')
      
      expect(result).toBe('未使用')
    })

    it('should return dash when status is not used', () => {
      const result = getAuthCodeUsedAtDisplay(null, 'unused')
      
      expect(result).toBe('-')
    })
  })

  describe('getAdminRoleText', () => {
    it('should return super admin text when isSuperAdmin is true', () => {
      const result = getAdminRoleText(true)
      
      expect(result).toBe('超级管理员')
    })

    it('should return normal admin text when isSuperAdmin is false', () => {
      const result = getAdminRoleText(false)
      
      expect(result).toBe('普通管理员')
    })
  })

  describe('getAdminStatusText', () => {
    it('should return active text when isActive is true', () => {
      const result = getAdminStatusText(true)
      
      expect(result).toBe('启用')
    })

    it('should return inactive text when isActive is false', () => {
      const result = getAdminStatusText(false)
      
      expect(result).toBe('禁用')
    })
  })
})
