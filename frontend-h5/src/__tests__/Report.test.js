import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import Report from '../views/Report.vue'

vi.mock('vue-router', () => ({
  useRoute: vi.fn(() => ({ params: { id: 'test-assessment-id' }, query: {} })),
  useRouter: vi.fn(() => ({ push: vi.fn() }))
}))

vi.mock('../services/api.service', () => ({
  assessmentService: {
    getAssessment: vi.fn()
  }
}))

vi.mock('../utils/share-canvas.js', () => ({
  generateShareImage: vi.fn(),
  downloadImage: vi.fn(),
  shareImage: vi.fn(),
  canShare: vi.fn(() => false)
}))

import { assessmentService } from '../services/api.service'
import { generateShareImage } from '../utils/share-canvas.js'
import { useRoute } from 'vue-router'

describe('Report.vue', () => {
  let wrapper
  const mockPush = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  const mockResult = {
    score: 85,
    type: 'explorer',
    typeName: '探索者',
    portrait: '你是一个充满好奇心的学习探索者',
    traits: '善于发现新事物，对未知充满热情',
    advantages: ['好奇心强', '善于观察', '独立思考'],
    weaknesses: ['注意力分散', '缺乏耐心', '容易放弃']
  }

  const createWrapper = async (props = {}, options = {}) => {
    const wrapper = mount(Report, {
      props: {
        assessmentId: 'test-assessment-id',
        version: 'child',
        result: {},
        ...props
      },
      global: {
        stubs: {
          BaseButton: {
            template: '<button class="base-button" @click="$emit(\'click\')"><slot /></button>',
            props: ['theme', 'variant', 'size', 'loading']
          },
          BaseModal: {
            template: '<div v-if="modelValue" class="base-modal"><slot /></div>',
            props: ['modelValue', 'title']
          },
          LoadingSpinner: {
            template: '<div class="loading-spinner" />'
          },
          ReportTabs: {
            template: '<div class="report-tabs" />',
            props: ['tabs', 'activeTab', 'theme']
          }
        },
        mocks: {
          $route: { params: {} },
          $router: { push: mockPush }
        }
      }
    })
    
    await flushPromises()
    
    if (options.authorized !== false) {
      wrapper.vm.isAuthorized = true
      await wrapper.vm.$nextTick()
    }
    
    return wrapper
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Rendering', () => {
    it('should render the report page with correct structure', async () => {
      wrapper = await createWrapper({ result: mockResult })
      
      expect(wrapper.find('.report-page').exists()).toBe(true)
      expect(wrapper.find('.report-header').exists()).toBe(true)
      expect(wrapper.find('.report-summary').exists()).toBe(true)
      expect(wrapper.find('.score-circle').exists()).toBe(true)
      expect(wrapper.find('.report-section.traits').exists()).toBe(true)
      expect(wrapper.find('.report-section.advantages').exists()).toBe(true)
      expect(wrapper.find('.report-section.weaknesses').exists()).toBe(true)
      expect(wrapper.find('.report-actions').exists()).toBe(true)
    })

    it('should display score correctly', async () => {
      wrapper = await createWrapper({ result: mockResult })
      expect(wrapper.find('.score').text()).toBe('85')
    })

    it('should display type name', async () => {
      wrapper = await createWrapper({ result: mockResult })
      expect(wrapper.find('.badge-text').text()).toBe('探索者')
    })

    it('should display portrait description', async () => {
      wrapper = await createWrapper({ result: mockResult })
      expect(wrapper.find('.portrait').text()).toBe('你是一个充满好奇心的学习探索者')
    })

    it('should render advantages list', async () => {
      wrapper = await createWrapper({ result: mockResult })
      const advantages = wrapper.findAll('.advantages li')
      expect(advantages).toHaveLength(3)
      expect(advantages[0].text()).toBe('▸好奇心强')
    })

    it('should render weaknesses list', async () => {
      wrapper = await createWrapper({ result: mockResult })
      const weaknesses = wrapper.findAll('.weaknesses li')
      expect(weaknesses).toHaveLength(3)
      expect(weaknesses[0].text()).toBe('▸注意力分散')
    })
  })

  describe('Theme System', () => {
    it('should apply adventure theme for child version', async () => {
      wrapper = await createWrapper({ version: 'child' })
      expect(wrapper.find('.report-page.adventure').exists()).toBe(true)
      expect(wrapper.find('.report-title').text()).toBe('探险报告')
    })

    it('should apply challenge theme for teen version', async () => {
      wrapper = await createWrapper({ version: 'teen' })
      expect(wrapper.find('.report-page.challenge').exists()).toBe(true)
      expect(wrapper.find('.report-title').text()).toBe('闯关报告')
    })

    it('should apply professional theme for parent version', async () => {
      wrapper = await createWrapper({ version: 'parent' })
      expect(wrapper.find('.report-page.professional').exists()).toBe(true)
      expect(wrapper.find('.report-title').text()).toBe('测评报告')
    })
  })

  describe('Empty States', () => {
    it('should show placeholder items when no advantages (authorized)', async () => {
      wrapper = await createWrapper({ result: { ...mockResult, advantages: [] } })
      const placeholderItems = wrapper.findAll('.advantages .placeholder-item')
      expect(placeholderItems.length).toBe(3)
    })

    it('should show default text when result properties are missing', async () => {
      wrapper = await createWrapper({ result: {} })
      expect(wrapper.find('.portrait').text()).toBe('暂无描述')
      expect(wrapper.find('.traits p').text()).toBe('')
    })
  })

  describe('Score Circle', () => {
    it('should render score ring with correct circumference', async () => {
      wrapper = await createWrapper({ result: { score: 50 } })
      const progressRing = wrapper.find('.ring-progress')
      const style = progressRing.attributes('style')
      expect(style).toContain('stroke-dasharray')
      expect(style).toContain('stroke-dashoffset')
    })

    it('should handle score of 0', async () => {
      wrapper = await createWrapper({ result: { score: 0 } })
      expect(wrapper.find('.score').text()).toBe('0')
    })

    it('should handle score of 100', async () => {
      wrapper = await createWrapper({ result: { score: 100 } })
      expect(wrapper.find('.score').text()).toBe('100')
    })
  })

  describe('API Integration', () => {
    it('should not fetch when result data is already provided', async () => {
      wrapper = await createWrapper({ 
        assessmentId: 'test-id',
        result: mockResult
      })
      expect(assessmentService.getAssessment).not.toHaveBeenCalled()
    })

    it('should show loading state while fetching', async () => {
      assessmentService.getAssessment.mockImplementation(
        () => new Promise(() => {})
      )
      wrapper = await createWrapper({ assessmentId: 'test-id', result: {} })
      expect(wrapper.find('.loading-overlay').exists()).toBe(true)
    })

    it('should hide loading after fetch completes', async () => {
      assessmentService.getAssessment.mockResolvedValue({
        data: { data: mockResult }
      })
      wrapper = await createWrapper({ assessmentId: 'test-id', result: {} })
      await flushPromises()
      expect(wrapper.find('.loading-overlay').exists()).toBe(false)
    })
  })

  describe('Actions', () => {
    it('should trigger share generation when share button is clicked', async () => {
      generateShareImage.mockResolvedValue('data:image/png;base64,test')
      wrapper = await createWrapper({ result: mockResult })
      const shareButton = wrapper.findAll('.base-button')[0]
      await shareButton.trigger('click')
      await flushPromises()
      expect(generateShareImage).toHaveBeenCalled()
    })
  })

  describe('Report Content Structure', () => {
    it('should support reportContent nested structure', async () => {
      const nestedResult = {
        score: 90,
        typeName: '学霸型',
        reportContent: {
          portrait: '你是一个高效学习者',
          traits: '专注力强，效率高',
          advantages: ['专注', '自律'],
          weaknesses: ['压力大']
        }
      }
      wrapper = await createWrapper({ result: nestedResult })
      expect(wrapper.find('.portrait').text()).toBe('你是一个高效学习者')
      expect(wrapper.find('.traits p').text()).toBe('专注力强，效率高')
    })
  })

  describe('Share functionality', () => {
    beforeEach(() => {
      Object.defineProperty(window, 'location', {
        value: { origin: 'http://localhost' },
        writable: true
      })
      useRoute.mockReturnValue({ params: { id: 'test-assessment-id' }, query: {} })
    })

    it('should generate single version share image with correct URL', async () => {
      generateShareImage.mockResolvedValue('data:image/png;base64,test')
      wrapper = await createWrapper({ result: mockResult, version: 'child' })
      const shareButton = wrapper.find('.report-actions .base-button')
      await shareButton.trigger('click')
      await flushPromises()

      expect(generateShareImage).toHaveBeenCalledWith(
        'child',
        expect.objectContaining({ typeName: mockResult.typeName }),
        'http://localhost/report/test-assessment-id?source=share',
        expect.objectContaining({ versionCode: 'E', versionName: '儿童版' })
      )
    })

    it('should generate combo share image in combo mode with sibling params', async () => {
      useRoute.mockReturnValue({
        params: { id: 'test-assessment-id' },
        query: { combo: 'true', siblingId: 'sib-123', siblingVersion: 'parent' }
      })
      generateShareImage.mockResolvedValue('data:image/png;base64,test')

      const comboResult = {
        ...mockResult,
        version: 'child',
        typeName: '兴趣驱动型探索家'
      }
      wrapper = await createWrapper({ result: comboResult, version: 'child' })
      wrapper.vm.siblingResult = { version: 'parent', typeName: '教练支持型', isAuthorized: true }
      await wrapper.vm.$nextTick()

      const shareButton = wrapper.find('.report-actions .base-button')
      await shareButton.trigger('click')
      await flushPromises()

      expect(generateShareImage).toHaveBeenCalledWith(
        'combo',
        expect.any(Object),
        'http://localhost/report/test-assessment-id?source=share&combo=true&siblingId=sib-123&siblingVersion=parent',
        expect.objectContaining({ versionCode: 'C', versionName: '组合版' })
      )
    })

    it('should generate combo share image when combo modal is open', async () => {
      generateShareImage.mockResolvedValue('data:image/png;base64,test')
      wrapper = await createWrapper({ result: mockResult, version: 'child' })
      wrapper.vm.showComboModal = true
      wrapper.vm.comboData = {
        childType: '任务驱动型探险家',
        parentType: '教练支持型',
        analysis: '匹配分析',
        suggestions: ['建议1'],
        actionTips: ['行动1']
      }
      await wrapper.vm.$nextTick()

      const shareButton = wrapper.find('.report-actions .base-button')
      await shareButton.trigger('click')
      await flushPromises()

      expect(generateShareImage).toHaveBeenCalledWith(
        'combo',
        expect.objectContaining({ typeName: '教练支持型', portrait: expect.any(String) }),
        'http://localhost/report/test-assessment-id?source=share&combo=true',
        expect.objectContaining({ comboSecondType: '任务驱动型探险家', versionCode: 'C' })
      )
    })

    it('should put parent type first in combo share image', async () => {
      generateShareImage.mockResolvedValue('data:image/png;base64,test')
      wrapper = await createWrapper({
        result: { ...mockResult, version: 'child', typeName: '兴趣驱动型探索家' },
        version: 'child'
      })
      wrapper.vm.showComboModal = true
      wrapper.vm.comboData = {
        childType: '任务驱动型探险家',
        parentType: '教练支持型'
      }
      await wrapper.vm.$nextTick()

      const shareButton = wrapper.find('.report-actions .base-button')
      await shareButton.trigger('click')
      await flushPromises()

      const [, resultArg] = generateShareImage.mock.calls[0]
      expect(resultArg.typeName).toBe('教练支持型')
      const [, , , optionsArg] = generateShareImage.mock.calls[0]
      expect(optionsArg.comboSecondType).toBe('任务驱动型探险家')
    })

    it('should include lock message for incomplete combo', async () => {
      useRoute.mockReturnValue({
        params: { id: 'test-assessment-id' },
        query: { combo: 'true' }
      })
      generateShareImage.mockResolvedValue('data:image/png;base64,test')

      wrapper = await createWrapper({ result: { ...mockResult, version: 'child' }, version: 'child' })
      wrapper.vm.isAuthorized = true
      await wrapper.vm.$nextTick()

      const shareButton = wrapper.find('.report-actions .base-button')
      await shareButton.trigger('click')
      await flushPromises()

      const [, , , optionsArg] = generateShareImage.mock.calls[0]
      expect(optionsArg.lockMessage).toContain('邀请家长版完成测评，解锁组合报告')
    })

    it('should extract tags from traits string', async () => {
      generateShareImage.mockResolvedValue('data:image/png;base64,test')
      const resultWithTraits = {
        ...mockResult,
        traits: '好奇心强，善于观察；独立思考'
      }
      wrapper = await createWrapper({ result: resultWithTraits })
      const shareButton = wrapper.find('.report-actions .base-button')
      await shareButton.trigger('click')
      await flushPromises()

      const [, , , optionsArg] = generateShareImage.mock.calls[0]
      expect(optionsArg.tags).toEqual(['好奇心强', '善于观察', '独立思考'])
    })
  })
})
