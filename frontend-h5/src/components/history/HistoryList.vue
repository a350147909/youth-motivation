<template>
  <div class="history-container">
    <!-- Loading State -->
    <div v-if="loading" class="loading-state">
      <LoadingSpinner theme="professional" size="lg" />
      <p>加载中...</p>
    </div>

    <!-- Error State -->
    <div v-else-if="fetchError" class="error-state">
      <div class="error-icon">⚠️</div>
      <p>{{ fetchError }}</p>
      <BaseButton
        theme="professional"
        variant="primary"
        size="md"
        @click="$emit('retry')"
        class="mt-4"
      >
        重试
      </BaseButton>
    </div>

    <!-- Empty State -->
    <div v-else-if="history.length === 0" class="empty-state">
      <div class="empty-icon">📋</div>
      <h3>暂无测评记录</h3>
      <p>完成测评后将在这里显示</p>
      <BaseButton
        theme="professional"
        variant="primary"
        size="lg"
        @click="$emit('go-home')"
        class="mt-4"
      >
        去测评
      </BaseButton>
    </div>

    <!-- History Items -->
    <div v-else class="history-list">
      <HistoryItem
        v-for="item in history"
        :key="item.id"
        :item="item"
        :is-unlocking="unlockingId === item.id"
        :auth-loading="authLoading"
        :auth-error="authError"
        @view-report="$emit('view-report', $event)"
        @toggle-unlock="$emit('toggle-unlock', $event)"
        @handle-unlock="(id, code) => $emit('handle-unlock', id, code)"
      />
    </div>
  </div>
</template>

<script setup>
import BaseButton from '@/components/base/BaseButton.vue'
import LoadingSpinner from '@/components/base/LoadingSpinner.vue'
import HistoryItem from './HistoryItem.vue'

defineProps({
  loading: {
    type: Boolean,
    default: false
  },
  fetchError: {
    type: String,
    default: ''
  },
  history: {
    type: Array,
    default: () => []
  },
  unlockingId: {
    type: [String, Number],
    default: null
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

defineEmits(['retry', 'view-report', 'toggle-unlock', 'handle-unlock', 'go-home'])
</script>

<style lang="scss" scoped>
.history-container {
  width: 100%;
  max-width: 400px;
  flex: 1;
}

.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: white;
  gap: 16px;

  p {
    font-size: 14px;
    opacity: 0.8;
  }
}

.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  text-align: center;
  color: white;

  .error-icon {
    font-size: 48px;
    margin-bottom: 16px;
    opacity: 0.9;
  }

  p {
    font-size: 14px;
    opacity: 0.8;
    margin-bottom: 16px;
  }
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  text-align: center;
  color: white;

  .empty-icon {
    font-size: 64px;
    margin-bottom: 16px;
    opacity: 0.9;
  }

  h3 {
    font-size: 20px;
    margin-bottom: 8px;
    font-weight: 600;
  }

  p {
    font-size: 14px;
    opacity: 0.8;
    margin-bottom: 24px;
  }
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mt-4 {
  margin-top: 16px;
}
</style>
