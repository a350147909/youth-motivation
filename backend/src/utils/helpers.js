const crypto = require('crypto')
const {
  AUTH_CODE_LENGTH
} = require('../constants')

function generateUUID() {
  return crypto.randomUUID()
}

function generateAuthCode(version, length = AUTH_CODE_LENGTH) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  let code = version
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length))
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
