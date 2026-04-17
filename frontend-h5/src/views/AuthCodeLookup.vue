<template>
  <div class="auth-lookup-page">
    <div class="lookup-container">
      <div class="lookup-header">
        <button class="back-btn" @click="goBack">←</button>
        <h1>使用授权码查看报告</h1>
      </div>

      <div class="lookup-form-section">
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

      <div v-if="error" class="error-section">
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
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { assessmentService } from '../services/api.service'
import { sessionStorageSet } from '../utils/storage'

const router = useRouter()

const authCode = ref('')
const loading = ref(false)
const error = ref('')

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
      const data = response.data.data
      const assessmentId = data.id

      if (data.isComboCode) {
        sessionStorageSet(`report-${assessmentId}`, JSON.stringify(data))
        if (data.siblingReport) {
          sessionStorageSet(`report-${data.siblingAssessmentId}`, JSON.stringify(data.siblingReport))
        }
        const query = { combo: 'true' }
        if (data.siblingAssessmentId) {
          query.siblingId = String(data.siblingAssessmentId)
          query.siblingVersion = data.siblingVersion
        }
        router.push({ path: `/report/${assessmentId}`, query })
      } else {
        // Store report data for E/T/P codes too
        sessionStorageSet(`report-${assessmentId}`, JSON.stringify(data))
        router.push(`/report/${assessmentId}`)
      }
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
}

const goBack = () => {
  router.push('/')
}
</script>

<style lang="scss" scoped>
.auth-lookup-page {
  min-height: 100vh;
  padding: 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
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
      font-size: 18px;
      border: 2px solid #e5e7eb;
      border-radius: 12px;
      outline: none;
      transition: all 0.3s ease;
      text-align: center;
      letter-spacing: 4px;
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
