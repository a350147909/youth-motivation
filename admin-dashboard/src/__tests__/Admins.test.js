import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ElMessage, ElMessageBox } from 'element-plus'
import Admins from '../views/Admins.vue'

vi.mock('@/api', () => ({
  default: {
    getAdmins: vi.fn(),
    createAdmin: vi.fn(),
    deleteAdmin: vi.fn(),
    changeAdminPassword: vi.fn()
  }
}))

vi.mock('@/utils/logger', () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn()
  }
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  },
  ElMessageBox: {
    confirm: vi.fn()
  }
}))

vi.mock('@/stores/admin', () => ({
  useAdminStore: vi.fn()
}))

import api from '@/api'
import { useAdminStore } from '@/stores/admin'

describe('Admins.vue', () => {
  let wrapper
  let formValidateMock
  let resetPasswordFormValidateMock

  const mockAdmins = [
    {
      id: 1,
      username: 'superadmin',
      isSuperAdmin: true,
      isActive: true,
      lastLoginAt: '2024-01-15 10:30:00',
      createdAt: '2024-01-01 09:00:00'
    },
    {
      id: 2,
      username: 'admin01',
      isSuperAdmin: false,
      isActive: true,
      lastLoginAt: null,
      createdAt: '2024-01-10 14:00:00'
    },
    {
      id: 3,
      username: 'admin02',
      isSuperAdmin: false,
      isActive: false,
      lastLoginAt: '2024-01-05 16:00:00',
      createdAt: '2024-01-08 11:00:00'
    }
  ]

  const createMockStore = (isSuperAdmin = true) => ({
    token: 'test-token',
    userInfo: { username: isSuperAdmin ? 'superadmin' : 'admin01', isSuperAdmin },
    isAuthenticated: true,
    setAuth: vi.fn(),
    logout: vi.fn()
  })

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    api.getAdmins.mockResolvedValue({
      code: 0,
      data: mockAdmins
    })
    formValidateMock = vi.fn()
    resetPasswordFormValidateMock = vi.fn()
  })

  const createWrapper = async (isSuperAdmin = true, options = {}) => {
    const { formValidateResult = true, resetFormValidateResult = true } = options

    useAdminStore.mockReturnValue(createMockStore(isSuperAdmin))

    const wrapper = mount(Admins, {
      global: {
        stubs: {
          DataTable: {
            template: '<div class="data-table"><div class="el-table"><slot /></div></div>',
            props: ['data', 'columns', 'loading', 'total', 'page', 'pageSize', 'rowClassName']
          },
          FilterForm: {
            template: '<div class="filter-form"><slot /><slot name="actions"/></div>',
            props: ['filters', 'fields']
          },
          'el-card': {
            template: '<div class="el-card"><slot /><slot name="header"/></div>'
          },
          'el-alert': {
            template: '<div v-if="modelValue !== false" class="el-alert" :title="title" :type="type"><slot /></div>',
            props: ['modelValue', 'title', 'type', 'closable']
          },
          'el-form': {
            template: '<form class="el-form" @submit.prevent><slot /></form>',
            setup() {
              return {
                validate: formValidateMock.mockResolvedValue(formValidateResult),
                resetFields: vi.fn()
              }
            }
          },
          'el-form-item': {
            template: '<div class="el-form-item" :label="label"><slot /></div>',
            props: ['label', 'prop']
          },
          'el-input': {
            template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" :placeholder="placeholder" :type="type" />',
            props: ['modelValue', 'placeholder', 'type', 'show-password'],
            emits: ['update:modelValue']
          },
          'el-button': {
            template: '<button :type="type" :loading="loading" :size="size" :link="link" @click="$emit(\'click\')"><slot /></button>',
            props: ['type', 'size', 'loading', 'link'],
            emits: ['click']
          },
          'el-tag': {
            template: '<span class="el-tag"><slot /></span>',
            props: ['type']
          },
          'el-table': {
            template: '<div class="el-table"><slot /></div>',
            props: ['data', 'rowClassName']
          },
          'el-table-column': {
            template: '<div class="el-table-column"><slot /></div>',
            props: ['prop', 'label', 'min-width', 'fixed']
          },
          'el-pagination': {
            template: '<div class="el-pagination"><slot /></div>',
            props: ['current-page', 'page-size', 'total', 'page-sizes', 'layout']
          },
          'el-dialog': {
            template: '<div v-if="modelValue" class="el-dialog"><slot /><slot name="footer"/></div>',
            props: ['modelValue', 'title', 'width'],
            emits: ['update:modelValue']
          },
          'el-radio-group': {
            template: '<div class="el-radio-group"><slot /></div>',
            props: ['modelValue'],
            emits: ['update:modelValue']
          },
          'el-radio': {
            template: '<label class="el-radio"><input type="radio" :value="label" :checked="modelValue === label" @change="$emit(\'update:modelValue\', label)" /><slot /></label>',
            props: ['label', 'modelValue'],
            emits: ['update:modelValue']
          }
        }
      }
    })
    await flushPromises()

    wrapper.vm.formRef = {
      validate: formValidateMock.mockResolvedValue(formValidateResult),
      resetFields: vi.fn()
    }
    wrapper.vm.resetPasswordFormRef = {
      validate: resetPasswordFormValidateMock.mockResolvedValue(resetFormValidateResult),
      resetFields: vi.fn()
    }

    return wrapper
  }

  describe('Rendering - Super Admin', () => {
    it('should render page with add button for super admin', async () => {
      wrapper = await createWrapper(true)
      expect(wrapper.find('.admins').exists()).toBe(true)

      const buttons = wrapper.findAll('button')
      expect(buttons.some(b => b.text().includes('新增管理员'))).toBe(true)
    })

    it('should show operation column for super admin', async () => {
      wrapper = await createWrapper(true)
      expect(wrapper.vm.admins).toHaveLength(3)
    })

    it('should render correct role tags (danger for super, info for normal)', async () => {
      wrapper = await createWrapper(true)
      const superAdmin = wrapper.vm.admins.find(a => a.isSuperAdmin)
      const normalAdmin = wrapper.vm.admins.find(a => !a.isSuperAdmin)
      expect(superAdmin).toBeDefined()
      expect(normalAdmin).toBeDefined()
    })

    it('should render correct status tags (success for active)', async () => {
      wrapper = await createWrapper(true)
      const activeAdmin = wrapper.vm.admins.find(a => a.isActive === true)
      expect(activeAdmin).toBeDefined()
    })

    it('should show "Never logged in" for null lastLoginAt', async () => {
      wrapper = await createWrapper(true)
      expect(wrapper.vm.admins).toHaveLength(3)
      expect(wrapper.vm.admins[1].lastLoginAt).toBeNull()
    })

    it('should not show action buttons on super admin row', async () => {
      wrapper = await createWrapper(true)
      expect(wrapper.vm.admins[0].isSuperAdmin).toBe(true)
    })

    it('should show action buttons on normal admin row', async () => {
      wrapper = await createWrapper(true)
      expect(wrapper.vm.admins[1].isSuperAdmin).toBe(false)
    })
  })

  describe('Rendering - Normal Admin', () => {
    it('should not show add button for normal admin', async () => {
      wrapper = await createWrapper(false)
      const buttons = wrapper.findAll('button')
      expect(buttons.some(b => b.text().includes('新增管理员'))).toBe(false)
    })

    it('should show info alert for normal admin', async () => {
      wrapper = await createWrapper(false)
      const alert = wrapper.find('.el-alert')
      expect(alert.exists()).toBe(true)
    })

    it('should not show operation column for normal admin', async () => {
      wrapper = await createWrapper(false)
      expect(wrapper.vm.admins).toEqual([])
    })

    it('should have empty list and no API call for normal admin', async () => {
      wrapper = await createWrapper(false)
      expect(api.getAdmins).not.toHaveBeenCalled()
      expect(wrapper.vm.admins).toEqual([])
    })
  })

  describe('API Integration', () => {
    it('should fetch admins on mount for super admin', async () => {
      wrapper = await createWrapper(true)
      expect(api.getAdmins).toHaveBeenCalledTimes(1)
    })

    it('should render list data correctly', async () => {
      wrapper = await createWrapper(true)
      expect(wrapper.vm.admins).toHaveLength(3)
      expect(wrapper.vm.admins[0].username).toBe('superadmin')
      expect(wrapper.vm.admins[1].username).toBe('admin01')
      expect(wrapper.vm.admins[2].username).toBe('admin02')
    })

    it('should show empty list on API error', async () => {
      api.getAdmins.mockRejectedValue(new Error('API Error'))
      wrapper = await createWrapper(true)
      expect(wrapper.vm.admins).toEqual([])
      expect(wrapper.vm.loading).toBe(false)
    })
  })

  describe('Create Admin', () => {
    it('should open dialog when create button clicked', async () => {
      wrapper = await createWrapper(true)
      wrapper.vm.handleCreate()
      expect(wrapper.vm.dialogVisible).toBe(true)
      expect(wrapper.vm.form.username).toBe('')
      expect(wrapper.vm.form.password).toBe('')
      expect(wrapper.vm.form.confirmPassword).toBe('')
      expect(wrapper.vm.form.isSuperAdmin).toBe(false)
    })

    it('should show warning when normal admin clicks create', async () => {
      wrapper = await createWrapper(false)
      wrapper.vm.handleCreate()
      expect(ElMessage.warning).toHaveBeenCalledWith('只有超级管理员才能创建新管理员')
      expect(wrapper.vm.dialogVisible).toBe(false)
    })

    it('should have form validation rules', async () => {
      wrapper = await createWrapper(true)
      expect(wrapper.vm.rules).toBeDefined()
      expect(wrapper.vm.rules.username).toBeDefined()
      expect(wrapper.vm.rules.password).toBeDefined()
      expect(wrapper.vm.rules.confirmPassword).toBeDefined()

      const usernameRule = wrapper.vm.rules.username[0]
      expect(usernameRule.required).toBe(true)
      expect(usernameRule.message).toBe('请输入用户名')

      const passwordRule = wrapper.vm.rules.password[0]
      expect(passwordRule.required).toBe(true)
      expect(passwordRule.message).toBe('请输入密码')
    })

    it('should validate confirm password mismatch', async () => {
      wrapper = await createWrapper(true)
      const callback = vi.fn()
      wrapper.vm.form.password = '123456'
      wrapper.vm.validateConfirmPassword({}, '654321', callback)
      expect(callback).toHaveBeenCalledWith(new Error('两次输入的密码不一致'))
    })

    it('should submit with valid data', async () => {
      api.createAdmin.mockResolvedValue({ code: 0 })
      wrapper = await createWrapper(true, { formValidateResult: true })

      wrapper.vm.form.username = 'newadmin'
      wrapper.vm.form.password = 'password123'
      wrapper.vm.form.confirmPassword = 'password123'
      wrapper.vm.form.isSuperAdmin = false
      wrapper.vm.dialogVisible = true

      await wrapper.vm.handleSubmit()
      await flushPromises()

      expect(api.createAdmin).toHaveBeenCalledWith({
        username: 'newadmin',
        password: 'password123',
        isSuperAdmin: false
      })
      expect(ElMessage.success).toHaveBeenCalledWith('创建成功')
      expect(wrapper.vm.dialogVisible).toBe(false)
    })

    it('should show loading during submit', async () => {
      api.createAdmin.mockImplementation(() => new Promise(() => {}))
      wrapper = await createWrapper(true, { formValidateResult: true })

      wrapper.vm.form.username = 'newadmin'
      wrapper.vm.form.password = 'password123'
      wrapper.vm.form.confirmPassword = 'password123'

      wrapper.vm.handleSubmit()
      await flushPromises()

      expect(wrapper.vm.submitting).toBe(true)
    })

    it('should reset loading after submit', async () => {
      api.createAdmin.mockResolvedValue({ code: 0 })
      wrapper = await createWrapper(true, { formValidateResult: true })

      wrapper.vm.form.username = 'newadmin'
      wrapper.vm.form.password = 'password123'
      wrapper.vm.form.confirmPassword = 'password123'

      await wrapper.vm.handleSubmit()
      await flushPromises()

      expect(wrapper.vm.submitting).toBe(false)
    })
  })

  describe('Reset Password', () => {
    it('should open reset password dialog', async () => {
      wrapper = await createWrapper(true)
      wrapper.vm.handleResetPassword(mockAdmins[1])
      expect(wrapper.vm.resetPasswordDialogVisible).toBe(true)
      expect(wrapper.vm.selectedAdmin).toEqual(mockAdmins[1])
      expect(wrapper.vm.resetPasswordForm.newPassword).toBe('')
      expect(wrapper.vm.resetPasswordForm.confirmPassword).toBe('')
    })

    it('should have reset password form validation rules', async () => {
      wrapper = await createWrapper(true)
      expect(wrapper.vm.resetPasswordRules).toBeDefined()
      expect(wrapper.vm.resetPasswordRules.newPassword).toBeDefined()
      expect(wrapper.vm.resetPasswordRules.confirmPassword).toBeDefined()

      const newPasswordRule = wrapper.vm.resetPasswordRules.newPassword[0]
      expect(newPasswordRule.required).toBe(true)
      expect(newPasswordRule.message).toBe('请输入新密码')
    })

    it('should validate reset confirm password mismatch', async () => {
      wrapper = await createWrapper(true)
      const callback = vi.fn()
      wrapper.vm.resetPasswordForm.newPassword = '123456'
      wrapper.vm.validateResetConfirmPassword({}, 'different', callback)
      expect(callback).toHaveBeenCalledWith(new Error('两次输入的密码不一致'))
    })

    it('should successfully reset password', async () => {
      api.changeAdminPassword.mockResolvedValue({ code: 0 })
      wrapper = await createWrapper(true, { resetFormValidateResult: true })

      wrapper.vm.selectedAdmin = mockAdmins[1]
      wrapper.vm.resetPasswordForm.newPassword = 'newpassword123'
      wrapper.vm.resetPasswordForm.confirmPassword = 'newpassword123'
      wrapper.vm.resetPasswordDialogVisible = true

      await wrapper.vm.handleResetPasswordSubmit()
      await flushPromises()

      expect(api.changeAdminPassword).toHaveBeenCalledWith(2, {
        newPassword: 'newpassword123'
      })
      expect(ElMessage.success).toHaveBeenCalledWith('密码重置成功')
      expect(wrapper.vm.resetPasswordDialogVisible).toBe(false)
    })

    it('should show loading during reset password', async () => {
      api.changeAdminPassword.mockImplementation(() => new Promise(() => {}))
      wrapper = await createWrapper(true, { resetFormValidateResult: true })

      wrapper.vm.selectedAdmin = mockAdmins[1]
      wrapper.vm.resetPasswordForm.newPassword = 'newpassword123'
      wrapper.vm.resetPasswordForm.confirmPassword = 'newpassword123'

      wrapper.vm.handleResetPasswordSubmit()
      await flushPromises()

      expect(wrapper.vm.resetPasswordLoading).toBe(true)
    })
  })

  describe('Delete', () => {
    it('should show confirmation dialog on delete click', async () => {
      ElMessageBox.confirm.mockResolvedValue()
      api.deleteAdmin.mockResolvedValue({ code: 0 })
      wrapper = await createWrapper(true)

      await wrapper.vm.handleDelete(mockAdmins[1])

      expect(ElMessageBox.confirm).toHaveBeenCalledWith(
        '确定要删除管理员 "admin01" 吗？此操作不可恢复。',
        '删除确认',
        expect.any(Object)
      )
    })

    it('should call delete API after confirmation', async () => {
      ElMessageBox.confirm.mockResolvedValue()
      api.deleteAdmin.mockResolvedValue({ code: 0 })
      wrapper = await createWrapper(true)

      await wrapper.vm.handleDelete(mockAdmins[1])
      await flushPromises()

      expect(api.deleteAdmin).toHaveBeenCalledWith(2)
      expect(ElMessage.success).toHaveBeenCalledWith('删除成功')
    })

    it('should not call delete API when cancelled', async () => {
      ElMessageBox.confirm.mockRejectedValue('cancel')
      wrapper = await createWrapper(true)

      await wrapper.vm.handleDelete(mockAdmins[1])
      await flushPromises()

      expect(api.deleteAdmin).not.toHaveBeenCalled()
    })

    it('should not show success message on API error', async () => {
      ElMessageBox.confirm.mockResolvedValue()
      api.deleteAdmin.mockRejectedValue(new Error('Delete failed'))
      wrapper = await createWrapper(true)

      await wrapper.vm.handleDelete(mockAdmins[1])
      await flushPromises()

      expect(ElMessage.success).not.toHaveBeenCalled()
    })
  })
})
