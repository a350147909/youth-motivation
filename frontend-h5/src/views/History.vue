<template>
  <div class="history-page">
    <!-- Header -->
    <div class="history-header">
      <h1 class="title">测评历史</h1>
      <p class="subtitle">查看您的所有测评记录</p>
    </div>

    <!-- History List -->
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
          @click="fetchError = ''; fetchHistory()"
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
          @click="goToHome"
          class="mt-4"
        >
          去测评
        </BaseButton>
      </div>

      <!-- History Items -->
      <div v-else class="history-list">
        <div 
          v-for="item in history" 
          :key="item.id" 
          class="history-item-wrapper"
        >
          <div 
            class="history-item"
            :class="{ authorized: item.isAuthorized }"
            @click="viewReport(item)"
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
          
          <!-- Unlock Input (shown when unlockingId === item.id) -->
          <div v-if="!item.isAuthorized && unlockingId === item.id" class="unlock-input-section">
            <div class="unlock-header">
              <span class="unlock-title">输入授权码解锁报告</span>
              <button class="unlock-close" @click.stop="toggleUnlock(item.id)">×</button>
            </div>
            <form @submit.prevent="handleUnlock(item.id)" class="unlock-form">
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
              <button type="submit" :disabled="authLoading || authCode.length < 8" class="unlock-btn">
                <span v-if="authLoading" class="loading-text">验证中...</span>
                <span v-else>解锁报告</span>
              </button>
            </form>
            <div class="unlock-hint">
              <p>授权码为8-16位字母或数字组合，以E/T/P/C开头</p>
            </div>
          </div>
          
        </div>
      </div>
    </div>

    <!-- Back Button -->
    <div class="history-actions">
      <BaseButton 
        theme="professional" 
        variant="secondary" 
        size="lg" 
        @click="goToHome"
      >
        <span class="btn-icon">←</span>
        <span>返回首页</span>
      </BaseButton>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { assessmentService } from '../services/api.service'
import { authService } from '../services/api.service'
import BaseButton from '../components/base/BaseButton.vue'
import LoadingSpinner from '../components/base/LoadingSpinner.vue'
import { logger } from '@/utils/logger'

const router = useRouter()

// State
const loading = ref(false)
const fetchError = ref('')
const history = ref([])

// Unlock state
const unlockingId = ref(null)
const authCode = ref('')
const authError = ref('')
const authLoading = ref(false)

// Methods
const processHistory = (assessments) => {
  const comboGroups = new Map()
  const consumedIds = new Set()
  const processed = []

  for (const item of assessments) {
    if (item.isComboCode && item.hasComboReport && item.comboChildId && item.comboParentId) {
      const key = `${item.comboChildId}-${item.comboParentId}`
      if (!comboGroups.has(key)) {
        comboGroups.set(key, [])
      }
      comboGroups.get(key).push(item)
      consumedIds.add(item.id)
    } else if (item.isComboCode && item.isAuthorized) {
      processed.push({ ...item, needsComboCompletion: true })
    } else {
      processed.push(item)
    }
  }

  for (const [, items] of comboGroups) {
    if (items.length === 2) {
      const child = items.find(i => i.version === 'child' || i.version === 'teen')
      const parent = items.find(i => i.version === 'parent')

      if (child && parent && child.isAuthorized && parent.isAuthorized) {
        processed.push({
          id: child.id,
          version: 'combo',
          typeName: child.typeName,
          score: child.score,
          isAuthorized: true,
          createdAt: new Date(Math.max(
            child.createdAt ? new Date(child.createdAt).getTime() : 0,
            parent.createdAt ? new Date(parent.createdAt).getTime() : 0
          )).toISOString(),
          isCombo: true,
          siblingId: parent.id,
          siblingVersion: 'parent',
          siblingScore: parent.score,
          siblingTypeName: parent.typeName,
          siblingIsAuthorized: parent.isAuthorized,
          childId: child.id,
          childVersion: child.version,
          childScore: child.score,
          childTypeName: child.typeName,
          childIsAuthorized: child.isAuthorized
        })
      } else {
        items.forEach(i => {
          processed.push({ ...i, needsComboCompletion: true })
        })
      }
    } else {
      items.forEach(i => processed.push(i))
    }
  }

  processed.sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0
    return timeB - timeA
  })
  return processed
}

const fetchHistory = async () => {
  loading.value = true
  try {
    const response = await assessmentService.getHistory()
    if (response.data && response.data.data) {
      history.value = processHistory(response.data.data.assessments)
    }
  } catch (error) {
    fetchError.value = '加载测评历史失败，请稍后重试'
    logger.error('Failed to fetch assessment history', error)
  } finally {
    loading.value = false
  }
}

const viewReport = (item) => {
  if (item.isCombo) {
    router.push({
      path: `/report/${item.childId}`,
      query: { combo: 'true', siblingId: String(item.siblingId), siblingVersion: 'parent' }
    })
  } else if (item.needsComboCompletion) {
    router.push({
      path: `/report/${item.id}`,
      query: { combo: 'true' }
    })
  } else {
    router.push(`/report/${item.id}`)
  }
}

const goToHome = () => {
  router.push('/')
}

