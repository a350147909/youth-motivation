<template>
  <div class="report-page" :class="activeThemeClass">
    <div class="report-container">
      <!-- Header (hidden in combo tab) -->
      <div v-if="!isComboMode || activeTab !== 'combo'" class="report-header">
        <h1 class="report-title">{{ titleText }}</h1>
        <div class="type-badge" :class="activeThemeClass">
          <span class="badge-icon">{{ typeIcon }}</span>
          <span class="badge-text">{{ displayedData.typeName || '探索者' }}</span>
        </div>
      </div>

      <!-- Combo Tab Navigation (C-code only) -->
      <ReportTabs
        v-if="isComboMode && tabItems.length > 0"
        :tabs="tabItems"
        :active-tab="activeTab"
        :theme="activeTabTheme"
        @update:activeTab="switchTab"
      />

      <!-- Report Content (hidden when combo tab is active in combo mode) -->
      <template v-if="!isComboMode || activeTab !== 'combo'">
      <!-- Summary Section -->
      <div class="report-summary" :class="activeThemeClass">
        <div class="score-circle" :class="activeThemeClass">
          <svg class="score-ring" viewBox="0 0 100 100">
            <circle class="ring-bg" cx="50" cy="50" r="45" />
            <circle class="ring-progress" cx="50" cy="50" r="45" :style="ringStyle" />
          </svg>
           <div class="score-content">
             <span class="score">{{ displayedData.score || 0 }}</span>
             <span class="label">总分</span>
           </div>
         </div>
         <div class="portrait-section">
           <p class="portrait">
              {{
                displayedData.portrait
                || displayedData.reportContent?.portrait
                || displayedData.typeDescription
                || '暂无描述'
              }}
            </p>
         </div>
        </div>
  
        <!-- Core Traits Section -->
        <div class="report-section traits" :class="activeThemeClass">
         <div class="section-header">
           <span class="section-icon">✨</span>
           <h2>{{ traitsTitle }}</h2>
         </div>
          <div class="section-content" :class="{ blurred: !isAuthorized }">
            <template v-if="isAuthorized">
              <p>{{ displayedData.traits || displayedData.reportContent?.traits }}</p>
            </template>
           <template v-else>
             <p class="placeholder-line"></p>
             <p class="placeholder-line"></p>
             <p class="placeholder-line short"></p>
           </template>
         </div>
         <div v-if="!isAuthorized" class="blur-overlay" @click="toggleAuthSection">
           <div class="blur-content">
             <span class="blur-icon">🔒</span>
             <span class="blur-text">解锁后查看完整内容</span>
           </div>
         </div>
       </div>

      <!-- Advantages Section -->
      <div class="report-section advantages" :class="activeThemeClass">
        <div class="section-header">
          <span class="section-icon">🌟</span>
          <h2>{{ advantagesTitle }}</h2>
        </div>
        <div class="section-content" :class="{ blurred: !isAuthorized }">
          <ul v-if="isAuthorized && hasAdvantages">
            <li
                  v-for="(adv, index) in advantagesList"
                  :key="index"
                  :class="{ 'fade-in': true }"
                  :style="{ animationDelay: `${index * 0.1}s` }"
                >
              <span class="list-marker">▸</span>
              <span>{{ adv }}</span>
            </li>
          </ul>
          <template v-else>
            <li
              v-for="i in 3"
              :key="i"
              class="placeholder-item"
            >
              <span class="list-marker">▸</span>
              <span class="placeholder-line"></span>
            </li>
          </template>
        </div>
        <div v-if="!isAuthorized" class="blur-overlay" @click="toggleAuthSection">
          <div class="blur-content">
            <span class="blur-icon">🔒</span>
            <span class="blur-text">解锁后查看完整内容</span>
          </div>
        </div>
      </div>

      <!-- Weaknesses Section -->
      <div class="report-section weaknesses" :class="activeThemeClass">
        <div class="section-header">
          <span class="section-icon">🎯</span>
          <h2>{{ weaknessesTitle }}</h2>
        </div>
        <div class="section-content" :class="{ blurred: !isAuthorized }">
          <ul v-if="isAuthorized && hasWeaknesses">
            <li
                  v-for="(weak, index) in weaknessesList"
                  :key="index"
                  :class="{ 'fade-in': true }"
                  :style="{ animationDelay: `${index * 0.1}s` }"
                >
              <span class="list-marker">▸</span>
              <span>{{ weak }}</span>
            </li>
          </ul>
          <template v-else>
            <li
              v-for="i in 3"
              :key="i"
              class="placeholder-item"
            >
              <span class="list-marker">▸</span>
              <span class="placeholder-line"></span>
            </li>
          </template>
        </div>
        <div v-if="!isAuthorized" class="blur-overlay" @click="toggleAuthSection">
          <div class="blur-content">
            <span class="blur-icon">🔒</span>
            <span class="blur-text">解锁后查看完整内容</span>
          </div>
        </div>
      </div>

      <!-- Authorization Code Section (shown when not authorized, hidden in combo mode) -->
      <div v-if="!isAuthorized" class="auth-section" :class="themeClass">
        <div v-if="!showAuthSection" class="auth-collapsed" @click="toggleAuthSection">
          <div class="auth-icon">🔐</div>
          <div class="auth-text">
            <h3>解锁完整报告</h3>
            <p>输入授权码查看详细分析和建议</p>
          </div>
          <div class="auth-arrow">›</div>
        </div>
        <div v-else class="auth-expanded">
          <div class="auth-header">
            <h3>输入授权码</h3>
            <button class="auth-close" @click="toggleAuthSection">×</button>
          </div>
          <form @submit.prevent="handleAuthSubmit" class="auth-form">
            <div class="input-group">
              <input 
                v-model="authCode" 
                type="text" 
                placeholder="请输入授权码"
                :maxlength="16"
                :class="{ error: authError }"
                :disabled="authLoading"
                autocomplete="off"
                spellcheck="false"
              />
              <p v-if="authError" class="error-message">{{ authError }}</p>
            </div>
            <button type="submit" :disabled="authLoading || authCode.length < 8" class="auth-submit">
              <span v-if="authLoading" class="loading-text">验证中...</span>
              <span v-else>解锁报告</span>
            </button>
          </form>
          <div class="auth-hint">
            <p>授权码为8-16位字母或数字组合</p>
          </div>
        </div>
      </div>
      </template><!-- end report content for current/sibling tab -->

      <!-- Combo Inline Report (shown when combo tab is active in C-code mode) -->
      <div v-if="isComboMode && activeTab === 'combo'" class="combo-inline-content">
        <div v-if="loadingCombo" class="combo-loading">
          <LoadingSpinner :theme="buttonTheme" size="md" />
          <p>正在加载组合报告...</p>
        </div>
        <div v-else-if="isAuthorized && comboData" class="combo-report-content" :class="themeClass">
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
            <h4 class="suggestions-title">📚 给孩子的建议</h4>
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
            <h4 class="actions-title">🎯 给家长的建议</h4>
            <ul v-if="comboData.actionTips && comboData.actionTips.length > 0">
              <li v-for="(tip, index) in comboData.actionTips" :key="index">
                <span class="tip-marker">✓</span>
                <span>{{ tip }}</span>
              </li>
            </ul>
            <p v-else class="empty-state">暂无行动指南</p>
          </div>
        </div>
      </div>

      <!-- Combo Report Section (non-combo mode: show button to open modal) -->
      <div v-if="!isComboMode && showComboButton" class="combo-section" :class="themeClass">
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
        <div v-if="isAuthorized && comboData" class="combo-report-content" :class="themeClass">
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

      <!-- Combo Guidance Card (C-code: incomplete sibling version) -->
      <div v-if="showComboGuidance && missingVersions.length > 0" class="combo-guidance" :class="themeClass">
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
            @click="goToAssessment(item.version)"
          >
            <span class="btn-icon">{{ item.icon }}</span>
            <span>去做{{ item.label }}测评</span>
          </BaseButton>
        </div>
      </div>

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
import { authService } from '../services/api.service'
import { useAssessmentStore } from '../stores'
import BaseButton from '../components/base/BaseButton.vue'
import BaseModal from '../components/base/BaseModal.vue'
import LoadingSpinner from '../components/base/LoadingSpinner.vue'
import ReportTabs from '../components/base/ReportTabs.vue'
import { generateShareImage, downloadImage, shareImage, canShare } from '../utils/share-canvas.js'
import { sessionStorageGet, sessionStorageRemove } from '../utils/storage'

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

