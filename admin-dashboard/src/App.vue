<template>
  <router-view />
</template>

<script setup>
import { watch } from 'vue'
import { useAdminStore } from '@/stores/admin'
import { useIdleTimeout } from '@/composables/useIdleTimeout'

const adminStore = useAdminStore()
const { startIdleDetection, cleanup } = useIdleTimeout()

watch(
  () => adminStore.isAuthenticated,
  (authenticated) => {
    if (authenticated) {
      startIdleDetection()
    } else {
      cleanup()
    }
  },
  { immediate: true }
)
</script>