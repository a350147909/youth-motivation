<template>
  <div class="home-page">
    <div class="hero-section">
      <div class="logo">
        <img src="/logo.png" alt="少年学习动力觉醒" v-if="false">
        <div class="logo-placeholder">
          <div class="star"></div>
        </div>
      </div>
      <h1 class="title">少年学习动力觉醒</h1>
      <p class="subtitle">30秒解锁专属学习动力方案</p>
    </div>

    <div class="version-cards">
      <div 
        class="version-card child"
        @click="startAssessment('child')"
      >
        <div class="card-icon">🧒</div>
        <h3>儿童版</h3>
        <p>小学5-6年级</p>
        <span class="badge">探险主题</span>
      </div>

      <div 
        class="version-card teen"
        @click="startAssessment('teen')"
      >
        <div class="card-icon">🎮</div>
        <h3>青少年版</h3>
        <p>初中7-9年级</p>
        <span class="badge">闯关主题</span>
      </div>

      <div 
        class="version-card parent"
        @click="startAssessment('parent')"
      >
        <div class="card-icon">👨‍👩‍👧‍👦</div>
        <h3>家长版</h3>
        <p>家庭教育测评</p>
        <span class="badge">专业分析</span>
      </div>
    </div>

    <div class="features">
      <div class="feature">
        <span class="icon">📊</span>
        <span>科学测评</span>
      </div>
      <div class="feature">
        <span class="icon">🎯</span>
        <span>个性报告</span>
      </div>
      <div class="feature">
        <span class="icon">💡</span>
        <span>实用建议</span>
      </div>
    </div>

    <div class="history-entry" @click="goToHistory">
      <span class="history-icon">📋</span>
      <span class="history-text">测评历史</span>
      <span class="history-arrow">→</span>
    </div>

    <div class="auth-lookup-entry" @click="goToAuthLookup">
      <span class="auth-icon">🔑</span>
      <span class="auth-text">使用授权码查看报告</span>
      <span class="auth-arrow">→</span>
    </div>

    <div class="share-invite-entry" @click="openShareInvite">
      <span class="share-icon">📤</span>
      <span class="share-text">邀请好友参加测评</span>
      <span class="share-arrow">→</span>
    </div>

    <div class="share-modal-overlay" v-if="showShareModal" @click.self="showShareModal = false">
      <div class="share-modal">
        <div class="share-modal-header">
          <span>邀请好友</span>
          <button class="share-modal-close" @click="showShareModal = false">×</button>
        </div>
        <div class="share-modal-body" v-if="shareImage">
          <img :src="shareImage" alt="邀请卡" class="share-preview" />
        </div>
        <div class="share-modal-body share-modal-loading" v-else>
          <div class="spinner"></div>
          <p>正在生成邀请卡...</p>
        </div>
        <div class="share-modal-footer" v-if="shareImage">
          <button class="share-modal-btn" @click="downloadShareImage">保存图片</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAssessmentStore } from '../stores'
import { generateShareImage, downloadImage } from '../utils/share-canvas'

const router = useRouter()
const assessmentStore = useAssessmentStore()

const showShareModal = ref(false)
const shareImage = ref(null)

const startAssessment = (version) => {
  assessmentStore.resetAssessment()
  router.push(`/assessment/${version}`)
}

const goToHistory = () => {
  router.push('/history')
}

const goToAuthLookup = () => {
  router.push('/auth-lookup')
}

const openShareInvite = async () => {
  showShareModal.value = true
  shareImage.value = null
  try {
    const url = `${window.location.origin}?source=share`
    const imageData = await generateShareImage('child', {}, url, {
      isLocked: true,
      lockMessage: '快来参加学习动力测评吧！',
      versionCode: 'E',
      versionName: '邀请卡'
    })
    shareImage.value = imageData
  } catch {
    showShareModal.value = false
  }
}

const downloadShareImage = () => {
  if (shareImage.value) {
    downloadImage(shareImage.value, '学习动力测评邀请卡.png')
  }
}
</script>

<style lang="scss" scoped>
.home-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 40px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.hero-section {
  text-align: center;
  margin-bottom: 40px;
  color: white;

  .logo-placeholder {
    width: 80px;
    height: 80px;
    margin: 0 auto 20px;
    background: rgba(255,255,255,0.2);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;

    .star {
      width: 40px;
      height: 40px;
      background: #FFD700;
      clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%);
    }
  }

  .title {
    font-size: 28px;
    font-weight: bold;
    margin-bottom: 10px;
  }

  .subtitle {
    font-size: 16px;
    opacity: 0.9;
  }
}

