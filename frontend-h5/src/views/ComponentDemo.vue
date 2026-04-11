<template>
  <div class="demo-page">
    <h1 class="page-title">组件库展示</h1>
    
    <!-- BaseButton Demo -->
    <section class="demo-section">
      <h2>BaseButton 按钮组件</h2>
      
      <div class="theme-group">
        <h3>🧒 Adventure 探险主题 (橙色)</h3>
        <div class="demo-row">
          <BaseButton theme="adventure" size="sm">小号按钮</BaseButton>
          <BaseButton theme="adventure" size="md">中号按钮</BaseButton>
          <BaseButton theme="adventure" size="lg">大号按钮</BaseButton>
        </div>
        <div class="demo-row">
          <BaseButton theme="adventure" variant="secondary">次要按钮</BaseButton>
          <BaseButton theme="adventure" :loading="true">加载中</BaseButton>
          <BaseButton theme="adventure" :disabled="true">禁用状态</BaseButton>
        </div>
      </div>

      <div class="theme-group">
        <h3>🎮 Challenge 闯关主题 (蓝色)</h3>
        <div class="demo-row">
          <BaseButton theme="challenge" size="sm">小号按钮</BaseButton>
          <BaseButton theme="challenge" size="md">中号按钮</BaseButton>
          <BaseButton theme="challenge" size="lg">大号按钮</BaseButton>
        </div>
        <div class="demo-row">
          <BaseButton theme="challenge" variant="secondary">次要按钮</BaseButton>
          <BaseButton theme="challenge" :loading="true">加载中</BaseButton>
          <BaseButton theme="challenge" :disabled="true">禁用状态</BaseButton>
        </div>
      </div>

      <div class="theme-group">
        <h3>👨‍👩‍👧‍👦 Professional 专业主题 (深蓝)</h3>
        <div class="demo-row">
          <BaseButton theme="professional" size="sm">小号按钮</BaseButton>
          <BaseButton theme="professional" size="md">中号按钮</BaseButton>
          <BaseButton theme="professional" size="lg">大号按钮</BaseButton>
        </div>
        <div class="demo-row">
          <BaseButton theme="professional" variant="secondary">次要按钮</BaseButton>
          <BaseButton theme="professional" :loading="true">加载中</BaseButton>
          <BaseButton theme="professional" :disabled="true">禁用状态</BaseButton>
        </div>
      </div>
    </section>

    <!-- BaseCard Demo -->
    <section class="demo-section">
      <h2>BaseCard 卡片组件</h2>
      
      <div class="demo-row cards-row">
        <BaseCard theme="adventure" padding="md" shadow="md" style="width: 280px;">
          <h4>探险卡片</h4>
          <p>这是探险主题的卡片组件，适合儿童版测评使用。</p>
        </BaseCard>

        <BaseCard theme="challenge" padding="md" shadow="md" style="width: 280px;">
          <h4>闯关卡片</h4>
          <p>这是闯关主题的卡片组件，适合青少年版测评使用。</p>
        </BaseCard>

        <BaseCard theme="professional" padding="md" shadow="md" bordered style="width: 280px;">
          <h4>专业卡片</h4>
          <p>这是专业主题的卡片组件，适合家长版测评使用。</p>
        </BaseCard>
      </div>
    </section>

    <!-- ProgressBar Demo -->
    <section class="demo-section">
      <h2>ProgressBar 进度条组件</h2>
      
      <div class="demo-row progress-demo">
        <div class="progress-item">
          <ProgressBar :current="5" :total="15" theme="adventure" />
          <span class="progress-label">探险主题 (5/15)</span>
        </div>
        
        <div class="progress-item">
          <ProgressBar :current="8" :total="10" theme="challenge" />
          <span class="progress-label">闯关主题 (8/10)</span>
        </div>
        
        <div class="progress-item">
          <ProgressBar :current="3" :total="11" theme="professional" />
          <span class="progress-label">专业主题 (3/11)</span>
        </div>
      </div>
    </section>

    <!-- LoadingSpinner Demo -->
    <section class="demo-section">
      <h2>LoadingSpinner 加载动画</h2>
      
      <div class="demo-row spinners-row">
        <div class="spinner-item">
          <LoadingSpinner theme="adventure" size="sm" />
          <span>小号</span>
        </div>
        <div class="spinner-item">
          <LoadingSpinner theme="adventure" size="md" />
          <span>中号</span>
        </div>
        <div class="spinner-item">
          <LoadingSpinner theme="adventure" size="lg" />
          <span>大号</span>
        </div>
        
        <div class="spinner-item">
          <LoadingSpinner theme="challenge" size="md" />
          <span>挑战</span>
        </div>
        
        <div class="spinner-item">
          <LoadingSpinner theme="professional" size="md" />
          <span>专业</span>
        </div>
      </div>
    </section>

    <!-- BaseModal Demo -->
    <section class="demo-section">
      <h2>BaseModal 弹窗组件</h2>
      
      <div class="demo-row">
        <BaseButton theme="adventure" @click="showModal1 = true">
          打开探险弹窗
        </BaseButton>
        <BaseButton theme="challenge" @click="showModal2 = true">
          打开闯关弹窗
        </BaseButton>
        <BaseButton theme="professional" @click="showModal3 = true">
          打开专业弹窗
        </BaseButton>
      </div>
    </section>

    <!-- Modals -->
    <BaseModal
      :visible="showModal1"
      title="探险主题弹窗"
      theme="adventure"
      @close="showModal1 = false"
    >
      <p>这是探险主题的弹窗，适合儿童版使用。</p>
      <template #footer>
        <BaseButton theme="adventure" variant="secondary" @click="showModal1 = false">
          取消
        </BaseButton>
        <BaseButton theme="adventure" @click="showModal1 = false">
          确定
        </BaseButton>
      </template>
    </BaseModal>

    <BaseModal
      :visible="showModal2"
      title="闯关主题弹窗"
      theme="challenge"
      @close="showModal2 = false"
    >
      <p>这是闯关主题的弹窗，适合青少年版使用。</p>
      <template #footer>
        <BaseButton theme="challenge" variant="secondary" @click="showModal2 = false">
          取消
        </BaseButton>
        <BaseButton theme="challenge" @click="showModal2 = false">
          确定
        </BaseButton>
      </template>
    </BaseModal>

    <BaseModal
      :visible="showModal3"
      title="专业主题弹窗"
      theme="professional"
      @close="showModal3 = false"
    >
      <p>这是专业主题的弹窗，适合家长版使用。</p>
      <template #footer>
        <BaseButton theme="professional" variant="secondary" @click="showModal3 = false">
          取消
        </BaseButton>
        <BaseButton theme="professional" @click="showModal3 = false">
          确定
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { BaseButton, BaseCard, BaseModal, LoadingSpinner, ProgressBar } from '../components/base'