function getVersionIcon(version) {
  const icons = { child: '🧭', teen: '🏆', parent: '📊' }
  return icons[version] || '🧭'
}

function getVersionLabel(version) {
  const labels = { child: '儿童版', teen: '青少年版', parent: '家长版' }
  return labels[version] || '儿童版'
}



function getVersionReportLabel(version) {
  const labels = { child: '孩子报告', teen: '青少年报告', parent: '家长报告' }
  return labels[version] || '孩子报告'
}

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

// Authorization code state
const isAuthorized = ref(false)
const showAuthSection = ref(false)
const authCode = ref('')
const authLoading = ref(false)
const authError = ref('')

// Combo tab state (C-code mode)
const isComboMode = computed(() => route.query?.combo === 'true')
const activeTab = ref('current') // 'current' | 'sibling' | 'combo'
const siblingResult = ref(null)
const loadingSibling = ref(false)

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

// Computed: Active theme class (handles combo mode)
const activeThemeClass = computed(() => isComboMode.value ? displayThemeClass.value : themeClass.value)

// Computed: Button theme
const buttonTheme = computed(() => activeThemeClass.value)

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
  return titles[displayVersion.value] || '测评报告'
})

// Computed: Type icon based on version
const typeIcon = computed(() => {
  const icons = {
    'child': '🧭',
    'teen': '🏆',
    'parent': '📊'
  }
  return icons[displayVersion.value] || '✨'
})

