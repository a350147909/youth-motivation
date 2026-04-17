import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import History from '../views/History.vue'
import { assessmentService } from '../services/api.service'

vi.mock('../services/api.service', () => ({
  assessmentService: {
    getHistory: vi.fn()
  }
}))

describe('History.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('renders history page', async () => {
    assessmentService.getHistory.mockResolvedValue({ data: { data: { assessments: [] } } })
    const wrapper = mount(History)
    await flushPromises()
    
    expect(wrapper.find('.history-page').exists()).toBe(true)
    expect(wrapper.find('h1').text()).toBe('测评历史')
  })

  it('displays empty state when no history', async () => {
    assessmentService.getHistory.mockResolvedValue({ data: { data: { assessments: [] } } })
    const wrapper = mount(History)
    await flushPromises()
    
    expect(wrapper.find('.empty-state').exists()).toBe(true)
    expect(wrapper.text()).toContain('暂无测评记录')
  })

  it('displays history items correctly', async () => {
    const mockHistory = [
      { id: 1, version: 'child', score: 25, typeResult: '任务驱动型探险家', createdAt: '2026-01-15T10:00:00Z' },
      { id: 2, version: 'parent', score: 0, typeResult: '教练支持型家长', createdAt: '2026-01-16T14:30:00Z' }
    ]
    assessmentService.getHistory.mockResolvedValue({ data: { data: { assessments: mockHistory } } })
    
    const wrapper = mount(History)
    await flushPromises()
    
    expect(wrapper.findAll('.history-item').length).toBe(2)
    expect(wrapper.text()).toContain('儿童版')
    expect(wrapper.text()).toContain('家长版')
  })

  it('returns correct version name', () => {
    assessmentService.getHistory.mockResolvedValue({ data: { data: { assessments: [] } } })
    const wrapper = mount(History)
    
    expect(wrapper.vm.getVersionName('child')).toBe('儿童版')
    expect(wrapper.vm.getVersionName('teen')).toBe('青少年版')
    expect(wrapper.vm.getVersionName('parent')).toBe('家长版')
  })

  it('returns correct version icon', () => {
    assessmentService.getHistory.mockResolvedValue({ data: { data: { assessments: [] } } })
    const wrapper = mount(History)
    
    expect(wrapper.vm.getVersionIcon('child')).toBe('🧒')
    expect(wrapper.vm.getVersionIcon('teen')).toBe('🎮')
    expect(wrapper.vm.getVersionIcon('parent')).toBe('👨‍👩‍👧‍👦')
  })

  it('returns correct version class', () => {
    assessmentService.getHistory.mockResolvedValue({ data: { data: { assessments: [] } } })
    const wrapper = mount(History)
    
    expect(wrapper.vm.getVersionClass('child')).toBe('adventure')
    expect(wrapper.vm.getVersionClass('teen')).toBe('challenge')
    expect(wrapper.vm.getVersionClass('parent')).toBe('professional')
  })

  it('formats date correctly', () => {
    assessmentService.getHistory.mockResolvedValue({ data: { data: { assessments: [] } } })
    const wrapper = mount(History)
    
    const formatted = wrapper.vm.formatDate('2026-01-15T10:00:00Z')
    expect(formatted).toMatch(/2026/)
  })
})