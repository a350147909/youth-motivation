import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ElMessage, ElMessageBox } from 'element-plus'
import Layout from '../views/Layout.vue'

vi.mock('@/api', () => ({
  default: {
    logout: vi.fn(),
    changeOwnPassword: vi.fn()
  }
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: vi.fn(),
    error: vi.fn()
  },
  ElMessageBox: {
    confirm: vi.fn()
  }
}))

vi.mock('vue-router', () => ({
  useRoute: vi.fn(),
  useRouter: vi.fn()
}))

vi.mock('@/stores/admin', () => ({
  useAdminStore: vi.fn()
}))

import { useRoute, useRouter } from 'vue-router'
import { useAdminStore } from '@/stores/admin'
import api from '@/api'

describe('Layout.vue', () => {
  let wrapper
  const mockPush = vi.fn()
  let mockStoreLogout = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mockStoreLogout = vi.fn()
  })

  const createWrapper = (options = {}) => {
    const {
      routeName = 'Dashboard',
      isSuperAdmin = false,
      username = 'admin',
      validateResult = true
    } = options

    useRoute.mockReturnValue({
      name: routeName
    })

    useRouter.mockReturnValue({
      push: mockPush
    })

    useAdminStore.mockReturnValue({
      userInfo: {
        username,
        isSuperAdmin
      },
      logout: mockStoreLogout
    })

    return mount(Layout, {
      global: {
        stubs: {
          'router-link': {
            template: '<a :class="$attrs.class" :to="$attrs.to"><slot /></a>',
            props: ['to'],
            inheritAttrs: true
          },
          'router-view': {
            template: '<div class="router-view">Router View Content</div>'
          },
          'el-dropdown': {
            template: '<div class="el-dropdown"><slot /><slot name="dropdown" /></div>'
          },
          'el-dropdown-menu': {
            template: '<div class="el-dropdown-menu"><slot /></div>'
          },
          'el-dropdown-item': {
            template: '<div class="el-dropdown-item" @click="$parent.$emit(\'command\', command)"><slot /></div>',
            props: ['command']
          },
          'el-dialog': {
            template: '<div v-if="modelValue" class="el-dialog"><slot /><slot name="footer"/></div>',
            props: ['modelValue', 'title', 'width'],
            emits: ['update:modelValue']
          },
          'el-form': {
            template: '<form class="el-form"><slot /></form>',
            setup(props, { expose }) {
              const validate = () => Promise.resolve(validateResult)
              expose({ validate })
              return { validate }
            }
          },
          'el-form-item': {
            template: '<div class="el-form-item" :label="label"><slot /></div>',
            props: ['label', 'prop']
          },
          'el-input': {
            template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" :type="type" :placeholder="placeholder" />',
            props: ['modelValue', 'type', 'placeholder', 'show-password'],
            emits: ['update:modelValue']
          },
          'el-button': {
            template: '<button :type="type" :loading="loading" @click="$emit(\'click\')"><slot /></button>',
            props: ['type', 'loading'],
            emits: ['click']
          }
        }
      }
    })
  }

  describe('Rendering', () => {
    it('should render layout container', () => {
      wrapper = createWrapper()

      expect(wrapper.find('.layout-container').exists()).toBe(true)
      expect(wrapper.find('.sidebar').exists()).toBe(true)
      expect(wrapper.find('.main-container').exists()).toBe(true)
    })

    it('should render all nav links', () => {
      wrapper = createWrapper()

      const navLinks = wrapper.findAll('.nav-item')
      expect(navLinks.length).toBeGreaterThanOrEqual(4)

      const navTexts = navLinks.map(link => link.find('.nav-text').text())
      expect(navTexts).toContain('仪表盘')
      expect(navTexts).toContain('授权码')
      expect(navTexts).toContain('用户')
      expect(navTexts).toContain('评测')
    })

    it('should display admin username', () => {
      wrapper = createWrapper({ username: 'testadmin' })

      expect(wrapper.find('.admin-name').text()).toContain('testadmin')
    })

    it('should show admin nav link when super admin', () => {
      wrapper = createWrapper({ isSuperAdmin: true })

      const navLinks = wrapper.findAll('.nav-item')
      const navTexts = navLinks.map(link => link.find('.nav-text').text())
      expect(navTexts).toContain('管理员')
    })

    it('should hide admin nav link when normal admin', () => {
      wrapper = createWrapper({ isSuperAdmin: false })

      const navLinks = wrapper.findAll('.nav-item')
      const navTexts = navLinks.map(link => link.find('.nav-text').text())
      expect(navTexts).not.toContain('管理员')
    })

    it('should show correct page title for each route name', () => {
      const testCases = [
        { routeName: 'Dashboard', expectedTitle: '仪表盘' },
        { routeName: 'AuthCodes', expectedTitle: '授权码管理' },
        { routeName: 'Users', expectedTitle: '用户管理' },
        { routeName: 'Assessments', expectedTitle: '评测管理' },
        { routeName: 'Admins', expectedTitle: '管理员管理' }
      ]

      testCases.forEach(({ routeName, expectedTitle }) => {
        wrapper = createWrapper({ routeName })
        expect(wrapper.find('.page-title').text()).toBe(expectedTitle)
      })
    })

    it('should show empty title for unknown route', () => {
      wrapper = createWrapper({ routeName: 'UnknownRoute' })

      expect(wrapper.find('.page-title').text()).toBe('')
    })
  })

  describe('Dropdown Menu', () => {
    it('should open password dialog and clear form when change password clicked', async () => {
      wrapper = createWrapper()

      wrapper.vm.passwordForm.oldPassword = 'oldpass'
      wrapper.vm.passwordForm.newPassword = 'newpass'
      wrapper.vm.passwordForm.confirmPassword = 'confirmpass'

      wrapper.vm.handleCommand('changePassword')

      expect(wrapper.vm.passwordDialogVisible).toBe(true)
      expect(wrapper.vm.passwordForm.oldPassword).toBe('')
      expect(wrapper.vm.passwordForm.newPassword).toBe('')
      expect(wrapper.vm.passwordForm.confirmPassword).toBe('')
    })

    it('should call API, store logout, and router push on logout', async () => {
      ElMessageBox.confirm.mockResolvedValue()
      api.logout.mockResolvedValue({})

      wrapper = createWrapper()
      await wrapper.vm.handleLogout()
      await flushPromises()

      expect(api.logout).toHaveBeenCalledTimes(1)
      expect(mockStoreLogout).toHaveBeenCalledTimes(1)
      expect(mockPush).toHaveBeenCalledWith('/login')
    })

    it('should not logout when user cancels confirmation', async () => {
      ElMessageBox.confirm.mockRejectedValue(new Error('cancel'))
      api.logout.mockClear()

      wrapper = createWrapper()

      await expect(wrapper.vm.handleLogout()).rejects.toThrow('cancel')

      expect(api.logout).not.toHaveBeenCalled()
      expect(mockStoreLogout).not.toHaveBeenCalled()
      expect(mockPush).not.toHaveBeenCalled()
    })

    it('should continue logout even when API error occurs', async () => {
      ElMessageBox.confirm.mockResolvedValue()
      api.logout.mockRejectedValue(new Error('API error'))

      wrapper = createWrapper()
      await wrapper.vm.handleLogout()
      await flushPromises()

      expect(mockStoreLogout).toHaveBeenCalledTimes(1)
      expect(mockPush).toHaveBeenCalledWith('/login')
    })
  })

  describe('Password Dialog', () => {
    it('should render password form with 3 fields', async () => {
      wrapper = createWrapper()
      wrapper.vm.passwordDialogVisible = true
      await wrapper.vm.$nextTick()

      const formItems = wrapper.findAll('.el-form-item')
      expect(formItems.length).toBe(3)

      const labels = formItems.map(item => item.attributes('label'))
      expect(labels).toContain('原密码')
      expect(labels).toContain('新密码')
      expect(labels).toContain('确认密码')
    })

    it('should have password validation rules defined', () => {
      wrapper = createWrapper()

      expect(wrapper.vm.passwordRules).toBeDefined()
      expect(wrapper.vm.passwordRules.oldPassword).toBeDefined()
      expect(wrapper.vm.passwordRules.newPassword).toBeDefined()
      expect(wrapper.vm.passwordRules.confirmPassword).toBeDefined()
    })

    it('should validate confirm password mismatch', () => {
      wrapper = createWrapper()

      wrapper.vm.passwordForm.newPassword = '123456'
      const callback = vi.fn()

      wrapper.vm.validateConfirmPassword(null, '654321', callback)

      expect(callback).toHaveBeenCalledWith(new Error('两次输入的密码不一致'))
    })

    it('should validate confirm password match', () => {
      wrapper = createWrapper()

      wrapper.vm.passwordForm.newPassword = '123456'
      const callback = vi.fn()

      wrapper.vm.validateConfirmPassword(null, '123456', callback)

      expect(callback).toHaveBeenCalledWith()
    })

    it('should not call API when form validation fails', async () => {
      wrapper = createWrapper({ validateResult: false })
      wrapper.vm.passwordDialogVisible = true

      await wrapper.vm.handleChangePassword()

      expect(api.changeOwnPassword).not.toHaveBeenCalled()
    })

    it('should show success message and close dialog on successful password change', async () => {
      api.changeOwnPassword.mockResolvedValue({ code: 0 })
      wrapper = createWrapper({ validateResult: true })
      wrapper.vm.passwordDialogVisible = true
      await flushPromises()
      wrapper.vm.passwordForm.oldPassword = 'oldpass'
      wrapper.vm.passwordForm.newPassword = 'newpass'
      wrapper.vm.passwordForm.confirmPassword = 'newpass'

      await wrapper.vm.handleChangePassword()
      await flushPromises()

      expect(api.changeOwnPassword).toHaveBeenCalledWith({
        oldPassword: 'oldpass',
        newPassword: 'newpass'
      })
      expect(ElMessage.success).toHaveBeenCalledWith('密码修改成功')
      expect(wrapper.vm.passwordDialogVisible).toBe(false)
    })

    it('should show loading during password change', async () => {
      let resolveChangePassword
      api.changeOwnPassword.mockImplementation(() => new Promise(resolve => { resolveChangePassword = resolve }))
      wrapper = createWrapper({ validateResult: true })
      wrapper.vm.passwordDialogVisible = true
      await flushPromises()

      const changePromise = wrapper.vm.handleChangePassword()
      // Allow async function to reach the loading state
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.vm.passwordLoading).toBe(true)

      resolveChangePassword({ code: 0 })
      await changePromise
    })

    it('should reset loading after successful password change', async () => {
      api.changeOwnPassword.mockResolvedValue({ code: 0 })
      wrapper = createWrapper({ validateResult: true })
      wrapper.vm.passwordDialogVisible = true

      await wrapper.vm.handleChangePassword()
      await flushPromises()

      expect(wrapper.vm.passwordLoading).toBe(false)
    })

    it('should reset loading after password change error', async () => {
      api.changeOwnPassword.mockRejectedValue(new Error('API error'))
      wrapper = createWrapper({ validateResult: true })
      wrapper.vm.passwordDialogVisible = true

      await wrapper.vm.handleChangePassword()
      await flushPromises()

      expect(wrapper.vm.passwordLoading).toBe(false)
    })
  })
})
