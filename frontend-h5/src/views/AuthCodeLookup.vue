<template>
  <div class="auth-lookup-page" :class="themeClass">
    <div class="lookup-container">
      <div class="lookup-header">
        <button class="back-btn" @click="goBack">←</button>
        <h1>使用授权码查看报告</h1>
      </div>

      <div v-if="!result && !error" class="lookup-form-section">
        <div class="form-card">
          <div class="form-icon">🔑</div>
          <p class="form-desc">输入您之前获得的授权码，查看已绑定的测评报告</p>
          
          <form @submit.prevent="handleLookup" class="lookup-form">
            <div class="input-group">
              <input 
                v-model="authCode" 
                type="text" 
                placeholder="请输入授权码"
                :maxlength="16"
                :class="{ error: error }"
                :disabled="loading"
                autocomplete="off"
                spellcheck="false"
              />
              <p v-if="error" class="error-message">{{ error }}</p>
            </div>
            <button type="submit" :disabled="loading || authCode.length < 8" class="lookup-btn">
              <span v-if="loading" class="loading-text">查询中...</span>
              <span v-else>查看报告</span>
            </button>
          </form>

          <div class="form-hint">
            <p>授权码为8-16位字母或数字组合</p>
          </div>
        </div>
      </div>

      <div v-if="result" class="report-section">
        <div class="report-header">
          <h2 class="report-title">{{ titleText }}</h2>
          <div class="type-badge" :class="themeClass">
            <span class="badge-icon">{{ typeIcon }}</span>
            <span class="badge-text">{{ result.typeName }}</span>
          </div>
        </div>

        <div class="report-summary" :class="themeClass">
          <div class="score-circle" :class="themeClass">
            <svg class="score-ring" viewBox="0 0 100 100">
              <circle class="ring-bg" cx="50" cy="50" r="45" />
              <circle class="ring-progress" cx="50" cy="50" r="45" :style="ringStyle" />
            </svg>
            <div class="score-content">
              <span class="score">{{ result.score }}</span>
              <span class="label">总分</span>
            </div>
          </div>
          <div class="portrait-section">
            <p class="portrait">{{ result.portrait }}</p>
          </div>
        </div>

        <div class="report-content" v-if="result.reportContent">
          <div class="content-section" v-if="result.reportContent.traits">
            <h3>✨ {{ traitsTitle }}</h3>
            <p>{{ result.reportContent.traits }}</p>
          </div>

          <div class="content-section" v-if="result.reportContent.advantages">
            <h3>🌟 {{ advantagesTitle }}</h3>
            <ul>
              <li v-for="(adv, index) in result.reportContent.advantages" :key="index">{{ adv }}</li>
            </ul>
          </div>

          <div class="content-section" v-if="result.reportContent.weaknesses">
            <h3>🎯 {{ weaknessesTitle }}</h3>
            <ul>
              <li v-for="(weak, index) in result.reportContent.weaknesses" :key="index">{{ weak }}</li>
            </ul>
          </div>
        </div>

        <div class="report-actions">
          <BaseButton 
            :theme="buttonTheme" 
            variant="secondary" 
            size="lg" 
            @click="goBack"
          >
            <span>返回首页</span>
          </BaseButton>
        </div>
      </div>

      <div v-if="error && !result" class="error-section">
        <div class="error-card">
          <div class="error-icon">❌</div>
          <p class="error-text">{{ error }}</p>
          <button class="retry-btn" @click="resetForm">重新输入</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { assessmentService } from '../services/api.service'
import BaseButton from '../components/base/BaseButton.vue'

const router = useRouter()

const authCode = ref('')
const loading = ref(false)
const error = ref('')
const result = ref(null)

const themeClass = computed(() => {
  if (!result.value) return 'adventure'
  const mapping = {
    'child': 'adventure',
    'teen': 'challenge',
    'parent': 'professional'
  }
  return mapping[result.value.version] || 'adventure'
})

const buttonTheme = computed(() => themeClass.value)

const titleText = computed(() => {
  if (!result.value) return ''
  const titles = {
    'child': '探险报告',
    'teen': '闯关报告',
    'parent': '测评报告'
  }
  return titles[result.value.version] || '测评报告'
})

const typeIcon = computed(() => {
  if (!result.value) return '✨'
  const icons = {
    'child': '🧭',
    'teen': '🏆',
    'parent': '📊'
  }
  return icons[result.value.version] || '✨'
})

