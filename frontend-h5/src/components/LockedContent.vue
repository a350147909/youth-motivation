<template>
  <div class="locked-content" :class="themeClass" @click="$emit('unlock')">
    <div class="locked-icon">🔒</div>
    <div class="locked-text">
      <p class="locked-title">解锁后查看完整内容</p>
      <p class="locked-hint">输入授权码解锁详细分析和建议</p>
    </div>
    <div class="locked-action">
      <span class="action-text">立即解锁</span>
      <span class="action-arrow">→</span>
    </div>
  </div>
</template>

<script setup>
defineProps({
  themeClass: {
    type: String,
    default: 'adventure'
  }
})

defineEmits(['unlock'])
</script>

<style lang="scss" scoped>
.locked-content {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%);
  border-radius: 16px;
  border: 2px dashed rgba(102, 126, 234, 0.3);
  cursor: pointer;
  transition: all 0.3s ease;

  &:hover {
    border-color: rgba(102, 126, 234, 0.5);
    transform: translateY(-2px);
    box-shadow: 0 4px 20px rgba(102, 126, 234, 0.15);
  }

  &.adventure {
    background: linear-gradient(135deg, rgba(255, 107, 53, 0.1) 0%, rgba(255, 217, 61, 0.1) 100%);
    border-color: rgba(255, 107, 53, 0.3);
    &:hover {
      border-color: rgba(255, 107, 53, 0.5);
      box-shadow: 0 4px 20px rgba(255, 107, 53, 0.15);
    }
    .locked-icon { background: rgba(255, 107, 53, 0.15); }
    .action-text { color: #FF6B35; }
  }

  &.challenge {
    background: linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(6, 182, 212, 0.1) 100%);
    border-color: rgba(59, 130, 246, 0.3);
    &:hover {
      border-color: rgba(59, 130, 246, 0.5);
      box-shadow: 0 4px 20px rgba(59, 130, 246, 0.15);
    }
    .locked-icon { background: rgba(59, 130, 246, 0.15); }
    .action-text { color: #3B82F6; }
  }

  &.professional {
    background: linear-gradient(135deg, rgba(30, 58, 95, 0.1) 0%, rgba(13, 148, 136, 0.1) 100%);
    border-color: rgba(30, 58, 95, 0.3);
    &:hover {
      border-color: rgba(30, 58, 95, 0.5);
      box-shadow: 0 4px 20px rgba(30, 58, 95, 0.15);
    }
    .locked-icon { background: rgba(30, 58, 95, 0.15); }
    .action-text { color: #1E3A5F; }
  }
}

.locked-icon {
  font-size: 28px;
  width: 52px;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  flex-shrink: 0;
}

.locked-text {
  flex: 1;
  min-width: 0;

  .locked-title {
    font-size: 15px;
    font-weight: 600;
    color: #333;
    margin-bottom: 4px;
  }

  .locked-hint {
    font-size: 13px;
    color: #888;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.locked-action {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;

  .action-text {
    font-size: 14px;
    font-weight: 600;
  }

  .action-arrow {
    font-size: 18px;
    opacity: 0.7;
  }
}
</style>