// Computed: Section titles based on version
const traitsTitle = computed(() => {
  const titles = {
    'child': '探险特质',
    'teen': '核心特质',
    'parent': '核心特质'
  }
  return titles[displayVersion.value] || '核心特质'
})

const advantagesTitle = computed(() => {
  const titles = {
    'child': '天赋优势',
    'teen': '优势天赋',
    'parent': '教育优势'
  }
  return titles[displayVersion.value] || '优势天赋'
})

const weaknessesTitle = computed(() => {
  const titles = {
    'child': '成长建议',
    'teen': '进阶空间',
    'parent': '提升建议'
  }
  return titles[displayVersion.value] || '成长空间'
})

// Computed: Advantages list
const advantagesList = computed(() => {
  const data = displayedData.value
  if (data.advantages && Array.isArray(data.advantages)) {
    return data.advantages
  }
  if (data.reportContent?.advantages && Array.isArray(data.reportContent.advantages)) {
    return data.reportContent.advantages
  }
  return []
})

const hasAdvantages = computed(() => advantagesList.value.length > 0)

// Computed: Weaknesses list
const weaknessesList = computed(() => {
  const data = displayedData.value
  if (data.weaknesses && Array.isArray(data.weaknesses)) {
    return data.weaknesses
  }
  if (data.reportContent?.weaknesses && Array.isArray(data.reportContent.weaknesses)) {
    return data.reportContent.weaknesses
  }
  return []
})

const hasWeaknesses = computed(() => weaknessesList.value.length > 0)

