const jwt = require('jsonwebtoken')
const config = require('../config')

function generateTokens(payload) {
  const accessToken = jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.accessExpiresIn || '2h'
  })
  const refreshToken = jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.refreshExpiresIn || '7d'
  })
  return { accessToken, refreshToken }
}

function verifyToken(token) {
  try {
    return jwt.verify(token, config.jwt.secret)
  } catch (error) {
    return null
  }
}

function signVisitorToken(visitorId) {
  return jwt.sign({ visitorId }, config.jwt.secret, {
    expiresIn: '30d'
  })
}

function verifyVisitorToken(token) {
  try {
    const decoded = jwt.verify(token, config.jwt.secret)
    return decoded.visitorId || null
  } catch (error) {
    return null
  }
}

module.exports = {
  generateTokens,
  verifyToken,
  signVisitorToken,
  verifyVisitorToken
}