<template>
  <div class="report-header">
    <h1 class="report-title">{{ title }}</h1>
    <div class="type-badge" :class="theme">
      <span class="badge-icon">{{ typeIcon }}</span>
      <span class="badge-text">{{ typeName || '探索者' }}</span>
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  typeIcon: {
    type: String,
    default: '✨'
  },
  typeName: {
    type: String,
    default: ''
  },
  theme: {
    type: String,
    required: true
  }
})
</script>

<style lang="scss" scoped>
$adventure-primary: var(--theme-adventure-primary, #FF6B35);
$challenge-primary: var(--theme-challenge-primary, #3B82F6);
$professional-primary: var(--theme-professional-primary, #1E3A5F);
$challenge-text: var(--theme-challenge-text, #F8FAFC);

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
    background: linear-gradient(135deg, $challenge-primary 0%, var(--theme-challenge-secondary, #06B6D4) 100%);
    color: white;
  }

  &.professional {
    background: linear-gradient(135deg, $professional-primary 0%, lighten($professional-primary, 15%) 100%);
    color: white;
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

@media (max-width: 480px) {
  .report-header .report-title {
    font-size: 24px;
  }

  .type-badge {
    font-size: 16px;
    padding: 10px 20px;
  }
}
</style>
