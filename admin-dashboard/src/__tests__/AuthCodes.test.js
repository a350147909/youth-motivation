import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ElMessage, ElMessageBox } from 'element-plus'
import AuthCodes from '../views/AuthCodes.vue'

vi.mock('@/api', () => ({
  default: {
    getAuthCodes: vi.fn(),
    createAuthCode: vi.fn(),
    deleteAuthCode: vi.fn()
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
    error: vi.fn()
  },
  ElMessageBox: {
    confirm: vi.fn()
  }
}))

import api from '@/api'

describe('AuthCodes.vue', () => {
  let wrapper

  const mockCodes = [
    {
      id: 1,
      code: 'E12345678',
      versionName: '儿童版',
      status: 'unused',
      createdAt: '2024-01-15 10:00:00',
      usedAt: null
    },
    {
      id: 2,
      code: 'T87654321',
      versionName: '青少年版',
      status: 'used',
      createdAt: '2024-01-14 09:00:00',
      usedAt: '2024-01-15 11:00:00'
    }
  ]

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    api.getAuthCodes.mockResolvedValue({
      code: 0,
      data: {
        codes: mockCodes,
        total: 2
      }
    })
  })

  const createWrapper = async () => {
    const wrapper = mount(AuthCodes, {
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
          'el-form': {
            template: '<form class="el-form"><slot /></form>'
          },
          'el-form-item': {
            template: '<div class="el-form-item" :label="label"><slot /></div>',
            props: ['label']
          },
          'el-select': {
            template: '<select :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value); $emit(\'change\', $event.target.value)"><slot /></select>',
            props: ['modelValue', 'placeholder', 'clearable'],
            emits: ['update:modelValue', 'change']
          },
          'el-option': {
            template: '<option :value="value">{{ label }}</option>',
            props: ['label', 'value']
          },
          'el-input': {
            template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" @keyup.enter="$emit(\'keyup\', $event)" @clear="$emit(\'clear\')" />',
            props: ['modelValue', 'placeholder', 'clearable'],
            emits: ['update:modelValue', 'keyup', 'clear']
          },
          'el-button': {
            template: '<button :type="type" :loading="loading" :size="size" @click="$emit(\'click\')"><slot /></button>',
            props: ['type', 'size', 'loading'],
            emits: ['click']
          },
          'el-table': {
            template: '<div class="el-table"><slot /></div>',
            props: ['data', 'rowClassName']
          },
          'el-table-column': {
            template: '<div class="el-table-column"><slot /></div>',
            props: ['prop', 'label', 'width']
          },
          'el-tag': {
            template: '<span class="el-tag"><slot /></span>',
            props: ['type']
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
          'el-input-number': {
            template: '<input type="number" :value="modelValue" :min="min" :max="max" @input="$emit(\'update:modelValue\', parseInt($event.target.value))" />',
            props: ['modelValue', 'min', 'max'],
            emits: ['update:modelValue']
          },
          'el-date-picker': {
            template: '<input class="el-date-picker" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value); $emit(\'change\', $event.target.value)" />',
            props: ['modelValue', 'type', 'range-separator', 'start-placeholder', 'end-placeholder'],
            emits: ['update:modelValue', 'change']
          }
        }
      }
    })
    await flushPromises()
    return wrapper
  }

  describe('Rendering', () => {
    it('should render the auth codes page', async () => {
      wrapper = await createWrapper()
      expect(wrapper.find('.auth-codes').exists()).toBe(true)
    })

    it('should render filter form with version and status selects', async () => {
      wrapper = await createWrapper()
      expect(wrapper.vm.filterFields.length).toBeGreaterThanOrEqual(2)
    })

    it('should render search input', async () => {
      wrapper = await createWrapper()
      const filterFields = wrapper.vm.filterFields
      expect(filterFields.some(f => f.type === 'text')).toBe(true)
    })

    it('should render generate button', async () => {
      wrapper = await createWrapper()
      const buttons = wrapper.findAll('button')
      
      expect(buttons.some(b => b.text().includes('生成授权码'))).toBe(true)
    })
  })

  describe('Table Data', () => {
    it('should fetch auth codes on mount', async () => {
      wrapper = await createWrapper()
      expect(api.getAuthCodes).toHaveBeenCalledTimes(1)
    })

    it('should pass pagination parameters to API', async () => {
      wrapper = await createWrapper()
      expect(api.getAuthCodes).toHaveBeenCalledWith({
        page: 1,
        pageSize: 10,
        version: undefined,
        status: undefined,
        keyword: undefined
      })
    })

    it('should display code data after loading', async () => {
      wrapper = await createWrapper()
      expect(wrapper.vm.codes).toHaveLength(2)
      expect(wrapper.vm.codes[0].code).toBe('E12345678')
    })

    it('should update pagination total from response', async () => {
      wrapper = await createWrapper()
      expect(wrapper.vm.pagination.total).toBe(2)
    })
  })

  describe('Filtering', () => {
    it('should apply version filter', async () => {
      wrapper = await createWrapper()
      api.getAuthCodes.mockClear()
      
      wrapper.vm.filters.version = 'E'
      wrapper.vm.handleFilterChange()
      await flushPromises()
      
      expect(api.getAuthCodes).toHaveBeenCalledWith(expect.objectContaining({
        version: 'E',
        page: 1
      }))
    })

    it('should apply status filter', async () => {
      wrapper = await createWrapper()
      api.getAuthCodes.mockClear()
      
      wrapper.vm.filters.status = 'used'
      wrapper.vm.handleFilterChange()
      await flushPromises()
      
      expect(api.getAuthCodes).toHaveBeenCalledWith(expect.objectContaining({
        status: 'used',
        page: 1
      }))
    })

    it('should reset filters when reset button clicked', async () => {
      wrapper = await createWrapper()
      wrapper.vm.filters.version = 'E'
      wrapper.vm.filters.status = 'used'
      wrapper.vm.filters.keyword = 'test'
      
      wrapper.vm.handleResetFilters()
      
      expect(wrapper.vm.filters.version).toBe('')
      expect(wrapper.vm.filters.status).toBe('')
      expect(wrapper.vm.filters.keyword).toBe('')
      expect(wrapper.vm.pagination.page).toBe(1)
    })

    it('should apply keyword filter', async () => {
      wrapper = await createWrapper()
      api.getAuthCodes.mockClear()
      
      wrapper.vm.filters.keyword = 'E12345'
      wrapper.vm.handleFilterChange()
      await flushPromises()
      
      expect(api.getAuthCodes).toHaveBeenCalledWith(expect.objectContaining({
        keyword: 'E12345'
      }))
    })
  })

  describe('Generate Dialog', () => {
    it('should open dialog when create button clicked', async () => {
      wrapper = await createWrapper()
      wrapper.vm.handleCreate()
      
      expect(wrapper.vm.dialogVisible).toBe(true)
      expect(wrapper.vm.form.count).toBe(1)
      expect(wrapper.vm.form.version).toBe('E')
    })

    it('should close dialog on cancel', async () => {
      wrapper = await createWrapper()
      wrapper.vm.dialogVisible = true
      wrapper.vm.dialogVisible = false
      
      expect(wrapper.vm.dialogVisible).toBe(false)
    })

    it('should call create API with form data on submit', async () => {
      api.createAuthCode.mockResolvedValue({})
      wrapper = await createWrapper()
      
      wrapper.vm.form.count = 5
      wrapper.vm.form.version = 'T'
      await wrapper.vm.handleSubmit()
      
      expect(api.createAuthCode).toHaveBeenCalledWith({
        count: 5,
        version: 'T'
      })
    })

    it('should show success message after generation', async () => {
      api.createAuthCode.mockResolvedValue({})
      wrapper = await createWrapper()
      
      await wrapper.vm.handleSubmit()
      
      expect(ElMessage.success).toHaveBeenCalledWith('生成成功')
    })

    it('should refresh codes list after generation', async () => {
      api.createAuthCode.mockResolvedValue({})
      wrapper = await createWrapper()
      api.getAuthCodes.mockClear()
      
      await wrapper.vm.handleSubmit()
      
      expect(api.getAuthCodes).toHaveBeenCalled()
    })

    it('should close dialog after successful generation', async () => {
      api.createAuthCode.mockResolvedValue({})
      wrapper = await createWrapper()
      wrapper.vm.dialogVisible = true
      
      await wrapper.vm.handleSubmit()
      
      expect(wrapper.vm.dialogVisible).toBe(false)
    })
  })

  describe('Delete Action', () => {
    it('should show confirmation dialog before delete', async () => {
      ElMessageBox.confirm.mockResolvedValue()
      api.deleteAuthCode.mockResolvedValue({})
      wrapper = await createWrapper()
      
      await wrapper.vm.handleDelete(1)
      
      expect(ElMessageBox.confirm).toHaveBeenCalledWith(
        '确定要删除这个授权码吗？',
        '提示',
        expect.any(Object)
      )
    })

    it('should call delete API after confirmation', async () => {
      ElMessageBox.confirm.mockResolvedValue()
      api.deleteAuthCode.mockResolvedValue({})
      wrapper = await createWrapper()
      
      await wrapper.vm.handleDelete(1)
      
      expect(api.deleteAuthCode).toHaveBeenCalledWith(1)
    })

    it('should show success message after deletion', async () => {
      ElMessageBox.confirm.mockResolvedValue()
      api.deleteAuthCode.mockResolvedValue({})
      wrapper = await createWrapper()
      
      await wrapper.vm.handleDelete(1)
      
      expect(ElMessage.success).toHaveBeenCalledWith('删除成功')
    })

    it('should refresh codes list after deletion', async () => {
      ElMessageBox.confirm.mockResolvedValue()
      api.deleteAuthCode.mockResolvedValue({})
      wrapper = await createWrapper()
      api.getAuthCodes.mockClear()
      
      await wrapper.vm.handleDelete(1)
      
      expect(api.getAuthCodes).toHaveBeenCalled()
    })

    it('should not delete if user cancels confirmation', async () => {
      ElMessageBox.confirm.mockRejectedValueOnce(new Error('cancel'))
      api.deleteAuthCode.mockClear()
      wrapper = await createWrapper()
      
      await expect(wrapper.vm.handleDelete(1)).rejects.toThrow('cancel')
      
      expect(api.deleteAuthCode).not.toHaveBeenCalled()
    })
  })

  describe('Pagination', () => {
    it('should reset to page 1 when filters change', async () => {
      wrapper = await createWrapper()
      wrapper.vm.pagination.page = 5
      
      wrapper.vm.handleFilterChange()
      
      expect(wrapper.vm.pagination.page).toBe(1)
    })
  })

  describe('Loading State', () => {
    it('should show loading while fetching codes', async () => {
      api.getAuthCodes.mockImplementation(() => new Promise(() => {}))
      wrapper = await createWrapper()
      
      expect(wrapper.vm.loading).toBe(true)
    })

    it('should hide loading after fetch completes', async () => {
      wrapper = await createWrapper()
      
      expect(wrapper.vm.loading).toBe(false)
    })
  })
})
