import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import { ElMessage } from 'element-plus'
import Login from '../views/Login.vue'

vi.mock('@/api', () => ({
  default: {
    login: vi.fn()
  }
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: vi.fn(),
    error: vi.fn()
  }
}))

import api from '@/api'

describe('Login.vue', () => {
  let wrapper
  let router
  const mockPush = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    localStorage.clear()
    
    router = createRouter({
      history: createWebHistory(),
      routes: [{ path: '/', component: { template: '<div>Home</div>' } }]
    })
    router.push = mockPush
  })

  const createWrapper = (options = {}) => {
    const { formValidateResult = true } = options
    return mount(Login, {
      global: {
        plugins: [router],
        stubs: {
          'el-form': {
            template: '<form @submit.prevent><slot /></form>',
            methods: {
              validate: vi.fn((callback) => callback(formValidateResult))
            }
          },
          'el-form-item': {
            template: '<div class="el-form-item"><slot /></div>'
          },
          'el-input': {
            template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" @keyup.enter="$emit(\'keyup\', $event)" :placeholder="placeholder" :type="type" />',
            props: ['modelValue', 'placeholder', 'type', 'prefix-icon', 'size'],
            emits: ['update:modelValue', 'keyup']
          },
          'el-button': {
            template: '<button :disabled="loading" @click="$emit(\'click\')"><slot /></button>',
            props: ['type', 'size', 'loading'],
            emits: ['click']
          }
        }
      }
    })
  }

  describe('Rendering', () => {
    it('should render the login page with correct structure', () => {
      wrapper = createWrapper()
      
      expect(wrapper.find('.login-container').exists()).toBe(true)
      expect(wrapper.find('.login-box').exists()).toBe(true)
      expect(wrapper.find('.login-title').text()).toBe('少年动力觉醒')
      expect(wrapper.find('.login-subtitle').text()).toBe('管理后台')
      expect(wrapper.find('.login-form').exists()).toBe(true)
    })

    it('should render username and password inputs', () => {
      wrapper = createWrapper()
      const inputs = wrapper.findAll('input')
      
      expect(inputs).toHaveLength(2)
      expect(inputs[0].attributes('placeholder')).toBe('用户名')
      expect(inputs[1].attributes('placeholder')).toBe('密码')
    })

    it('should render login button', () => {
      wrapper = createWrapper()
      const button = wrapper.find('button')
      
      expect(button.exists()).toBe(true)
      expect(button.text()).toBe('登录')
    })
  })

  describe('Form Validation', () => {
    it('should have validation rules defined', () => {
      wrapper = createWrapper()
      
      expect(wrapper.vm.rules).toBeDefined()
      expect(wrapper.vm.rules.username).toBeDefined()
      expect(wrapper.vm.rules.password).toBeDefined()
    })

    it('should require username field', () => {
      wrapper = createWrapper()
      const usernameRule = wrapper.vm.rules.username[0]
      
      expect(usernameRule.required).toBe(true)
      expect(usernameRule.message).toBe('请输入用户名')
    })

    it('should require password field', () => {
      wrapper = createWrapper()
      const passwordRule = wrapper.vm.rules.password[0]
      
      expect(passwordRule.required).toBe(true)
      expect(passwordRule.message).toBe('请输入密码')
    })

    it('should validate empty fields before submit', async () => {
      wrapper = createWrapper({ formValidateResult: false })
      wrapper.vm.form.username = ''
      wrapper.vm.form.password = ''
      
      await wrapper.find('button').trigger('click')
      
      expect(api.login).not.toHaveBeenCalled()
    })
  })

  describe('API Integration', () => {
    it('should call login API with correct parameters on submit', async () => {
      wrapper = createWrapper()
      api.login.mockResolvedValue({ token: 'test-token', user: { id: 1, username: 'admin' } })
      
      await wrapper.findAll('input')[0].setValue('admin')
      await wrapper.findAll('input')[1].setValue('admin123')
      await wrapper.find('button').trigger('click')
      
      expect(api.login).toHaveBeenCalledTimes(1)
      expect(api.login).toHaveBeenCalledWith('admin', 'admin123')
    })

    it('should set auth data and redirect on successful login', async () => {
      wrapper = createWrapper()
      const mockResponse = { token: 'test-token', user: { id: 1, username: 'admin' } }
      api.login.mockResolvedValue(mockResponse)
      
      await wrapper.findAll('input')[0].setValue('admin')
      await wrapper.findAll('input')[1].setValue('admin123')
      await wrapper.find('button').trigger('click')
      await flushPromises()
      
      expect(ElMessage.success).toHaveBeenCalledWith('登录成功')
      expect(mockPush).toHaveBeenCalledWith('/')
    })

    it('should store token in localStorage on successful login', async () => {
      wrapper = createWrapper()
      const mockResponse = { token: 'test-token', user: { id: 1, username: 'admin' } }
      api.login.mockResolvedValue(mockResponse)
      
      await wrapper.findAll('input')[0].setValue('admin')
      await wrapper.findAll('input')[1].setValue('admin123')
      await wrapper.find('button').trigger('click')
      await flushPromises()
      
      expect(localStorage.getItem('admin_token')).toBe('test-token')
      expect(localStorage.getItem('admin_user')).toBe(JSON.stringify({ id: 1, username: 'admin' }))
    })

    it('should handle login failure gracefully', async () => {
      wrapper = createWrapper()
      const error = new Error('Invalid credentials')
      api.login.mockRejectedValue(error)
      
      await wrapper.findAll('input')[0].setValue('admin')
      await wrapper.findAll('input')[1].setValue('wrongpassword')
      await wrapper.find('button').trigger('click')
      await flushPromises()
      
      expect(mockPush).not.toHaveBeenCalled()
    })
  })

  describe('Loading State', () => {
    it('should show loading state while logging in', async () => {
      wrapper = createWrapper()
      api.login.mockImplementation(() => new Promise(() => {}))
      
      expect(wrapper.vm.loading).toBe(false)
      
      await wrapper.findAll('input')[0].setValue('admin')
      await wrapper.findAll('input')[1].setValue('admin123')
      await wrapper.find('button').trigger('click')
      
      expect(wrapper.vm.loading).toBe(true)
    })

    it('should reset loading state after request completes', async () => {
      wrapper = createWrapper()
      api.login.mockResolvedValue({ token: 'test-token', user: {} })
      
      await wrapper.findAll('input')[0].setValue('admin')
      await wrapper.findAll('input')[1].setValue('admin123')
      await wrapper.find('button').trigger('click')
      await flushPromises()
      
      expect(wrapper.vm.loading).toBe(false)
    })
  })
})