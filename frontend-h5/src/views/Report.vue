<template>
  <div class="report-page" :class="activeThemeClass">
    <div class="report-container">
      <!-- Header (hidden in combo tab) -->
      <ReportHeader
        v-if="!isComboMode || activeTab !== 'combo'"
        :title="titleText"
        :type-icon="typeIcon"
        :type-name="displayedData.typeName"
        :theme="activeThemeClass"
      />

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
      <ReportSummary
        :score="displayedData.score || 0"
        :portrait="displayedData.portrait
          || displayedData.reportContent?.portrait
          || displayedData.typeDescription
          || '暂无描述'"
        :theme="activeThemeClass"
      />
  
        <!-- Core Traits Section -->
        <ReportSection
          :title="traitsTitle"
          icon="✨"
          :content="displayedData.traits || displayedData.reportContent?.traits"
          :theme="activeThemeClass"
          type="traits"
          :is-authorized="isAuthorized"
          @toggle-auth="toggleAuthSection"
        />

        <!-- Advantages Section -->
        <ReportSection
          :title="advantagesTitle"
          icon="🌟"
          :items="advantagesList"
          :theme="activeThemeClass"
          type="advantages"
          :is-authorized="isAuthorized"
          @toggle-auth="toggleAuthSection"
        />

        <!-- Weaknesses Section -->
        <ReportSection
          :title="weaknessesTitle"
          icon="🎯"
          :items="weaknessesList"
          :theme="activeThemeClass"
          type="weaknesses"
          :is-authorized="isAuthorized"
          @toggle-auth="toggleAuthSection"
        />

      <!-- Authorization Code Section (shown when not authorized, hidden in combo mode) -->
      <ReportAuthSection
        ref="authSectionRef"
        v-if="!isAuthorized"
        :assessment-id="props.assessmentId"
        :theme="themeClass"
        @success="handleAuthSuccess"
      />
      </template><!-- end report content for current/sibling tab -->

      <!-- Combo Inline Report (shown when combo tab is active in C-code mode) -->
      <div v-if="isComboMode && activeTab === 'combo'" class="combo-inline-content">
        <ComboReport
          v-if="isAuthorized"
          ref="comboReportRef"
          :assessment-id="props.assessmentId"
          :theme="themeClass"
          :current-version="currentVersion"
          :merged-result="mergedResult"
          :sibling-result="siblingResult"
          :sibling-assessment="siblingAssessment"
          mode="inline"
          @update:comboData="comboData = $event"
        />
      </div>

      <!-- Combo Report Section (non-combo mode: show button to open modal) -->
      <ComboPromoSection
        :show="!isComboMode && showComboButton"
        :theme="themeClass"
        :button-theme="buttonTheme"
        @view-combo="handleViewCombo"
      />

      <!-- Combo Report Modal -->
      <BaseModal :visible="showComboModal" title="亲子组合报告" @close="showComboModal = false">
        <ComboReport
          v-if="isAuthorized"
          ref="comboReportRef"
          :assessment-id="props.assessmentId"
          :theme="themeClass"
          :current-version="currentVersion"
          :merged-result="mergedResult"
          :sibling-result="siblingResult"
          :sibling-assessment="siblingAssessment"
          mode="modal"
          @update:comboData="comboData = $event"
        />
        <div v-else class="combo-loading">
          <LoadingSpinner :theme="buttonTheme" size="md" />
          <p>正在加载组合报告...</p>
        </div>
      </BaseModal>

      <!-- Combo Guidance Card (C-code: incomplete sibling version) -->
      <ComboGuidanceSection
        :show="showComboGuidance"
        :theme="themeClass"
        :current-version="currentVersion"
        :missing-versions="missingVersions"
        @go-to-assessment="goToAssessment"
      />

      <!-- Actions -->
      <ReportActions
        :theme="buttonTheme"
        :loading="generatingImage"
        @share="handleShare"
        @back="handleBack"
      />

      <!-- Loading State -->
      <div v-if="loading" class="loading-overlay">
        <LoadingSpinner :theme="buttonTheme" size="lg" />
        <p>正在加载报告...</p>
      </div>

      <!-- Share Modal -->
      <ShareModal
        :visible="showShareModal"
        :share-image-url="shareImageUrl"
        :theme="buttonTheme"
        :assessment-id="props.assessmentId"
        :type-name="mergedResult.typeName"
        :score="mergedResult.score"
        @close="showShareModal = false"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { assessmentService } from '../services/api.service'
import { useAssessmentStore } from '../stores'
import BaseModal from '../components/base/BaseModal.vue'
import LoadingSpinner from '../components/base/LoadingSpinner.vue'
import ReportTabs from '../components/base/ReportTabs.vue'
import ReportHeader from '../components/report/ReportHeader.vue'
import ReportSummary from '../components/report/ReportSummary.vue'
import ReportSection from '../components/report/ReportSection.vue'
import ReportAuthSection from '../components/report/ReportAuthSection.vue'
import ReportActions from '../components/report/ReportActions.vue'
import ComboReport from '../components/report/ComboReport.vue'
import ComboPromoSection from '../components/report/ComboPromoSection.vue'
import ComboGuidanceSection from '../components/report/ComboGuidanceSection.vue'
import ShareModal from '../components/report/ShareModal.vue'
import { generateShareImage } from '../utils/share-canvas.js'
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
const comboData = ref(null)
const comboReportRef = ref(null)

// Authorization code state
const isAuthorized = ref(false)
const authSectionRef = ref(null)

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
  authSectionRef.value?.toggle()
}

const handleAuthSuccess = async (unlockData) => {
  // Re-fetch report after successful validation
  await fetchReport()

  // If C-code unlock, redirect to combo mode and add siblingId for combo view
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
      const version = localResult.value?.version || route.params.version
      if (version === 'parent') {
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
}

const handleViewCombo = () => {
  if (!isComboMode.value) {
    showComboModal.value = true
  }
  comboReportRef.value?.loadComboData()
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
  if (tab === 'combo' && !comboReportRef.value?.comboData) {
    await comboReportRef.value?.loadComboData()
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

// Animations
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
}
</style>