<template>
  <div class="combo-report-content" :class="theme">
    <div v-if="loading" class="combo-loading">
      <LoadingSpinner :theme="theme" size="md" />
      <p>正在加载组合报告...</p>
    </div>
    <template v-else>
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
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAssessmentStore } from '@/stores'

import LoadingSpinner from '@/components/base/LoadingSpinner.vue'
import ComboCard from './ComboCard.vue'

const props = defineProps({
  assessmentId: {
    type: String,
    default: ''
  },
  theme: {
    type: String,
    default: ''
  },
  mode: {
    type: String,
    default: 'inline',
    validator: (value) => ['inline', 'modal'].includes(value)
  },
  currentVersion: {
    type: String,
    default: 'child'
  },
  mergedResult: {
    type: Object,
    default: () => ({})
  },
  siblingResult: {
    type: Object,
    default: () => null
  },
  siblingAssessment: {
    type: Object,
    default: () => null
  }
})

const emit = defineEmits(['update:comboData'])

const assessmentStore = useAssessmentStore()

const comboData = ref(null)
const loading = ref(true)

const childTheme = computed(() => {
  if (props.currentVersion === 'child' || props.currentVersion === 'teen') {
    return props.theme
  }
  const sibVersion = props.siblingResult?.version || props.siblingAssessment?.version
  return sibVersion === 'child' ? 'adventure' : 'challenge'
})

const parentTheme = computed(() => {
  if (props.currentVersion === 'parent') {
    return props.theme
  }
  return 'professional'
})

const childIcon = computed(() => {
  const version = props.currentVersion === 'child' || props.currentVersion === 'teen'
    ? props.currentVersion
    : (props.siblingAssessment?.version || 'child')
  return version === 'child' ? '🧭' : '🏆'
})

const parentIcon = computed(() => '📊')

const suggestionsTitle = computed(() => {
  return props.mode === 'inline' ? '给孩子的建议' : '教育建议'
})

const actionsTitle = computed(() => {
  return props.mode === 'inline' ? '给家长的建议' : '行动指南'
})

const generateFallbackComboData = () => {
  const currentType = props.mergedResult.typeName || '未知类型'
  const siblingType = props.siblingResult?.typeName || props.siblingAssessment?.typeName || '未知类型'
  const isParentView = props.currentVersion === 'parent'

  return {
    childType: isParentView ? siblingType : currentType,
    parentType: isParentView ? currentType : siblingType,
    analysis: `您当前查看的是${currentType}与${siblingType}的组合分析报告。\n\n建议家长根据孩子的动力类型特点，调整自己的教育方式，建立更好的亲子沟通模式。`,
    suggestions: [
      '了解孩子的动力来源，针对性激发学习兴趣',
      '建立良好的亲子沟通渠道，定期交流想法',
      '根据孩子的特点调整教育期望，避免过度压力',
      '创造支持性的家庭环境，让孩子敢于尝试'
    ],
    actionTips: [
      '每天留出15分钟与孩子进行深度交流',
      '关注孩子的情绪变化，及时给予支持',
      '与孩子一起制定合理的学习目标',
      '用鼓励代替批评，建立孩子的自信心'
    ]
  }
}

