/**
 * Theme constants for assessment versions
 * Centralizes theme colors, version codes, and metadata
 */

export const THEMES = {
  adventure: {
    primary: '#FF6B35',
    secondary: '#FFD93D',
    bg: '#FFF9F0',
    text: '#5D4E37',
    name: '儿童版',
    code: 'child'
  },
  challenge: {
    primary: '#3B82F6',
    secondary: '#06B6D4',
    bg: '#1E293B',
    text: '#F8FAFC',
    name: '青少年版',
    code: 'teen'
  },
  professional: {
    primary: '#1E3A5F',
    secondary: '#0D9488',
    bg: '#F3F4F6',
    text: '#1E293B',
    name: '家长版',
    code: 'parent'
  }
}

export const VERSION_CONFIG = {
  child: { code: 'E', name: '儿童版', maxScore: 50 },
  teen: { code: 'T', name: '青少年版', maxScore: 30 },
  parent: { code: 'P', name: '家长版', maxScore: 8 },
  combo: { code: 'C', name: '组合版' }
}

/**
 * Get theme by version code
 * @param {'child'|'teen'|'parent'} version
 * @returns {Object} theme object
 */
export const getTheme = (version) => {
  const themeMap = {
    child: THEMES.adventure,
    teen: THEMES.challenge,
    parent: THEMES.professional
  }
  return themeMap[version] || THEMES.adventure
}