// Computed: Tab items for C-code mode
const tabItems = computed(() => {
  if (!isComboMode.value) return []
  const tabs = [
    { key: 'current', label: getVersionReportLabel(currentVersion.value), icon: typeIcon.value }
  ]
  if (siblingResult.value) {
    tabs.push({ key: 'sibling', label: getVersionReportLabel(siblingResult.value.version), icon: getVersionIcon(siblingResult.value.version) })
    tabs.push({ key: 'combo', label: '亲子组合', icon: '👨‍👩‍👧' })
  } else {
    const firstMissing = missingVersions.value[0]
    const missingLabel = firstMissing ? `${firstMissing.label}报告` : '家长报告'
    const missingIcon = firstMissing ? firstMissing.icon : '📊'
    tabs.push({ key: 'sibling', label: missingLabel, icon: missingIcon, disabled: true })
    tabs.push({ key: 'combo', label: '亲子组合', icon: '👨‍👩‍👧', disabled: true })
  }
  return tabs
})

// Computed: Active tab theme for ReportTabs
const activeTabTheme = computed(() => {
  if (activeTab.value === 'combo') return 'combo'
  return themeClass.value
})

// Computed: Display version based on active tab
const displayVersion = computed(() => {
  if (activeTab.value === 'sibling' && siblingResult.value) {
    return siblingResult.value.version || 'child'
  }
  return currentVersion.value
})

// Computed: Display theme based on active tab
const displayThemeClass = computed(() => {
  const mapping = { 'child': 'adventure', 'teen': 'challenge', 'parent': 'professional' }
  return mapping[displayVersion.value] || 'adventure'
})

// Computed: The result data to display based on active tab
const displayedData = computed(() => {
  if (isComboMode.value && activeTab.value === 'sibling' && siblingResult.value) {
    return siblingResult.value
  }
  return mergedResult.value
})

