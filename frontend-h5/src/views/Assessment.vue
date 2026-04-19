<template>
  <div class="assessment-page" :class="version">
    <div class="header">
      <button class="back-btn" @click="goBack">← 返回</button>
      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: progressPercent + '%' }"></div>
      </div>
      <span class="progress-text">{{ currentIndex + 1 }}/{{ questions.length }}</span>
    </div>

    <div class="content" v-if="currentQuestion">
      <div class="illustration" v-if="version === 'child' && currentQuestion.illustration">
        <img
          v-show="!imageLoadFailed"
          :src="getIllustrationUrl(currentQuestion.illustration)"
          :alt="currentQuestion.content"
          @error="handleImageError"
          @load="handleImageLoad"
        >
        <div v-if="imageLoadFailed" class="image-fallback">
          {{ currentQuestion.content }}
        </div>
      </div>

      <div class="question">
        <h2>{{ currentQuestion.content }}</h2>
      </div>

      <div class="options">
        <div
          v-for="option in currentQuestion.options"
          :key="option.label"
          class="option"
          :class="{ selected: answers[currentQuestion.questionNo] === option.label }"
          @click="selectOption(option.label)"
        >
          <span class="option-label">{{ option.label }}</span>
          <span class="option-text">{{ option.text }}</span>
        </div>
      </div>
    </div>

    <div class="footer">
      <div v-if="errorMessage" class="error-banner">{{ errorMessage }}</div>
      <button 
        class="btn-prev" 
        v-if="currentIndex > 0"
        :disabled="submitting"
        @click="prevQuestion"
      >
        上一题
      </button>
      <button 
        class="btn-next"
        :disabled="!answers[currentQuestion?.questionNo] || submitting"
        @click="nextOrSubmit"
      >
        {{ isLast ? '完成测评' : '下一题' }}
      </button>
    </div>

    <div class="loading" v-if="submitting">
      <div class="spinner"></div>
      <p>正在生成测评报告...</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAssessmentStore } from '../stores'
import { saveProgress, loadProgress, clearProgress } from '../utils/storage'

const route = useRoute()
const router = useRouter()
const store = useAssessmentStore()

const version = computed(() => route.params.version)
const questions = computed(() => store.questions)
const answers = computed(() => store.answers)
const currentIndex = computed(() => store.currentQuestionIndex)
const currentQuestion = computed(() => store.currentQuestion)
const isLast = computed(() => store.isLastQuestion)
const progressPercent = computed(() => ((currentIndex.value + 1) / questions.value.length) * 100)

const submitting = ref(false)
const autoAdvancing = ref(false)
const autoAdvanceTimeout = ref(null)
const errorMessage = ref('')
const imageRetryCount = ref(0)
const imageLoadFailed = ref(false)

// Reset and re-fetch when version changes (handles navigation between child/teen/parent)
watch(version, async (newVersion) => {
  if (newVersion) {
    store.resetAssessment()
    await store.fetchQuestions(newVersion)
  }
}, { immediate: false })

onMounted(async () => {
  store.resetAssessment()  // Ensure clean state on mount
  await store.fetchQuestions(version.value)

  const saved = loadProgress(version.value)
  if (saved && saved.version === version.value) {
    if (saved.answers && Object.keys(saved.answers).length > 0) {
      const confirmed = confirm('检测到未完成的测评，是否继续？')
      if (confirmed) {
        store.answers = saved.answers
        store.currentQuestionIndex = saved.currentIndex || 0
      }
    }
  }
})

const getIllustrationUrl = (filename) => {
  return `/images/child/${filename}`
}

const handleImageError = (event) => {
  if (imageRetryCount.value < 3) {
    imageRetryCount.value++
    setTimeout(() => {
      if (event.target) {
        const baseUrl = getIllustrationUrl(currentQuestion.value.illustration)
        event.target.src = `${baseUrl}?retry=${imageRetryCount.value}_${Date.now()}`
      }
    }, 1000)
  } else {
    imageLoadFailed.value = true
  }
}

const handleImageLoad = (event) => {
  const currentUrl = getIllustrationUrl(currentQuestion.value?.illustration)
  const loadedSrc = event.target?.getAttribute('src')
  const loadedUrl = loadedSrc?.split('?')[0]
  if (loadedUrl === currentUrl || !loadedUrl) {
    imageRetryCount.value = 0
    imageLoadFailed.value = false
  }
}

// Preload next question's image for child version
watch(currentIndex, (newIndex) => {
  if (version.value === 'child' && questions.value.length > 0 && newIndex < questions.value.length - 1) {
    const nextQuestion = questions.value[newIndex + 1]
    if (nextQuestion?.illustration) {
      const preloadImg = new Image()
      preloadImg.src = getIllustrationUrl(nextQuestion.illustration)
    }
  }
}, { immediate: true })

// Reset image states when question changes
watch(currentQuestion, () => {
  imageRetryCount.value = 0
  imageLoadFailed.value = false
})

const selectOption = (label) => {
  if (autoAdvancing.value) return
  store.setAnswer(currentQuestion.value.questionNo, label)
  saveProgress(version.value, store.answers, store.currentQuestionIndex)
  
  // Auto-advance to next question after a short delay (unless it's the last question)
  if (!isLast.value) {
    autoAdvancing.value = true
    autoAdvanceTimeout.value = setTimeout(() => {
      try {
        store.nextQuestion()
        saveProgress(version.value, store.answers, store.currentQuestionIndex)
      } finally {
        autoAdvanceTimeout.value = null
        autoAdvancing.value = false
      }
    }, 300)
  }
}

