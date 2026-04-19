<template>
  <div class="history-page">
    <!-- Header -->
    <div class="history-header">
      <h1 class="title">测评历史</h1>
      <p class="subtitle">查看您的所有测评记录</p>
    </div>

    <HistoryList
      :loading="loading"
      :fetch-error="fetchError"
      :history="history"
      :unlocking-id="unlockingId"
      :auth-loading="authLoading"
      :auth-error="authError"
      @retry="fetchError = ''; fetchHistory()"
      @go-home="goToHome"
      @view-report="viewReport"
      @toggle-unlock="toggleUnlock"
      @handle-unlock="handleUnlock"
    />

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
import HistoryList from '../components/history/HistoryList.vue'
import BaseButton from '../components/base/BaseButton.vue'
import { logger } from '@/utils/logger'

const router = useRouter()

// State
const loading = ref(false)
const fetchError = ref('')
const history = ref([])

// Unlock state
const unlockingId = ref(null)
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
    authError.value = ''
  } else {
    unlockingId.value = id
    authError.value = ''
  }
}

// Handle unlock submission
const handleUnlock = async (id, code) => {
  authLoading.value = true
  authError.value = ''

  try {
    await authService.validateAuthCode(code, id)
    // Refresh history to update authorization status
    await fetchHistory()
    unlockingId.value = null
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

// Lifecycle
onMounted(() => {
  fetchHistory()
})
</script>

<style lang="scss" scoped>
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
}
</style>