// Computed: Score ring style
const ringStyle = computed(() => {
  const score = displayedData.value.score || 0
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

// Computed: Missing versions array for combo guidance card
// Returns array of pending versions that need to be completed
const missingVersions = computed(() => {
  if (!isComboMode.value) return []
  if (siblingResult.value) return []
  
  // When parent version is done, show both child and teen as options
  if (currentVersion.value === 'parent') {
    return [
      {
        version: 'child',
        label: '儿童版',
        icon: '🧭',
        description: '让孩子完成儿童版测评',
        theme: 'adventure'
      },
      {
        version: 'teen',
        label: '青少年版',
        icon: '🏆',
        description: '让孩子完成青少年版测评',
        theme: 'challenge'
      }
    ]
  }
  
  // When teen version is done, only need parent
  if (currentVersion.value === 'teen') {
    return [
      {
        version: 'parent',
        label: '家长版',
        icon: '📊',
        description: '完成家长版测评',
        theme: 'professional'
      }
    ]
  }
  
  // When child version is done, only need parent
  return [
    {
      version: 'parent',
      label: '家长版',
      icon: '📊',
      description: '完成家长版测评',
      theme: 'professional'
    }
  ]
})

// Computed: Whether to show combo guidance card (C-code with incomplete sibling)
// Show guidance when current is authorized but sibling is NOT (not done or not unlocked)
const showComboGuidance = computed(() => {
  if (!isComboMode.value) return false
  if (!isAuthorized.value) return false  // Current not authorized yet
  // Show combo when both are done and authorized
  if (siblingResult.value && siblingResult.value.isAuthorized) return false
  // Show guidance when sibling is missing or not authorized
  return true
})

// Computed: Child theme for combo report
const childTheme = computed(() => {
  if (currentVersion.value === 'child' || currentVersion.value === 'teen') {
    return themeClass.value
  }
  // In C-code mode, use siblingResult; otherwise use siblingAssessment from store
  const sibVersion = siblingResult.value?.version || siblingAssessment.value?.version
  return sibVersion === 'child' ? 'adventure' : 'challenge'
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
    // Check sessionStorage first (data from auth code lookup flow)
    const cached = sessionStorageGet(`report-${props.assessmentId}`)
    if (cached) {
      const data = JSON.parse(cached)
      localResult.value = data
      isAuthorized.value = data.isAuthorized || false
      canViewCombo.value = data.canViewCombo || false
      sessionStorageRemove(`report-${props.assessmentId}`)
      
      if (isComboMode.value && route.query?.siblingId) {
        await fetchSiblingReport()
        await handleViewCombo()
      } else if (localResult.value.isAuthorized) {
        await checkSiblingAssessment()
      }
      return
    }

    const response = await assessmentService.getAssessment(props.assessmentId)
    if (response.data && response.data.data) {
      localResult.value = response.data.data
      isAuthorized.value = response.data.data.isAuthorized || false
      canViewCombo.value = response.data.data.canViewCombo || false
      
      if (isComboMode.value && route.query?.siblingId) {
        await fetchSiblingReport()
        await handleViewCombo()
      } else if (localResult.value.isAuthorized) {
        await checkSiblingAssessment()
      }
    }
  } catch {
    // Error fetching report - silently fail
  } finally {
    loading.value = false
  }
}

const checkSiblingAssessment = async () => {
  try {
    const siblingData = await assessmentStore.getSiblingAssessment(props.assessmentId)
    siblingAssessment.value = siblingData
  } catch {
    siblingAssessment.value = null
  }
}

// Authorization code handlers
const toggleAuthSection = () => {
  showAuthSection.value = !showAuthSection.value
  authError.value = ''
  authCode.value = ''
}

const handleAuthSubmit = async () => {
  const codeRegex = /^[ETPC][a-zA-Z0-9]{7,15}$/
  
  if (!codeRegex.test(authCode.value)) {
    if (authCode.value.length < 8) {
      authError.value = '授权码长度不足8位'
    } else {
      authError.value = '授权码只能包含字母和数字'
    }
    return
  }
  
  authLoading.value = true
  authError.value = ''
  
  try {
    const response = await authService.validateAuthCode(authCode.value, props.assessmentId)
    // Re-fetch report after successful validation
    await fetchReport()
    showAuthSection.value = false
    authCode.value = ''
    
    // If C-code unlock, redirect to combo mode and add siblingId for combo view
    const unlockData = response?.data?.data
    if (unlockData?.version === 'C' && (unlockData?.unlockType === 'single' || unlockData?.unlockType === 'combo')) {
      const newQuery = { ...route.query, combo: 'true' }
      // If sibling exists (both complete), include siblingId for combo view
      if (unlockData?.comboStatus?.siblingAssessmentId) {
        // First unlock (checking same assessment's sibling)
        newQuery.siblingId = unlockData.comboStatus.siblingAssessmentId
        newQuery.siblingVersion = unlockData.comboStatus.siblingVersion === 'child_or_teen' 
          ? 'child' : unlockData.comboStatus.siblingVersion
      } else if (unlockData?.comboReport) {
        // Second unlock (comboReport has childAssessmentId and parentAssessmentId)
        const currentVersion = localResult.value?.version || route.params.version
        if (currentVersion === 'parent') {
          newQuery.siblingId = unlockData.comboReport.childAssessmentId
          newQuery.siblingVersion = 'child'
        } else {
          newQuery.siblingId = unlockData.comboReport.parentAssessmentId
          newQuery.siblingVersion = 'parent'
        }
      }
      await router.replace({ query: newQuery })
      await fetchReport()
    }
  } catch (error) {
    const errorMsg = error.response?.data?.message || error.message || '验证失败'
    
    if (error.response?.status === 404) {
      authError.value = '授权码不存在'
    } else if (error.response?.status === 409) {
      authError.value = '授权码已被使用'
    } else if (error.response?.status === 410) {
      authError.value = '授权码已过期'
    } else {
      authError.value = errorMsg
    }
  } finally {
    authLoading.value = false
  }
}

const handleViewCombo = async () => {
  loadingCombo.value = true
  // Only show modal in normal flow, not in C-code tab mode (uses inline display)
  if (!isComboMode.value) {
    showComboModal.value = true
  }
  
  try {
    // Fetch combo report data from API
    const comboReportData = await assessmentStore.getComboReport(props.assessmentId)
    
    // Map English type codes to Chinese type names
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
    
    // Transform backend response to frontend expected format
    comboData.value = {
      childType: childTypeMap[comboReportData.childAssessment?.type] || comboReportData.childAssessment?.type || '',
      parentType: parentTypeMap[comboReportData.parentAssessment?.type] || comboReportData.parentAssessment?.type || '',
      analysis: comboReportData.comboReport?.matchDescription || '',
      suggestions: comboReportData.comboReport?.childAdvice?.tips || [],
      actionTips: comboReportData.comboReport?.parentAdvice?.tips || []
    }
  } catch {
    // In C-code mode, build comboData from local data (mergedResult + siblingResult)
    if (isComboMode.value && siblingResult.value) {
      const currentType = mergedResult.value.typeName || '未知类型'
      const sibType = siblingResult.value.typeName || '未知类型'
      const isParentView = currentVersion.value === 'parent'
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
      // Normal flow fallback
      comboData.value = generateFallbackComboData()
    }
  } finally {
    loadingCombo.value = false
  }
}

const generateFallbackComboData = () => {
  const currentType = mergedResult.value.typeName || '未知类型'
  const siblingType = siblingResult.value?.typeName || siblingAssessment.value?.typeName || '未知类型'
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
    const shouldShareCombo = isComboMode.value || (showComboModal.value && comboData.value)

    // Compute combo display types following design spec: parent type × child type
    let resultTypeName = mergedResult.value.typeName || '探索者'
    let comboSecondType = undefined
    if (shouldShareCombo) {
      if (comboData.value) {
        resultTypeName = comboData.value.parentType || mergedResult.value.typeName || '探索者'
        comboSecondType = comboData.value.childType || siblingResult.value?.typeName
      } else {
        const isParentView = currentVersion.value === 'parent'
        resultTypeName = isParentView ? mergedResult.value.typeName : siblingResult.value?.typeName
        comboSecondType = isParentView ? siblingResult.value?.typeName : mergedResult.value.typeName
      }
    }

    const result = {
      typeName: resultTypeName,
      score: mergedResult.value.score ?? 0,
      portrait: mergedResult.value.portrait || mergedResult.value.typeDescription || '通过测评了解你的学习动力类型'
    }

    // Generate QR code locally pointing to this report page
    const queryParams = new URLSearchParams()
    queryParams.set('source', 'share')
    if (shouldShareCombo) queryParams.set('combo', 'true')
    if (route.query?.siblingId) queryParams.set('siblingId', route.query.siblingId)
    if (route.query?.siblingVersion) queryParams.set('siblingVersion', route.query.siblingVersion)
    const queryString = queryParams.toString()
    const reportUrl = `${window.location.origin}/report/${props.assessmentId}${queryString ? '?' + queryString : ''}`

    // Compute version code and name
    const versionCodeMap = { child: 'E', teen: 'T', parent: 'P' }
    const versionNameMap = { child: '儿童版', teen: '青少年版', parent: '家长版' }
    const versionCode = shouldShareCombo ? 'C' : (versionCodeMap[currentVersion.value] || 'E')
    const versionName = shouldShareCombo ? '组合版' : (versionNameMap[currentVersion.value] || '儿童版')

    // Compute lock state and message
    const isLocked = !isAuthorized.value
    const lockMessage = shouldShareCombo && missingVersions.value?.length > 0
      ? `邀请${missingVersions.value.map(v => v.label).join('和')}完成测评，解锁组合报告`
      : undefined

    // Compute tags from traits (extract first 3 keywords)
    let tags = []
    const traits = displayedData.value?.traits || displayedData.value?.reportContent?.traits
    if (traits) {
      if (Array.isArray(traits)) {
        tags = traits.slice(0, 3)
      } else if (typeof traits === 'string') {
        // Extract meaningful phrases from traits string (comma/semicolon separated)
        const parts = traits.split(/[,，;；]/).map(s => s.trim()).filter(s => s.length > 0 && s.length < 10)
        tags = parts.slice(0, 3)
      }
    }

    const versionMaxScore = {
      child: 50,
      teen: 30,
      parent: 8
    }

    shareImageUrl.value = await generateShareImage(
      shouldShareCombo ? 'combo' : currentVersion.value,
      result,
      reportUrl,
      {
        isLocked,
        lockMessage,
        comboSecondType,
        tags,
        versionCode,
        versionName,
        maxScore: versionMaxScore[currentVersion.value] || 100
      }
    )
    showShareModal.value = true
  } catch {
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
        // Share failed - silently ignore
      }
    }
  }
}