const traitsTitle = computed(() => {
  if (!result.value) return ''
  const titles = {
    'child': '探险特质',
    'teen': '核心特质',
    'parent': '核心特质'
  }
  return titles[result.value.version] || '核心特质'
})

const advantagesTitle = computed(() => {
  if (!result.value) return ''
  const titles = {
    'child': '天赋优势',
    'teen': '优势天赋',
    'parent': '教育优势'
  }
  return titles[result.value.version] || '优势'
})

const weaknessesTitle = computed(() => {
  if (!result.value) return ''
  const titles = {
    'child': '成长建议',
    'teen': '进阶空间',
    'parent': '提升建议'
  }
  return titles[result.value.version] || '成长空间'
})

const ringStyle = computed(() => {
  const score = result.value?.score || 0
  const maxScore = result.value?.version === 'parent' ? 32 : 
                   result.value?.version === 'teen' ? 30 : 45
  const circumference = 2 * Math.PI * 45
  const offset = circumference - (score / maxScore) * circumference
  return {
    strokeDasharray: `${circumference}`,
    strokeDashoffset: `${offset}`
  }
})

const handleLookup = async () => {
  const codeRegex = /^[a-zA-Z0-9]{8,16}$/
  
  if (!codeRegex.test(authCode.value)) {
    if (authCode.value.length < 8) {
      error.value = '授权码长度不足8位'
    } else {
      error.value = '授权码只能包含字母和数字'
    }
    return
  }
  
  loading.value = true
  error.value = ''
  
  try {
    const response = await assessmentService.getAssessmentByAuthCode(authCode.value)
    if (response.data && response.data.data) {
      result.value = response.data.data
    }
  } catch (err) {
    const errorMsg = err.response?.data?.message || err.message || '查询失败'
    error.value = errorMsg
  } finally {
    loading.value = false
  }
}

const resetForm = () => {
  authCode.value = ''
  error.value = ''
  result.value = null
}

const goBack = () => {
  router.push('/')
}
</script>

<style lang="scss" scoped>
$adventure-primary: #FF6B35;
$adventure-secondary: #FFD93D;
$adventure-bg: #FFF9F0;
$adventure-text: #5D4E37;

$challenge-primary: #3B82F6;
$challenge-secondary: #06B6D4;
$challenge-bg: #1E293B;
$challenge-text: #F8FAFC;

$professional-primary: #1E3A5F;
$professional-secondary: #0D9488;
$professional-bg: #F3F4F6;
$professional-text: #1E293B;

.auth-lookup-page {
  min-height: 100vh;
  padding: 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);

  &.adventure {
    background: linear-gradient(135deg, $adventure-bg 0%, #FFE4CC 100%);
  }

  &.challenge {
    background: linear-gradient(135deg, $challenge-bg 0%, #0F172A 100%);
  }

  &.professional {
    background: linear-gradient(135deg, $professional-bg 0%, #E5E7EB 100%);
  }
}

.lookup-container {
  max-width: 480px;
  margin: 0 auto;
}

.lookup-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;

  h1 {
    font-size: 20px;
    font-weight: 600;
    color: white;
  }

  .adventure & h1,
  .challenge & h1,
  .professional & h1 {
    color: #333;
  }
}

.back-btn {
  width: 40px;
  height: 40px;
  border: none;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  font-size: 18px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;

  &:hover {
    background: rgba(255, 255, 255, 0.3);
  }

  .adventure &,
  .challenge &,
  .professional & {
    background: rgba(0, 0, 0, 0.1);
    color: #333;

    &:hover {
      background: rgba(0, 0, 0, 0.15);
    }
  }
}

.form-card {
  background: white;
  border-radius: 20px;
  padding: 32px 24px;
  text-align: center;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.1);
}

.form-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.form-desc {
  font-size: 14px;
  color: #666;
  margin-bottom: 24px;
  line-height: 1.6;
}

