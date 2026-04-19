import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import Assessment from '../views/Assessment.vue'

const mockPush = vi.fn()
const mockSetAnswer = vi.fn()
const mockNextQuestion = vi.fn()
const mockPrevQuestion = vi.fn()
const mockFetchQuestions = vi.fn()
const mockSubmitAssessment = vi.fn()
const mockResetAssessment = vi.fn()

const mockQuestions = [
  {
    questionNo: 1,
    content: '当你面对一个难题时，你通常会怎么做？',
    options: [
      { label: 'A', text: '立即尝试解决它' },
      { label: 'B', text: '先思考一下再行动' },
      { label: 'C', text: '寻求帮助' }
    ]
  },
  {
    questionNo: 2,
    content: '你最喜欢哪种学习方式？',
    options: [
      { label: 'A', text: '独自阅读' },
      { label: 'B', text: '小组讨论' },
      { label: 'C', text: '实践操作' }
    ]
  }
]

let mockStoreState = {
  questions: mockQuestions,
  answers: {},
  currentQuestionIndex: 0,
  currentQuestion: mockQuestions[0],
  isLastQuestion: false
}

vi.mock('../stores', () => ({
  useAssessmentStore: vi.fn(() => ({
    questions: mockStoreState.questions,
    answers: mockStoreState.answers,
    currentQuestionIndex: mockStoreState.currentQuestionIndex,
    currentQuestion: mockStoreState.currentQuestion,
    isLastQuestion: mockStoreState.isLastQuestion,
    setAnswer: mockSetAnswer,
    nextQuestion: mockNextQuestion,
    prevQuestion: mockPrevQuestion,
    fetchQuestions: mockFetchQuestions,
    submitAssessment: mockSubmitAssessment,
    resetAssessment: mockResetAssessment
  }))
}))

vi.mock('../utils/storage', () => ({
  saveProgress: vi.fn(),
  loadProgress: vi.fn(() => null),
  clearProgress: vi.fn()
}))

vi.mock('../utils/progressStorage', () => ({
  saveProgress: vi.fn(),
  loadProgress: vi.fn(() => null),
  clearProgress: vi.fn()
}))

vi.mock('vue-router', () => ({
  useRoute: vi.fn(() => ({
    params: { version: 'child' }
  })),
  useRouter: vi.fn(() => ({
    push: mockPush
  }))
}))

