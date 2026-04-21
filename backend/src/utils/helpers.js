const crypto = require('crypto')
const {
  AUTH_CODE_LENGTH
} = require('../constants')

function generateUUID() {
  return crypto.randomUUID()
}

function generateAuthCode(version, length = AUTH_CODE_LENGTH) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const minLen = 7
  const maxLen = 15
  const actualLength = length || Math.floor(Math.random() * (maxLen - minLen + 1)) + minLen
  // Use crypto.randomBytes for cryptographically secure random generation
  const randomBytes = crypto.randomBytes(actualLength)
  let code = version
  for (let i = 0; i < actualLength; i++) {
    code += chars.charAt(randomBytes[i] % chars.length)
  }
  return code
}

function formatResponse(code, message, data = null) {
  const response = { code, message }
  if (data !== null) {
    response.data = data
  }
  return response
}

module.exports = {
  generateUUID,
  generateAuthCode,
  formatResponse
}
