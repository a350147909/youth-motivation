import { ref, onUnmounted } from 'vue'
import { ElMessageBox } from 'element-plus'
import { useAdminStore } from '@/stores/admin'
import { useRouter } from 'vue-router'
import { logger } from '@/utils/logger'

const WARNING_MS = 25 * 60 * 1000  // 25 minutes
const TIMEOUT_MS = 30 * 60 * 1000  // 30 minutes
const CHECK_INTERVAL_MS = 60 * 1000 // check every 60 seconds

const ACTIVITY_EVENTS = ['mousemove', 'keydown', 'click', 'scroll']

export function useIdleTimeout() {
  const lastActivityTime = ref(Date.now())
  let checkInterval = null
  let warningShown = false
  const listeners = []

  function resetTimer() {
    lastActivityTime.value = Date.now()
    warningShown = false
  }

  function onActivity() {
    const now = Date.now()
    if (now - lastActivityTime.value > 5000) {
      lastActivityTime.value = now
      warningShown = false
    }
  }

  function cleanup() {
    if (checkInterval) {
      clearInterval(checkInterval)
      checkInterval = null
    }
    for (const { event, handler } of listeners) {
      window.removeEventListener(event, handler)
    }
    listeners.length = 0
  }

  function startIdleDetection() {
    const adminStore = useAdminStore()
    const router = useRouter()

    if (!adminStore.isAuthenticated) {
      return
    }

    // Clean up any existing listeners before starting fresh
    cleanup()
    resetTimer()

    for (const event of ACTIVITY_EVENTS) {
      const handler = onActivity
      window.addEventListener(event, handler, { passive: true })
      listeners.push({ event, handler })
    }

    checkInterval = setInterval(() => {
      if (!adminStore.isAuthenticated) {
        cleanup()
        return
      }

      const elapsed = Date.now() - lastActivityTime.value

      if (elapsed >= TIMEOUT_MS) {
        logger.info('Admin session timed out due to inactivity')
        cleanup()
        ElMessageBox.close()
        adminStore.logout()
        router.push('/login')
      } else if (elapsed >= WARNING_MS && !warningShown) {
        warningShown = true
        ElMessageBox.confirm(
          '会话即将过期，是否继续？',
          '提示',
          {
            confirmButtonText: '继续',
            cancelButtonText: '退出',
            type: 'warning',
            closeOnClickModal: false,
            closeOnPressEscape: false
          }
        ).then(() => {
          resetTimer()
        }).catch(() => {
          cleanup()
          adminStore.logout()
          router.push('/login')
        })
      }
    }, CHECK_INTERVAL_MS)
  }

  onUnmounted(() => {
    cleanup()
  })

  return {
    startIdleDetection,
    cleanup,
    lastActivityTime
  }
}
