<template>
  <Transition name="modal">
    <div v-if="visible" class="modal-overlay" @click="handleOverlayClick">
      <div class="modal-container" :class="`theme-${theme}`" @click.stop>
        <!-- Header -->
        <div v-if="title" class="modal-header">
          <h3 class="modal-title">{{ title }}</h3>
          <button class="modal-close" @click="handleClose">
            <span>×</span>
          </button>
        </div>

        <!-- Content -->
        <div class="modal-content">
          <slot />
        </div>

        <!-- Footer -->
        <div v-if="$slots.footer" class="modal-footer">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  title: {
    type: String,
    default: ''
  },
  theme: {
    type: String,
    default: 'adventure',
    validator: (value) => ['adventure', 'challenge', 'professional'].includes(value)
  },
  closeOnOverlay: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['close'])

const handleClose = () => {
  emit('close')
}

const handleOverlayClick = () => {
  if (props.closeOnOverlay) {
    handleClose()
  }
}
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

// Overlay
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

// Container
.modal-container {
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  border-radius: 20px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  animation: modal-in 0.3s ease-out;
}

@keyframes modal-in {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(10px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

// Theme variations
.theme-adventure {
  background: $white;
  box-shadow: 0 20px 60px rgba($adventure-primary, 0.3);

  .modal-header {
    background: linear-gradient(135deg, $adventure-primary 0%, $adventure-secondary 100%);
  }

  .modal-title {
    color: $white;
  }

  .modal-close {
    color: $white;
    
    &:hover {
      background: rgba($white, 0.2);
    }
  }
}

.theme-challenge {
  background: $challenge-bg-light;
  box-shadow: 0 20px 60px rgba($challenge-primary, 0.4);

  .modal-header {
    background: linear-gradient(135deg, $challenge-primary 0%, $challenge-secondary 100%);
  }

  .modal-title {
    color: $white;
  }

  .modal-close {
    color: $white;
    
    &:hover {
      background: rgba($white, 0.2);
    }
  }

  .modal-content {
    color: rgba($white, 0.9);
  }
}

.theme-professional {
  background: $white;
  box-shadow: 0 20px 60px rgba($professional-primary, 0.25);

  .modal-header {
    background: linear-gradient(135deg, $professional-primary 0%, $professional-secondary 100%);
  }

  .modal-title {
    color: $white;
  }

  .modal-close {
    color: $white;
    
    &:hover {
      background: rgba($white, 0.2);
    }
  }
}

// Header
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
}

.modal-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0;
}

.modal-close {
  background: none;
  border: none;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 24px;
  line-height: 1;

  span {
    margin-top: -2px;
  }
}

// Content
.modal-content {
  padding: 24px;
  overflow-y: auto;
  flex: 1;
}

// Footer
.modal-footer {
  padding: 16px 24px;
  border-top: 1px solid rgba(0, 0, 0, 0.08);
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

// Transition
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.3s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-active .modal-container,
.modal-leave-active .modal-container {
  transition: transform 0.3s ease, opacity 0.3s ease;
}

.modal-enter-from .modal-container,
.modal-leave-to .modal-container {
  transform: scale(0.95);
  opacity: 0;
}
</style>
