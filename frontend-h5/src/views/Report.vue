<template>
  <div class="report-page" :class="themeClass">
    <div class="report-container">
      <!-- Header -->
      <div class="report-header">
        <h1 class="report-title">{{ titleText }}</h1>
        <div class="type-badge" :class="themeClass">
          <span class="badge-icon">{{ typeIcon }}</span>
          <span class="badge-text">{{ mergedResult.typeName || '探索者' }}</span>
        </div>
      </div>

      <!-- Summary Section -->
      <div class="report-summary" :class="themeClass">
        <div class="score-circle" :class="themeClass">
          <svg class="score-ring" viewBox="0 0 100 100">
            <circle class="ring-bg" cx="50" cy="50" r="45" />
            <circle class="ring-progress" cx="50" cy="50" r="45" :style="ringStyle" />
          </svg>
           <div class="score-content">
             <span class="score">{{ mergedResult.score || 0 }}</span>
             <span class="label">总分</span>
           </div>
         </div>
         <div class="portrait-section">
           <p class="portrait">{{ mergedResult.portrait || mergedResult.reportContent?.portrait || mergedResult.typeDescription || '暂无描述' }}</p>
         </div>
       </div>
  
       <!-- Core Traits Section -->
       <div class="report-section traits" :class="themeClass">
         <div class="section-header">
           <span class="section-icon">✨</span>
           <h2>{{ traitsTitle }}</h2>
         </div>
         <div class="section-content">
           <p>{{ mergedResult.traits || mergedResult.reportContent?.traits || '暂无特质描述' }}</p>
         </div>
       </div>

      <!-- Advantages Section -->
      <div class="report-section advantages" :class="themeClass">
        <div class="section-header">
          <span class="section-icon">🌟</span>
          <h2>{{ advantagesTitle }}</h2>
        </div>
        <div class="section-content">
          <ul v-if="hasAdvantages">
            <li v-for="(adv, index) in advantagesList" :key="index" :class="{ 'fade-in': true }" :style="{ animationDelay: `${index * 0.1}s` }">
              <span class="list-marker">▸</span>
              <span>{{ adv }}</span>
            </li>
          </ul>
          <p v-else class="empty-state">暂无优势数据</p>
        </div>
      </div>

      <!-- Weaknesses Section -->
      <div class="report-section weaknesses" :class="themeClass">
        <div class="section-header">
          <span class="section-icon">🎯</span>
          <h2>{{ weaknessesTitle }}</h2>
        </div>
        <div class="section-content">
          <ul v-if="hasWeaknesses">
            <li v-for="(weak, index) in weaknessesList" :key="index" :class="{ 'fade-in': true }" :style="{ animationDelay: `${index * 0.1}s` }">
              <span class="list-marker">▸</span>
              <span>{{ weak }}</span>
            </li>
          </ul>
          <p v-else class="empty-state">暂无成长建议</p>
        </div>
      </div>

      <!-- Combo Report Section -->
      <div v-if="showComboButton" class="combo-section" :class="themeClass">
        <div class="combo-card" :class="themeClass">
          <div class="combo-icon">👨‍👩‍👧</div>
          <h3 class="combo-title">亲子组合报告</h3>
          <p class="combo-desc">解锁专属亲子组合分析，了解家长与孩子之间的动力匹配</p>
          <BaseButton 
            :theme="buttonTheme" 
            variant="primary" 
            size="md" 
            @click="handleViewCombo"
            :loading="loadingCombo"
          >
            <span class="btn-icon">🔓</span>
            <span>查看亲子组合报告</span>
          </BaseButton>
        </div>
      </div>

      <!-- Combo Report Modal -->
      <BaseModal :visible="showComboModal" title="亲子组合报告" @close="showComboModal = false">
        <div v-if="comboData" class="combo-report-content" :class="themeClass">
          <!-- Type Match Header -->
          <div class="combo-header">
            <div class="type-pair">
              <div class="type-item" :class="childTheme">
                <span class="type-icon">{{ childIcon }}</span>
                <span class="type-label">{{ comboData.childType || '孩子类型' }}</span>
              </div>
              <div class="match-connector">×</div>
              <div class="type-item" :class="parentTheme">
                <span class="type-icon">{{ parentIcon }}</span>
                <span class="type-label">{{ comboData.parentType || '家长类型' }}</span>
              </div>
            </div>
          </div>

          <!-- Match Analysis -->
          <div class="combo-analysis">
            <h4 class="analysis-title">💡 匹配分析</h4>
            <p class="analysis-text">{{ comboData.analysis || '暂无匹配分析' }}</p>
          </div>

          <!-- Education Suggestions -->
          <div class="combo-suggestions">
            <h4 class="suggestions-title">📚 教育建议</h4>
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
            <h4 class="actions-title">🎯 行动指南</h4>
            <ul v-if="comboData.actionTips && comboData.actionTips.length > 0">
              <li v-for="(tip, index) in comboData.actionTips" :key="index">
                <span class="tip-marker">✓</span>
                <span>{{ tip }}</span>
              </li>
            </ul>
            <p v-else class="empty-state">暂无行动指南</p>
          </div>
        </div>
        <div v-else class="combo-loading">
          <LoadingSpinner :theme="buttonTheme" size="md" />
          <p>正在加载组合报告...</p>
        </div>
      </BaseModal>

      <!-- Actions -->
      <div class="report-actions">
        <BaseButton 
          :theme="buttonTheme" 
          variant="primary" 
          size="lg" 
          @click="handleShare"
          :loading="generatingImage"
        >
          <span class="btn-icon">📸</span>
          <span>生成分享图</span>
        </BaseButton>
        <BaseButton 
          :theme="buttonTheme" 
          variant="secondary" 
          size="lg" 
          @click="handleBack"
        >
          <span class="btn-icon">←</span>
          <span>返回首页</span>
        </BaseButton>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="loading-overlay">
        <LoadingSpinner :theme="buttonTheme" size="lg" />
        <p>正在加载报告...</p>
      </div>

      <!-- Share Modal -->
      <BaseModal :visible="showShareModal" title="分享你的测评结果" @close="showShareModal = false">
        <div class="share-preview" v-if="shareImageUrl">
          <div class="preview-container">
            <img :src="shareImageUrl" alt="分享图片预览" />
          </div>
          <div class="share-actions">
            <BaseButton 
              :theme="buttonTheme" 
              variant="primary"
              @click="downloadShareImage"
            >
              <span class="btn-icon">💾</span>
              <span>下载图片</span>
            </BaseButton>
            <BaseButton 
              v-if="canShareNative" 
              :theme="buttonTheme" 
              variant="secondary"
              @click="shareNative"
            >
              <span class="btn-icon">📤</span>
              <span>分享</span>
            </BaseButton>
          </div>
        </div>
      </BaseModal>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { assessmentService } from '../services/api.service'
