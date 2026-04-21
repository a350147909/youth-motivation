<template>
  <div v-if="show" class="combo-section" :class="theme">
    <div class="combo-card" :class="theme">
      <div class="combo-icon">👨‍👩‍👧</div>
      <h3 class="combo-title">亲子组合报告</h3>
      <p class="combo-desc">解锁专属亲子组合分析，了解家长与孩子之间的动力匹配</p>
      <BaseButton
        :theme="buttonTheme"
        variant="primary"
        size="md"
        @click="$emit('viewCombo')"
      >
        <span class="btn-icon">🔓</span>
        <span>查看亲子组合报告</span>
      </BaseButton>
    </div>
  </div>
</template>

<script setup>
import BaseButton from '@/components/base/BaseButton.vue'

defineProps({
  show: {
    type: Boolean,
    default: false
  },
  theme: {
    type: String,
    default: ''
  },
  buttonTheme: {
    type: String,
    default: ''
  }
})

defineEmits(['viewCombo'])
</script>

<style lang="scss" scoped>
.combo-section {
  margin: 32px 0;
  animation: slideUp 0.5s ease;
}

.combo-card {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 24px;
  padding: 32px 24px;
  text-align: center;
  color: white;
  box-shadow: 0 8px 30px rgba(102, 126, 234, 0.3);
  position: relative;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    top: -50%;
    left: -50%;
    width: 200%;
    height: 200%;
    background: radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%);
    animation: shimmer 3s ease-in-out infinite;
  }

  &.adventure {
    background: linear-gradient(135deg, #FF6B35 0%, #FFD93D 100%);
    box-shadow: 0 8px 30px rgba(255, 107, 53, 0.3);
  }

  &.challenge {
    background: linear-gradient(135deg, #3B82F6 0%, #06B6D4 100%);
    box-shadow: 0 8px 30px rgba(59, 130, 246, 0.3);
  }

  &.professional {
    background: linear-gradient(135deg, #1E3A5F 0%, #0D9488 100%);
    box-shadow: 0 8px 30px rgba(30, 58, 95, 0.3);
  }

  .combo-icon {
    font-size: 48px;
    margin-bottom: 16px;
    position: relative;
    z-index: 1;
  }

  .combo-title {
    font-size: 20px;
    font-weight: 700;
    margin-bottom: 12px;
    position: relative;
    z-index: 1;
  }

  .combo-desc {
    font-size: 14px;
    line-height: 1.6;
    opacity: 0.9;
    margin-bottom: 20px;
    position: relative;
    z-index: 1;
  }

  .base-button {
    position: relative;
    z-index: 1;
    background: white !important;
    color: #667eea !important;
    font-weight: 600;

    &:hover {
      background: #f8fafc !important;
    }
  }
}

@keyframes shimmer {
  0%, 100% { transform: rotate(0deg); }
  50% { transform: rotate(180deg); }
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
