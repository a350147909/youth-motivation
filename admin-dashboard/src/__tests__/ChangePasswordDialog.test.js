import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ElMessage } from 'element-plus'
import ChangePasswordDialog from '../components/ChangePasswordDialog.vue'

vi.mock('@/api', () => ({
  default: {
    changeOwnPassword: vi.fn()
  }
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: vi.fn(),
    error: vi.fn()
  }
}))

import api from '@/api'

describe('ChangePasswordDialog.vue', () => {
  let wrapper

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  const createWrapper = (options = {}) => {
    const { visible = false, validateResult = true } = options

    return mount(ChangePasswordDialog, {
      props: { visible },
      global: {
        stubs: {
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
    it('should render password form with 3 fields', async () => {
      wrapper = createWrapper({ visible: true })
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

      expect(wrapper.vm.rules).toBeDefined()
      expect(wrapper.vm.rules.oldPassword).toBeDefined()
      expect(wrapper.vm.rules.newPassword).toBeDefined()
      expect(wrapper.vm.rules.confirmPassword).toBeDefined()
    })
  })

  describe('Validation', () => {
    it('should validate confirm password mismatch', () => {
      wrapper = createWrapper()

      wrapper.vm.form.newPassword = '123456'
      const callback = vi.fn()

      wrapper.vm.validateConfirmPassword(null, '654321', callback)

      expect(callback).toHaveBeenCalledWith(new Error('两次输入的密码不一致'))
    })

    it('should validate confirm password match', () => {
      wrapper = createWrapper()

      wrapper.vm.form.newPassword = '123456'
      const callback = vi.fn()

      wrapper.vm.validateConfirmPassword(null, '123456', callback)

      expect(callback).toHaveBeenCalledWith()
    })
  })

  describe('Form Submission', () => {
    it('should clear form when dialog becomes visible', async () => {
      wrapper = createWrapper()

      wrapper.vm.form.oldPassword = 'old'
      wrapper.vm.form.newPassword = 'new'
      wrapper.vm.form.confirmPassword = 'confirm'

      await wrapper.setProps({ visible: true })
      await flushPromises()

      expect(wrapper.vm.form.oldPassword).toBe('')
      expect(wrapper.vm.form.newPassword).toBe('')
      expect(wrapper.vm.form.confirmPassword).toBe('')
    })

    it('should not call API when form validation fails', async () => {
      wrapper = createWrapper({ visible: true, validateResult: false })
      await flushPromises()

      await wrapper.vm.handleSubmit()

      expect(api.changeOwnPassword).not.toHaveBeenCalled()
    })

    it('should show success message and close dialog on successful password change', async () => {
      api.changeOwnPassword.mockResolvedValue({ code: 0 })
      wrapper = createWrapper({ visible: true, validateResult: true })
      await flushPromises()

      wrapper.vm.form.oldPassword = 'oldpass'
      wrapper.vm.form.newPassword = 'newpass'
      wrapper.vm.form.confirmPassword = 'newpass'

      await wrapper.vm.handleSubmit()
      await flushPromises()

      expect(api.changeOwnPassword).toHaveBeenCalledWith({
        oldPassword: 'oldpass',
        newPassword: 'newpass'
      })
      expect(ElMessage.success).toHaveBeenCalledWith('密码修改成功')
      expect(wrapper.emitted('update:visible')).toBeTruthy()
      expect(wrapper.emitted('update:visible')[0]).toEqual([false])
      expect(wrapper.emitted('success')).toBeTruthy()
    })

    it('should show loading during password change', async () => {
      let resolveChangePassword
      api.changeOwnPassword.mockImplementation(() => new Promise(resolve => { resolveChangePassword = resolve }))
      wrapper = createWrapper({ visible: true, validateResult: true })
      await flushPromises()

      const submitPromise = wrapper.vm.handleSubmit()
      await new Promise(resolve => setTimeout(resolve, 0))

      expect(wrapper.vm.loading).toBe(true)

      resolveChangePassword({ code: 0 })
      await submitPromise
    })

    it('should reset loading after successful password change', async () => {
      api.changeOwnPassword.mockResolvedValue({ code: 0 })
      wrapper = createWrapper({ visible: true, validateResult: true })
      await flushPromises()

      await wrapper.vm.handleSubmit()
      await flushPromises()

      expect(wrapper.vm.loading).toBe(false)
    })

    it('should reset loading after password change error', async () => {
      api.changeOwnPassword.mockRejectedValue(new Error('API error'))
      wrapper = createWrapper({ visible: true, validateResult: true })
      await flushPromises()

      await wrapper.vm.handleSubmit()
      await flushPromises()

      expect(wrapper.vm.loading).toBe(false)
    })

    it('should emit update:visible false when cancelled', () => {
      wrapper = createWrapper()

      wrapper.vm.handleCancel()

      expect(wrapper.emitted('update:visible')).toBeTruthy()
      expect(wrapper.emitted('update:visible')[0]).toEqual([false])
    })
  })
})
