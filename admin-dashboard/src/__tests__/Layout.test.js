import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ElMessage } from 'element-plus'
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
          },
          'UserMenu': {
            template: '<div class="user-menu"><button @click="$emit(\'change-password\')">Change Password</button><button @click="$emit(\'logout\')">Logout</button></div>',
            emits: ['change-password', 'logout']
          },
          'ChangePasswordDialog': {
            template: '<div v-if="visible" class="change-password-dialog"><button @click="$emit(\'update:visible\', false)">Close</button><button @click="$emit(\'success\')">Success</button></div>',
            props: ['visible'],
            emits: ['update:visible', 'success']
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

    it('should render UserMenu component', () => {
      wrapper = createWrapper()

      expect(wrapper.find('.user-menu').exists()).toBe(true)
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

  describe('Component Integration', () => {
    it('should render ChangePasswordDialog component', async () => {
      wrapper = createWrapper()
      wrapper.vm.passwordDialogVisible = true
      await flushPromises()

      expect(wrapper.find('.change-password-dialog').exists()).toBe(true)
    })

    it('should open password dialog when UserMenu emits change-password', async () => {
      wrapper = createWrapper()

      const userMenu = wrapper.find('.user-menu')
      await userMenu.find('button').trigger('click')

      expect(wrapper.vm.passwordDialogVisible).toBe(true)
    })

    it('should close password dialog when ChangePasswordDialog emits update:visible', async () => {
      wrapper = createWrapper()
      wrapper.vm.passwordDialogVisible = true
      await flushPromises()

      const dialog = wrapper.find('.change-password-dialog')
      await dialog.findAll('button')[0].trigger('click')

      expect(wrapper.vm.passwordDialogVisible).toBe(false)
    })

    it('should show success message and close dialog on ChangePasswordDialog success', async () => {
      wrapper = createWrapper()
      wrapper.vm.passwordDialogVisible = true
      await flushPromises()

      const dialog = wrapper.find('.change-password-dialog')
      await dialog.findAll('button')[1].trigger('click')
      await flushPromises()

      expect(ElMessage.success).toHaveBeenCalledWith('密码修改成功')
      expect(wrapper.vm.passwordDialogVisible).toBe(false)
    })

    it('should pass visible prop to ChangePasswordDialog', async () => {
      wrapper = createWrapper()
      wrapper.vm.passwordDialogVisible = true
      await flushPromises()

      const dialog = wrapper.find('.change-password-dialog')
      expect(dialog.exists()).toBe(true)
    })
  })
})
