<template>
  <form @submit.prevent="handleSubmit" class="auth-code-input-form">
    <div class="input-group">
      <input
        v-model="code"
        type="text"
        :placeholder="placeholder || '请输入授权码'"
        maxlength="16"
        :class="{ error: displayError }"
        :disabled="loading"
        autocomplete="off"
        spellcheck="false"
      />
      <p v-if="displayError" class="error-message">{{ displayError }}</p>
    </div>
    <button type="submit" :disabled="loading || code.length < 8" class="auth-submit-btn">
      <span v-if="loading" class="loading-text">验证中...</span>
      <span v-else>解锁报告</span>
    </button>
  </form>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  theme: {
    type: String,
    default: ''
  },
  loading: {
    type: Boolean,
    default: false
  },
  error: {
    type: String,
    default: ''
  },
  placeholder: {
    type: String,
    default: '请输入授权码'
  },
  validationError: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['submit'])

const code = ref('')
const localValidationError = ref('')

const displayError = computed(() => {
  return props.error || localValidationError.value
})

const handleSubmit = () => {
  localValidationError.value = ''

  const codeRegex = /^[ETPC][a-zA-Z0-9]{7,15}$/

  if (!codeRegex.test(code.value)) {
    if (props.validationError) {
      localValidationError.value = props.validationError
    } else if (code.value.length < 8) {
      localValidationError.value = '授权码长度不足8位'
    } else {
      localValidationError.value = '授权码只能包含字母和数字'
    }
    return
  }

  emit('submit', code.value)
}
</script>

<style lang="scss" scoped>
.auth-code-input-form {
  display: flex;
  flex-direction: column;
  gap: 20px;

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
        border-color: var(--theme-primary, #FF6B35);
        box-shadow: 0 0 0 4px rgba(var(--theme-primary-rgb, 255, 107, 53), 0.1);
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

  .auth-submit-btn {
    width: 100%;
    padding: 16px 24px;
    font-size: 16px;
    font-weight: 600;
    color: white;
    background: var(--theme-primary, #FF6B35);
    border: none;
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.3s ease;

    &:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(var(--theme-primary-rgb, 255, 107, 53), 0.3);
    }

    &:active:not(:disabled) {
      transform: translateY(0);
    }

    &:disabled {
      background: #d1d5db;
      cursor: not-allowed;
    }

    .loading-text {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
  }
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  10%, 30%, 50%, 70%, 90% { transform: translateX(-4px); }
  20%, 40%, 60%, 80% { transform: translateX(4px); }
}
</style>
