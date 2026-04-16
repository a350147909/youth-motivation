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

function generateTestAuthCode() {
  const length = 8 + Math.floor(Math.random() * 9)
  const randomPart = generateRandomString(length)
  return `TEST_${randomPart}`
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