describe('Assessment.vue', () => {
  let wrapper

  beforeEach(() => {
    vi.clearAllMocks()
    mockStoreState = {
      questions: mockQuestions,
      answers: {},
      currentQuestionIndex: 0,
      currentQuestion: mockQuestions[0],
      isLastQuestion: false
    }
    mockFetchQuestions.mockResolvedValue({ questions: mockQuestions })
  })

  const createWrapper = async () => {
    const wrapper = mount(Assessment, {
      global: {
        stubs: {
          'confirm': vi.fn()
        }
      }
    })
    await flushPromises()
    return wrapper
  }

  describe('Rendering', () => {
    it('should render the assessment page with correct structure', async () => {
      wrapper = await createWrapper()
      
      expect(wrapper.find('.assessment-page').exists()).toBe(true)
      expect(wrapper.find('.header').exists()).toBe(true)
      expect(wrapper.find('.content').exists()).toBe(true)
      expect(wrapper.find('.footer').exists()).toBe(true)
    })

    it('should display progress text correctly', async () => {
      wrapper = await createWrapper()
      
      expect(wrapper.find('.progress-text').text()).toBe('1/2')
    })

    it('should render current question content', async () => {
      wrapper = await createWrapper()
      
      expect(wrapper.find('.question h2').text()).toBe('当你面对一个难题时，你通常会怎么做？')
    })

    it('should render all options for current question', async () => {
      wrapper = await createWrapper()
      const options = wrapper.findAll('.option')
      
      expect(options).toHaveLength(3)
      expect(options[0].text()).toContain('A')
      expect(options[0].text()).toContain('立即尝试解决它')
      expect(options[1].text()).toContain('B')
      expect(options[1].text()).toContain('先思考一下再行动')
      expect(options[2].text()).toContain('C')
      expect(options[2].text()).toContain('寻求帮助')
    })

    it('should render back button', async () => {
      wrapper = await createWrapper()
      
      expect(wrapper.find('.back-btn').text()).toBe('← 返回')
    })

    it('should apply theme class based on version', async () => {
      wrapper = await createWrapper()
      
      expect(wrapper.find('.assessment-page.child').exists()).toBe(true)
    })
  })

  describe('Option Selection', () => {
    it('should call setAnswer when option is clicked', async () => {
      wrapper = await createWrapper()
      const option = wrapper.findAll('.option')[0]
      
      await option.trigger('click')
      
      expect(mockSetAnswer).toHaveBeenCalledWith(1, 'A')
    })

    it('should save progress after selecting option', async () => {
      const { saveProgress } = await import('../utils/progressStorage')
      wrapper = await createWrapper()
      const option = wrapper.findAll('.option')[1]
      
      await option.trigger('click')
      
      expect(saveProgress).toHaveBeenCalled()
    })
  })

  describe('Navigation', () => {
    it('should call prevQuestion when prev button is clicked', async () => {
      mockStoreState.currentQuestionIndex = 1
      wrapper = await createWrapper()
      const prevButton = wrapper.find('.btn-prev')
      
      await prevButton.trigger('click')
      
      expect(mockPrevQuestion).toHaveBeenCalled()
    })

    it('should go back to home when back button is clicked', async () => {
      wrapper = await createWrapper()
      const backButton = wrapper.find('.back-btn')
      
      await backButton.trigger('click')
      
      expect(mockPush).toHaveBeenCalledWith('/')
    })
  })

  describe('Progress Bar', () => {
    it('should render progress bar with correct fill width', async () => {
      wrapper = await createWrapper()
      const progressFill = wrapper.find('.progress-fill')
      
      expect(progressFill.exists()).toBe(true)
      const style = progressFill.attributes('style')
      expect(style).toContain('width: 50%')
    })
  })

  describe('Button States', () => {
    it('should disable next button when no answer selected', async () => {
      wrapper = await createWrapper()
      const nextButton = wrapper.find('.btn-next')
      
      expect(nextButton.attributes('disabled')).toBeDefined()
    })

    it('should show "完成测评" text on last question', async () => {
      mockStoreState.isLastQuestion = true
      wrapper = await createWrapper()
      const nextButton = wrapper.find('.btn-next')
      
      expect(nextButton.text()).toBe('完成测评')
    })

    it('should show "下一题" text when not on last question', async () => {
      mockStoreState.isLastQuestion = false
      wrapper = await createWrapper()
      const nextButton = wrapper.find('.btn-next')
      
      expect(nextButton.text()).toBe('下一题')
    })
  })

  describe('Loading State', () => {
    it('should show loading overlay when submitting', async () => {
      wrapper = await createWrapper()
      
      wrapper.vm.submitting = true
      await flushPromises()
      
      expect(wrapper.find('.loading').exists()).toBe(true)
      expect(wrapper.find('.spinner').exists()).toBe(true)
      expect(wrapper.find('.loading p').text()).toBe('正在生成测评报告...')
    })
  })

  describe('API Integration', () => {
    it('should fetch questions on mount', async () => {
      await createWrapper()

      expect(mockFetchQuestions).toHaveBeenCalledWith('child')
    })
  })

  describe('Image Error Handling', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('should show fallback text after 3 failed image retries', async () => {
      const questionsWithIllustration = [
        {
          questionNo: 1,
          content: '问题1',
          illustration: 'test.png',
          options: [{ label: 'A', text: '选项1' }]
        }
      ]
      mockFetchQuestions.mockResolvedValue({ questions: questionsWithIllustration })
      mockStoreState.questions = questionsWithIllustration
      mockStoreState.currentQuestion = questionsWithIllustration[0]
      mockStoreState.currentQuestionIndex = 0
      wrapper = await createWrapper()
      await flushPromises()

      const img = wrapper.find('.illustration img')
      expect(img.exists()).toBe(true)

      for (let i = 0; i < 4; i++) {
        await img.trigger('error')
        await vi.advanceTimersByTime(1100)
        await wrapper.vm.$nextTick()
      }
      await flushPromises()
      await wrapper.vm.$nextTick()
      expect(wrapper.find('.image-fallback').exists()).toBe(true)
      expect(wrapper.find('.image-fallback').text()).toBe('问题1')
    })

    it('should reset retry count and hide fallback on successful image load', async () => {
      const questionsWithIllustration = [
        {
          questionNo: 1,
          content: '问题1',
          illustration: 'test.png',
          options: [{ label: 'A', text: '选项1' }]
        }
      ]
      mockFetchQuestions.mockResolvedValue({ questions: questionsWithIllustration })
      mockStoreState.questions = questionsWithIllustration
      mockStoreState.currentQuestion = questionsWithIllustration[0]
      wrapper = await createWrapper()
      await flushPromises()

      const img = wrapper.find('.illustration img')
      await img.trigger('error')
      await img.trigger('load')

      expect(wrapper.find('.image-fallback').exists()).toBe(false)
    })

    it('should reset image states when question changes', async () => {
      const questionsWithIllustration = [
        {
          questionNo: 1,
          content: '问题1',
          illustration: 'test.png',
          options: [{ label: 'A', text: '选项1' }]
        },
        {
          questionNo: 2,
          content: '问题2',
          illustration: 'test2.png',
          options: [{ label: 'A', text: '选项1' }]
        }
      ]
      mockFetchQuestions.mockResolvedValue({ questions: questionsWithIllustration })
      mockStoreState.questions = questionsWithIllustration
      mockStoreState.currentQuestionIndex = 0
      mockStoreState.currentQuestion = questionsWithIllustration[0]
      wrapper = await createWrapper()
      await flushPromises()

      const img = wrapper.find('.illustration img')

      // Trigger 4 errors to set imageLoadFailed = true
      for (let i = 0; i < 4; i++) {
        await img.trigger('error')
        await vi.advanceTimersByTime(1100)
        await wrapper.vm.$nextTick()
      }
      await flushPromises()
      await wrapper.vm.$nextTick()
      expect(wrapper.find('.image-fallback').exists()).toBe(true)

      // Trigger load event to call handleImageLoad which resets state
      await img.trigger('load')
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.image-fallback').exists()).toBe(false)
    })
  })

  describe('Image Preloading', () => {
    it('should preload next question image for child version', async () => {
      const questionsWithIllustration = [
        {
          questionNo: 1,
          content: '问题1',
          illustration: 'q1.png',
          options: [{ label: 'A', text: '选项1' }]
        },
        {
          questionNo: 2,
          content: '问题2',
          illustration: 'q2.png',
          options: [{ label: 'A', text: '选项1' }]
        }
      ]
      mockFetchQuestions.mockResolvedValue({ questions: questionsWithIllustration })
      mockStoreState.questions = questionsWithIllustration
      mockStoreState.currentQuestion = questionsWithIllustration[0]
      mockStoreState.currentQuestionIndex = 0

      const originalImage = window.Image
      let capturedSrc = null
      window.Image = function() {
        this.src = ''
        Object.defineProperty(this, 'src', {
          set: (val) => { capturedSrc = val },
          get: () => capturedSrc
        })
      }

      wrapper = await createWrapper()
      await flushPromises()

      window.Image = originalImage

      expect(capturedSrc).toBe('/images/child/q2.png')
    })

    it('should not render illustration for teen version', async () => {
      const teenMockStoreState = {
        questions: mockQuestions,
        answers: {},
        currentQuestionIndex: 0,
        currentQuestion: mockQuestions[0],
        isLastQuestion: false
      }

      vi.doMock('../stores', () => ({
        useAssessmentStore: vi.fn(() => ({
          questions: teenMockStoreState.questions,
          answers: teenMockStoreState.answers,
          currentQuestionIndex: teenMockStoreState.currentQuestionIndex,
          currentQuestion: teenMockStoreState.currentQuestion,
          isLastQuestion: teenMockStoreState.isLastQuestion,
          setAnswer: mockSetAnswer,
          nextQuestion: mockNextQuestion,
          prevQuestion: mockPrevQuestion,
          fetchQuestions: mockFetchQuestions,
          submitAssessment: mockSubmitAssessment,
          resetAssessment: mockResetAssessment
        }))
      }))

      vi.doMock('vue-router', () => ({
        useRoute: vi.fn(() => ({
          params: { version: 'teen' }
        })),
        useRouter: vi.fn(() => ({
          push: mockPush
        }))
      }))

      wrapper = await createWrapper()

      expect(wrapper.find('.illustration').exists()).toBe(false)
    })
  })
})