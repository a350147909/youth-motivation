import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getVisitorId, clearVisitorId, getDeviceInfo } from '../utils/device'

vi.mock('@fingerprintjs/fingerprintjs', () => ({
  default: {
    load: vi.fn().mockResolvedValue({
      get: vi.fn().mockResolvedValue({ visitorId: 'fp-test-id-123' })
    })
  }
}))

describe('device.js', () => {
  beforeEach(() => {
    localStorage.clear()
    clearVisitorId()
    vi.clearAllMocks()
  })

  it('should return cached visitorId if available', async () => {
    const firstId = await getVisitorId()
    const secondId = await getVisitorId()
    expect(secondId).toBe(firstId)
  })

  it('should use localStorage if available', async () => {
    localStorage.setItem('visitorId', 'stored-id-456')
    const id = await getVisitorId()
    expect(id).toBe('stored-id-456')
  })

  it('should generate new visitorId using FingerprintJS', async () => {
    const id = await getVisitorId()
    expect(id).toBe('fp-test-id-123')
    expect(localStorage.getItem('visitorId')).toBe('fp-test-id-123')
  })

  it('should fallback to temp ID when FingerprintJS fails', async () => {
    const FingerprintJS = (await import('@fingerprintjs/fingerprintjs')).default
    FingerprintJS.load.mockRejectedValueOnce(new Error('Failed'))
    
    const id = await getVisitorId()
    expect(id).toMatch(/^temp_\d+_[a-z0-9]+$/)
    expect(localStorage.getItem('visitorId')).toBe(id)
  })

  it('should clear visitorId correctly', async () => {
    await getVisitorId()
    clearVisitorId()
    expect(localStorage.getItem('visitorId')).toBeNull()
  })

  it('should return correct device info', () => {
    const info = getDeviceInfo()
    expect(info.userAgent).toBe(navigator.userAgent)
    expect(info.language).toBe(navigator.language)
    expect(info.platform).toBe(navigator.platform)
    expect(info.screenResolution).toMatch(/^\d+x\d+$/)
    expect(info.colorDepth).toBe(window.screen.colorDepth)
    expect(info.timezone).toBeDefined()
    expect(info.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}/)
  })
})
