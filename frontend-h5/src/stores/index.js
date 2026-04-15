import { defineStore } from 'pinia'
import axios from 'axios'

const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1'

const api = axios.create({
  baseURL: API_BASE,
  timeout: 10000
})

// 请求拦截器添加token
api.interceptors.request.use(config => {
  const token = localStorage.getItem('visitorToken')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const useAssessmentStore = defineStore('assessment', {
  state: () => ({
    currentVersion: null,
    questions: [],
    answers: {},
    currentQuestionIndex: 0,
    assessmentResult: null,
    loading: false
  }),

  getters: {
    currentQuestion: (state) => state.questions[state.currentQuestionIndex],
    progress: (state) => ({
      current: state.currentQuestionIndex + 1,
      total: state.questions.length
    }),
    isFirstQuestion: (state) => state.currentQuestionIndex === 0,
    isLastQuestion: (state) => state.currentQuestionIndex === state.questions.length - 1
  },

  actions: {
    setVersion(version) {
      this.currentVersion = version
    },

    setAnswer(questionNo, answer) {
      this.answers = { ...this.answers, [questionNo]: answer }
    },

    nextQuestion() {
      if (this.currentQuestionIndex < this.questions.length - 1) {
        this.currentQuestionIndex++
      }
    },

    prevQuestion() {
      if (this.currentQuestionIndex > 0) {
        this.currentQuestionIndex--
      }
    },

    resetAssessment() {
      this.questions = []
      this.answers = {}
      this.currentQuestionIndex = 0
      this.assessmentResult = null
    },

    async fetchQuestions(version) {
      this.loading = true
      try {
        const response = await api.get(`/questions/${version}`)
        this.questions = response.data.data.questions
        this.currentVersion = version
        return response.data.data
      } catch (error) {
        console.error('Failed to fetch questions:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async submitAssessment() {
      this.loading = true
      try {
        const response = await api.post('/assessments', {
          version: this.currentVersion,
          answers: this.answers
        })
        this.assessmentResult = response.data.data
        return response.data.data
      } catch (error) {
        console.error('Failed to submit assessment:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async validateAuthCode(code, assessmentId) {
      try {
        const response = await api.post('/auth-codes/validate', {
          code,
          assessmentId
        })
        return response.data.data
      } catch (error) {
        console.error('Failed to validate auth code:', error)
        throw error
      }
    },

    async getSiblingAssessment(assessmentId) {
      try {
        const response = await api.get(`/assessments/${assessmentId}/sibling`)
        return response.data.data
      } catch (error) {
        console.error('Failed to get sibling assessment:', error)
        throw error
      }
    },

    async getComboReport(assessmentId) {
      try {
        const response = await api.get(`/assessments/${assessmentId}/combo-report`)
        return response.data.data
      } catch (error) {
        console.error('Failed to get combo report:', error)
        throw error
      }
    },

    clearAssessmentResult() {
      this.assessmentResult = null
    }
  }
})

export const useAuthStore = defineStore('auth', {
  state: () => ({
    visitorToken: localStorage.getItem('visitorToken'),
    isAuthenticated: !!localStorage.getItem('visitorToken')
  }),

  actions: {
    async initDeviceAuth(visitorId) {
      try {
        const response = await api.post('/auth/device', { visitorId })
        const { visitorToken } = response.data.data
        this.visitorToken = visitorToken
        this.isAuthenticated = true
        localStorage.setItem('visitorToken', visitorToken)
        return response.data.data
      } catch (error) {
        console.error('Device auth failed:', error)
        throw error
      }
    }
  }
})