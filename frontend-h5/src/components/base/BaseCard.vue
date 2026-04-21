<template>
  <div :class="cardClasses">
    <slot />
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
  padding: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  },
  shadow: {
    type: String,
    default: 'md',
    validator: (value) => ['none', 'sm', 'md', 'lg'].includes(value)
  },
  bordered: {
    type: Boolean,
    default: false
  }
})

const cardClasses = computed(() => [
  'base-card',
  `theme-${props.theme}`,
  `padding-${props.padding}`,
  `shadow-${props.shadow}`,
  {
    'is-bordered': props.bordered
  }
])
</script>

<style lang="scss" scoped>
// Theme tokens
$adventure-primary: #FF6B35;
$adventure-secondary: #FFD93D;
$adventure-bg: #FFF9F0;

$challenge-primary: #3B82F6;
$challenge-secondary: #06B6D4;
$challenge-bg: #1E293B;
$challenge-bg-light: #2A3A4D;

$professional-primary: #1E3A5F;
$professional-secondary: #0D9488;
$professional-bg: #F3F4F6;

$white: #ffffff;

// Base card styles
.base-card {
  border-radius: 16px;
  transition: all 0.3s ease;
}

// Padding variants
.padding-sm {
  padding: 16px;
}

.padding-md {
  padding: 24px;
}

.padding-lg {
  padding: 32px;
}

// Shadow variants
.shadow-none {
  box-shadow: none;
}

.shadow-sm {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.shadow-md {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.shadow-lg {
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
}

// Theme variations
.theme-adventure {
  background: $white;
  border-left: 4px solid $adventure-primary;

  &.is-bordered {
    border: 2px solid rgba($adventure-primary, 0.3);
    border-left: 4px solid $adventure-primary;
  }

  &:hover {
    box-shadow: 0 8px 32px rgba($adventure-primary, 0.15);
  }
}

.theme-challenge {
  background: $challenge-bg-light;
  color: $white;
  border-left: 4px solid $challenge-primary;

  &.is-bordered {
    border: 2px solid rgba($challenge-primary, 0.3);
    border-left: 4px solid $challenge-primary;
  }

  &:hover {
    box-shadow: 0 8px 32px rgba($challenge-primary, 0.25);
  }
}

.theme-professional {
  background: $white;
  border-left: 4px solid $professional-primary;

  &.is-bordered {
    border: 1px solid rgba($professional-primary, 0.2);
    border-left: 4px solid $professional-primary;
  }

  &:hover {
    box-shadow: 0 8px 32px rgba($professional-primary, 0.12);
  }
}
</style>