const prevQuestion = () => {
  if (autoAdvanceTimeout.value) {
    clearTimeout(autoAdvanceTimeout.value)
    autoAdvanceTimeout.value = null
    autoAdvancing.value = false
  }
  store.prevQuestion()
}

const nextOrSubmit = async () => {
  if (submitting.value) return
  if (isLast.value) {
    await submitAssessment()
  } else {
    store.nextQuestion()
  }
}

const submitAssessment = async () => {
  submitting.value = true
  errorMessage.value = ''
  try {
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('TIMEOUT')), 3000)
    })
    const result = await Promise.race([
      store.submitAssessment(),
      timeoutPromise
    ])
    clearProgress(version.value)
    router.push({ path: `/report/${result.assessmentId}`, query: route.query }).catch(() => {
      errorMessage.value = '提交失败，请重试'
    })
  } catch (error) {
    if (error.message === 'TIMEOUT') {
      errorMessage.value = '提交超时，请检查网络后重试'
    } else {
      errorMessage.value = '提交失败，请重试'
    }
  } finally {
    submitting.value = false
  }
}

const goBack = () => {
  router.push('/')
}
</script>

<style lang="scss" scoped>
.assessment-page {
  min-height: 100vh;
  background: #f5f5f5;
  display: flex;
  flex-direction: column;

  &.child {
    .progress-fill { background: var(--theme-child-primary, #FF6B35); }
    .option.selected { border-color: var(--theme-child-primary, #FF6B35); background: #FFF3E0; }
    .btn-next { background: var(--theme-child-primary, #FF6B35); }
  }

  &.teen {
    .progress-fill { background: var(--theme-teen-primary, #3B82F6); }
    .option.selected { border-color: var(--theme-teen-primary, #3B82F6); background: #EFF6FF; }
    .btn-next { background: var(--theme-teen-primary, #3B82F6); }
  }

  &.parent {
    .progress-fill { background: var(--theme-parent-primary, #1E3A5F); }
    .option.selected { border-color: var(--theme-parent-primary, #1E3A5F); background: #ECEFF1; }
    .btn-next { background: var(--theme-parent-primary, #1E3A5F); }
  }
}

.header {
  display: flex;
  align-items: center;
  padding: 16px;
  background: white;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);

  .back-btn {
    background: none;
    border: none;
    font-size: 16px;
    color: #666;
    cursor: pointer;
    padding: 8px;
    touch-action: manipulation;
  }

  .progress-bar {
    flex: 1;
    height: 8px;
    background: #e0e0e0;
    border-radius: 4px;
    margin: 0 16px;
    overflow: hidden;

    .progress-fill {
      height: 100%;
      border-radius: 4px;
      transition: width 0.3s ease;
    }
  }

  .progress-text {
    font-size: 14px;
    color: #666;
    min-width: 50px;
    text-align: right;
  }
}

.content {
  flex: 1;
  padding: 20px;
  overflow-y: auto;

  .illustration {
    text-align: center;
    margin-bottom: 24px;

    img {
      max-width: 100%;
      max-height: 250px;
      border-radius: 12px;
    }

    .image-fallback {
      padding: 20px;
      background: #f0f0f0;
      border-radius: 12px;
      font-size: 14px;
      color: #666;
      line-height: 1.5;
    }
  }

  .question {
    margin-bottom: 24px;

    h2 {
      font-size: 18px;
      line-height: 1.6;
      color: #333;
    }
  }

  .options {
    display: flex;
    flex-direction: column;
    gap: 12px;

    .option {
      display: flex;
      align-items: center;
      padding: 16px;
      background: white;
      border-radius: 12px;
      border: 2px solid transparent;
      cursor: pointer;
      transition: border-color 0.2s, background-color 0.2s, box-shadow 0.2s;
      box-shadow: 0 2px 8px rgba(0,0,0,0.05);
      touch-action: manipulation;

      &:hover {
        box-shadow: 0 4px 12px rgba(0,0,0,0.1);
      }

      .option-label {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: #f0f0f0;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        margin-right: 12px;
        flex-shrink: 0;
      }

      .option-text {
        font-size: 15px;
        line-height: 1.5;
        color: #333;
      }

      &.selected {
        .option-label {
          background: #333;
          color: white;
        }
      }
    }
  }
}

.footer {
  display: flex;
  gap: 12px;
  padding: 16px;
  background: white;
  box-shadow: 0 -2px 8px rgba(0,0,0,0.1);

  button {
    flex: 1;
    padding: 14px 24px;
    border-radius: 8px;
    font-size: 16px;
    cursor: pointer;
    transition: background-color 0.2s, box-shadow 0.2s;
    border: none;

    &.btn-prev {
      background: #f0f0f0;
      color: #666;
    }

    &.btn-next {
      color: white;
      font-weight: bold;
      touch-action: manipulation;

      &:disabled {
        background: #ccc;
        cursor: not-allowed;
        pointer-events: none;
      }
    }
  }
}

.loading {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255,255,255,0.95);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 1000;

  .spinner {
    width: 50px;
    height: 50px;
    border: 4px solid #f0f0f0;
    border-top-color: #667eea;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }

  p {
    margin-top: 16px;
    color: #666;
  }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.error-banner {
  width: 100%;
  padding: 10px 16px;
  background: #FEF2F2;
  color: #EF4444;
  border-radius: 8px;
  font-size: 14px;
  text-align: center;
  margin-bottom: 8px;
}
</style>
