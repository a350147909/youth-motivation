<template>
  <div class="progress-bar" :class="`theme-${theme}`">
    <div class="progress-header">
      <span class="progress-text">{{ current }}/{{ total }}</span>
      <span class="progress-percentage">{{ percentage }}%</span>
    </div>
    <div class="progress-track">
      <div class="progress-fill" :style="fillStyle">
        <div class="progress-glow"></div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  current: {
    type: Number,
    required: true,
    validator: (value) => value >= 0
  },
  total: {
    type: Number,
    required: true,
    validator: (value) => value > 0
  },
  theme: {
    type: String,
    default: 'adventure',
    validator: (value) => ['adventure', 'challenge', 'professional'].includes(value)
  }
})

const percentage = computed(() => {
  const pct = Math.round((props.current / props.total) * 100)
  return Math.min(Math.max(pct, 0), 100)
})

const fillStyle = computed(() => ({
  width: `${percentage.value}%`
}))
</script>

<style lang="scss" scoped>
// Theme tokens
$adventure-primary: #FF6B35;
$adventure-secondary: #FFD93D;

$challenge-primary: #3B82F6;
$challenge-secondary: #06B6D4;

$professional-primary: #1E3A5F;
$professional-secondary: #0D9488;

// Base progress bar styles
.progress-bar {
  width: 100%;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.progress-text {
  font-weight: 600;
  font-size: 14px;
}

.progress-percentage {
  font-size: 14px;
  opacity: 0.8;
}

.progress-track {
  height: 8px;
  background: rgba(0, 0, 0, 0.1);
  border-radius: 4px;
  overflow: hidden;
  position: relative;
}

.progress-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  overflow: hidden;
}

.progress-glow {
  position: absolute;
  top: 0;
  left: -100%;
  width: 50%;
  height: 100%;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(255, 255, 255, 0.4),
    transparent
  );
  animation: shimmer 2s infinite;
}

// Theme variations
.theme-adventure {
  .progress-text,
  .progress-percentage {
    color: $adventure-primary;
  }

  .progress-fill {
    background: linear-gradient(90deg, $adventure-primary 0%, $adventure-secondary 100%);
    box-shadow: 0 0 12px rgba($adventure-primary, 0.4);
  }
}

.theme-challenge {
  .progress-text,
  .progress-percentage {
    color: $challenge-secondary;
  }

  .progress-fill {
    background: linear-gradient(90deg, $challenge-primary 0%, $challenge-secondary 100%);
    box-shadow: 0 0 12px rgba($challenge-primary, 0.4);
  }
}

.theme-professional {
  .progress-text,
  .progress-percentage {
    color: $professional-primary;
  }

  .progress-fill {
    background: linear-gradient(90deg, $professional-primary 0%, $professional-secondary 100%);
    box-shadow: 0 0 12px rgba($professional-primary, 0.3);
  }
}

// Animation
@keyframes shimmer {
  0% {
    left: -100%;
  }
  100% {
    left: 200%;
  }
}
</style>
