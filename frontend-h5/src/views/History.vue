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
          class="history-item"
          :class="{ authorized: item.isAuthorized }"
          @click="viewReport(item.id)"
        >
          <div class="item-main">
            <div class="item-icon" :class="getVersionClass(item.version)">
              {{ getVersionIcon(item.version) }}
            </div>
            <div class="item-info">
              <div class="item-title">{{ getVersionName(item.version) }}测评</div>
              <div class="item-date">{{ formatDate(item.createdAt) }}</div>
            </div>
          </div>
          <div class="item-right">
            <div v-if="item.isAuthorized" class="item-badge">
              <span class="badge-icon">✓</span>
              <span class="badge-text">已解锁</span>
            </div>
            <div v-else class="item-score" :class="getVersionClass(item.version)">
              <span class="score-value">{{ item.score }}</span>
              <span class="score-label">分</span>
            </div>
          </div>
          <div class="item-arrow">→</div>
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
import BaseButton from '../components/base/BaseButton.vue'
import LoadingSpinner from '../components/base/LoadingSpinner.vue'

const router = useRouter()

// State
const loading = ref(false)
const history = ref([])

// Methods
const fetchHistory = async () => {
  loading.value = true
  try {
    const response = await assessmentService.getHistory()
    if (response.data && response.data.data) {
      history.value = response.data.data.assessments
    }
  } catch (error) {
    console.error('Failed to fetch history:', error)
  } finally {
    loading.value = false
  }
}

const viewReport = (id) => {
  router.push(`/report/${id}`)
}

const goToHome = () => {
  router.push('/')
}

const getVersionClass = (version) => {
  const mapping = {
    'child': 'adventure',
    'teen': 'challenge',
    'parent': 'professional'
  }
  return mapping[version] || 'professional'
}

const getVersionIcon = (version) => {
  const icons = {
    'child': '🧒',
    'teen': '🎮',
    'parent': '👨‍👩‍👧‍👦'
  }
  return icons[version] || '📊'
}

const getVersionName = (version) => {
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

    .score-value {
      font-size: 20px;
    }

    .score-label {
      font-size: 12px;
    }
  }

  .item-right {
    display: flex;
    align-items: center;
  }

  .item-badge {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 6px 12px;
    background: linear-gradient(135deg, #10B981 0%, #059669 100%);
    border-radius: 20px;
    color: white;
    font-size: 13px;
    font-weight: 600;

    .badge-icon {
      font-size: 12px;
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

    &.challenge {
      background: #E3F2FD;
      color: $challenge-primary;
    }

    &.professional {
      background: #ECEFF1;
      color: $professional-primary;
    }

    .score-value {
      font-size: 20px;
    }

    .score-label {
      font-size: 12px;
    }
  }

  .item-arrow {
    font-size: 18px;
    color: #ccc;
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