const handleBack = () => {
  router.push('/')
}

// Navigate to assessment page for missing version
const goToAssessment = (version) => {
  router.push({ path: `/assessment/${version}`, query: route.query })
}

// Combo tab: switch active tab
const switchTab = async (tab) => {
  activeTab.value = tab
  if (tab === 'sibling' && !siblingResult.value) {
    await fetchSiblingReport()
  }
  if (tab === 'combo' && !comboData.value) {
    await handleViewCombo()
  }
}

// Fetch sibling report for C-code Tab display
const fetchSiblingReport = async () => {
  const sibId = route.query?.siblingId
  if (!sibId) return
  loadingSibling.value = true
  try {
    const cached = sessionStorageGet(`report-${sibId}`)
    if (cached) {
      siblingResult.value = JSON.parse(cached)
      sessionStorageRemove(`report-${sibId}`)
      return
    }
    const response = await assessmentService.getAssessment(sibId)
    if (response.data && response.data.data) {
      siblingResult.value = response.data.data
    }
  } catch {
    // Error fetching sibling report - silently fail
  } finally {
    loadingSibling.value = false
  }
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
$adventure-primary: var(--theme-adventure-primary, #FF6B35);
$adventure-secondary: var(--theme-adventure-secondary, #FFD93D);
$adventure-bg: var(--theme-adventure-bg, #FFF9F0);
$adventure-text: var(--theme-adventure-text, #5D4E37);

$challenge-primary: var(--theme-challenge-primary, #3B82F6);
$challenge-secondary: var(--theme-challenge-secondary, #06B6D4);
$challenge-bg: var(--theme-challenge-bg, #1E293B);
$challenge-text: var(--theme-challenge-text, #F8FAFC);

$professional-primary: var(--theme-professional-primary, #1E3A5F);
$professional-secondary: var(--theme-professional-secondary, #0D9488);
$professional-bg: var(--theme-professional-bg, #F3F4F6);
$professional-text: var(--theme-professional-text, #1E293B);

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
  position: relative;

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

    &.blurred {
      filter: blur(8px);
      user-select: none;
      pointer-events: none;
    }
  }

  .placeholder-line {
    height: 16px;
    background: #e8e8e8;
    border-radius: 8px;
    margin-bottom: 12px;

    &.short {
      width: 60%;
      margin-bottom: 0;
    }
  }

  .placeholder-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 0;
    border-bottom: 1px solid rgba(0, 0, 0, 0.05);

    .placeholder-line {
      flex: 1;
      margin-bottom: 0;
    }
  }
}

// Blur overlay for locked sections
.blur-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 20px;
  cursor: pointer;
  transition: all 0.3s ease;
  z-index: 10;
}

.blur-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 16px 28px;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(10px);
  border-radius: 16px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);

  .blur-icon {
    font-size: 32px;
  }

  .blur-text {
    font-size: 14px;
    font-weight: 600;
    color: #333;
  }
}

// Authorization Section
.auth-section {
  margin: 24px 0;
  animation: slideUp 0.5s ease;
}

.auth-collapsed {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 4px 15px rgba(102, 126, 234, 0.3);

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4);
  }

  .auth-icon {
    font-size: 32px;
  }

  .auth-text {
    flex: 1;
    color: white;

    h3 {
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 4px;
    }

    p {
      font-size: 13px;
      opacity: 0.9;
    }
  }

  .auth-arrow {
    font-size: 24px;
    color: white;
    opacity: 0.8;
  }

  &.adventure {
    background: linear-gradient(135deg, $adventure-primary 0%, darken($adventure-primary, 15%) 100%);
    box-shadow: 0 4px 15px rgba(255, 107, 53, 0.3);
    &:hover { box-shadow: 0 8px 25px rgba(255, 107, 53, 0.4); }
  }

  &.challenge {
    background: linear-gradient(135deg, $challenge-primary 0%, $challenge-secondary 100%);
    box-shadow: 0 4px 15px rgba(59, 130, 246, 0.3);
    &:hover { box-shadow: 0 8px 25px rgba(59, 130, 246, 0.4); }
  }

  &.professional {
    background: linear-gradient(135deg, $professional-primary 0%, lighten($professional-primary, 10%) 100%);
    box-shadow: 0 4px 15px rgba(30, 58, 95, 0.3);
    &:hover { box-shadow: 0 8px 25px rgba(30, 58, 95, 0.4); }
  }
}

.auth-expanded {
  background: white;
  border-radius: 16px;
  padding: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);

  .auth-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;

    h3 {
      font-size: 18px;
      font-weight: 600;
      color: #1a1a1a;
    }

    .auth-close {
      width: 32px;
      height: 32px;
      border: none;
      background: #f5f5f5;
      border-radius: 50%;
      font-size: 20px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #666;
      transition: all 0.2s ease;

      &:hover {
        background: #e5e5e5;
        color: #333;
      }
    }
  }
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .input-group {
    position: relative;

    input {
      width: 100%;
      padding: 14px 16px;
      font-size: 16px;
      border: 2px solid #e5e7eb;
      border-radius: 10px;
      outline: none;
      transition: all 0.3s ease;
      text-align: center;
      letter-spacing: 2px;
      font-family: 'Courier New', monospace;

      &:focus {
        border-color: var(--theme-primary, #667eea);
        box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
      }

      &.error {
        border-color: #EF4444;
        animation: shake 0.5s ease;
      }

      &:disabled {
        background: #f9fafb;
        cursor: not-allowed;
      }

      &::placeholder {
        letter-spacing: 1px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #9ca3af;
      }
    }

    .error-message {
      margin-top: 8px;
      font-size: 13px;
      color: #EF4444;
      text-align: center;
    }
  }

  .auth-submit {
    width: 100%;
    padding: 14px 24px;
    font-size: 15px;
    font-weight: 600;
    color: white;
    background: var(--theme-primary, #667eea);
    border: none;
    border-radius: 10px;
    cursor: pointer;
    transition: all 0.3s ease;

    &:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(102, 126, 234, 0.3);
    }

    &:disabled {
      background: #d1d5db;
      cursor: not-allowed;
    }

    .loading-text {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
  }
}

.auth-hint {
  margin-top: 16px;
  text-align: center;

  p {
    font-size: 12px;
    color: #9ca3af;
  }
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  10%, 30%, 50%, 70%, 90% { transform: translateX(-4px); }
  20%, 40%, 60%, 80% { transform: translateX(4px); }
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

// Combo Guidance Card (C-code: incomplete sibling)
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

  // Dual action buttons container for parent version showing both child and teen options
  .guidance-actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
    position: relative;

    // On larger mobile screens, show side by side
    @media (min-width: 380px) {
      flex-direction: row;

      .base-button {
        flex: 1;
        min-width: 0; // Allow flex item to shrink below min-content
      }
    }

    // Theme-specific button styling - BaseButton uses theme-* classes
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

// Combo Inline Content (C-code tab display)
.combo-inline-content {
  animation: slideUp 0.5s ease;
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