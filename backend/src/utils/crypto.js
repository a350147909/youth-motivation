const bcrypt = require('bcryptjs')
const { BCRYPT_SALT_ROUNDS } = require('../constants')

async function hashPassword(password) {
  const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS)
  return bcrypt.hash(password, salt)
}

async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash)
}

module.exports = {
  hashPassword,
  verifyPassword
}