<template>
  <button
    :class="buttonClasses"
    :disabled="disabled || loading"
    @click="handleClick"
  >
    <LoadingSpinner
      v-if="loading"
      :theme="theme"
      size="sm"
      class="btn-spinner"
    />
    <slot />
  </button>
</template>

<script setup>
import { computed } from 'vue'
import LoadingSpinner from './LoadingSpinner.vue'

const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
    validator: (value) => ['primary', 'secondary'].includes(value)
  },
  theme: {
    type: String,
    default: 'adventure',
    validator: (value) => ['adventure', 'challenge', 'professional'].includes(value)
  },
  size: {
    type: String,
    default: 'md',
    validator: (value) => ['sm', 'md', 'lg'].includes(value)
  },
  disabled: {
    type: Boolean,
    default: false
  },
  loading: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['click'])

const buttonClasses = computed(() => [
  'base-button',
  `theme-${props.theme}`,
  `variant-${props.variant}`,
  `size-${props.size}`,
  {
    'is-disabled': props.disabled || props.loading,
    'is-loading': props.loading
  }
])

const handleClick = () => {
  if (!props.disabled && !props.loading) {
    emit('click')
  }
}
</script>

<style lang="scss" scoped>
// Theme tokens
$adventure-primary: #FF6B35;
$adventure-secondary: #FFD93D;
$adventure-bg: #FFF9F0;
$adventure-primary-dark: #E85A2A;

$challenge-primary: #3B82F6;
$challenge-secondary: #06B6D4;
$challenge-bg: #1E293B;
$challenge-primary-dark: #2563EB;

$professional-primary: #1E3A5F;
$professional-secondary: #0D9488;
$professional-bg: #F3F4F6;
$professional-primary-dark: #152A45;

$white: #ffffff;
$black: #000000;

// Base button styles
.base-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: none;
  border-radius: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease;
  white-space: nowrap;
  user-select: none;

  &:active:not(.is-disabled) {
    transform: scale(0.98);
  }

  &.is-disabled {
    opacity: 0.6;
    cursor: not-allowed;
    pointer-events: none;
  }

  &.is-loading {
    pointer-events: none;
  }
}

// Size variants
.size-sm {
  padding: 8px 16px;
  font-size: 14px;
  border-radius: 8px;
}

.size-md {
  padding: 12px 24px;
  font-size: 16px;
}

.size-lg {
  padding: 16px 32px;
  font-size: 18px;
  border-radius: 16px;
}

// Theme: Adventure (Kids)
.theme-adventure {
  &.variant-primary {
    background: $adventure-primary;
    color: $white;
    box-shadow: 0 4px 15px rgba(255, 107, 53, 0.3);

    &:hover:not(.is-disabled) {
      background: $adventure-primary-dark;
      box-shadow: 0 6px 20px rgba(255, 107, 53, 0.4);
      transform: translateY(-1px);
    }
  }

  &.variant-secondary {
    background: transparent;
    color: $adventure-primary;
    border: 2px solid $adventure-primary;

    &:hover:not(.is-disabled) {
      background: rgba(255, 107, 53, 0.1);
    }
  }
}

// Theme: Challenge (Teen)
.theme-challenge {
  &.variant-primary {
    background: $challenge-primary;
    color: $white;
    box-shadow: 0 4px 15px rgba(59, 130, 246, 0.3);

    &:hover:not(.is-disabled) {
      background: $challenge-primary-dark;
      box-shadow: 0 6px 20px rgba(59, 130, 246, 0.4);
      transform: translateY(-1px);
    }
  }

  &.variant-secondary {
    background: transparent;
    color: $challenge-secondary;
    border: 2px solid $challenge-secondary;

    &:hover:not(.is-disabled) {
      background: rgba(6, 182, 212, 0.1);
    }
  }
}

// Theme: Professional (Parent)
.theme-professional {
  &.variant-primary {
    background: $professional-primary;
    color: $white;
    box-shadow: 0 4px 15px rgba(30, 58, 95, 0.3);

    &:hover:not(.is-disabled) {
      background: $professional-primary-dark;
      box-shadow: 0 6px 20px rgba(30, 58, 95, 0.4);
      transform: translateY(-1px);
    }
  }

  &.variant-secondary {
    background: transparent;
    color: $professional-primary;
    border: 2px solid $professional-primary;

    &:hover:not(.is-disabled) {
      background: rgba(30, 58, 95, 0.1);
    }
  }
}

// Loading spinner inside button
.btn-spinner {
  margin-right: 4px;
}
</style>
