import { ref, onUnmounted } from 'vue'

export function useAutoAdvance() {
  const autoAdvancing = ref(false)
  let advanceTimeoutId = null

  const startAdvance = (delay, callback) => {
    cancelAdvance()

    autoAdvancing.value = true
    advanceTimeoutId = setTimeout(() => {
      try {
        callback()
      } finally {
        advanceTimeoutId = null
        autoAdvancing.value = false
      }
    }, delay)
  }

  const cancelAdvance = () => {
    if (advanceTimeoutId !== null) {
      clearTimeout(advanceTimeoutId)
      advanceTimeoutId = null
      autoAdvancing.value = false
    }
  }

  onUnmounted(() => {
    cancelAdvance()
  })

  return {
    autoAdvancing,
    startAdvance,
    cancelAdvance
  }
}
