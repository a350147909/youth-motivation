import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { ref } from 'vue'

vi.mock('../services/api.service', () => ({
  authService: {
    validateAuthCode: vi.fn()
  }
}))

import { authService } from '../services/api.service'
import AuthCode from './AuthCode.vue'

describe('AuthCode.vue', () => {
  let wrapper

  const createWrapper = (props = {}) => {
    return mount(AuthCode, {
      props: {
        assessmentId: 'test-assessment-id',
        version: 'child',
        ...props
      }
    })
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Rendering', () => {
    it('should render the auth code page with correct structure', () => {
      wrapper = createWrapper()
      
      expect(wrapper.find('.auth-code-page').exists()).toBe(true)
      expect(wrapper.find('.auth-card').exists()).toBe(true)
      expect(wrapper.find('h2').text()).toBe('解锁完整报告')
      expect(wrapper.find('input[type="text"]').exists()).toBe(true)
      expect(wrapper.find('button[type="submit"]').exists()).toBe(true)
    })

    it('should apply the correct theme class based on version prop', () => {
      wrapper = createWrapper({ version: 'teen' })
      expect(wrapper.find('.auth-code-page.teen').exists()).toBe(true)

      wrapper = createWrapper({ version: 'parent' })
      expect(wrapper.find('.auth-code-page.parent').exists()).toBe(true)

      wrapper = createWrapper({ version: 'child' })
      expect(wrapper.find('.auth-code-page.child').exists()).toBe(true)
    })

    it('should have input with maxlength of 16', () => {
      wrapper = createWrapper()
      const input = wrapper.find('input')
      expect(input.attributes('maxlength')).toBe('16')
    })
  })

  describe('Validation', () => {
    it('should show error when code is less than 8 characters', async () => {
      wrapper = createWrapper()
      
      await wrapper.find('input').setValue('1234567')
      await wrapper.find('form').trigger('submit')
      
      expect(wrapper.find('.error-message').text()).toBe('授权码长度不足8位')
      expect(authService.validateAuthCode).not.toHaveBeenCalled()
    })

    it('should show error when code contains invalid characters', async () => {
      wrapper = createWrapper()
      
      await wrapper.find('input').setValue('CODE!!!@@')
      await wrapper.find('form').trigger('submit')
      
      expect(wrapper.find('.error-message').text()).toBe('授权码只能包含字母和数字')
      expect(authService.validateAuthCode).not.toHaveBeenCalled()
    })

    it('should accept valid 8-16 character alphanumeric codes', async () => {
      wrapper = createWrapper()
      authService.validateAuthCode.mockResolvedValue({ data: { valid: true } })
      
      await wrapper.find('input').setValue('VALIDCODE')
      await wrapper.find('form').trigger('submit')
      
      expect(authService.validateAuthCode).toHaveBeenCalledWith('VALIDCODE', 'test-assessment-id')
    })

    it('should accept codes with both letters and numbers', async () => {
      wrapper = createWrapper()
      authService.validateAuthCode.mockResolvedValue({ data: { valid: true } })
      
      await wrapper.find('input').setValue('CODE12345')
      await wrapper.find('form').trigger('submit')
      
      expect(authService.validateAuthCode).toHaveBeenCalledWith('CODE12345', 'test-assessment-id')
    })
  })

  describe('API Integration', () => {
    it('should call validateAuthCode with correct parameters on submit', async () => {
      wrapper = createWrapper()
      authService.validateAuthCode.mockResolvedValue({ data: { valid: true } })
      
      await wrapper.find('input').setValue('AUTHCODE8')
      await wrapper.find('form').trigger('submit')
      
      expect(authService.validateAuthCode).toHaveBeenCalledTimes(1)
      expect(authService.validateAuthCode).toHaveBeenCalledWith('AUTHCODE8', 'test-assessment-id')
    })

    it('should emit success event when validation succeeds', async () => {
      wrapper = createWrapper()
      const successData = { valid: true, assessmentId: 'test-assessment-id' }
      authService.validateAuthCode.mockResolvedValue({ data: successData })
      
      await wrapper.find('input').setValue('AUTHCODE8')
      await wrapper.find('form').trigger('submit')
      
      expect(wrapper.emitted('success')).toBeTruthy()
      expect(wrapper.emitted('success')[0]).toEqual([successData])
    })

    it('should show error message and emit error event when validation fails', async () => {
      wrapper = createWrapper()
      const error = { response: { status: 404, data: { message: '授权码不存在' } } }
      authService.validateAuthCode.mockRejectedValue(error)
      
      await wrapper.find('input').setValue('INVALIDCD')
      await wrapper.find('form').trigger('submit')
      
      await wrapper.vm.$nextTick()
      
      expect(wrapper.find('.error-message').text()).toBe('授权码不存在')
      expect(wrapper.emitted('error')).toBeTruthy()
    })

    it('should handle expired code error (410)', async () => {
      wrapper = createWrapper()
      const error = { response: { status: 410, data: { message: '授权码已过期' } } }
      authService.validateAuthCode.mockRejectedValue(error)
      
      await wrapper.find('input').setValue('EXPIREDCD')
      await wrapper.find('form').trigger('submit')
      
      await wrapper.vm.$nextTick()
      
      expect(wrapper.find('.error-message').text()).toBe('授权码已过期')
    })

    it('should handle already used code error (409)', async () => {
      wrapper = createWrapper()
      const error = { response: { status: 409, data: { message: '授权码已被使用' } } }
      authService.validateAuthCode.mockRejectedValue(error)
      
      await wrapper.find('input').setValue('USEDCODE12')
      await wrapper.find('form').trigger('submit')
      
      await wrapper.vm.$nextTick()
      
      expect(wrapper.find('.error-message').text()).toBe('授权码已被使用')
    })

    it('should handle network error gracefully', async () => {
      wrapper = createWrapper()
      authService.validateAuthCode.mockRejectedValue(new Error('网络错误'))
      
      await wrapper.find('input').setValue('NETERROR12')
      await wrapper.find('form').trigger('submit')
      
      await wrapper.vm.$nextTick()
      
      expect(wrapper.find('.error-message').text()).toBe('网络错误')
    })
  })

  describe('Loading State', () => {
    it('should disable input and button when loading', async () => {
      wrapper = createWrapper()
      authService.validateAuthCode.mockImplementation(() => new Promise(() => {}))
      
      await wrapper.find('input').setValue('LOADING12')
      await wrapper.find('form').trigger('submit')
      
      await wrapper.vm.$nextTick()
      
      expect(wrapper.find('input').attributes('disabled')).toBe('')
      expect(wrapper.find('button').attributes('disabled')).toBe('')
      expect(wrapper.find('button').text()).toBe('验证中...')
    })

    it('should reset loading state after request completes', async () => {
      wrapper = createWrapper()
      authService.validateAuthCode.mockResolvedValue({ data: { valid: true } })
      
      await wrapper.find('input').setValue('COMPLETE12')
      await wrapper.find('form').trigger('submit')
      
      await wrapper.vm.$nextTick()
      
      expect(wrapper.find('button').text()).toBe('解锁报告')
    })
  })

  describe('Props Validation', () => {
    it('should accept valid version values', () => {
      expect(() => createWrapper({ version: 'child' })).not.toThrow()
      expect(() => createWrapper({ version: 'teen' })).not.toThrow()
      expect(() => createWrapper({ version: 'parent' })).not.toThrow()
    })
  })
})
