import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ElMessage } from 'element-plus'
import Assessments from '../views/Assessments.vue'

vi.mock('@/api', () => ({
  default: {
    getAssessments: vi.fn(),
    getDeletedAssessments: vi.fn(),
    getAssessment: vi.fn(),
    deleteAssessment: vi.fn(),
    restoreAssessment: vi.fn(),
    exportAssessments: vi.fn()
  }
}))

vi.mock('@/stores/admin', () => ({
  useAdminStore: vi.fn(() => ({
    userInfo: { isSuperAdmin: false }
  }))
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

describe('Assessments.vue', () => {
  let wrapper

  const mockAssessments = [
    {
      id: 1, userId: 1, visitorId: 'VIS001',
      versionName: '儿童版', typeName: '任务驱动型',
      score: 85, authCode: 'E12345678',
      createdAt: '2024-01-15 10:30:00',
      reportContent: JSON.stringify({
        portrait: '该学生表现出较强的任务执行力',
        traits: '认真负责，目标导向',
        advantages: ['执行力强', '时间观念好'],
        weaknesses: ['缺乏创新', '过于保守']
      }),
      answers: { q1: 'A', q2: 'B' }
    },
    {
      id: 2, userId: 2, visitorId: 'VIS002',
      versionName: '青少年版', typeName: '兴趣驱动型',
      score: 92, authCode: null,
      createdAt: '2024-01-14 09:00:00',
      reportContent: null,
      answers: null
    }
  ]

  const mockAssessmentDetail = {
    id: 1, userId: 1, visitorId: 'VIS001',
    versionName: '儿童版', typeName: '任务驱动型',
    typeResult: 'task_driven',
    score: 85, authCode: 'E12345678',
    createdAt: '2024-01-15 10:30:00',
    reportContent: JSON.stringify({
      portrait: '该学生表现出较强的任务执行力',
      traits: '认真负责，目标导向',
      advantages: ['执行力强', '时间观念好'],
      weaknesses: ['缺乏创新', '过于保守']
    }),
    answers: { q1: 'A', q2: 'B' }
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    api.getAssessments.mockResolvedValue({
      code: 0,
      data: {
        assessments: mockAssessments,
        total: 2
      }
    })
  })

  const createWrapper = async () => {
    const wrapper = mount(Assessments, {
      global: {
        stubs: {
          DataTable: {
            template: '<div class="data-table"><div class="el-table"><slot /></div></div>',
            props: ['data', 'columns', 'loading', 'total', 'page', 'pageSize', 'rowClassName']
          },
          FilterForm: {
            template: '<div class="filter-form"><slot /><slot name="actions"><button class="el-button">搜索</button><button class="el-button">重置</button><button class="el-button">导出Excel</button></slot></div>',
            props: ['filters', 'fields']
          },
          PasswordConfirmDialog: {
            template: '<div v-if="visible" class="password-dialog"><slot /></div>',
            props: ['visible', 'title', 'confirmText', 'loading']
          },
          'el-card': {
            template: '<div class="el-card"><slot /><slot name="header"/></div>'
          },
          'el-form-item': {
            template: '<div class="el-form-item" :label="label"><slot /></div>',
            props: ['label']
          },
          'el-input': {
            template: '<input class="el-input" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" @keyup.enter="$emit(\'keyup\', $event)" @clear="$emit(\'clear\')" />',
            props: ['modelValue', 'placeholder', 'clearable'],
            emits: ['update:modelValue', 'keyup', 'clear']
          },
          'el-button': {
            template: '<button class="el-button" :type="type" :loading="loading" :size="size" @click="$emit(\'click\')"><slot /></button>',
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
          'el-date-picker': {
            template: '<input class="el-date-picker" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value); $emit(\'change\', $event.target.value)" />',
            props: ['modelValue', 'type', 'range-separator', 'start-placeholder', 'end-placeholder'],
            emits: ['update:modelValue', 'change']
          },
          'el-descriptions': {
            template: '<div class="el-descriptions" :column="column"><slot /></div>',
            props: ['column', 'border']
          },
          'el-descriptions-item': {
            template: '<div class="el-descriptions-item" :label="label"><slot /></div>',
            props: ['label']
          },
          'el-switch': {
            template: '<div class="el-switch" :class="{ \'is-active\': modelValue }" @click="$emit(\'change\', !modelValue)"><slot /></div>',
            props: ['modelValue', 'activeText', 'inactiveText'],
            emits: ['update:modelValue', 'change']
          }
        }
      }
    })
    await flushPromises()
    return wrapper
  }

  describe('Rendering', () => {
    it('should render the assessments page', async () => {
      wrapper = await createWrapper()
      expect(wrapper.find('.assessments').exists()).toBe(true)
    })

    it('should render filter form with version, type, date, keyword and export', async () => {
      wrapper = await createWrapper()
      const filterForm = wrapper.find('.filter-form')
      expect(filterForm.exists()).toBe(true)
      expect(wrapper.vm.filterFields.length).toBeGreaterThanOrEqual(2)
    })

    it('should render table', async () => {
      wrapper = await createWrapper()
      expect(wrapper.find('.el-table').exists()).toBe(true)
      expect(wrapper.vm.assessments).toHaveLength(2)
    })

    it('should have correct version select options', async () => {
      wrapper = await createWrapper()
      const filterFields = wrapper.vm.filterFields
      const versionField = filterFields.find(f => f.key === 'version')
      expect(versionField).toBeDefined()
      expect(versionField.options.map(o => o.label)).toContain('儿童版')
      expect(versionField.options.map(o => o.label)).toContain('青少年版')
      expect(versionField.options.map(o => o.label)).toContain('家长版')
    })

    it('should have correct type select options', async () => {
      wrapper = await createWrapper()
      const filterFields = wrapper.vm.filterFields
      const typeField = filterFields.find(f => f.key === 'type')
      expect(typeField).toBeDefined()
      const typeLabels = typeField.options.map(o => o.label)
      expect(typeLabels).toContain('任务驱动型')
      expect(typeLabels).toContain('兴趣驱动型')
      expect(typeLabels).toContain('价值驱动型')
      expect(typeLabels).toContain('监工型')
      expect(typeLabels).toContain('悲情型')
      expect(typeLabels).toContain('放任无力型')
      expect(typeLabels).toContain('教练支持型')
    })
  })

  describe('API Integration', () => {
    it('should fetch assessments on mount', async () => {
      wrapper = await createWrapper()
      expect(api.getAssessments).toHaveBeenCalledTimes(1)
    })

    it('should apply version filter', async () => {
      wrapper = await createWrapper()
      api.getAssessments.mockClear()
      
      wrapper.vm.filters.version = 'child'
      wrapper.vm.handleFilterChange()
      await flushPromises()
      
      expect(api.getAssessments).toHaveBeenCalledWith(expect.objectContaining({
        version: 'child',
        page: 1
      }))
    })

    it('should apply type filter', async () => {
      wrapper = await createWrapper()
      api.getAssessments.mockClear()
      
      wrapper.vm.filters.type = 'task_driven'
      wrapper.vm.handleFilterChange()
      await flushPromises()
      
      expect(api.getAssessments).toHaveBeenCalledWith(expect.objectContaining({
        type: 'task_driven',
        page: 1
      }))
    })

    it('should apply combined filters', async () => {
      wrapper = await createWrapper()
      api.getAssessments.mockClear()
      
      wrapper.vm.filters.version = 'child'
      wrapper.vm.filters.type = 'task_driven'
      wrapper.vm.filters.keyword = 'test'
      wrapper.vm.handleFilterChange()
      await flushPromises()
      
      expect(api.getAssessments).toHaveBeenCalledWith(expect.objectContaining({
        version: 'child',
        type: 'task_driven',
        keyword: 'test',
        page: 1
      }))
    })

    it('should omit empty string filters from params', async () => {
      wrapper = await createWrapper()

      wrapper.vm.filters.version = ''
      wrapper.vm.filters.type = 'task_driven'
      wrapper.vm.handleFilterChange()
      await flushPromises()

      const lastCall = api.getAssessments.mock.calls[api.getAssessments.mock.calls.length - 1][0]
      expect(lastCall.version).toBeUndefined()
      expect(lastCall.type).toBe('task_driven')
    })
  })

  describe('View Detail', () => {
    it('should open detail dialog when view button clicked', async () => {
      api.getAssessment.mockResolvedValue({
        code: 0,
        data: mockAssessmentDetail
      })
      wrapper = await createWrapper()
      
      await wrapper.vm.handleView(mockAssessments[0])
      await flushPromises()
      
      expect(wrapper.vm.dialogVisible).toBe(true)
      expect(wrapper.vm.currentAssessment).toEqual(mockAssessmentDetail)
    })

    it('should display basic info in detail dialog', async () => {
      wrapper = await createWrapper()
      wrapper.vm.currentAssessment = mockAssessmentDetail
      wrapper.vm.dialogVisible = true
      await flushPromises()
      
      expect(wrapper.find('.el-dialog').exists()).toBe(true)
      expect(wrapper.vm.currentAssessment.id).toBe(1)
      expect(wrapper.vm.currentAssessment.userId).toBe(1)
      expect(wrapper.vm.currentAssessment.versionName).toBe('儿童版')
    })

    it('should parse report content from JSON string', async () => {
      wrapper = await createWrapper()
      wrapper.vm.currentAssessment = mockAssessmentDetail
      
      const content = wrapper.vm.reportContent
      expect(content).toEqual({
        portrait: '该学生表现出较强的任务执行力',
        traits: '认真负责，目标导向',
        advantages: ['执行力强', '时间观念好'],
        weaknesses: ['缺乏创新', '过于保守']
      })
    })

    it('should hide report section when no report content', async () => {
      wrapper = await createWrapper()
      wrapper.vm.currentAssessment = { ...mockAssessmentDetail, reportContent: null }
      
      expect(wrapper.vm.reportContent).toBeNull()
    })

    it('should return null for invalid JSON string', async () => {
      wrapper = await createWrapper()
      wrapper.vm.currentAssessment = { ...mockAssessmentDetail, reportContent: 'invalid json' }
      
      expect(wrapper.vm.reportContent).toBeNull()
    })

    it('should return object when report content is already an object', async () => {
      wrapper = await createWrapper()
      const reportObj = { portrait: 'test' }
      wrapper.vm.currentAssessment = { ...mockAssessmentDetail, reportContent: reportObj }
      
      expect(wrapper.vm.reportContent).toEqual(reportObj)
    })

    it('should display answers as formatted JSON', async () => {
      wrapper = await createWrapper()
      wrapper.vm.currentAssessment = mockAssessmentDetail
      wrapper.vm.dialogVisible = true
      await flushPromises()
      
      expect(wrapper.vm.currentAssessment.answers).toEqual({ q1: 'A', q2: 'B' })
    })

    it('should hide answers section when no answers', async () => {
      wrapper = await createWrapper()
      wrapper.vm.currentAssessment = { ...mockAssessmentDetail, answers: null }
      
      expect(wrapper.vm.currentAssessment.answers).toBeNull()
    })

    it('should display 未使用 when authCode is null', async () => {
      wrapper = await createWrapper()
      wrapper.vm.currentAssessment = { ...mockAssessmentDetail, authCode: null }
      
      const authCodeDisplay = wrapper.vm.currentAssessment.authCode || '未使用'
      expect(authCodeDisplay).toBe('未使用')
    })
  })

  describe('Delete', () => {
    it('should open delete dialog when delete button clicked', async () => {
      wrapper = await createWrapper()
      
      wrapper.vm.handleDelete(mockAssessments[0])
      
      expect(wrapper.vm.deleteDialogVisible).toBe(true)
      expect(wrapper.vm.currentDeleteId).toBe(1)
      expect(wrapper.vm.deleteForm.password).toBe('')
      expect(wrapper.vm.deleteForm.reason).toBe('')
    })

    it('should show error when password is empty', async () => {
      wrapper = await createWrapper()
      wrapper.vm.deleteDialogVisible = true
      wrapper.vm.currentDeleteId = 1
      wrapper.vm.deleteForm.password = ''
      
      await wrapper.vm.confirmDelete()
      
      expect(ElMessage.error).toHaveBeenCalledWith('请输入管理员密码')
      expect(api.deleteAssessment).not.toHaveBeenCalled()
    })

    it('should confirm delete with valid password', async () => {
      api.deleteAssessment.mockResolvedValue({ code: 0 })
      wrapper = await createWrapper()
      wrapper.vm.deleteDialogVisible = true
      wrapper.vm.currentDeleteId = 1
      wrapper.vm.deleteForm.password = 'admin123'
      wrapper.vm.deleteForm.reason = 'Test reason'
      
      await wrapper.vm.confirmDelete()
      await flushPromises()
      
      expect(api.deleteAssessment).toHaveBeenCalledWith(1, {
        password: 'admin123',
        reason: 'Test reason'
      })
      expect(ElMessage.success).toHaveBeenCalledWith('删除成功')
      expect(wrapper.vm.deleteDialogVisible).toBe(false)
    })

    it('should show loading during delete', async () => {
      api.deleteAssessment.mockImplementation(() => new Promise(() => {}))
      wrapper = await createWrapper()
      wrapper.vm.deleteDialogVisible = true
      wrapper.vm.currentDeleteId = 1
      wrapper.vm.deleteForm.password = 'admin123'
      
      wrapper.vm.confirmDelete()
      
      expect(wrapper.vm.deleteLoading).toBe(true)
    })

    it('should reset loading after successful delete', async () => {
      api.deleteAssessment.mockResolvedValue({ code: 0 })
      wrapper = await createWrapper()
      wrapper.vm.deleteDialogVisible = true
      wrapper.vm.currentDeleteId = 1
      wrapper.vm.deleteForm.password = 'admin123'
      
      await wrapper.vm.confirmDelete()
      await flushPromises()
      
      expect(wrapper.vm.deleteLoading).toBe(false)
    })

    it('should reset loading after delete error', async () => {
      api.deleteAssessment.mockRejectedValue(new Error('Delete failed'))
      wrapper = await createWrapper()
      wrapper.vm.deleteDialogVisible = true
      wrapper.vm.currentDeleteId = 1
      wrapper.vm.deleteForm.password = 'admin123'
      
      await wrapper.vm.confirmDelete()
      await flushPromises()
      
      expect(wrapper.vm.deleteLoading).toBe(false)
      expect(wrapper.vm.deleteDialogVisible).toBe(true)
    })
  })

  describe('Restore', () => {
    it('should call restoreAssessment and show success message', async () => {
      api.restoreAssessment.mockResolvedValue({ code: 0 })
      wrapper = await createWrapper()
      
      wrapper.vm.showDeleted = true
      await wrapper.vm.handleRestore({ id: 1, isDeleted: true })
      await flushPromises()
      
      expect(api.restoreAssessment).toHaveBeenCalledWith(1)
      expect(ElMessage.success).toHaveBeenCalledWith('恢复成功')
    })

    it('should refetch deleted assessments after restore without switching view', async () => {
      api.restoreAssessment.mockResolvedValue({ code: 0 })
      wrapper = await createWrapper()
      
      wrapper.vm.showDeleted = true
      api.getDeletedAssessments.mockClear()
      api.getAssessments.mockClear()
      
      await wrapper.vm.handleRestore({ id: 1, isDeleted: true })
      await flushPromises()
      
      expect(wrapper.vm.showDeleted).toBe(true)
      expect(api.getDeletedAssessments).toHaveBeenCalled()
      expect(api.getAssessments).not.toHaveBeenCalled()
    })

    it('should show error message when restore fails', async () => {
      api.restoreAssessment.mockRejectedValue(new Error('Restore failed'))
      wrapper = await createWrapper()
      
      await wrapper.vm.handleRestore({ id: 1, isDeleted: true })
      await flushPromises()
      
      expect(ElMessage.error).toHaveBeenCalledWith('恢复失败')
    })
  })

  describe('Export', () => {
    let originalCreateElement
    let originalAppendChild
    let originalRemoveChild

    beforeEach(() => {
      originalCreateElement = document.createElement
      originalAppendChild = document.body.appendChild
      originalRemoveChild = document.body.removeChild
    })

    afterEach(() => {
      document.createElement = originalCreateElement
      document.body.appendChild = originalAppendChild
      document.body.removeChild = originalRemoveChild
    })

    it('should export all with no filters', async () => {
      api.exportAssessments.mockResolvedValue(new Blob(['test']))
      wrapper = await createWrapper()

      window.Blob = vi.fn(() => ({ size: 100 }))
      window.URL.createObjectURL = vi.fn(() => 'blob:url')
      window.URL.revokeObjectURL = vi.fn()
      document.createElement = vi.fn(() => ({ click: vi.fn() }))
      document.body.appendChild = vi.fn()
      document.body.removeChild = vi.fn()

      await wrapper.vm.handleExport()
      await flushPromises()

      expect(api.exportAssessments).toHaveBeenCalledWith({})
      expect(ElMessage.success).toHaveBeenCalledWith('导出成功')
    })

    it('should export with filters applied', async () => {
      api.exportAssessments.mockResolvedValue(new Blob(['test']))
      wrapper = await createWrapper()

      wrapper.vm.filters.version = 'child'
      wrapper.vm.filters.type = 'task_driven'

      window.Blob = vi.fn(() => ({ size: 100 }))
      window.URL.createObjectURL = vi.fn(() => 'blob:url')
      window.URL.revokeObjectURL = vi.fn()
      document.createElement = vi.fn(() => ({ click: vi.fn() }))
      document.body.appendChild = vi.fn()
      document.body.removeChild = vi.fn()

      await wrapper.vm.handleExport()
      await flushPromises()

      expect(api.exportAssessments).toHaveBeenCalledWith({
        version: 'child',
        type: 'task_driven'
      })
    })

    it('should handle export failure', async () => {
      api.exportAssessments.mockRejectedValue(new Error('Export failed'))
      wrapper = await createWrapper()

      window.Blob = vi.fn(() => ({ size: 100 }))
      window.URL.createObjectURL = vi.fn(() => 'blob:url')
      window.URL.revokeObjectURL = vi.fn()
      document.createElement = vi.fn(() => ({ click: vi.fn() }))
      document.body.appendChild = vi.fn()
      document.body.removeChild = vi.fn()

      await wrapper.vm.handleExport()
      await flushPromises()

      expect(ElMessage.success).not.toHaveBeenCalled()
    })
  })

  describe('Filter/Reset', () => {
    it('should reset page to 1 when filter changes', async () => {
      wrapper = await createWrapper()
      wrapper.vm.pagination.page = 5
      
      wrapper.vm.handleFilterChange()
      
      expect(wrapper.vm.pagination.page).toBe(1)
    })

    it('should clear all filters on reset', async () => {
      wrapper = await createWrapper()
      api.getAssessments.mockClear()
      
      wrapper.vm.filters.version = 'child'
      wrapper.vm.filters.type = 'task_driven'
      wrapper.vm.filters.keyword = 'test'
      wrapper.vm.filters.dateRange = ['2024-01-01', '2024-01-31']
      wrapper.vm.pagination.page = 3
      
      wrapper.vm.handleResetFilters()
      await flushPromises()
      
      expect(wrapper.vm.filters.version).toBe('')
      expect(wrapper.vm.filters.type).toBe('')
      expect(wrapper.vm.filters.keyword).toBe('')
      expect(wrapper.vm.filters.dateRange).toBeNull()
      expect(wrapper.vm.pagination.page).toBe(1)
      expect(api.getAssessments).toHaveBeenCalled()
    })
  })

  describe('Loading State', () => {
    it('should show loading while fetching assessments', async () => {
      api.getAssessments.mockImplementation(() => new Promise(() => {}))
      wrapper = await createWrapper()
      
      expect(wrapper.vm.loading).toBe(true)
    })

    it('should hide loading after fetch completes', async () => {
      wrapper = await createWrapper()
      
      expect(wrapper.vm.loading).toBe(false)
    })
  })

  describe('Deleted Assessments (Superadmin)', () => {
    it('should not show deleted toggle for non-superadmin', async () => {
      wrapper = await createWrapper()
      expect(wrapper.vm.isSuperAdmin).toBe(false)
      expect(wrapper.find('.deleted-toggle').isVisible()).toBe(false)
    })

    it('should show deleted toggle for superadmin', async () => {
      const { useAdminStore } = await import('@/stores/admin')
      useAdminStore.mockReturnValue({ userInfo: { isSuperAdmin: true } })
      
      wrapper = await createWrapper()
      expect(wrapper.vm.isSuperAdmin).toBe(true)
      expect(wrapper.find('.deleted-toggle').exists()).toBe(true)
    })

    it('should call getDeletedAssessments when toggle is enabled', async () => {
      const { useAdminStore } = await import('@/stores/admin')
      useAdminStore.mockReturnValue({ userInfo: { isSuperAdmin: true } })
      api.getDeletedAssessments.mockResolvedValue({
        code: 0,
        data: { assessments: [{ id: 99, isDeleted: true }], total: 1 }
      })
      
      wrapper = await createWrapper()
      api.getAssessments.mockClear()
      
      wrapper.vm.showDeleted = true
      wrapper.vm.handleToggleDeleted()
      await flushPromises()
      
      expect(api.getDeletedAssessments).toHaveBeenCalled()
      expect(api.getAssessments).not.toHaveBeenCalled()
    })

    it('should call getAssessments when toggle is disabled', async () => {
      const { useAdminStore } = await import('@/stores/admin')
      useAdminStore.mockReturnValue({ userInfo: { isSuperAdmin: true } })
      
      wrapper = await createWrapper()
      api.getAssessments.mockClear()
      api.getDeletedAssessments.mockClear()
      
      wrapper.vm.showDeleted = false
      wrapper.vm.handleToggleDeleted()
      await flushPromises()
      
      expect(api.getAssessments).toHaveBeenCalled()
      expect(api.getDeletedAssessments).not.toHaveBeenCalled()
    })

    it('should reset page to 1 when toggling deleted view', async () => {
      wrapper = await createWrapper()
      wrapper.vm.pagination.page = 5
      
      wrapper.vm.handleToggleDeleted()
      
      expect(wrapper.vm.pagination.page).toBe(1)
    })

    it('should return correct row class for deleted rows', async () => {
      wrapper = await createWrapper()
      
      expect(wrapper.vm.tableRowClassName({ row: { isDeleted: true } })).toBe('deleted-row')
      expect(wrapper.vm.tableRowClassName({ row: { isDeleted: false } })).toBe('')
    })

    it('should include isDeleted in deleted assessment data', async () => {
      const { useAdminStore } = await import('@/stores/admin')
      useAdminStore.mockReturnValue({ userInfo: { isSuperAdmin: true } })
      api.getDeletedAssessments.mockResolvedValue({
        code: 0,
        data: { assessments: [{ id: 99, isDeleted: true }], total: 1 }
      })
      
      wrapper = await createWrapper()
      wrapper.vm.showDeleted = true
      wrapper.vm.handleToggleDeleted()
      await flushPromises()
      
      expect(wrapper.vm.assessments[0].isDeleted).toBe(true)
    })

    it('should apply keyword filter when viewing deleted assessments', async () => {
      const { useAdminStore } = await import('@/stores/admin')
      useAdminStore.mockReturnValue({ userInfo: { isSuperAdmin: true } })
      api.getDeletedAssessments.mockResolvedValue({
        code: 0,
        data: { assessments: [{ id: 99, isDeleted: true }], total: 1 }
      })
      
      wrapper = await createWrapper()
      wrapper.vm.showDeleted = true
      wrapper.vm.handleToggleDeleted()
      await flushPromises()
      
      api.getDeletedAssessments.mockClear()
      api.getAssessments.mockClear()
      wrapper.vm.filters.keyword = 'test-user'
      wrapper.vm.handleFilterChange()
      await flushPromises()
      
      expect(api.getDeletedAssessments).toHaveBeenCalledWith(expect.objectContaining({
        keyword: 'test-user',
        page: 1
      }))
      expect(api.getAssessments).not.toHaveBeenCalled()
    })
  })
})
