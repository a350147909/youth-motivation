/**
 * Version helper utilities for assessment versions
 * Shared between History, HistoryItem, and other components
 */

/**
 * Get CSS class for version
 * @param {string} version - 'child' | 'teen' | 'parent' | 'combo'
 * @returns {string} 'adventure' | 'challenge' | 'professional' | 'combo'
 */
export function getVersionClass(version) {
  if (version === 'combo') return 'combo'
  const mapping = {
    'child': 'adventure',
    'teen': 'challenge',
    'parent': 'professional'
  }
  return mapping[version] || 'professional'
}

/**
 * Get icon emoji for version
 * @param {string} version - 'child' | 'teen' | 'parent' | 'combo'
 * @returns {string} emoji icon
 */
export function getVersionIcon(version) {
  if (version === 'combo') return '👨‍👩‍👧'
  const icons = {
    'child': '🧒',
    'teen': '🎮',
    'parent': '👨‍👩‍👧‍👦'
  }
  return icons[version] || '📊'
}

/**
 * Get Chinese name for version
 * @param {string} version - 'child' | 'teen' | 'parent' | 'combo'
 * @returns {string} Chinese name
 */
export function getVersionName(version) {
  if (version === 'combo') return '组合版'
  const names = {
    'child': '儿童版',
    'teen': '青少年版',
    'parent': '家长版'
  }
  return names[version] || '未知'
}

/**
 * Format date to Chinese locale string
 * @param {string} dateString - ISO date string
 * @returns {string} formatted date
 */
export function formatDate(dateString) {
  if (!dateString) return ''
  const date = new Date(dateString)
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}