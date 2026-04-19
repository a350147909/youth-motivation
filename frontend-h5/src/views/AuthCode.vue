<template>
  <div class="auth-code-page" :class="version">
    <div class="auth-card">
      <div class="card-header">
        <div class="icon-lock">🔐</div>
        <h2>解锁完整报告</h2>
        <p>输入授权码查看详细分析和建议</p>
      </div>
      
      <AuthCodeInput
        :theme="version"
        :loading="loading"
        :error="errorMessage"
        placeholder="请输入授权码"
        @submit="handleSubmit"
      />

      <div class="hint">
        <p>授权码为8-16位字母或数字组合</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { authService } from '../services/api.service'
import AuthCodeInput from '../components/AuthCodeInput.vue'

const props = defineProps({
  assessmentId: { 
    type: String, 
    required: true 
  },
  version: { 
    type: String, 
    default: 'child',
    validator: (v) => ['child', 'teen', 'parent'].includes(v)
  }
})

const emit = defineEmits(['success', 'error'])

const router = useRouter()
const loading = ref(false)
const errorMessage = ref('')

const handleSubmit = async (code) => {
  loading.value = true
  errorMessage.value = ''
  
  try {
    const result = await authService.validateAuthCode(code, props.assessmentId)
    emit('success', result.data)
    if (result.data?.data?.assessmentId) {
      router.push(`/report/${result.data.data.assessmentId}`)
    }
  } catch (error) {
    const errorMsg = error.response?.data?.message || error.message || '验证失败'
    
    if (error.response?.status === 404) {
      errorMessage.value = '授权码不存在'
    } else if (error.response?.status === 409) {
      errorMessage.value = '授权码已被使用'
    } else if (error.response?.status === 410) {
      errorMessage.value = '授权码已过期'
    } else {
      errorMessage.value = errorMsg
    }
    
    emit('error', { message: errorMessage.value, error })
  } finally {
    loading.value = false
  }
}
</script>

<style lang="scss" scoped>
.auth-code-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);

  &.child {
    --theme-primary: var(--theme-child-primary, #FF6B35);
    --theme-secondary: var(--theme-child-secondary, #FFD93D);
    --theme-bg: var(--theme-child-bg, #FFF9F0);
    background: linear-gradient(135deg, var(--theme-child-bg, #FFF9F0) 0%, #FFE4CC 100%);
  }

  &.teen {
    --theme-primary: var(--theme-teen-primary, #3B82F6);
    --theme-secondary: var(--theme-teen-secondary, #06B6D4);
    --theme-bg: var(--theme-teen-bg, #1E293B);
    background: linear-gradient(135deg, var(--theme-teen-bg, #1E293B) 0%, #0f172a 100%);

    .auth-card {
      background: rgba(255, 255, 255, 0.95);
      
      h2, p {
        color: #1E293B;
      }
    }
  }

  &.parent {
    --theme-primary: var(--theme-parent-primary, #1E3A5F);
    --theme-secondary: var(--theme-parent-secondary, #0D9488);
    --theme-bg: var(--theme-parent-bg, #F3F4F6);
    background: linear-gradient(135deg, var(--theme-parent-bg, #F3F4F6) 0%, #d1d5db 100%);
  }
}

.auth-card {
  width: 100%;
  max-width: 400px;
  padding: 40px 32px;
  background: white;
  border-radius: 20px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.1);
  animation: slideUp 0.4s ease-out;
}

.card-header {
  text-align: center;
  margin-bottom: 32px;

  .icon-lock {
    font-size: 48px;
    margin-bottom: 16px;
    display: block;
  }

  h2 {
    font-size: 24px;
    font-weight: 600;
    color: #1a1a1a;
    margin-bottom: 8px;
  }

  p {
    font-size: 14px;
    color: #666;
    line-height: 1.5;
  }
}

.hint {
  margin-top: 24px;
  text-align: center;

  p {
    font-size: 12px;
    color: #9ca3af;
  }
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  10%, 30%, 50%, 70%, 90% { transform: translateX(-4px); }
  20%, 40%, 60%, 80% { transform: translateX(4px); }
}
</style>
