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
  // All auth codes in the system are 8-16 alphanumeric characters
  // Admin-generated codes start with E/T/P/C, test codes start with TEST_
  return typeof code === 'string' && code.length >= 8 && code.length <= 16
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
