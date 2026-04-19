import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ElMessageBox } from 'element-plus'
import UserMenu from '../components/UserMenu.vue'

vi.mock('@/api', () => ({
  default: {
    logout: vi.fn()
  }
}))

vi.mock('element-plus', () => ({
  ElMessageBox: {
    confirm: vi.fn()
  }
}))

vi.mock('vue-router', () => ({
  useRouter: vi.fn()
}))

vi.mock('@/stores/admin', () => ({
  useAdminStore: vi.fn()
}))

import { useRouter } from 'vue-router'
import { useAdminStore } from '@/stores/admin'
import api from '@/api'

describe('UserMenu.vue', () => {
  let wrapper
  const mockPush = vi.fn()
  let mockStoreLogout = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mockStoreLogout = vi.fn()
  })

  const createWrapper = (options = {}) => {
    const { username = 'admin', isSuperAdmin = false } = options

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

    return mount(UserMenu, {
      global: {
        stubs: {
          'el-dropdown': {
            template: '<div class="el-dropdown" @command="$emit(\'command\', $event)"><slot /><slot name="dropdown" /></div>'
          },
          'el-dropdown-menu': {
            template: '<div class="el-dropdown-menu"><slot /></div>'
          },
          'el-dropdown-item': {
            template: '<div class="el-dropdown-item" @click="$parent.$emit(\'command\', command)"><slot /></div>',
            props: ['command']
          }
        }
      }
    })
  }

  describe('Rendering', () => {
    it('should display admin username', () => {
      wrapper = createWrapper({ username: 'testadmin' })

      expect(wrapper.find('.admin-name').text()).toContain('testadmin')
    })

    it('should display default text when username is not available', () => {
      wrapper = createWrapper({ username: null })

      expect(wrapper.find('.admin-name').text()).toContain('管理员')
    })
  })

  describe('Dropdown Commands', () => {
    it('should emit change-password event when change password clicked', () => {
      wrapper = createWrapper()

      wrapper.vm.handleCommand('changePassword')

      expect(wrapper.emitted('change-password')).toBeTruthy()
    })
  })

  describe('Logout', () => {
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
})
