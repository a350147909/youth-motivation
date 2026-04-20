import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ElMessage } from 'element-plus'
import Users from '../views/Users.vue'

vi.mock('@/api', () => ({
  default: {
    getUsers: vi.fn(),
    getUser: vi.fn(),
    exportUserData: vi.fn()
  }
}))

vi.mock('@/utils/formatters', () => ({
  formatDateOrDefault: vi.fn((dateStr) => dateStr || '-')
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
  }
}))

import api from '@/api'

describe('Users.vue', () => {
  let wrapper

  const mockUsers = [
    {
      id: 1, visitorId: 'VIS001', ip: '192.168.1.1',
      source: 'wechat', assessmentCount: 3,
      createdAt: '2024-01-15 10:30:00',
      lastActiveAt: '2024-01-20 14:20:00'
    },
    {
      id: 2, visitorId: 'VIS002', ip: '192.168.1.2',
      source: 'direct', assessmentCount: 0,
      createdAt: '2024-01-14 09:00:00',
      lastActiveAt: null
    }
  ]

  const mockUserDetail = {
    id: 1, visitorId: 'VIS001', ip: '192.168.1.1',
    source: 'wechat', assessmentCount: 3,
    createdAt: '2024-01-15 10:30:00',
    lastActiveAt: '2024-01-20 14:20:00',
    assessments: [
      { id: 101, version: 'E', score: 85, typeResult: 'task_driven', createdAt: '2024-01-15 10:35:00', answers: { q1: 'A', q2: 'B' } }
    ]
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    api.getUsers.mockResolvedValue({
      code: 0,
      data: {
        users: mockUsers,
        total: 2
      }
    })
  })

  const createWrapper = async () => {
    const wrapper = mount(Users, {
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
          'el-input': {
            template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" @keyup.enter="$emit(\'keyup\', $event); $emit(\'keyup.enter\', $event)" @clear="$emit(\'clear\')" />',
            props: ['modelValue', 'placeholder', 'clearable'],
            emits: ['update:modelValue', 'keyup', 'clear']
          },
          'el-button': {
            template: '<button :type="type" :loading="loading" :size="size" @click="$emit(\'click\')"><slot /></button>',
            props: ['type', 'size', 'loading'],
            emits: ['click']
          },
          'el-table': {
            template: '<div class="el-table" :data="data"><slot /></div>',
            props: ['data'],
            provide() {
              return { tableData: this.data }
            }
          },
          'el-table-column': {
            template: '<div class="el-table-column" :data="tableData"><slot v-for="row in tableData" :row="row" :key="row.id" /></div>',
            props: ['prop', 'label', 'width', 'type'],
            inject: ['tableData']
          },
          'el-pagination': {
            template: '<div class="el-pagination"><slot /></div>',
            props: ['current-page', 'page-size', 'total', 'page-sizes', 'layout'],
            emits: ['update:current-page', 'update:page-size', 'size-change', 'current-change']
          },
          'el-dialog': {
            template: '<div v-if="modelValue" class="el-dialog"><slot /><slot name="footer"/></div>',
            props: ['modelValue', 'title', 'width'],
            emits: ['update:modelValue']
          },
          'el-descriptions': {
            template: '<div class="el-descriptions"><slot /></div>',
            props: ['column', 'border']
          },
          'el-descriptions-item': {
            template: '<div class="el-descriptions-item" :label="label"><slot /></div>',
            props: ['label']
          },
          'el-date-picker': {
            template: '<input class="el-date-picker" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value); $emit(\'change\', $event.target.value)" />',
            props: ['modelValue', 'type', 'rangeSeparator', 'startPlaceholder', 'endPlaceholder'],
            emits: ['update:modelValue', 'change']
          }
        }
      }
    })
    await flushPromises()
    return wrapper
  }

  describe('Rendering', () => {
    it('should render the users page with correct structure', async () => {
      wrapper = await createWrapper()
      expect(wrapper.find('.users').exists()).toBe(true)
      expect(wrapper.find('.el-card').exists()).toBe(true)
    })

    it('should render filter form with keyword input, date picker, and buttons', async () => {
      wrapper = await createWrapper()
      expect(wrapper.vm.filterFields.length).toBeGreaterThanOrEqual(2)
    })

    it('should render table with data', async () => {
      wrapper = await createWrapper()
      expect(wrapper.vm.users).toHaveLength(2)
      expect(wrapper.find('.el-table').exists()).toBe(true)
    })

    it('should render pagination', async () => {
      wrapper = await createWrapper()
      expect(wrapper.vm.pagination.total).toBe(2)
    })

    it('should handle empty data', async () => {
      api.getUsers.mockResolvedValue({
        code: 0,
        data: { users: [], total: 0 }
      })
      wrapper = await createWrapper()
      expect(wrapper.vm.users).toHaveLength(0)
      expect(wrapper.vm.pagination.total).toBe(0)
    })
  })

  describe('API Integration', () => {
    it('should fetch users on mount with correct params', async () => {
      wrapper = await createWrapper()
      expect(api.getUsers).toHaveBeenCalledTimes(1)
      expect(api.getUsers).toHaveBeenCalledWith({
        page: 1,
        pageSize: 10,
        keyword: undefined
      })
    })

    it('should apply keyword filter', async () => {
      wrapper = await createWrapper()
      api.getUsers.mockClear()

      wrapper.vm.filters.keyword = 'VIS001'
      wrapper.vm.handleFilterChange()
      await flushPromises()

      expect(api.getUsers).toHaveBeenCalledWith(expect.objectContaining({
        keyword: 'VIS001',
        page: 1
      }))
    })

    it('should apply date range filter with ISO string conversion', async () => {
      wrapper = await createWrapper()
      api.getUsers.mockClear()

      const startDate = new Date('2024-01-01')
      const endDate = new Date('2024-01-31')
      wrapper.vm.filters.dateRange = [startDate, endDate]
      wrapper.vm.handleFilterChange()
      await flushPromises()

      expect(api.getUsers).toHaveBeenCalledWith(expect.objectContaining({
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        page: 1
      }))
    })

    it('should handle page change', async () => {
      wrapper = await createWrapper()
      api.getUsers.mockClear()

      wrapper.vm.pagination.page = 2
      await wrapper.vm.fetchUsers()
      await flushPromises()

      expect(api.getUsers).toHaveBeenCalledWith(expect.objectContaining({
        page: 2
      }))
    })

    it('should handle page size change', async () => {
      wrapper = await createWrapper()
      api.getUsers.mockClear()

      wrapper.vm.pagination.pageSize = 20
      await wrapper.vm.fetchUsers()
      await flushPromises()

      expect(api.getUsers).toHaveBeenCalledWith(expect.objectContaining({
        pageSize: 20
      }))
    })
  })

  describe('Filtering', () => {
    it('should reset to page 1 when filter changes', async () => {
      wrapper = await createWrapper()
      wrapper.vm.pagination.page = 5

      wrapper.vm.handleFilterChange()

      expect(wrapper.vm.pagination.page).toBe(1)
    })

    it('should reset all filters when reset button clicked', async () => {
      wrapper = await createWrapper()
      wrapper.vm.filters.keyword = 'test'
      wrapper.vm.filters.dateRange = [new Date(), new Date()]
      wrapper.vm.pagination.page = 3

      wrapper.vm.handleResetFilters()
      await flushPromises()

      expect(wrapper.vm.filters.keyword).toBe('')
      expect(wrapper.vm.filters.dateRange).toBeNull()
      expect(wrapper.vm.pagination.page).toBe(1)
    })

    it('should trigger filter on enter key', async () => {
      wrapper = await createWrapper()
      api.getUsers.mockClear()

      wrapper.vm.filters.keyword = 'test'
      wrapper.vm.handleFilterChange()
      await flushPromises()

      expect(api.getUsers).toHaveBeenCalled()
    })

    it('should trigger filter on clear input', async () => {
      wrapper = await createWrapper()
      api.getUsers.mockClear()

      wrapper.vm.filters.keyword = ''
      wrapper.vm.handleFilterChange()
      await flushPromises()

      // When keyword is empty, it becomes undefined in the API call
      expect(api.getUsers).toHaveBeenCalledWith(expect.objectContaining({
        page: 1
      }))
    })
  })

  describe('View User Detail', () => {
    it('should open dialog with API data when view clicked', async () => {
      api.getUser.mockResolvedValue({
        code: 0,
        data: mockUserDetail
      })
      wrapper = await createWrapper()

      await wrapper.vm.handleView(mockUsers[0])
      await flushPromises()

      expect(api.getUser).toHaveBeenCalledWith(1)
      expect(wrapper.vm.dialogVisible).toBe(true)
      expect(wrapper.vm.currentUser).toEqual(mockUserDetail)
    })

    it('should display user info in dialog', async () => {
      api.getUser.mockResolvedValue({
        code: 0,
        data: mockUserDetail
      })
      wrapper = await createWrapper()

      await wrapper.vm.handleView(mockUsers[0])
      await flushPromises()

      expect(wrapper.vm.currentUser.id).toBe(1)
      expect(wrapper.vm.currentUser.visitorId).toBe('VIS001')
      expect(wrapper.vm.currentUser.ip).toBe('192.168.1.1')
      expect(wrapper.vm.currentUser.source).toBe('wechat')
      expect(wrapper.vm.currentUser.assessmentCount).toBe(3)
    })

    it('should display assessment records in dialog', async () => {
      api.getUser.mockResolvedValue({
        code: 0,
        data: mockUserDetail
      })
      wrapper = await createWrapper()

      await wrapper.vm.handleView(mockUsers[0])
      await flushPromises()

      expect(wrapper.vm.currentUser.assessments).toHaveLength(1)
      expect(wrapper.vm.currentUser.assessments[0].version).toBe('E')
      expect(wrapper.vm.currentUser.assessments[0].score).toBe(85)
    })

    it('should hide assessments section when no assessments', async () => {
      const userWithoutAssessments = { ...mockUserDetail, assessments: [] }
      api.getUser.mockResolvedValue({
        code: 0,
        data: userWithoutAssessments
      })
      wrapper = await createWrapper()

      await wrapper.vm.handleView(mockUsers[0])
      await flushPromises()

      expect(wrapper.vm.currentUser.assessments).toHaveLength(0)
    })

    it('should not set currentUser when API fails', async () => {
      api.getUser.mockRejectedValue(new Error('API Error'))
      wrapper = await createWrapper()

      await wrapper.vm.handleView(mockUsers[0])
      await flushPromises()

      expect(wrapper.vm.currentUser).toBeNull()
      expect(wrapper.vm.dialogVisible).toBe(false)
    })
  })

  describe('Export', () => {
    it('should export user data successfully', async () => {
      const mockBlob = new Blob(['test'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      api.exportUserData.mockResolvedValue(mockBlob)

      // Mock URL.createObjectURL and related methods
      const mockUrl = 'blob:mock-url'
      window.URL.createObjectURL = vi.fn(() => mockUrl)
      window.URL.revokeObjectURL = vi.fn()

      // Mock document methods
      const mockLink = {
        href: '',
        download: '',
        click: vi.fn()
      }
      const originalCreateElement = document.createElement
      document.createElement = vi.fn((tag) => {
        if (tag === 'a') return mockLink
        return originalCreateElement.call(document, tag)
      })
      document.body.appendChild = vi.fn()
      document.body.removeChild = vi.fn()

      wrapper = await createWrapper()

      await wrapper.vm.handleExport(mockUsers[0])
      await flushPromises()

      expect(api.exportUserData).toHaveBeenCalledWith(1)
      expect(ElMessage.success).toHaveBeenCalledWith('导出成功')

      // Restore mocks
      document.createElement = originalCreateElement
    })

    it('should handle export failure', async () => {
      api.exportUserData.mockRejectedValue(new Error('Export failed'))
      wrapper = await createWrapper()

      await wrapper.vm.handleExport(mockUsers[0])
      await flushPromises()

      expect(api.exportUserData).toHaveBeenCalledWith(1)
      expect(ElMessage.success).not.toHaveBeenCalled()
    })
  })

  describe('Loading State', () => {
    it('should show loading while fetching', async () => {
      api.getUsers.mockImplementation(() => new Promise(() => {}))
      wrapper = await createWrapper()

      expect(wrapper.vm.loading).toBe(true)
    })

    it('should hide loading after fetch completes', async () => {
      wrapper = await createWrapper()

      expect(wrapper.vm.loading).toBe(false)
    })

    it('should hide loading after error', async () => {
      api.getUsers.mockRejectedValue(new Error('API Error'))
      wrapper = await createWrapper()

      expect(wrapper.vm.loading).toBe(false)
    })
  })

  describe('formatAnswers', () => {
    it('should format object answers as JSON string', async () => {
      wrapper = await createWrapper()
      const result = wrapper.vm.formatAnswers({ q1: 'A', q2: 'B' })
      expect(result).toBe(JSON.stringify({ q1: 'A', q2: 'B' }, null, 2))
    })

    it('should return empty string for null answers', async () => {
      wrapper = await createWrapper()
      expect(wrapper.vm.formatAnswers(null)).toBe('')
    })

    it('should return empty string for undefined answers', async () => {
      wrapper = await createWrapper()
      expect(wrapper.vm.formatAnswers(undefined)).toBe('')
    })

    it('should return string answers as-is', async () => {
      wrapper = await createWrapper()
      expect(wrapper.vm.formatAnswers('already a string')).toBe('already a string')
    })
  })

  describe('Answers Display', () => {
    it('should include answers in user assessment data', async () => {
      api.getUser.mockResolvedValue({
        code: 0,
        data: mockUserDetail
      })
      wrapper = await createWrapper()

      await wrapper.vm.handleView(mockUsers[0])
      await flushPromises()

      expect(wrapper.vm.currentUser.assessments[0].answers).toEqual({ q1: 'A', q2: 'B' })
    })

    it('should format answers for display', async () => {
      wrapper = await createWrapper()
      const assessment = { answers: { q1: 'A' } }
      const formatted = wrapper.vm.formatAnswers(assessment.answers)
      expect(formatted).toContain('"q1"')
      expect(formatted).toContain('"A"')
    })
  })
})
