<template>
  <div class="unlock-input-section">
    <div class="unlock-header">
      <span class="unlock-title">输入授权码解锁报告</span>
      <button class="unlock-close" @click.stop="$emit('close')">×</button>
    </div>
    <AuthCodeInput
      :loading="loading"
      :error="error"
      :placeholder="placeholder"
      :validation-error="validationError"
      @submit="$emit('submit', $event)"
    />
    <div class="unlock-hint">
      <p>授权码为8-16位字母或数字组合，以E/T/P/C开头</p>
    </div>
  </div>
</template>

<script setup>
import AuthCodeInput from '@/components/AuthCodeInput.vue'

defineProps({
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

defineEmits(['submit', 'close'])
</script>

<style lang="scss" scoped>
.unlock-input-section {
  background: white;
  border-radius: 16px;
  padding: 20px;
  margin-top: 8px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.08);
  animation: slideDown 0.3s ease;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.unlock-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;

  .unlock-title {
    font-size: 15px;
    font-weight: 600;
    color: #333;
  }

  .unlock-close {
    width: 28px;
    height: 28px;
    border: none;
    background: #f5f5f5;
    border-radius: 50%;
    font-size: 18px;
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

.unlock-hint {
  margin-top: 12px;
  text-align: center;

  p {
    font-size: 12px;
    color: #9ca3af;
  }
}
</style>