.lookup-form {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .input-group {
    position: relative;

    input {
      width: 100%;
      padding: 16px 20px;
      font-size: 16px;
      border: 2px solid #e5e7eb;
      border-radius: 12px;
      outline: none;
      transition: all 0.3s ease;
      text-align: center;
      letter-spacing: 4px;
      font-size: 18px;
      font-family: 'Courier New', monospace;

      &:focus {
        border-color: #667eea;
        box-shadow: 0 0 0 4px rgba(102, 126, 234, 0.1);
      }

      &.error {
        border-color: #EF4444;
        animation: shake 0.5s ease;
      }

      &:disabled {
        background: #f9fafb;
        cursor: not-allowed;
      }

      &::placeholder {
        letter-spacing: 1px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #9ca3af;
      }
    }

    .error-message {
      margin-top: 8px;
      font-size: 13px;
      color: #EF4444;
      text-align: center;
    }
  }

  .lookup-btn {
    width: 100%;
    padding: 16px 24px;
    font-size: 16px;
    font-weight: 600;
    color: white;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    border: none;
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.3s ease;

    &:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(102, 126, 234, 0.3);
    }

    &:disabled {
      background: #d1d5db;
      cursor: not-allowed;
    }
  }
}

.form-hint {
  margin-top: 16px;

  p {
    font-size: 12px;
    color: #9ca3af;
  }
}

.report-section {
  background: white;
  border-radius: 20px;
  padding: 24px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.1);
}

.report-header {
  text-align: center;
  margin-bottom: 24px;

  .report-title {
    font-size: 24px;
    font-weight: 700;
    margin-bottom: 12px;
    color: #333;
  }
}

.type-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 20px;
  border-radius: 50px;
  font-weight: 600;
  font-size: 14px;

  &.adventure {
    background: linear-gradient(135deg, $adventure-primary 0%, darken($adventure-primary, 10%) 100%);
    color: white;
  }

  &.challenge {
    background: linear-gradient(135deg, $challenge-primary 0%, $challenge-secondary 100%);
    color: white;
  }

  &.professional {
    background: linear-gradient(135deg, $professional-primary 0%, lighten($professional-primary, 15%) 100%);
    color: white;
  }
}

.report-summary {
  background: #f9f9f9;
  border-radius: 16px;
  padding: 24px;
  margin-bottom: 20px;
  text-align: center;

  &.challenge {
    background: rgba(255, 255, 255, 0.1);
  }
}

.score-circle {
  position: relative;
  width: 120px;
  height: 120px;
  margin: 0 auto 16px;

  .score-ring {
    width: 100%;
    height: 100%;
    transform: rotate(-90deg);
  }

  .ring-bg {
    fill: none;
    stroke: #E5E7EB;
    stroke-width: 8;

    .challenge & {
      stroke: rgba(255, 255, 255, 0.2);
    }
  }

  .ring-progress {
    fill: none;
    stroke-width: 8;
    stroke-linecap: round;
    transition: stroke-dashoffset 1s ease;

    .adventure & {
      stroke: $adventure-primary;
    }

    .challenge & {
      stroke: $challenge-secondary;
    }

    .professional & {
      stroke: $professional-primary;
    }
  }
}

.score-content {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);

  .score {
    font-size: 32px;
    font-weight: 800;
    color: #333;

    .challenge & {
      color: white;
    }
  }

  .label {
    font-size: 12px;
    color: #9ca3af;
  }
}

.portrait {
  font-size: 14px;
  line-height: 1.6;
  color: #666;
  font-style: italic;
}

.report-content {
  margin-top: 20px;

  .content-section {
    margin-bottom: 20px;

    h3 {
      font-size: 16px;
      margin-bottom: 12px;
      color: #333;
    }

    p {
      font-size: 14px;
      line-height: 1.8;
      color: #555;
    }

    ul {
      list-style: none;
      padding: 0;
      margin: 0;

      li {
        font-size: 14px;
        line-height: 1.8;
        color: #555;
        padding: 8px 0;
        border-bottom: 1px solid #f0f0f0;

        &:last-child {
          border-bottom: none;
        }

        &::before {
          content: '▸ ';
          color: #667eea;
        }
      }
    }
  }
}

.report-actions {
  margin-top: 24px;
  display: flex;
  justify-content: center;
}

.error-section {
  margin-top: 20px;
}

.error-card {
  background: white;
  border-radius: 20px;
  padding: 40px 24px;
  text-align: center;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.1);
}

.error-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.error-text {
  font-size: 14px;
  color: #EF4444;
  margin-bottom: 24px;
}

.retry-btn {
  padding: 12px 32px;
  font-size: 14px;
  font-weight: 600;
  color: white;
  background: #667eea;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.3s ease;

  &:hover {
    background: #5a6fd6;
  }
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  10%, 30%, 50%, 70%, 90% { transform: translateX(-4px); }
  20%, 40%, 60%, 80% { transform: translateX(4px); }
}
</style>