import { useAssessmentStore } from '../stores'
import BaseButton from '../components/base/BaseButton.vue'
import BaseModal from '../components/base/BaseModal.vue'
import LoadingSpinner from '../components/base/LoadingSpinner.vue'
import { generateShareImage, downloadImage, shareImage, canShare } from '../utils/share-canvas.js'

const props = defineProps({
  assessmentId: {
    type: String,
    required: true
  },
  version: {
    type: String,
    default: null,
    validator: (value) => value === null || ['child', 'teen', 'parent'].includes(value)
  },
  result: {
    type: Object,
    default: () => ({})
  }
})

const route = useRoute()
const router = useRouter()
const assessmentStore = useAssessmentStore()

// State
const loading = ref(false)
const generatingImage = ref(false)
const showShareModal = ref(false)
const shareImageUrl = ref('')
const localResult = ref({})
const canViewCombo = ref(false)
const siblingAssessment = ref(null)
const showComboModal = ref(false)
const loadingCombo = ref(false)
const comboData = ref(null)

// Computed: Get version from props or route or API data
const currentVersion = computed(() => {
  return props.version || mergedResult.value?.version || 'child'
})

// Computed: Theme class mapping
const themeClass = computed(() => {
  const mapping = {
    'child': 'adventure',
    'teen': 'challenge',
    'parent': 'professional'
  }
  return mapping[currentVersion.value] || 'adventure'
})

// Computed: Button theme
const buttonTheme = computed(() => themeClass.value)

// Computed: Merged result data
const mergedResult = computed(() => {
  return { ...localResult.value, ...props.result }
})

// Computed: Title text based on version
const titleText = computed(() => {
  const titles = {
    'child': '探险报告',
    'teen': '闯关报告',
    'parent': '测评报告'
  }
  return titles[currentVersion.value] || '测评报告'
})

// Computed: Type icon based on version
const typeIcon = computed(() => {
  const icons = {
    'child': '🧭',
    'teen': '🏆',
    'parent': '📊'
  }
  return icons[currentVersion.value] || '✨'
})

// Computed: Section titles based on version
const traitsTitle = computed(() => {
  const titles = {
    'child': '探险特质',
    'teen': '核心特质',
    'parent': '核心特质'
  }
  return titles[currentVersion.value] || '核心特质'
})

