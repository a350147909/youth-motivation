import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAssessmentStore, useAuthStore } from '../stores'

const mockFns = {
  get: vi.fn(),
  post: vi.fn()
}

vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => ({
      get: (...args) => mockFns.get(...args),
      post: (...args) => mockFns.post(...args),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() }
      }
    }))
  }
}))

describe('useAssessmentStore', () => {
  let store

  beforeEach(() => {
    setActivePinia(createPinia())
    store = useAssessmentStore()
    vi.clearAllMocks()
  })

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      expect(store.currentVersion).toBeNull()
      expect(store.questions).toEqual([])
      expect(store.answers).toEqual({})
      expect(store.currentQuestionIndex).toBe(0)
      expect(store.assessmentResult).toBeNull()
      expect(store.loading).toBe(false)
    })
  })

  describe('Getters', () => {
    it('should return undefined for currentQuestion when no questions', () => {
      expect(store.currentQuestion).toBeUndefined()
    })

    it('should return correct currentQuestion', () => {
      store.questions = [
        { questionNo: 1, content: 'Question 1' },
        { questionNo: 2, content: 'Question 2' }
      ]
      store.currentQuestionIndex = 1
      expect(store.currentQuestion.questionNo).toBe(2)
    })

    it('should return correct progress', () => {
      store.questions = [{}, {}, {}]
      store.currentQuestionIndex = 1
      expect(store.progress).toEqual({ current: 2, total: 3 })
    })

    it('should correctly identify first question', () => {
      store.currentQuestionIndex = 0
      expect(store.isFirstQuestion).toBe(true)
      store.currentQuestionIndex = 1
      expect(store.isFirstQuestion).toBe(false)
    })

    it('should correctly identify last question', () => {
      store.questions = [{}, {}, {}]
      store.currentQuestionIndex = 2
      expect(store.isLastQuestion).toBe(true)
      store.currentQuestionIndex = 1
      expect(store.isLastQuestion).toBe(false)
    })
  })

  describe('Actions', () => {
    describe('setVersion', () => {
      it('should set current version', () => {
        store.setVersion('child')
        expect(store.currentVersion).toBe('child')
      })
    })

    describe('setAnswer', () => {
      it('should add answer to answers object', () => {
        store.setAnswer(1, 'A')
        expect(store.answers[1]).toBe('A')
      })

      it('should overwrite existing answer', () => {
        store.setAnswer(1, 'A')
        store.setAnswer(1, 'B')
        expect(store.answers[1]).toBe('B')
      })
    })

    describe('nextQuestion', () => {
      it('should increment currentQuestionIndex', () => {
        store.questions = [{}, {}, {}]
        store.nextQuestion()
        expect(store.currentQuestionIndex).toBe(1)
      })

      it('should not increment past last question', () => {
        store.questions = [{}, {}]
        store.currentQuestionIndex = 1
        store.nextQuestion()
        expect(store.currentQuestionIndex).toBe(1)
      })
    })

    describe('prevQuestion', () => {
      it('should decrement currentQuestionIndex', () => {
        store.currentQuestionIndex = 2
        store.prevQuestion()
        expect(store.currentQuestionIndex).toBe(1)
      })

      it('should not decrement below zero', () => {
        store.prevQuestion()
        expect(store.currentQuestionIndex).toBe(0)
      })
    })

    describe('resetAssessment', () => {
      it('should reset all assessment data', () => {
        store.questions = [{ questionNo: 1 }]
        store.answers = { 1: 'A' }
        store.currentQuestionIndex = 2
        store.assessmentResult = { score: 80 }

        store.resetAssessment()

        expect(store.questions).toEqual([])
        expect(store.answers).toEqual({})
        expect(store.currentQuestionIndex).toBe(0)
        expect(store.assessmentResult).toBeNull()
      })
    })

    describe('fetchQuestions', () => {
      it('should set loading to true while fetching', async () => {
        mockFns.get.mockImplementation(() => new Promise(() => {}))
        store.fetchQuestions('child')
        expect(store.loading).toBe(true)
      })

      it('should fetch questions and update state on success', async () => {
        const mockQuestions = [
          { questionNo: 1, content: 'Question 1' },
          { questionNo: 2, content: 'Question 2' }
        ]
        mockFns.get.mockResolvedValue({
          data: { data: { questions: mockQuestions } }
        })

        const result = await store.fetchQuestions('child')

        expect(store.questions).toEqual(mockQuestions)
        expect(store.currentVersion).toBe('child')
        expect(store.loading).toBe(false)
        expect(result.questions).toEqual(mockQuestions)
      })

      it('should throw error on failed fetch', async () => {
        mockFns.get.mockRejectedValue(new Error('Network error'))
        await expect(store.fetchQuestions('child')).rejects.toThrow()
        expect(store.loading).toBe(false)
      })
    })

    describe('submitAssessment', () => {
      it('should set loading to true while submitting', async () => {
        store.currentVersion = 'child'
        store.answers = { 1: 'A' }
        mockFns.post.mockImplementation(() => new Promise(() => {}))
        store.submitAssessment()
        expect(store.loading).toBe(true)
      })

      it('should submit assessment and store result', async () => {
        store.currentVersion = 'child'
        store.answers = { 1: 'A', 2: 'B' }
        const mockResult = {
          assessmentId: 'test-id-123',
          score: 85,
          type: 'explorer'
        }
        mockFns.post.mockResolvedValue({
          data: { data: mockResult }
        })

        const result = await store.submitAssessment()

        expect(store.assessmentResult).toEqual(mockResult)
        expect(store.loading).toBe(false)
        expect(result).toEqual(mockResult)
      })

      it('should throw error on failed submission', async () => {
        store.currentVersion = 'child'
        store.answers = {}
        mockFns.post.mockRejectedValue(new Error('Network error'))
        await expect(store.submitAssessment()).rejects.toThrow()
        expect(store.loading).toBe(false)
      })
    })

    describe('validateAuthCode', () => {
      it('should validate auth code and return result', async () => {
        const mockResponse = { valid: true, assessmentId: 'test-123' }
        mockFns.post.mockResolvedValue({
          data: { data: mockResponse }
        })

        const result = await store.validateAuthCode('AUTHCODE123', 'test-123')

        expect(mockFns.post).toHaveBeenCalledWith('/auth-codes/validate', {
          code: 'AUTHCODE123',
          assessmentId: 'test-123'
        })
        expect(result).toEqual(mockResponse)
      })

      it('should throw error on invalid code', async () => {
        mockFns.post.mockRejectedValue(new Error('Not found'))
        await expect(store.validateAuthCode('INVALID', 'test')).rejects.toThrow()
      })
    })

    describe('getSiblingAssessment', () => {
      it('should fetch sibling assessment data', async () => {
        const mockSibling = { assessmentId: 'sibling-123', version: 'parent' }
        mockFns.get.mockResolvedValue({
          data: { data: mockSibling }
        })

        const result = await store.getSiblingAssessment('child-123')

        expect(mockFns.get).toHaveBeenCalledWith('/assessments/child-123/sibling')
        expect(result).toEqual(mockSibling)
      })
    })

    describe('getComboReport', () => {
      it('should fetch combo report data', async () => {
        const mockComboReport = {
          parentResult: { score: 80 },
          childResult: { score: 90 },
          analysis: 'Great match'
        }
        mockFns.get.mockResolvedValue({
          data: { data: mockComboReport }
        })

        const result = await store.getComboReport('parent-123')

        expect(mockFns.get).toHaveBeenCalledWith('/assessments/parent-123/combo-report')
        expect(result).toEqual(mockComboReport)
      })
    })
  })
})

