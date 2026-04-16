const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

function generateRandomString(length) {
  let result = ''
  for (let i = 0; i < length; i++) {
    result += CHARS.charAt(Math.floor(Math.random() * CHARS.length))
  }
  return result
}

function generateAuthCode(prefix, length = 12) {
  const randomPart = generateRandomString(length - prefix.length)
  return `${prefix}${randomPart}`
}

function generateTestAuthCode(version = 'E') {
  const prefixes = { E: 'TEST_E', T: 'TEST_T', P: 'TEST_P', C: 'TEST_C' }
  const prefix = prefixes[version] || 'TEST_E'
  const length = 8 + Math.floor(Math.random() * 9)
  return generateAuthCode(prefix, Math.max(12, length))
}

function isTestCode(code) {
  return typeof code === 'string' && code.startsWith('TEST_')
}

function generateTestVisitorId() {
  return `TEST_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

module.exports = {
  generateAuthCode,
  generateTestAuthCode,
  generateTestVisitorId,
  isTestCode
}