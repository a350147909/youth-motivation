import { ref } from 'vue'

/**
 * Composable for image preloading with retry logic
 * @param {Function} getImageUrl - Function that receives question and returns image URL
 * @param {number} maxRetries - Maximum retry attempts (default: 3)
 * @param {number} retryDelay - Delay between retries in ms (default: 1000)
 */
export function useImagePreload(getImageUrl, maxRetries = 3, retryDelay = 1000) {
  const imageRetryCount = ref(0)
  const imageLoadFailed = ref(false)

  const handleImageError = (event) => {
    if (imageRetryCount.value < maxRetries) {
      imageRetryCount.value++
      setTimeout(() => {
        if (event.target) {
          const baseUrl = getImageUrl()
          event.target.src = `${baseUrl}?retry=${imageRetryCount.value}_${Date.now()}`
        }
      }, retryDelay)
    } else {
      imageLoadFailed.value = true
    }
  }

  const handleImageLoad = (event) => {
    const currentUrl = getImageUrl()
    const loadedSrc = event.target?.getAttribute('src')
    const loadedUrl = loadedSrc?.split('?')[0]
    if (loadedUrl === currentUrl || !loadedUrl) {
      imageRetryCount.value = 0
      imageLoadFailed.value = false
    }
  }

  const resetImageState = () => {
    imageRetryCount.value = 0
    imageLoadFailed.value = false
  }

  return {
    imageRetryCount,
    imageLoadFailed,
    handleImageError,
    handleImageLoad,
    resetImageState
  }
}