const advantagesTitle = computed(() => {
  const titles = {
    'child': '天赋优势',
    'teen': '优势天赋',
    'parent': '教育优势'
  }
  return titles[currentVersion.value] || '优势天赋'
})

const weaknessesTitle = computed(() => {
  const titles = {
    'child': '成长建议',
    'teen': '进阶空间',
    'parent': '提升建议'
  }
  return titles[currentVersion.value] || '成长空间'
})

// Computed: Advantages list
const advantagesList = computed(() => {
  if (mergedResult.value.advantages && Array.isArray(mergedResult.value.advantages)) {
    return mergedResult.value.advantages
  }
  if (mergedResult.value.reportContent?.advantages && Array.isArray(mergedResult.value.reportContent.advantages)) {
    return mergedResult.value.reportContent.advantages
  }
  return []
})

const hasAdvantages = computed(() => advantagesList.value.length > 0)

// Computed: Weaknesses list
const weaknessesList = computed(() => {
  if (mergedResult.value.weaknesses && Array.isArray(mergedResult.value.weaknesses)) {
    return mergedResult.value.weaknesses
  }
  if (mergedResult.value.reportContent?.weaknesses && Array.isArray(mergedResult.value.reportContent.weaknesses)) {
    return mergedResult.value.reportContent.weaknesses
  }
  return []
})

const hasWeaknesses = computed(() => weaknessesList.value.length > 0)

// Computed: Score ring style
const ringStyle = computed(() => {
  const score = mergedResult.value.score || 0
  const maxScore = 100
  const circumference = 2 * Math.PI * 45
  const offset = circumference - (score / maxScore) * circumference
  return {
    strokeDasharray: `${circumference}`,
    strokeDashoffset: `${offset}`
  }
})

const canShareNative = computed(() => canShare())

// Computed: Show combo button if can view combo and there's a sibling assessment
const showComboButton = computed(() => {
  return canViewCombo.value && siblingAssessment.value !== null
})

// Computed: Child theme for combo report
const childTheme = computed(() => {
  if (currentVersion.value === 'child' || currentVersion.value === 'teen') {
    return themeClass.value
  }
  return siblingAssessment.value?.version === 'child' ? 'adventure' : 'challenge'
})

// Computed: Parent theme for combo report
const parentTheme = computed(() => {
  if (currentVersion.value === 'parent') {
    return themeClass.value
  }
  return 'professional'
})

// Computed: Child icon for combo report
const childIcon = computed(() => {
  const version = currentVersion.value === 'child' || currentVersion.value === 'teen' 
    ? currentVersion.value 
    : (siblingAssessment.value?.version || 'child')
  return version === 'child' ? '🧭' : '🏆'
})

// Computed: Parent icon for combo report
const parentIcon = computed(() => '📊')

// Methods
const fetchReport = async () => {
  if (!props.assessmentId) return
  
  loading.value = true
  try {
    const response = await assessmentService.getAssessment(props.assessmentId)
    if (response.data && response.data.data) {
      localResult.value = response.data.data
      canViewCombo.value = response.data.data.canViewCombo || false
      
      // Check for sibling assessment if authorized
      if (localResult.value.isAuthorized) {
        await checkSiblingAssessment()
      }
    }
  } catch (error) {
    console.error('Failed to fetch report:', error)
  } finally {
    loading.value = false
  }
}

const checkSiblingAssessment = async () => {
  try {
    const siblingData = await assessmentStore.getSiblingAssessment(props.assessmentId)
    siblingAssessment.value = siblingData
  } catch (error) {
    console.error('Failed to get sibling assessment:', error)
    siblingAssessment.value = null
  }
}

const handleViewCombo = async () => {
  loadingCombo.value = true
  showComboModal.value = true
  
  try {
    // Fetch combo report data
    const comboReportData = await assessmentStore.getComboReport(props.assessmentId)
    comboData.value = comboReportData
  } catch (error) {
    console.error('Failed to get combo report:', error)
    // Generate fallback combo data from sibling assessment
    comboData.value = generateFallbackComboData()
  } finally {
    loadingCombo.value = false
  }
}

