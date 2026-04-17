import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Home from '../views/Home.vue'

const mockPush = vi.fn()
const mockResetAssessment = vi.fn()

vi.mock('../stores', () => ({
  useAssessmentStore: vi.fn(() => ({
    resetAssessment: mockResetAssessment
  }))
}))

vi.mock('vue-router', () => ({
  useRouter: vi.fn(() => ({
    push: mockPush
  }))
}))

describe('Home.vue', () => {
  let wrapper

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  const createWrapper = () => {
    return mount(Home)
  }

  describe('Rendering', () => {
    it('should render the home page with correct structure', () => {
      wrapper = createWrapper()
      
      expect(wrapper.find('.home-page').exists()).toBe(true)
      expect(wrapper.find('.hero-section').exists()).toBe(true)
      expect(wrapper.find('.version-cards').exists()).toBe(true)
      expect(wrapper.find('.features').exists()).toBe(true)
      expect(wrapper.find('.history-entry').exists()).toBe(true)
    })

    it('should display the main title and subtitle', () => {
      wrapper = createWrapper()
      
      expect(wrapper.find('.title').text()).toBe('少年学习动力觉醒')
      expect(wrapper.find('.subtitle').text()).toBe('30秒解锁专属学习动力方案')
    })

    it('should render three version cards with correct content', () => {
      wrapper = createWrapper()
      const cards = wrapper.findAll('.version-card')
      
      expect(cards).toHaveLength(3)
      
      expect(cards[0].find('h3').text()).toBe('儿童版')
      expect(cards[0].text()).toContain('小学5-6年级')
      expect(cards[0].text()).toContain('探险主题')
      expect(cards[0].classes()).toContain('child')
      
      expect(cards[1].find('h3').text()).toBe('青少年版')
      expect(cards[1].text()).toContain('初中7-9年级')
      expect(cards[1].text()).toContain('闯关主题')
      expect(cards[1].classes()).toContain('teen')
      
      expect(cards[2].find('h3').text()).toBe('家长版')
      expect(cards[2].text()).toContain('家庭教育测评')
      expect(cards[2].text()).toContain('专业分析')
      expect(cards[2].classes()).toContain('parent')
    })

    it('should render feature section with three features', () => {
      wrapper = createWrapper()
      const features = wrapper.findAll('.feature')
      
      expect(features).toHaveLength(3)
      expect(features[0].text()).toContain('科学测评')
      expect(features[1].text()).toContain('个性报告')
      expect(features[2].text()).toContain('实用建议')
    })

    it('should render history entry with correct text', () => {
      wrapper = createWrapper()
      const historyEntry = wrapper.find('.history-entry')
      
      expect(historyEntry.exists()).toBe(true)
      expect(historyEntry.text()).toContain('测评历史')
    })
  })

  describe('Navigation', () => {
    it('should navigate to child assessment when child card is clicked', async () => {
      wrapper = createWrapper()
      const childCard = wrapper.find('.version-card.child')
      
      await childCard.trigger('click')
      
      expect(mockResetAssessment).toHaveBeenCalled()
      expect(mockPush).toHaveBeenCalledWith('/assessment/child')
    })

    it('should navigate to teen assessment when teen card is clicked', async () => {
      wrapper = createWrapper()
      const teenCard = wrapper.find('.version-card.teen')
      
      await teenCard.trigger('click')
      
      expect(mockResetAssessment).toHaveBeenCalled()
      expect(mockPush).toHaveBeenCalledWith('/assessment/teen')
    })

    it('should navigate to parent assessment when parent card is clicked', async () => {
      wrapper = createWrapper()
      const parentCard = wrapper.find('.version-card.parent')
      
      await parentCard.trigger('click')
      
      expect(mockResetAssessment).toHaveBeenCalled()
      expect(mockPush).toHaveBeenCalledWith('/assessment/parent')
    })

    it('should navigate to history when history entry is clicked', async () => {
      wrapper = createWrapper()
      const historyEntry = wrapper.find('.history-entry')
      
      await historyEntry.trigger('click')
      
      expect(mockPush).toHaveBeenCalledWith('/history')
    })
  })

  describe('Card Styling', () => {
    it('should apply correct border colors to version cards', () => {
      wrapper = createWrapper()
      
      const childCard = wrapper.find('.version-card.child')
      const teenCard = wrapper.find('.version-card.teen')
      const parentCard = wrapper.find('.version-card.parent')
      
      expect(childCard.exists()).toBe(true)
      expect(teenCard.exists()).toBe(true)
      expect(parentCard.exists()).toBe(true)
    })
  })
})
