<template>
  <div class="combo-report-content" :class="theme">
    <!-- Type Match Header -->
    <div class="combo-header">
      <div class="type-pair">
        <ComboCard
          :label="comboData.childType || '孩子类型'"
          :icon="childIcon"
          :theme="childTheme"
        />
        <div class="match-connector">×</div>
        <ComboCard
          :label="comboData.parentType || '家长类型'"
          :icon="parentIcon"
          :theme="parentTheme"
        />
      </div>
    </div>

    <!-- Match Analysis -->
    <div class="combo-analysis">
      <h4 class="analysis-title">💡 匹配分析</h4>
      <p class="analysis-text">{{ comboData.analysis || '暂无匹配分析' }}</p>
    </div>

    <!-- Education Suggestions -->
    <div class="combo-suggestions">
      <h4 class="suggestions-title">📚 {{ suggestionsTitle }}</h4>
      <ul v-if="comboData.suggestions && comboData.suggestions.length > 0">
        <li v-for="(suggestion, index) in comboData.suggestions" :key="index">
          <span class="suggestion-number">{{ index + 1 }}</span>
          <span>{{ suggestion }}</span>
        </li>
      </ul>
      <p v-else class="empty-state">暂无教育建议</p>
    </div>

    <!-- Action Tips -->
    <div class="combo-actions">
      <h4 class="actions-title">🎯 {{ actionsTitle }}</h4>
      <ul v-if="comboData.actionTips && comboData.actionTips.length > 0">
        <li v-for="(tip, index) in comboData.actionTips" :key="index">
          <span class="tip-marker">✓</span>
          <span>{{ tip }}</span>
        </li>
      </ul>
      <p v-else class="empty-state">暂无行动指南</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import ComboCard from './ComboCard.vue'

const props = defineProps({
  comboData: {
    type: Object,
    required: true
  },
  theme: {
    type: String,
    default: ''
  },
  childTheme: {
    type: String,
    default: 'adventure'
  },
  parentTheme: {
    type: String,
    default: 'professional'
  },
  childIcon: {
    type: String,
    default: '🧭'
  },
  parentIcon: {
    type: String,
    default: '📊'
  },
  mode: {
    type: String,
    default: 'inline',
    validator: (value) => ['inline', 'modal'].includes(value)
  }
})

const suggestionsTitle = computed(() => {
  return props.mode === 'inline' ? '给孩子的建议' : '教育建议'
})

const actionsTitle = computed(() => {
  return props.mode === 'inline' ? '给家长的建议' : '行动指南'
})
</script>

<style lang="scss" scoped>
$adventure-primary: var(--theme-adventure-primary, #FF6B35);
$challenge-primary: var(--theme-challenge-primary, #3B82F6);
$professional-primary: var(--theme-professional-primary, #1E3A5F);

.combo-report-content {
  padding: 8px;
}

.combo-header {
  margin-bottom: 24px;
}

.type-pair {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  flex-wrap: wrap;
}

.match-connector {
  font-size: 24px;
  font-weight: 700;
  color: #9CA3AF;
}

.combo-analysis,
.combo-suggestions,
.combo-actions {
  margin-bottom: 24px;
  padding: 20px;
  background: #F9FAFB;
  border-radius: 12px;

  .adventure & {
    background: #FFF7ED;
  }

  .challenge & {
    background: #EFF6FF;
  }

  .professional & {
    background: #F0FDFA;
  }
}

.analysis-title,
.suggestions-title,
.actions-title {
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 12px;
  color: #1F2937;

  .adventure & { color: $adventure-primary; }
  .challenge & { color: $challenge-primary; }
  .professional & { color: $professional-primary; }
}

.analysis-text {
  font-size: 14px;
  line-height: 1.8;
  color: #4B5563;
  white-space: pre-line;
}

.combo-suggestions,
.combo-actions {
  ul {
    list-style: none;
    padding: 0;
    margin: 0;

    li {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 12px 0;
      font-size: 14px;
      line-height: 1.7;
      border-bottom: 1px solid rgba(0, 0, 0, 0.05);

      &:last-child {
        border-bottom: none;
      }

      .suggestion-number {
        flex-shrink: 0;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        color: white;
        font-size: 12px;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;

        .adventure & { background: $adventure-primary; }
        .challenge & { background: $challenge-primary; }
        .professional & { background: $professional-primary; }
      }

      .tip-marker {
        flex-shrink: 0;
        color: #10B981;
        font-weight: 700;
      }
    }
  }
}

.empty-state {
  text-align: center;
  padding: 24px;
  color: #9CA3AF;
  font-style: italic;
}
</style>
