<template>
  <div class="type-item" :class="theme">
    <span class="type-icon">{{ icon }}</span>
    <span class="type-label">{{ label || '未知类型' }}</span>
  </div>
</template>

<script setup>
defineProps({
  label: {
    type: String,
    default: ''
  },
  icon: {
    type: String,
    default: '✨'
  },
  theme: {
    type: String,
    default: ''
  }
})
</script>

<style lang="scss" scoped>
$adventure-primary: var(--theme-adventure-primary, #FF6B35);
$challenge-primary: var(--theme-challenge-primary, #3B82F6);
$professional-primary: var(--theme-professional-primary, #1E3A5F);

.type-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 24px;
  border-radius: 16px;
  min-width: 120px;

  .type-icon {
    font-size: 32px;
  }

  .type-label {
    font-size: 14px;
    font-weight: 600;
  }

  &.adventure {
    background: linear-gradient(135deg, $adventure-primary 0%, #FFD93D 100%);
    color: white;
  }

  &.challenge {
    background: linear-gradient(135deg, $challenge-primary 0%, var(--theme-challenge-secondary, #06B6D4) 100%);
    color: white;
  }

  &.professional {
    background: linear-gradient(135deg, $professional-primary 0%, #0D9488 100%);
    color: white;
  }
}
</style>
