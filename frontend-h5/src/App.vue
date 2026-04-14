<template>
  <router-view v-slot="{ Component, route }">
    <transition name="fade" mode="out-in" @before-enter="resetScroll">
      <component :is="Component" :key="route.path" />
    </transition>
  </router-view>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const resetScroll = () => {
  window.scrollTo(0, 0)
}

// Force Chromium compositor to recalculate hit-test rects on route change.
// Android Edge can desync its compositor hit-test cache during rapid DOM updates
// (question transitions, overlay show/hide), making buttons permanently unclickable.
const forceCompositorSync = () => {
  document.body.style.pointerEvents = 'none'
  requestAnimationFrame(() => {
    document.body.style.pointerEvents = ''
  })
}

onMounted(() => {
  // Empty touchstart listener forces Chromium to use main-thread hit-testing
  // instead of compositor-thread cached rects. This prevents the compositor
  // desync that causes buttons to become unresponsive on Android Edge.
  document.body.addEventListener('touchstart', function () {}, { passive: true })
})

router.afterEach(() => {
  forceCompositorSync()
})
</script>

<style lang="scss">
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  height: 100%;
  overflow-x: hidden;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  background: #f5f5f5;
}

#app {
  height: 100%;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s ease;
}

.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(20px);
  opacity: 0;
}
</style>