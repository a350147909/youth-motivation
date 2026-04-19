const STORAGE_PREFIX = 'assessment_progress'
const EXPIRY_DAYS = 30

function storageKey(version) {
  return version ? `${STORAGE_PREFIX}_${version}` : STORAGE_PREFIX
}

export function saveProgress(version, answers, currentIndex) {
  const data = {
    version,
    answers,
    currentIndex,
    savedAt: Date.now()
  }
  localStorage.setItem(storageKey(version), JSON.stringify(data))
}

export function loadProgress(version) {
  const key = version ? storageKey(version) : STORAGE_PREFIX
  const stored = localStorage.getItem(key)
  if (!stored) return null

  try {
    const data = JSON.parse(stored)
    const expiryMs = EXPIRY_DAYS * 24 * 60 * 60 * 1000

    if (Date.now() - data.savedAt > expiryMs) {
      localStorage.removeItem(key)
      return null
    }

    return data
  } catch {
    return null
  }
}

export function clearProgress(version) {
  const key = version ? storageKey(version) : STORAGE_PREFIX
  localStorage.removeItem(key)
}

export function getProgressExpiry(version) {
  const key = version ? storageKey(version) : STORAGE_PREFIX
  const stored = localStorage.getItem(key)
  if (!stored) return null

  try {
    const data = JSON.parse(stored)
    const expiryMs = EXPIRY_DAYS * 24 * 60 * 60 * 1000
    const remaining = expiryMs - (Date.now() - data.savedAt)
    return remaining > 0 ? remaining : 0
  } catch {
    return null
  }
}