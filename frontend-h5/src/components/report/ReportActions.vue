<template>
  <div class="report-actions">
    <BaseButton
      :theme="theme"
      variant="primary"
      size="lg"
      @click="$emit('share')"
      :loading="loading"
    >
      <span class="btn-icon">📸</span>
      <span>生成分享图</span>
    </BaseButton>
    <BaseButton
      :theme="theme"
      variant="secondary"
      size="lg"
      @click="$emit('back')"
    >
      <span class="btn-icon">←</span>
      <span>返回首页</span>
    </BaseButton>
  </div>
</template>

<script setup>
import BaseButton from '@/components/base/BaseButton.vue'

defineProps({
  theme: {
    type: String,
    default: ''
  },
  loading: {
    type: Boolean,
    default: false
  }
})

defineEmits(['share', 'back'])
</script>

<style lang="scss" scoped>
.report-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 32px;

  :deep(.base-button) {
    width: 100%;
    justify-content: center;
  }

  .btn-icon {
    margin-right: 4px;
  }
}
</style>
