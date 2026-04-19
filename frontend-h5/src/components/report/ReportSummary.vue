<template>
  <div class="report-summary" :class="theme">
    <div class="score-circle" :class="theme">
      <svg class="score-ring" viewBox="0 0 100 100">
        <circle class="ring-bg" cx="50" cy="50" r="45" />
        <circle class="ring-progress" cx="50" cy="50" r="45" :style="ringStyle" />
      </svg>
      <div class="score-content">
        <span class="score">{{ score }}</span>
        <span class="label">总分</span>
      </div>
    </div>
    <div class="portrait-section">
      <p class="portrait">{{ portrait }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  score: {
    type: Number,
    default: 0
  },
  portrait: {
    type: String,
    default: '暂无描述'
  },
  theme: {
    type: String,
    required: true
  }
})

const ringStyle = computed(() => {
  const maxScore = 100
  const circumference = 2 * Math.PI * 45
  const offset = circumference - (props.score / maxScore) * circumference
  return {
    strokeDasharray: `${circumference}`,
    strokeDashoffset: `${offset}`
  }
})
</script>

<style lang="scss" scoped>
$adventure-primary: var(--theme-adventure-primary, #FF6B35);
$challenge-primary: var(--theme-challenge-primary, #3B82F6);
$challenge-secondary: var(--theme-challenge-secondary, #06B6D4);
$professional-primary: var(--theme-professional-primary, #1E3A5F);
$adventure-text: var(--theme-adventure-text, #5D4E37);
$challenge-text: var(--theme-challenge-text, #F8FAFC);
$professional-text: var(--theme-professional-text, #1E293B);

.report-summary {
  background: white;
  border-radius: 24px;
  padding: 32px 24px;
  margin-bottom: 24px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.08);
  text-align: center;

  &.challenge {
    background: rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255, 255, 255, 0.2);
  }
}

.score-circle {
  position: relative;
  width: 160px;
  height: 160px;
  margin: 0 auto 24px;

  .score-ring {
    width: 100%;
    height: 100%;
    transform: rotate(-90deg);
  }

  .ring-bg {
    fill: none;
    stroke: #E5E7EB;
    stroke-width: 8;

    .challenge & {
      stroke: rgba(255, 255, 255, 0.2);
    }
  }

  .ring-progress {
    fill: none;
    stroke-width: 8;
    stroke-linecap: round;
    transition: stroke-dashoffset 1s ease;

    .adventure & {
      stroke: $adventure-primary;
    }

    .challenge & {
      stroke: $challenge-secondary;
    }

    .professional & {
      stroke: $professional-primary;
    }
  }
}

.score-content {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;

  .score {
    font-size: 48px;
    font-weight: 800;
    line-height: 1;

    .adventure & { color: $adventure-primary; }
    .challenge & { color: $challenge-text; }
    .professional & { color: $professional-primary; }
  }

  .label {
    font-size: 14px;
    color: #9CA3AF;
    margin-top: 4px;

    .challenge & {
      color: rgba(255, 255, 255, 0.7);
    }
  }
}

.portrait-section {
  .portrait {
    font-size: 16px;
    line-height: 1.8;
    font-style: italic;

    .adventure & {
      color: $adventure-text;
    }

    .challenge & {
      color: $challenge-text;
    }

    .professional & {
      color: $professional-text;
    }
  }
}

@media (max-width: 480px) {
  .score-circle {
    width: 140px;
    height: 140px;
  }

  .score-content .score {
    font-size: 40px;
  }
}
</style>