const loadComboData = async () => {
  loading.value = true
  try {
    const comboReportData = await assessmentStore.getComboReport(props.assessmentId)

    const childTypeMap = {
      'task_driven': '任务驱动型',
      'interest_driven': '兴趣驱动型',
      'value_driven': '价值驱动型'
    }
    const parentTypeMap = {
      'supervisor': '监工型',
      'emotional': '悲情型',
      'laissez_faire': '放任无力型',
      'coach': '教练支持型'
    }

    comboData.value = {
      childType: childTypeMap[comboReportData.childAssessment?.type] || comboReportData.childAssessment?.type || '',
      parentType: parentTypeMap[comboReportData.parentAssessment?.type] || comboReportData.parentAssessment?.type || '',
      analysis: comboReportData.comboReport?.matchDescription || '',
      suggestions: comboReportData.comboReport?.childAdvice?.tips || [],
      actionTips: comboReportData.comboReport?.parentAdvice?.tips || []
    }
    emit('update:comboData', comboData.value)
  } catch {
    if (props.siblingResult) {
      const currentType = props.mergedResult.typeName || '未知类型'
      const sibType = props.siblingResult.typeName || '未知类型'
      const isParentView = props.currentVersion === 'parent'
      comboData.value = {
        childType: isParentView ? sibType : currentType,
        parentType: isParentView ? currentType : sibType,
        analysis: `您当前查看的是${currentType}与${sibType}的组合分析报告。\n\n建议家长根据孩子的动力类型特点，调整自己的教育方式，建立更好的亲子沟通模式。`,
        suggestions: [
          '了解孩子的动力来源，针对性激发学习兴趣',
          '建立良好的亲子沟通渠道，定期交流想法',
          '根据孩子的特点调整教育期望，避免过度压力',
          '创造支持性的家庭环境，让孩子敢于尝试'
        ],
        actionTips: [
          '每天留出15分钟与孩子进行深度交流',
          '关注孩子的情绪变化，及时给予支持',
          '与孩子一起制定合理的学习目标',
          '用鼓励代替批评，建立孩子的自信心'
        ]
      }
    } else {
      comboData.value = generateFallbackComboData()
    }
    emit('update:comboData', comboData.value)
  } finally {
    loading.value = false
  }
}

defineExpose({ comboData, loading, loadComboData })

// Auto-load combo data on mount to prevent null reference errors
onMounted(() => {
  loadComboData()
})
</script>

<style lang="scss" scoped>
$adventure-primary: #FF6B35;
$challenge-primary: #3B82F6;
$professional-primary: #1E3A5F;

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
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.combo-report-content.adventure {
  .combo-analysis,
  .combo-suggestions,
  .combo-actions {
    background: #FFEDD5;
    border: 1px solid #FFD4A3;
    box-shadow: 0 2px 6px rgba(255, 107, 53, 0.1);
  }
}

  .combo-report-content.challenge {
    .combo-analysis,
    .combo-suggestions,
    .combo-actions {
      background: #EFF6FF;
      border: 1px solid #BFDBFE;
      box-shadow: 0 2px 6px rgba(59, 130, 246, 0.1);
    }
  }

  .combo-report-content.professional {
    .combo-analysis,
    .combo-suggestions,
    .combo-actions {
      background: #F0FDFA;
      border: 1px solid #99F6E4;
      box-shadow: 0 2px 6px rgba(30, 58, 95, 0.1);
    }
  }

.analysis-title,
.suggestions-title,
.actions-title {
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 12px;
  color: #1F2937;
}

.combo-report-content.adventure {
  .analysis-title,
  .suggestions-title,
  .actions-title {
    color: $adventure-primary;
  }
}

.combo-report-content.challenge {
  .analysis-title,
  .suggestions-title,
  .actions-title {
    color: $challenge-primary;
  }
}

.combo-report-content.professional {
  .analysis-title,
  .suggestions-title,
  .actions-title {
    color: $professional-primary;
  }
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
        background: #9CA3AF;
      }

      .combo-report-content.adventure & .suggestion-number {
        background: $adventure-primary;
      }

      .combo-report-content.challenge & .suggestion-number {
        background: $challenge-primary;
      }

      .combo-report-content.professional & .suggestion-number {
        background: $professional-primary;
      }

      .tip-marker {
        flex-shrink: 0;
        color: #10B981;
        font-weight: 700;
      }
    }
  }
}

.combo-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 24px;
  gap: 16px;

  p {
    color: #6B7280;
    font-size: 14px;
  }
}

.empty-state {
  text-align: center;
  padding: 24px;
  color: #9CA3AF;
  font-style: italic;
}
</style>
