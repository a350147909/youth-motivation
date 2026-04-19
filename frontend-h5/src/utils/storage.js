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