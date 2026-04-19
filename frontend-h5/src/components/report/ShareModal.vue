<template>
  <BaseModal :visible="visible" title="分享你的测评结果" @close="$emit('close')">
    <div class="share-preview" v-if="shareImageUrl">
      <div class="preview-container">
        <img :src="shareImageUrl" alt="分享图片预览" />
      </div>
      <div class="share-actions">
        <BaseButton
          :theme="theme"
          variant="primary"
          @click="$emit('download')"
        >
          <span class="btn-icon">💾</span>
          <span>下载图片</span>
        </BaseButton>
        <BaseButton
          v-if="canShareNative"
          :theme="theme"
          variant="secondary"
          @click="$emit('shareNative')"
        >
          <span class="btn-icon">📤</span>
          <span>分享</span>
        </BaseButton>
      </div>
    </div>
  </BaseModal>
</template>

<script setup>
import BaseModal from '../base/BaseModal.vue'
import BaseButton from '../base/BaseButton.vue'

defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  shareImageUrl: {
    type: String,
    default: ''
  },
  theme: {
    type: String,
    default: ''
  },
  canShareNative: {
    type: Boolean,
    default: false
  }
})

defineEmits(['close', 'download', 'shareNative'])
</script>

<style lang="scss" scoped>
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

.btn-icon {
  margin-right: 4px;
}
</style>
