import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Dashboard from '../views/Dashboard.vue'

vi.mock('@/api', () => ({
  default: {
    getDashboardStats: vi.fn(),
    getDashboardTrends: vi.fn()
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

import api from '@/api'

describe('Dashboard.vue', () => {
  let wrapper

  const mockStats = {
    totalUsers: 150,
    authCodeStats: { total: 200, used: 80 },
    totalAssessments: 120,
    shareConversionRate: 23.5,
    shareUsers: 47,
    directUsers: 103,
    recentUsers: [
      { username: 'user1', createdAt: '2024-01-15 10:30:00' },
      { username: 'user2', createdAt: '2024-01-14 09:20:00' }
    ],
    recentAssessments: [
      { userId: 1, score: 85, createdAt: '2024-01-15 11:00:00' },
      { userId: 2, score: 92, createdAt: '2024-01-14 14:30:00' }
    ]
  }

  const mockTrends = {
    dates: ['2024-01-01', '2024-01-02', '2024-01-03'],
    counts: [5, 8, 12],
    versionBreakdown: {
      E: [2, 3, 5],
      T: [2, 3, 4],
      P: [1, 2, 3],
      C: [0, 1, 2],
      comboReport: [0, 1, 1]
    }
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    api.getDashboardStats.mockResolvedValue({ code: 0, data: mockStats })
    api.getDashboardTrends.mockResolvedValue({ code: 0, data: mockTrends })
  })

  const createWrapper = async () => {
    const wrapper = mount(Dashboard, {
      global: {
        stubs: {
          'el-row': {
            template: '<div class="el-row"><slot /></div>'
          },
          'el-col': {
            template: '<div class="el-col"><slot /></div>'
          },
          'el-card': {
            template: '<div class="el-card"><slot /><slot name="header"/></div>'
          },
          'el-table': {
            template: '<div class="el-table"><slot /></div>',
            props: ['data']
          },
          'el-table-column': {
            template: '<div class="el-table-column" :data="prop"><slot /></div>',
            props: ['prop', 'label', 'width']
          },
          'el-date-picker': {
            template: '<input class="el-date-picker" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value); $emit(\'change\', $event.target.value)" />',
            props: ['modelValue', 'type', 'range-separator', 'start-placeholder', 'end-placeholder', 'format', 'value-format'],
            emits: ['update:modelValue', 'change']
          }
        }
      }
    })
    await flushPromises()
    return wrapper
  }

  describe('Rendering', () => {
    it('should render the dashboard page', async () => {
      wrapper = await createWrapper()
      expect(wrapper.find('.dashboard').exists()).toBe(true)
    })

    it('should render all stat cards', async () => {
      wrapper = await createWrapper()
      const statCards = wrapper.findAll('.stat-card')
      expect(statCards).toHaveLength(7)
    })

    it('should display correct stat values', async () => {
      wrapper = await createWrapper()
      const statValues = wrapper.findAll('.stat-value')
      
      expect(statValues[0].text()).toBe('150')
      expect(statValues[1].text()).toBe('200')
      expect(statValues[2].text()).toBe('80')
      expect(statValues[3].text()).toBe('120')
      expect(statValues[4].text()).toBe('23.5%')
      expect(statValues[5].text()).toBe('47')
      expect(statValues[6].text()).toBe('103')
    })

    it('should display correct stat labels', async () => {
      wrapper = await createWrapper()
      const statLabels = wrapper.findAll('.stat-label')
      
      expect(statLabels[0].text()).toBe('用户总数')
      expect(statLabels[1].text()).toBe('授权码总数')
      expect(statLabels[2].text()).toBe('已使用')
      expect(statLabels[3].text()).toBe('评测总数')
      expect(statLabels[4].text()).toBe('分享转化率')
      expect(statLabels[5].text()).toBe('分享用户数')
      expect(statLabels[6].text()).toBe('直接用户数')
    })

    it('should render trends chart card', async () => {
      wrapper = await createWrapper()
      const cards = wrapper.findAll('.el-card')
      expect(cards.length).toBeGreaterThanOrEqual(1)
    })
  })

  describe('API Integration', () => {
    it('should fetch dashboard stats on mount', async () => {
      wrapper = await createWrapper()
      expect(api.getDashboardStats).toHaveBeenCalledTimes(1)
    })

    it('should fetch dashboard trends on mount', async () => {
      wrapper = await createWrapper()
      expect(api.getDashboardTrends).toHaveBeenCalledTimes(1)
    })

    it('should pass date range to trends API when selected', async () => {
      wrapper = await createWrapper()
      const dateRange = ['2024-01-01', '2024-01-31']
      
      wrapper.vm.dateRange = dateRange
      await wrapper.vm.fetchTrends()
      
      expect(api.getDashboardTrends).toHaveBeenCalledWith({
        startDate: '2024-01-01',
        endDate: '2024-01-31'
      })
    })

    it('should call trends API without params when no date range', async () => {
      api.getDashboardTrends.mockClear()
      wrapper = await createWrapper()
      
      wrapper.vm.dateRange = []
      await wrapper.vm.fetchTrends()
      
      expect(api.getDashboardTrends).toHaveBeenCalledWith({})
    })
  })

  describe('Data Transformation', () => {
    it('should transform trends data into table format', async () => {
      wrapper = await createWrapper()
      
      expect(wrapper.vm.trendsData).toHaveLength(3)
      expect(wrapper.vm.trendsData[0]).toEqual({
        date: '2024-01-01',
        E: 2,
        T: 2,
        P: 1,
        C: 0,
        comboReport: 0,
        total: 5
      })
    })

    it('should handle missing version data gracefully', async () => {
      const incompleteTrends = {
        dates: ['2024-01-01'],
        counts: [2],
        versionBreakdown: {
          E: [],
          T: [1],
          P: [1],
          C: [],
          comboReport: []
        }
      }
      api.getDashboardTrends.mockResolvedValue({ code: 0, data: incompleteTrends })
      
      wrapper = await createWrapper()
      
      expect(wrapper.vm.trendsData[0].E).toBe(0)
      expect(wrapper.vm.trendsData[0].T).toBe(1)
    })
  })

  describe('Date Range Picker', () => {
    it('should have date range picker element', async () => {
      wrapper = await createWrapper()
      const datePicker = wrapper.find('.el-date-picker')
      expect(datePicker.exists()).toBe(true)
    })

    it('should update trends when date range changes', async () => {
      wrapper = await createWrapper()
      api.getDashboardTrends.mockClear()
      
      const datePicker = wrapper.find('.el-date-picker')
      await datePicker.trigger('input')
      
      expect(api.getDashboardTrends).toHaveBeenCalled()
    })
  })

  describe('Stats Data', () => {
    it('should initialize with default stats values', async () => {
      wrapper = await createWrapper()
      
      expect(wrapper.vm.stats.totalUsers).toBe(150)
      expect(wrapper.vm.stats.totalCodes).toBe(200)
      expect(wrapper.vm.stats.usedCodes).toBe(80)
      expect(wrapper.vm.stats.totalAssessments).toBe(120)
      expect(wrapper.vm.stats.shareConversionRate).toBe(23.5)
      expect(wrapper.vm.stats.shareUsers).toBe(47)
      expect(wrapper.vm.stats.directUsers).toBe(103)
    })

    it('should handle empty stats response gracefully', async () => {
      api.getDashboardStats.mockResolvedValue({ code: 0, data: null })
      api.getDashboardTrends.mockResolvedValue({ code: 0, data: null })
      wrapper = await createWrapper()
      
      expect(wrapper.vm.stats.totalUsers).toBe(0)
      expect(wrapper.vm.trendsData).toEqual([])
    })
  })
})