const showModal1 = ref(false)
const showModal2 = ref(false)
const showModal3 = ref(false)
</script>

<style lang="scss" scoped>
.demo-page {
  padding: 40px 20px;
  max-width: 1200px;
  margin: 0 auto;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
  min-height: 100vh;
}

.page-title {
  text-align: center;
  font-size: 32px;
  font-weight: 700;
  margin-bottom: 40px;
  color: #1e293b;
}

.demo-section {
  background: white;
  border-radius: 16px;
  padding: 32px;
  margin-bottom: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);

  h2 {
    font-size: 20px;
    font-weight: 600;
    margin-bottom: 24px;
    color: #1e293b;
    padding-bottom: 12px;
    border-bottom: 2px solid #e5e7eb;
  }
}

.theme-group {
  margin-bottom: 32px;

  h3 {
    font-size: 16px;
    font-weight: 600;
    margin-bottom: 16px;
    color: #4b5563;
  }

  &:last-child {
    margin-bottom: 0;
  }
}

.demo-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;

  &:last-child {
    margin-bottom: 0;
  }
}

.cards-row {
  justify-content: flex-start;

  :deep(.base-card) {
    h4 {
      margin-bottom: 8px;
      font-size: 18px;
    }

    p {
      font-size: 14px;
      line-height: 1.6;
      opacity: 0.8;
    }
  }
}

.progress-demo {
  flex-direction: column;
  gap: 24px;
}

.progress-item {
  width: 100%;

  .progress-label {
    display: block;
    margin-top: 8px;
    font-size: 12px;
    color: #6b7280;
  }
}

.spinners-row {
  align-items: center;
  gap: 32px;
}

.spinner-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;

  span {
    font-size: 12px;
    color: #6b7280;
  }
}
</style>
