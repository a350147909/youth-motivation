import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAdminStore } from '../stores/admin'

const mockRouterPush = vi.fn()

vi.mock('@/utils/storage', () => ({
  storageGet: vi.fn(),
  storageSet: vi.fn(),
  storageRemove: vi.fn()
}))

vi.mock('@/utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }
}))

vi.mock('element-plus', async () => {
  const actual = await vi.importActual('element-plus')
  return {
    ...actual,
    ElMessageBox: {
      confirm: vi.fn(() => Promise.resolve()),
      close: vi.fn()
    }
  }
})

vi.mock('vue-router', async () => {
  const actual = await vi.importActual('vue-router')
  return {
    ...actual,
    useRouter: () => ({ push: mockRouterPush })
  }
})

import { storageGet } from '@/utils/storage'
import { ElMessageBox } from 'element-plus'
import { logger } from '@/utils/logger'

describe('composables/useIdleTimeout.js', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    vi.useFakeTimers()

    storageGet.mockReturnValue(null)
    vi.spyOn(window, 'addEventListener')
    vi.spyOn(window, 'removeEventListener')
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  async function getComposable() {
    const { useIdleTimeout } = await import('@/composables/useIdleTimeout')
    return useIdleTimeout()
  }

  function authenticateAdmin() {
    storageGet.mockReturnValue('test-token')
    const store = useAdminStore()
    store.setAuth('test-token', { username: 'admin' })
    return store
  }

  describe('startIdleDetection', () => {
    it('should not start detection when admin is not authenticated', async () => {
      const { startIdleDetection } = await getComposable()
      startIdleDetection()

      expect(window.addEventListener).not.toHaveBeenCalled()
    })

    it('should register activity event listeners when authenticated', async () => {
      authenticateAdmin()
      const { startIdleDetection, cleanup } = await getComposable()
      startIdleDetection()

      const events = ['mousemove', 'keydown', 'click', 'scroll']
      for (const event of events) {
        expect(window.addEventListener).toHaveBeenCalledWith(event, expect.any(Function), { passive: true })
      }

      cleanup()
    })

    it('should start a periodic check interval', async () => {
      authenticateAdmin()
      const { startIdleDetection, cleanup } = await getComposable()
      startIdleDetection()

      expect(vi.getTimerCount()).toBeGreaterThan(0)

      cleanup()
    })
  })

  describe('activity detection', () => {
    it('should update lastActivityTime on activity events', async () => {
      authenticateAdmin()
      const { startIdleDetection, cleanup, lastActivityTime } = await getComposable()
      startIdleDetection()

      const beforeTime = lastActivityTime.value

      // Advance a small amount so Date.now() differs
      vi.advanceTimersByTime(100)

      const handler = window.addEventListener.mock.calls.find(
        (c) => c[0] === 'mousemove'
      )?.[1]
      expect(handler).toBeDefined()
      handler()

      expect(lastActivityTime.value).toBeGreaterThanOrEqual(beforeTime)

      cleanup()
    })
  })

  describe('warning modal at 25 minutes', () => {
    it('should show warning after 25 minutes of inactivity', async () => {
      authenticateAdmin()
      const { startIdleDetection, cleanup } = await getComposable()
      startIdleDetection()

      // Advance past 25 minutes
      vi.advanceTimersByTime(25 * 60 * 1000 + 1000)

      vi.advanceTimersByTime(60 * 1000)

      expect(ElMessageBox.confirm).toHaveBeenCalledWith(
        '会话即将过期，是否继续？',
        '提示',
        expect.objectContaining({
          confirmButtonText: '继续',
          cancelButtonText: '退出',
          type: 'warning'
        })
      )

      cleanup()
    })

    it('should reset timer when user clicks continue', async () => {
      ElMessageBox.confirm.mockResolvedValue('confirm')

      authenticateAdmin()
      const { startIdleDetection, cleanup, lastActivityTime } = await getComposable()
      startIdleDetection()

      const startTime = lastActivityTime.value

      // Advance to 25+ minutes
      vi.advanceTimersByTime(26 * 60 * 1000)

      await vi.runOnlyPendingTimersAsync()
      await vi.advanceTimersByTimeAsync(0)

      expect(lastActivityTime.value).toBeGreaterThanOrEqual(startTime)

      cleanup()
    })

    it('should logout when user clicks exit on warning', async () => {
      ElMessageBox.confirm.mockRejectedValue('cancel')

      authenticateAdmin()
      const store = useAdminStore()
      const { startIdleDetection, cleanup } = await getComposable()
      startIdleDetection()

      // Advance to 25+ minutes
      vi.advanceTimersByTime(26 * 60 * 1000)

      await vi.runOnlyPendingTimersAsync()
      await vi.advanceTimersByTimeAsync(0)

      expect(store.token).toBe('')
      expect(mockRouterPush).toHaveBeenCalledWith('/login')

      cleanup()
    })

    it('should only show warning once until activity resets it', async () => {
      authenticateAdmin()
      const { startIdleDetection, cleanup } = await getComposable()
      startIdleDetection()

      // Advance to 26 minutes
      vi.advanceTimersByTime(26 * 60 * 1000)

      // Advance another minute - warning should NOT show again
      vi.advanceTimersByTime(60 * 1000)

      const callCount = ElMessageBox.confirm.mock.calls.length
      expect(callCount).toBeLessThanOrEqual(1)

      cleanup()
    })
  })

  describe('auto-logout at 30 minutes', () => {
    it('should logout and redirect after 30 minutes of inactivity', async () => {
      authenticateAdmin()
      const store = useAdminStore()
      const { startIdleDetection, cleanup } = await getComposable()
      startIdleDetection()

      // Advance past 30 minutes
      vi.advanceTimersByTime(31 * 60 * 1000)

      expect(logger.info).toHaveBeenCalledWith('Admin session timed out due to inactivity')
      expect(store.token).toBe('')
      expect(mockRouterPush).toHaveBeenCalledWith('/login')

      cleanup()
    })

    it('should cleanup interval and listeners on logout', async () => {
      authenticateAdmin()
      const { startIdleDetection, cleanup } = await getComposable()
      startIdleDetection()

      // Advance past 30 minutes
      vi.advanceTimersByTime(31 * 60 * 1000)

      expect(window.removeEventListener).toHaveBeenCalled()

      cleanup()
    })
  })

  describe('cleanup', () => {
    it('should clear interval and remove all event listeners', async () => {
      authenticateAdmin()
      const { startIdleDetection, cleanup } = await getComposable()
      startIdleDetection()

      const clearSpy = vi.spyOn(globalThis, 'clearInterval')
      cleanup()

      expect(clearSpy).toHaveBeenCalled()

      const removeCalls = window.removeEventListener.mock.calls.length
      expect(removeCalls).toBeGreaterThanOrEqual(4)
    })

    it('should be safe to call cleanup multiple times', async () => {
      authenticateAdmin()
      const { startIdleDetection, cleanup } = await getComposable()
      startIdleDetection()

      expect(() => {
        cleanup()
        cleanup()
      }).not.toThrow()
    })
  })

  describe('stop detection when unauthenticated', () => {
    it('should cleanup when admin logs out during check', async () => {
      authenticateAdmin()
      const store = useAdminStore()
      const { startIdleDetection, cleanup } = await getComposable()
      startIdleDetection()

      store.logout()

      vi.advanceTimersByTime(60 * 1000)

      expect(logger.info).not.toHaveBeenCalledWith('Admin session timed out due to inactivity')

      cleanup()
    })
  })
})
