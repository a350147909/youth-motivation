<template>
  <div class="report-tabs">
    <div class="tab-list">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="tab-item"
        :class="{ active: activeTab === tab.key, disabled: tab.disabled }"
        :disabled="tab.disabled"
        @click="!tab.disabled && $emit('update:activeTab', tab.key)"
      >
        <span class="tab-icon">{{ tab.icon }}</span>
        <span class="tab-label">{{ tab.label }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
defineProps({
  tabs: {
    type: Array,
    required: true
  },
  activeTab: {
    type: String,
    required: true
  },
  theme: {
    type: String,
    default: 'adventure'
  }
})

defineEmits(['update:activeTab'])
</script>

<style lang="scss" scoped>
.report-tabs {
  margin-bottom: 24px;
}

.tab-list {
  display: flex;
  gap: 8px;
  padding: 6px;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 16px;
}

.tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 12px 8px;
  border: none;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  background: transparent;
  color: #9CA3AF;

  .tab-icon {
    font-size: 16px;
  }

  &.active {
    color: white;
    background: linear-gradient(135deg, #FF6B35, #FFD93D);
    box-shadow: 0 4px 12px rgba(255, 107, 53, 0.3);
  }

  &:not(.active):not(.disabled):hover {
    background: rgba(0, 0, 0, 0.04);
    color: #6B7280;
  }

  &.disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

// Theme-specific active tab colors — applied via parent theme class
.adventure .tab-item.active {
  background: linear-gradient(135deg, #FF6B35, #FFD93D);
  box-shadow: 0 4px 12px rgba(255, 107, 53, 0.3);
}

.challenge .tab-item.active {
  background: linear-gradient(135deg, #3B82F6, #06B6D4);
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
}

.professional .tab-item.active {
  background: linear-gradient(135deg, #1E3A5F, #0D9488);
  box-shadow: 0 4px 12px rgba(30, 58, 95, 0.3);
}

.combo .tab-item.active {
  background: linear-gradient(135deg, #667eea, #764ba2);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

@media (max-width: 360px) {
  .tab-item {
    padding: 10px 4px;
    font-size: 13px;

    .tab-icon {
      font-size: 14px;
    }
  }
}
</style>