const generateFallbackComboData = () => {
  const currentType = mergedResult.value.typeName || '未知类型'
  const siblingType = siblingAssessment.value?.typeName || '未知类型'
  const isParentView = currentVersion.value === 'parent'
  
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

const handleShare = async () => {
  generatingImage.value = true
  try {
    const result = {
      typeName: mergedResult.value.typeName || '探索者',
      score: mergedResult.value.score || 0,
      portrait: mergedResult.value.portrait || mergedResult.value.typeDescription || '通过测评了解你的学习动力类型'
    }
    
    shareImageUrl.value = await generateShareImage(
      currentVersion.value,
      result,
      mergedResult.value.qrCodeUrl
    )
    showShareModal.value = true
  } catch (error) {
    console.error('Failed to generate share image:', error)
    alert('生成分享图失败，请重试')
  } finally {
    generatingImage.value = false
  }
}

const downloadShareImage = () => {
  if (shareImageUrl.value) {
    downloadImage(shareImageUrl.value, `assessment-result-${props.assessmentId}.png`)
  }
}

const shareNative = async () => {
  if (shareImageUrl.value) {
    try {
      await shareImage(shareImageUrl.value, {
        title: '我的学习动力测评结果',
        text: `我是${mergedResult.value.typeName || '探索者'}，得分${mergedResult.value.score || 0}分，快来看看你的类型！`,
        filename: `assessment-result-${props.assessmentId}.png`
      })
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Share failed:', error)
      }
    }
  }
}

const handleBack = () => {
  router.push('/')
}

// Lifecycle
onMounted(() => {
  if (props.assessmentId && !props.result.score) {
    fetchReport()
  } else if (props.result.canViewCombo) {
    canViewCombo.value = true
    checkSiblingAssessment()
  }
})

// Watch for assessmentId changes
watch(() => props.assessmentId, (newId) => {
  if (newId && !props.result.score) {
    fetchReport()
  }
})
</script>

<style lang="scss" scoped>
// Theme tokens
$adventure-primary: #FF6B35;
$adventure-secondary: #FFD93D;
$adventure-bg: #FFF9F0;
$adventure-text: #5D4E37;

$challenge-primary: #3B82F6;
$challenge-secondary: #06B6D4;
$challenge-bg: #1E293B;
$challenge-text: #F8FAFC;

$professional-primary: #1E3A5F;
$professional-secondary: #0D9488;
$professional-bg: #F3F4F6;
$professional-text: #1E293B;

// Page container
.report-page {
  min-height: 100vh;
  padding: 20px;
  transition: all 0.3s ease;

  &.adventure {
    background: linear-gradient(180deg, $adventure-bg 0%, #FFF5E6 100%);
  }

  &.challenge {
    background: linear-gradient(180deg, $challenge-bg 0%, #0F172A 100%);
  }

  &.professional {
    background: linear-gradient(180deg, $professional-bg 0%, #E5E7EB 100%);
  }
}

.report-container {
  max-width: 480px;
  margin: 0 auto;
  padding-bottom: 40px;
}

// Header
.report-header {
  text-align: center;
  margin-bottom: 32px;
  padding-top: 20px;

  .report-title {
    font-size: 28px;
    font-weight: 800;
    margin-bottom: 16px;
    letter-spacing: -0.5px;

    .adventure & {
      color: $adventure-primary;
      text-shadow: 2px 2px 4px rgba(255, 107, 53, 0.2);
    }

    .challenge & {
      color: $challenge-text;
    }

    .professional & {
      color: $professional-primary;
    }
  }
}

// Type Badge
.type-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 24px;
  border-radius: 50px;
  font-weight: 700;
  font-size: 18px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
  animation: slideUp 0.5s ease;

  .badge-icon {
    font-size: 24px;
  }

  &.adventure {
    background: linear-gradient(135deg, $adventure-primary 0%, darken($adventure-primary, 10%) 100%);
    color: white;
  }

  &.challenge {
    background: linear-gradient(135deg, $challenge-primary 0%, $challenge-secondary 100%);
    color: white;
  }

  &.professional {
    background: linear-gradient(135deg, $professional-primary 0%, lighten($professional-primary, 15%) 100%);
    color: white;
  }
}

// Summary Section
.report-summary {
  background: white;
  border-radius: 24px;
  padding: 32px 24px;
  margin-bottom: 24px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.08);
  text-align: center;

  &.challenge {
    background: rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.2);
  }
}

// Score Circle
.score-circle {
  position: relative;
  width: 160px;
  height: 160px;
  margin: 0 auto 24px;

  .score-ring {
    width: 100%;
    height: 100%;
    transform: rotate(-90deg);
  }

  .ring-bg {
    fill: none;
    stroke: #E5E7EB;
    stroke-width: 8;

    .challenge & {
      stroke: rgba(255, 255, 255, 0.2);
    }
  }

  .ring-progress {
    fill: none;
    stroke-width: 8;
    stroke-linecap: round;
    transition: stroke-dashoffset 1s ease;

    .adventure & {
      stroke: $adventure-primary;
    }

    .challenge & {
      stroke: $challenge-secondary;
    }

    .professional & {
      stroke: $professional-primary;
    }
  }
}