// Toggle unlock input for an item
const toggleUnlock = (id) => {
  if (unlockingId.value === id) {
    unlockingId.value = null
    authCode.value = ''
    authError.value = ''
  } else {
    unlockingId.value = id
    authCode.value = ''
    authError.value = ''
  }
}

// Handle unlock submission
const handleUnlock = async (id) => {
  const codeRegex = /^[ETPC][a-zA-Z0-9]{7,15}$/
  
  if (!codeRegex.test(authCode.value)) {
    authError.value = '授权码格式不正确，请检查'
    return
  }
  
  authLoading.value = true
  authError.value = ''
  
  try {
    await authService.validateAuthCode(authCode.value, id)
    // Refresh history to update authorization status
    await fetchHistory()
    unlockingId.value = null
    authCode.value = ''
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

const getVersionClass = (version) => {
  if (version === 'combo') return 'combo'
  const mapping = {
    'child': 'adventure',
    'teen': 'challenge',
    'parent': 'professional'
  }
  return mapping[version] || 'professional'
}

const getVersionIcon = (version) => {
  if (version === 'combo') return '👨‍👩‍👧'
  const icons = {
    'child': '🧒',
    'teen': '🎮',
    'parent': '👨‍👩‍👧‍👦'
  }
  return icons[version] || '📊'
}

const getVersionName = (version) => {
  if (version === 'combo') return '组合版'
  const names = {
    'child': '儿童版',
    'teen': '青少年版',
    'parent': '家长版'
  }
  return names[version] || '未知'
}

const formatDate = (dateString) => {
  if (!dateString) return ''
  const date = new Date(dateString)
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

// Lifecycle
onMounted(() => {
  fetchHistory()
})
</script>

<style lang="scss" scoped>
// Theme tokens
$adventure-primary: #FF6B35;
$challenge-primary: #3B82F6;
$professional-primary: #1E3A5F;

$bg-gradient-start: #667eea;
$bg-gradient-end: #764ba2;

// Page container
.history-page {
  min-height: 100vh;
  background: linear-gradient(135deg, $bg-gradient-start 0%, $bg-gradient-end 100%);
  padding: 40px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

// Header
.history-header {
  text-align: center;
  margin-bottom: 32px;
  color: white;

  .title {
    font-size: 28px;
    font-weight: bold;
    margin-bottom: 8px;
  }

  .subtitle {
    font-size: 16px;
    opacity: 0.9;
  }
}

// Container
.history-container {
  width: 100%;
  max-width: 400px;
  flex: 1;
}

// Loading State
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

// Error State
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

// Empty State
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

// History List
.history-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

// History Item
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
      color: #667eea;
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
      color: $adventure-primary;
    }

    &.challenge {
      background: #E3F2FD;
      color: $challenge-primary;
    }

    &.professional {
      background: #ECEFF1;
      color: $professional-primary;
    }

    &.combo {
      background: linear-gradient(135deg, #FFF3E0 0%, #ECEFF1 100%);
      color: $adventure-primary;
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

// Unlock Input Section
.history-item-wrapper {
  margin-bottom: 8px;
}

.unlock-input-section {
  background: white;
  border-radius: 16px;
  padding: 20px;
  margin-top: 8px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.08);
  animation: slideDown 0.3s ease;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.unlock-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;

  .unlock-title {
    font-size: 15px;
    font-weight: 600;
    color: #333;
  }

  .unlock-close {
    width: 28px;
    height: 28px;
    border: none;
    background: #f5f5f5;
    border-radius: 50%;
    font-size: 18px;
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

.unlock-form {
  display: flex;
  flex-direction: column;
  gap: 12px;

  .input-group {
    position: relative;

    input {
      width: 100%;
      padding: 12px 16px;
      font-size: 15px;
      border: 2px solid #e5e7eb;
      border-radius: 10px;
      outline: none;
      transition: all 0.3s ease;
      text-align: center;
      letter-spacing: 2px;
      font-family: 'Courier New', monospace;

      &:focus {
        border-color: #667eea;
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

  .unlock-btn {
    width: 100%;
    padding: 12px 24px;
    font-size: 14px;
    font-weight: 600;
    color: white;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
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

.unlock-hint {
  margin-top: 12px;
  text-align: center;

  p {
    font-size: 12px;
    color: #9ca3af;
  }
}

.unlock-trigger {
  width: 100%;
  padding: 10px 16px;
  margin-top: 4px;
  font-size: 13px;
  font-weight: 500;
  color: #667eea;
  background: rgba(102, 126, 234, 0.1);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;

  &:hover {
    background: rgba(102, 126, 234, 0.2);
  }

  .trigger-icon {
    font-size: 14px;
  }

  .trigger-text {
    font-weight: 600;
  }
}

// Actions
.history-actions {
  margin-top: 32px;
  width: 100%;
  max-width: 400px;

  :deep(.base-button) {
    width: 100%;
    justify-content: center;
  }

  .btn-icon {
    margin-right: 4px;
  }
}

// Utility
.mt-4 {
  margin-top: 16px;
}

// Responsive
@media (max-width: 480px) {
  .history-page {
    padding: 24px 16px;
  }

  .history-header {
    .title {
      font-size: 24px;
    }
  }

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