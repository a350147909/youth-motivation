<template>
  <div :class="spinnerClasses">
    <div class="spinner-ring">
      <div v-for="n in 4" :key="n" class="spinner-segment"></div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  theme: {
    type: String,
    default: 'adventure',
    validator: (value) => ['adventure', 'challenge', 'professional'].includes(value)
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  }
})

const spinnerClasses = computed(() => [
  'loading-spinner',
  `theme-${props.theme}`,
  `size-${props.size}`
])
</script>

<style lang="scss" scoped>
// Theme tokens
$adventure-primary: #FF6B35;
$adventure-secondary: #FFD93D;

$challenge-primary: #3B82F6;
$challenge-secondary: #06B6D4;

$professional-primary: #1E3A5F;
$professional-secondary: #0D9488;

// Base spinner styles
.loading-spinner {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

// Size variants
.size-sm {
  width: 16px;
  height: 16px;
}

.size-md {
  width: 32px;
  height: 32px;
}

.size-lg {
  width: 48px;
  height: 48px;
}

// Spinner ring structure
.spinner-ring {
  width: 100%;
  height: 100%;
  position: relative;
}

.spinner-segment {
  position: absolute;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  border-style: solid;
  border-width: 3px;
  border-color: transparent;
  animation: spinner-rotate 1.2s linear infinite;

  &:nth-child(1) {
    animation-delay: -0.45s;
  }

  &:nth-child(2) {
    animation-delay: -0.3s;
  }

  &:nth-child(3) {
    animation-delay: -0.15s;
  }

  &:nth-child(4) {
    animation-delay: 0s;
  }
}

// Theme variations
.theme-adventure {
  .spinner-segment {
    border-top-color: $adventure-primary;
    border-right-color: rgba($adventure-secondary, 0.5);
  }
}

.theme-challenge {
  .spinner-segment {
    border-top-color: $challenge-primary;
    border-right-color: rgba($challenge-secondary, 0.5);
  }
}

.theme-professional {
  .spinner-segment {
    border-top-color: $professional-primary;
    border-right-color: rgba($professional-secondary, 0.5);
  }
}

// Animation
@keyframes spinner-rotate {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

// Adjust border width for small size
.size-sm .spinner-segment {
  border-width: 2px;
}

.size-lg .spinner-segment {
  border-width: 4px;
}
</style>
