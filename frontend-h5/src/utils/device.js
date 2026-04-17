import FingerprintJS from '@fingerprintjs/fingerprintjs'
import { storageGet, storageSet, storageRemove } from './storage'

let cachedVisitorId = null

export async function getVisitorId() {
  if (cachedVisitorId) return cachedVisitorId
  
  const stored = storageGet('visitorId')
  if (stored) {
    cachedVisitorId = stored
    return cachedVisitorId
  }
  
  try {
    const fp = await FingerprintJS.load()
    const result = await fp.get()
    cachedVisitorId = result.visitorId
    storageSet('visitorId', cachedVisitorId)
    return cachedVisitorId
  } catch (error) {
    cachedVisitorId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    storageSet('visitorId', cachedVisitorId)
    return cachedVisitorId
  }
}

export function clearVisitorId() {
  cachedVisitorId = null
  storageRemove('visitorId')
}

export function getDeviceInfo() {
  return {
    userAgent: navigator.userAgent,
    language: navigator.language,
    platform: navigator.platform,
    screenResolution: `${window.screen.width}x${window.screen.height}`,
    colorDepth: window.screen.colorDepth,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    timestamp: new Date().toISOString()
  }
}