.score-content {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;

  .score {
    font-size: 48px;
    font-weight: 800;
    line-height: 1;

    .adventure & { color: $adventure-primary; }
    .challenge & { color: $challenge-text; }
    .professional & { color: $professional-primary; }
  }

  .label {
    font-size: 14px;
    color: #9CA3AF;
    margin-top: 4px;

    .challenge & {
      color: rgba(255, 255, 255, 0.7);
    }
  }
}

// Portrait
.portrait-section {
  .portrait {
    font-size: 16px;
    line-height: 1.8;
    font-style: italic;

    .adventure & {
      color: $adventure-text;
    }

    .challenge & {
      color: $challenge-text;
    }

    .professional & {
      color: $professional-text;
    }
  }
}

// Report Sections
.report-section {
  background: white;
  border-radius: 20px;
  padding: 24px;
  margin-bottom: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
  animation: slideUp 0.5s ease;

  &.challenge {
    background: rgba(255, 255, 255, 0.08);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  .section-header {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 16px;

    .section-icon {
      font-size: 24px;
    }

    h2 {
      font-size: 18px;
      font-weight: 700;

      .adventure & { color: $adventure-primary; }
      .challenge & { color: $challenge-secondary; }
      .professional & { color: $professional-primary; }
    }
  }

  .section-content {
    p {
      font-size: 15px;
      line-height: 1.8;

      .adventure & { color: $adventure-text; }
      .challenge & { color: rgba(255, 255, 255, 0.9); }
      .professional & { color: $professional-text; }
    }

    ul {
      list-style: none;
      padding: 0;
      margin: 0;

      li {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        padding: 12px 0;
        font-size: 15px;
        line-height: 1.7;
        border-bottom: 1px solid rgba(0, 0, 0, 0.05);
        animation: fadeIn 0.5s ease forwards;
        opacity: 0;

        &:last-child {
          border-bottom: none;
        }

        .adventure & {
          color: $adventure-text;
          border-color: rgba(255, 107, 53, 0.1);
        }

        .challenge & {
          color: rgba(255, 255, 255, 0.9);
          border-color: rgba(255, 255, 255, 0.1);
        }

        .professional & {
          color: $professional-text;
          border-color: rgba(30, 58, 95, 0.1);
        }

        .list-marker {
          flex-shrink: 0;
          font-size: 12px;
          margin-top: 2px;

          .adventure & { color: $adventure-primary; }
          .challenge & { color: $challenge-secondary; }
          .professional & { color: $professional-primary; }
        }
      }
    }

    .empty-state {
      text-align: center;
      padding: 24px;
      color: #9CA3AF;
      font-style: italic;

      .challenge & {
        color: rgba(255, 255, 255, 0.5);
      }
    }
  }
}

// Actions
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

// Combo Section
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

// Combo Report Modal Content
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
    background: linear-gradient(135deg, #FF6B35 0%, #FFD93D 100%);
    color: white;
  }

  &.challenge {
    background: linear-gradient(135deg, #3B82F6 0%, #06B6D4 100%);
    color: white;
  }

  &.professional {
    background: linear-gradient(135deg, #1E3A5F 0%, #0D9488 100%);
    color: white;
  }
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
        background: $adventure-primary;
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

// Loading Overlay
.loading-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.95);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  gap: 16px;

  p {
    color: #6B7280;
    font-size: 16px;
  }
}

// Share Preview
.share-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 8px;
  
  .preview-container {
    width: 100%;
    max-width: 320px;
    background: #f5f5f5;
    border-radius: 16px;
    padding: 16px;
    box-shadow: inset 0 2px 8px rgba(0, 0, 0, 0.06);
    
    img {
      width: 100%;
      height: auto;
      border-radius: 12px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
      display: block;
    }
  }
  
  .share-actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    justify-content: center;
    width: 100%;
  }
}

// Animations
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateX(-10px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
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

// Responsive
@media (max-width: 480px) {
  .report-page {
    padding: 16px;
  }

  .report-container {
    padding-bottom: 24px;
  }

  .score-circle {
    width: 140px;
    height: 140px;
  }

  .score-content .score {
    font-size: 40px;
  }

  .report-header .report-title {
    font-size: 24px;
  }

  .type-badge {
    font-size: 16px;
    padding: 10px 20px;
  }
}
</style>