describe('useAuthStore', () => {
  let store

  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    store = useAuthStore()
    vi.clearAllMocks()
  })

  describe('Initial State', () => {
    it('should have correct initial state when no token', () => {
      expect(store.visitorToken).toBeNull()
      expect(store.isAuthenticated).toBe(false)
    })

    it('should read token from localStorage on init', () => {
      localStorage.setItem('visitorToken', 'existing-token')
      setActivePinia(createPinia())
      const newStore = useAuthStore()
      expect(newStore.visitorToken).toBe('existing-token')
      expect(newStore.isAuthenticated).toBe(true)
    })
  })

  describe('initDeviceAuth', () => {
    it('should authenticate device and store token', async () => {
      const mockResponse = { visitorToken: 'new-token-123', visitorId: 'visitor-abc' }
      mockFns.post.mockResolvedValue({
        data: { data: mockResponse }
      })

      const result = await store.initDeviceAuth('visitor-abc')

      expect(mockFns.post).toHaveBeenCalledWith('/auth/device', { visitorId: 'visitor-abc' })
      expect(store.visitorToken).toBe('new-token-123')
      expect(store.isAuthenticated).toBe(true)
      expect(localStorage.getItem('visitorToken')).toBe('new-token-123')
      expect(result).toEqual(mockResponse)
    })

    it('should pass source parameter when provided', async () => {
      mockFns.post.mockResolvedValue({
        data: { data: { visitorToken: 'new-token-456' } }
      })

      await store.initDeviceAuth('visitor-abc', 'share')

      expect(mockFns.post).toHaveBeenCalledWith('/auth/device', { visitorId: 'visitor-abc', source: 'share' })
    })

    it('should throw error on auth failure', async () => {
      mockFns.post.mockRejectedValue(new Error('Auth failed'))
      await expect(store.initDeviceAuth('visitor-abc')).rejects.toThrow()
    })
  })
})