.version-cards {
  width: 100%;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 40px;
}

.version-card {
  background: white;
  border-radius: 16px;
  padding: 24px;
  display: flex;
  align-items: center;
  gap: 16px;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
  box-shadow: 0 4px 15px rgba(0,0,0,0.1);

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(0,0,0,0.15);
  }

  .card-icon {
    font-size: 40px;
  }

  h3 {
    font-size: 18px;
    color: #333;
    margin-bottom: 4px;
  }

  p {
    font-size: 14px;
    color: #666;
    margin-bottom: 8px;
  }

  .badge {
    display: inline-block;
    padding: 4px 12px;
    border-radius: 20px;
    font-size: 12px;
    font-weight: 500;
  }

  &.child {
    border-left: 4px solid var(--theme-child-primary, #FF6B35);
    .badge { background: #FFF3E0; color: var(--theme-child-primary, #FF6B35); }
  }

  &.teen {
    border-left: 4px solid var(--theme-teen-primary, #3B82F6);
    .badge { background: #E3F2FD; color: var(--theme-teen-primary, #3B82F6); }
  }

  &.parent {
    border-left: 4px solid var(--theme-parent-primary, #1E3A5F);
    .badge { background: #ECEFF1; color: var(--theme-parent-primary, #1E3A5F); }
  }
}

.features {
  display: flex;
  gap: 30px;
  color: white;

  .feature {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;

    .icon {
      font-size: 28px;
    }

    span:last-child {
      font-size: 14px;
      opacity: 0.9;
    }
  }
}

.history-entry {
  margin-top: 32px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 28px;
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(10px);
  border-radius: 50px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid rgba(255, 255, 255, 0.2);

  &:hover {
    background: rgba(255, 255, 255, 0.25);
    transform: translateY(-2px);
  }

  .history-icon {
    font-size: 20px;
  }

  .history-text {
    font-size: 16px;
    color: white;
    font-weight: 500;
  }

  .history-arrow {
    font-size: 16px;
    color: rgba(255, 255, 255, 0.7);
  }
}

.auth-lookup-entry {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 28px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  border-radius: 50px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid rgba(255, 255, 255, 0.15);

  &:hover {
    background: rgba(255, 255, 255, 0.2);
    transform: translateY(-2px);
  }

  .auth-icon {
    font-size: 20px;
  }

  .auth-text {
    font-size: 14px;
    color: rgba(255, 255, 255, 0.85);
    font-weight: 500;
  }

  .auth-arrow {
    font-size: 16px;
    color: rgba(255, 255, 255, 0.5);
  }
}

.share-invite-entry {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 28px;
  background: rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(10px);
  border-radius: 50px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid rgba(255, 255, 255, 0.25);

  &:hover {
    background: rgba(255, 255, 255, 0.25);
    transform: translateY(-2px);
  }

  .share-icon {
    font-size: 20px;
  }

  .share-text {
    font-size: 14px;
    color: white;
    font-weight: 500;
  }

  .share-arrow {
    font-size: 16px;
    color: rgba(255, 255, 255, 0.7);
  }
}

.share-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

.share-modal {
  background: white;
  border-radius: 16px;
  width: 100%;
  max-width: 360px;
  max-height: 90vh;
  overflow-y: auto;

  .share-modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
    border-bottom: 1px solid #eee;
    font-size: 16px;
    font-weight: 600;
    color: #333;

    .share-modal-close {
      background: none;
      border: none;
      font-size: 24px;
      color: #999;
      cursor: pointer;
      padding: 0 4px;
    }
  }

  .share-modal-body {
    padding: 16px;
    display: flex;
    justify-content: center;

    .share-preview {
      max-width: 100%;
      border-radius: 8px;
    }
  }

  .share-modal-loading {
    flex-direction: column;
    align-items: center;
    padding: 40px 16px;
    color: #666;

    .spinner {
      width: 32px;
      height: 32px;
      border: 3px solid #eee;
      border-top-color: #667eea;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin-bottom: 12px;
    }
  }

  .share-modal-footer {
    padding: 12px 20px 20px;

    .share-modal-btn {
      width: 100%;
      padding: 12px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 16px;
      font-weight: 500;
      cursor: pointer;
      transition: opacity 0.2s;

      &:hover {
        opacity: 0.9;
      }
    }
  }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>