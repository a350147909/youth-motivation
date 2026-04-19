<template>
  <div class="auth-section" :class="theme">
    <div v-if="!showExpanded" class="auth-collapsed" @click="toggle">
      <div class="auth-icon">🔐</div>
      <div class="auth-text">
        <h3>解锁完整报告</h3>
        <p>输入授权码查看详细分析和建议</p>
      </div>
      <div class="auth-arrow">›</div>
    </div>
    <div v-else class="auth-expanded">
      <div class="auth-header">
        <h3>输入授权码</h3>
        <button class="auth-close" @click="toggle">×</button>
      </div>
      <AuthCodeInput
        :theme="theme"
        :loading="loading"
        :error="error"
        placeholder="请输入授权码"
        @submit="handleSubmit"
      />
      <div class="auth-hint">
        <p>授权码为8-16位字母或数字组合</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { authService } from '../../services/api.service'
import AuthCodeInput from '../AuthCodeInput.vue'

const props = defineProps({
  assessmentId: {
    type: String,
    required: true
  },
  theme: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['success'])

const showExpanded = ref(false)
const loading = ref(false)
const error = ref('')

const toggle = () => {
  showExpanded.value = !showExpanded.value
  if (!showExpanded.value) {
    error.value = ''
  }
}

const expand = () => {
  showExpanded.value = true
}

const handleSubmit = async (code) => {
  loading.value = true
  error.value = ''

  try {
    const response = await authService.validateAuthCode(code, props.assessmentId)
    emit('success', response?.data?.data)
  } catch (err) {
    const errorMsg = err.response?.data?.message || err.message || '验证失败'

    if (err.response?.status === 404) {
      error.value = '授权码不存在'
    } else if (err.response?.status === 409) {
      error.value = '授权码已被使用'
    } else if (err.response?.status === 410) {
      error.value = '授权码已过期'
    } else {
      error.value = errorMsg
    }
  } finally {
    loading.value = false
  }
}

defineExpose({ expand, toggle })
</script>

<style lang="scss" scoped>
$adventure-primary: var(--theme-adventure-primary, #FF6B35);
$challenge-primary: var(--theme-challenge-primary, #3B82F6);
$professional-primary: var(--theme-professional-primary, #1E3A5F);

.auth-section {
  margin: 24px 0;
  animation: slideUp 0.5s ease;
}

.auth-collapsed {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 15px rgba(102, 126, 234, 0.3);

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4);
  }

  .auth-icon {
    font-size: 32px;
  }

  .auth-text {
    flex: 1;
    color: white;

    h3 {
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 4px;
    }

    p {
      font-size: 13px;
      opacity: 0.9;
    }
  }

  .auth-arrow {
    font-size: 24px;
    color: white;
    opacity: 0.8;
  }

  &.adventure {
    background: linear-gradient(135deg, $adventure-primary 0%, darken($adventure-primary, 15%) 100%);
    box-shadow: 0 4px 15px rgba(255, 107, 53, 0.3);
    &:hover { box-shadow: 0 8px 25px rgba(255, 107, 53, 0.4); }
  }

  &.challenge {
    background: linear-gradient(135deg, $challenge-primary 0%, var(--theme-challenge-secondary, #06B6D4) 100%);
    box-shadow: 0 4px 15px rgba(59, 130, 246, 0.3);
    &:hover { box-shadow: 0 8px 25px rgba(59, 130, 246, 0.4); }
  }

  &.professional {
    background: linear-gradient(135deg, $professional-primary 0%, lighten($professional-primary, 10%) 100%);
    box-shadow: 0 4px 15px rgba(30, 58, 95, 0.3);
    &:hover { box-shadow: 0 8px 25px rgba(30, 58, 95, 0.4); }
  }
}

.auth-expanded {
  background: white;
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);

  .auth-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;

    h3 {
      font-size: 18px;
      font-weight: 600;
      color: #1a1a1a;
    }

    .auth-close {
      width: 32px;
      height: 32px;
      border: none;
      background: #f5f5f5;
      border-radius: 50%;
      font-size: 20px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #666;
      transition: all 0.2s ease;

      &:hover {
        background: #e5e5e5;
        color: #333;
      }
    }
  }
}

.auth-hint {
  margin-top: 16px;
  text-align: center;

  p {
    font-size: 12px;
    color: #9ca3af;
  }
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
