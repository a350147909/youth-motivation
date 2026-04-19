<template>
  <div class="report-section" :class="[theme, type]">
    <div class="section-header">
      <span class="section-icon">{{ icon }}</span>
      <h2>{{ title }}</h2>
    </div>
    <div class="section-content" :class="{ blurred: !isAuthorized }">
      <!-- Traits: paragraph content -->
      <template v-if="type === 'traits'">
        <template v-if="isAuthorized">
          <p>{{ content }}</p>
        </template>
        <template v-else>
          <p class="placeholder-line"></p>
          <p class="placeholder-line"></p>
          <p class="placeholder-line short"></p>
        </template>
      </template>

      <!-- Advantages / Weaknesses: list items -->
      <template v-else>
        <ul v-if="isAuthorized && items && items.length > 0">
          <li
            v-for="(item, index) in items"
            :key="index"
            :class="{ 'fade-in': true }"
            :style="{ animationDelay: `${index * 0.1}s` }"
          >
            <span class="list-marker">▸</span>
            <span>{{ item }}</span>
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
      </template>
    </div>
    <div v-if="!isAuthorized" class="blur-overlay" @click="$emit('toggleAuth')">
      <div class="blur-content">
        <span class="blur-icon">🔒</span>
        <span class="blur-text">解锁后查看完整内容</span>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  icon: {
    type: String,
    default: '✨'
  },
  content: {
    type: String,
    default: ''
  },
  items: {
    type: Array,
    default: () => []
  },
  theme: {
    type: String,
    required: true
  },
  type: {
    type: String,
    required: true,
    validator: (value) => ['traits', 'advantages', 'weaknesses'].includes(value)
  },
  isAuthorized: {
    type: Boolean,
    default: false
  }
})

defineEmits(['toggleAuth'])
</script>

<style lang="scss" scoped>
$adventure-primary: var(--theme-adventure-primary, #FF6B35);
$challenge-primary: var(--theme-challenge-primary, #3B82F6);
$challenge-secondary: var(--theme-challenge-secondary, #06B6D4);
$professional-primary: var(--theme-professional-primary, #1E3A5F);
$adventure-text: var(--theme-adventure-text, #5D4E37);
$challenge-text: var(--theme-challenge-text, #F8FAFC);
$professional-text: var(--theme-professional-text, #1E293B);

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
</style>
