const STORAGE_KEY = 'assessment_progress'
const EXPIRY_DAYS = 30

export function saveProgress(version, answers, currentIndex) {
  const data = {
    version,
    answers,
    currentIndex,
    savedAt: Date.now()
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function loadProgress() {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (!stored) return null

  try {
    const data = JSON.parse(stored)
    const expiryMs = EXPIRY_DAYS * 24 * 60 * 60 * 1000

    if (Date.now() - data.savedAt > expiryMs) {
      localStorage.removeItem(STORAGE_KEY)
      return null
    }

    return data
  } catch {
    return null
  }
}

export function clearProgress() {
  localStorage.removeItem(STORAGE_KEY)
}

export function getProgressExpiry() {
  const stored = localStorage.getItem(STORAGE_KEY)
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

export function storageGet(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function storageSet(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* empty */
  }
}

export function storageRemove(key) {
  try {
    localStorage.removeItem(key)
  } catch {
    /* empty */
  }
}

export function sessionStorageGet(key) {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

export function sessionStorageSet(key, value) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    /* empty */
  }
}

export function sessionStorageRemove(key) {
  try {
    sessionStorage.removeItem(key)
  } catch {
    /* empty */
  }
}
