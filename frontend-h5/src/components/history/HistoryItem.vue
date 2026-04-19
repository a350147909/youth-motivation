<template>
  <div class="history-item-wrapper">
    <div
      class="history-item"
      :class="{ authorized: item.isAuthorized }"
      @click="$emit('view-report', item)"
    >
      <div class="item-main">
        <div class="item-icon" :class="getVersionClass(item.version)">
          {{ getVersionIcon(item.version) }}
        </div>
        <div class="item-info">
          <div class="item-title">{{ getVersionName(item.version) }}测评</div>
          <div class="item-date">{{ formatDate(item.createdAt) }}</div>
          <div v-if="item.needsComboCompletion" class="combo-hint">🔑 完成另一版测评可解锁组合报告</div>
        </div>
      </div>
      <div class="item-right">
        <div v-if="item.isCombo && item.childIsAuthorized && item.siblingIsAuthorized" class="item-badge">
          <span class="badge-icon">✓</span>
          <span class="badge-text">已解锁</span>
        </div>
        <div
          v-else-if="item.isCombo && (item.childIsAuthorized || item.siblingIsAuthorized)"
          class="item-badge partial"
        >
          <span class="badge-icon">◐</span>
          <span class="badge-text">部分解锁</span>
        </div>
        <div v-else-if="item.isAuthorized" class="item-badge">
          <span class="badge-icon">✓</span>
          <span class="badge-text">已解锁</span>
        </div>
        <div v-else class="item-badge locked">
          <span class="badge-icon">🔒</span>
          <span class="badge-text">未解锁</span>
        </div>
        <div class="item-score" :class="getVersionClass(item.version)">
          <template v-if="item.isCombo">
            <span class="score-value">{{ item.childScore }}</span>
            <span class="score-sep">|</span>
            <span class="score-value">{{ item.siblingScore }}</span>
          </template>
          <template v-else>
            <span class="score-value">{{ item.score }}</span>
            <span class="score-label">分</span>
          </template>
        </div>
      </div>
      <div class="item-arrow">→</div>
    </div>

    <!-- Unlock Input (shown when isUnlocking) -->
    <UnlockForm
      v-if="!item.isAuthorized && isUnlocking"
      :loading="authLoading"
      :error="authError"
      placeholder="请输入授权码"
      validation-error="授权码格式不正确，请检查"
      @submit="$emit('handle-unlock', item.id, $event)"
      @close="$emit('toggle-unlock', item.id)"
    />
  </div>
</template>

<script setup>
import UnlockForm from './UnlockForm.vue'
import { getVersionClass, getVersionIcon, getVersionName, formatDate } from '@/utils/version-helpers'

defineProps({
  item: {
    type: Object,
    required: true
  },
  isUnlocking: {
    type: Boolean,
    default: false
  },
  authLoading: {
    type: Boolean,
    default: false
  },
  authError: {
    type: String,
    default: ''
  }
})

defineEmits(['view-report', 'toggle-unlock', 'handle-unlock'])
</script>

<style lang="scss" scoped>
.history-item-wrapper {
  margin-bottom: 8px;
}

.history-item {
  background: white;
  border-radius: 16px;
  padding: 16px 20px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15);
  }

  .item-main {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1;
  }

  .item-icon {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24px;
    flex-shrink: 0;

    &.adventure {
      background: #FFF3E0;
    }

    &.challenge {
      background: #E3F2FD;
    }

    &.professional {
      background: #ECEFF1;
    }

    &.combo {
      background: linear-gradient(135deg, #FFF3E0 0%, #ECEFF1 100%);
    }
  }

  .item-info {
    flex: 1;
    min-width: 0;

    .item-title {
      font-size: 16px;
      font-weight: 600;
      color: #333;
      margin-bottom: 4px;
    }

    .item-date {
      font-size: 13px;
      color: #999;
    }

    .combo-hint {
      font-size: 12px;
      color: var(--theme-combo-primary);
      margin-top: 4px;
      font-weight: 500;
    }
  }

  .item-score {
    display: flex;
    align-items: baseline;
    gap: 2px;
    padding: 8px 12px;
    border-radius: 20px;
    font-weight: 700;

    &.adventure {
      background: #FFF3E0;
      color: var(--theme-adventure-primary);
    }

    &.challenge {
      background: #E3F2FD;
      color: var(--theme-challenge-primary);
    }

    &.professional {
      background: #ECEFF1;
      color: var(--theme-professional-primary);
    }

    &.combo {
      background: linear-gradient(135deg, #FFF3E0 0%, #ECEFF1 100%);
      color: var(--theme-combo-primary);
    }

    .score-value {
      font-size: 20px;
    }

    .score-label {
      font-size: 12px;
    }

    .score-sep {
      color: rgba(0, 0, 0, 0.3);
      margin: 0 2px;
      font-size: 14px;
    }
  }

  .item-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .item-badge {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px;
    background: linear-gradient(135deg, #10B981 0%, #059669 100%);
    border-radius: 20px;
    color: white;
    font-size: 12px;
    font-weight: 600;

    .badge-icon {
      font-size: 10px;
    }

    &.locked {
      background: linear-gradient(135deg, #9CA3AF 0%, #6B7280 100%);
    }

    &.partial {
      background: rgba(255, 165, 0, 0.15);
      color: #FFA500;
      border: 1px solid rgba(255, 165, 0, 0.3);
    }
  }

  .item-arrow {
    font-size: 18px;
    color: #ccc;
  }

  &.authorized {
    border-left: 4px solid #10B981;
  }
}

@media (max-width: 480px) {
  .history-item {
    padding: 14px 16px;

    .item-icon {
      width: 44px;
      height: 44px;
      font-size: 20px;
    }

    .item-title {
      font-size: 15px;
    }

    .score-value {
      font-size: 18px;
    }
  }
}
</style>
