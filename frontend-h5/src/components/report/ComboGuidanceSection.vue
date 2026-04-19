<template>
  <div v-if="show && missingVersions.length > 0" class="combo-guidance" :class="theme">
    <div class="guidance-icon">🔐</div>
    <h3 class="guidance-title">解锁亲子组合报告</h3>
    <p class="guidance-desc">
      您的C码已解锁当前版本报告。<br>
      完成以下任一版本测评后，即可查看亲子组合分析报告。
    </p>
    <div class="guidance-progress">
      <div class="progress-item completed">
        <span class="progress-icon">{{ getVersionIcon(currentVersion) }}</span>
        <span class="progress-label">{{ getVersionLabel(currentVersion) }}</span>
        <span class="progress-status">已完成 ✓</span>
      </div>
      <div v-for="item in missingVersions" :key="item.version" class="progress-item pending">
        <span class="progress-icon">{{ item.icon }}</span>
        <span class="progress-label">{{ item.label }}</span>
        <span class="progress-status">待完成</span>
      </div>
    </div>
    <div class="guidance-actions">
      <BaseButton
        v-for="item in missingVersions"
        :key="item.version"
        :theme="item.theme"
        variant="primary"
        size="md"
        @click="$emit('goToAssessment', item.version)"
      >
        <span class="btn-icon">{{ item.icon }}</span>
        <span>去做{{ item.label }}测评</span>
      </BaseButton>
    </div>
  </div>
</template>

<script setup>
import BaseButton from '../base/BaseButton.vue'

defineProps({
  show: {
    type: Boolean,
    default: false
  },
  theme: {
    type: String,
    default: ''
  },
  currentVersion: {
    type: String,
    default: 'child'
  },
  missingVersions: {
    type: Array,
    default: () => []
  }
})

defineEmits(['goToAssessment'])

function getVersionIcon(version) {
  const icons = { child: '🧭', teen: '🏆', parent: '📊' }
  return icons[version] || '🧭'
}

function getVersionLabel(version) {
  const labels = { child: '儿童版', teen: '青少年版', parent: '家长版' }
  return labels[version] || '儿童版'
}
</script>

<style lang="scss" scoped>
$adventure-primary: var(--theme-adventure-primary, #FF6B35);
$challenge-primary: var(--theme-challenge-primary, #3B82F6);
$professional-primary: var(--theme-professional-primary, #1E3A5F);
$adventure-text: var(--theme-adventure-text, #5D4E37);
$challenge-text: var(--theme-challenge-text, #F8FAFC);
$professional-text: var(--theme-professional-text, #1E293B);

.combo-guidance {
  margin: 32px 0;
  padding: 32px 24px;
  border-radius: 24px;
  text-align: center;
  animation: slideUp 0.5s ease;
  position: relative;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    opacity: 0.06;
    background: repeating-linear-gradient(
      45deg,
      transparent,
      transparent 10px,
      currentColor 10px,
      currentColor 20px
    );
    pointer-events: none;
  }

  &.adventure {
    background: linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%);
    border: 2px dashed $adventure-primary;
    color: $adventure-text;
  }

  &.challenge {
    background: linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%);
    border: 2px dashed $challenge-primary;
    color: $challenge-text;
  }

  &.professional {
    background: linear-gradient(135deg, #F0FDFA 0%, #CCFBF1 100%);
    border: 2px dashed $professional-primary;
    color: $professional-text;
  }

  .guidance-icon {
    font-size: 48px;
    margin-bottom: 16px;
  }

  .guidance-title {
    font-size: 20px;
    font-weight: 700;
    margin-bottom: 12px;
    position: relative;

    .adventure & { color: $adventure-primary; }
    .challenge & { color: $challenge-primary; }
    .professional & { color: $professional-primary; }
  }

  .guidance-desc {
    font-size: 14px;
    line-height: 1.8;
    margin-bottom: 20px;
    opacity: 0.85;
    position: relative;
  }

  .guidance-progress {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 24px;
    position: relative;

    .progress-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 12px;
      font-size: 15px;

      .progress-icon {
        font-size: 24px;
        width: 36px;
        height: 36px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 10px;
      }

      .progress-label {
        font-weight: 600;
        flex: 1;
        text-align: left;
      }

      .progress-status {
        font-size: 13px;
        font-weight: 500;
      }

      &.completed {
        background: rgba(16, 185, 129, 0.1);

        .progress-icon {
          background: rgba(16, 185, 129, 0.15);
        }

        .progress-status {
          color: #10B981;
        }
      }

      &.pending {
        background: rgba(156, 163, 175, 0.1);

        .progress-icon {
          background: rgba(156, 163, 175, 0.15);
        }

        .progress-status {
          color: #9CA3AF;
        }
      }
    }
  }

  .base-button {
    position: relative;
  }

  .guidance-actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
    position: relative;

    @media (min-width: 380px) {
      flex-direction: row;

      .base-button {
        flex: 1;
        min-width: 0;
      }
    }

    .base-button {
      &.theme-adventure {
        background: linear-gradient(135deg, #FF8C42 0%, #FF6B35 100%);
        border-color: #FF8C42;
        color: white;
      }

      &.theme-challenge {
        background: linear-gradient(135deg, #4A90D9 0%, #3B82F6 100%);
        border-color: #4A90D9;
        color: white;
      }

      &.theme-professional {
        background: linear-gradient(135deg, #2C3E50 0%, #1E3A5F 100%);
        border-color: #2C3E50;
        color: white;
      }
    }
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
