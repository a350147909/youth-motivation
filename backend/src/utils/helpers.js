const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')
const config = require('../config')
const {
  AUTH_CODE_LENGTH,
  BCRYPT_SALT_ROUNDS,
  CHILD_SCORE_THRESHOLDS,
  TEEN_SCORE_THRESHOLDS,
  CHILD_TYPE_NAMES,
  TEEN_TYPE_NAMES,
  CHILD_QUESTION_COUNT,
  TEEN_QUESTION_COUNT,
  PARENT_SCORING_START,
  PARENT_SCORING_END,
  COACH_TYPE_THRESHOLD,
  CHILD_SPECIAL_QUESTION_SCORES,
  CHILD_DEFAULT_SCORES,
  TEEN_SCORES,
  PARENT_QUESTION_TYPE_MAP,
  PARENT_TYPE_NAMES,
  PARENT_TYPE_PRIORITY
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

async function hashPassword(password) {
  const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS)
  return bcrypt.hash(password, salt)
}

async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash)
}

function calculateChildResult(answers) {
  let score = 0

  for (let i = 1; i <= CHILD_QUESTION_COUNT; i++) {
    const answer = answers[i]
    if (!answer) continue

    let scoreMap
    if (CHILD_SPECIAL_QUESTION_SCORES[i]) {
      scoreMap = CHILD_SPECIAL_QUESTION_SCORES[i]
    } else {
      scoreMap = CHILD_DEFAULT_SCORES
    }

    if (scoreMap[answer]) {
      score += scoreMap[answer]
    }
  }

  let type
  if (score <= CHILD_SCORE_THRESHOLDS.taskDrivenMax) {
    type = 'task_driven'
  } else if (score <= CHILD_SCORE_THRESHOLDS.interestDrivenMax) {
    type = 'interest_driven'
  } else {
    type = 'value_driven'
  }

  return { score, type, typeName: CHILD_TYPE_NAMES[type] }
}

function calculateTeenResult(answers) {
  let score = 0

  for (let i = 1; i <= TEEN_QUESTION_COUNT; i++) {
    const answer = answers[i]
    if (!answer) continue

    if (answer === 'A') score += TEEN_SCORES.A
    else if (answer === 'B') score += TEEN_SCORES.B
    else if (answer === 'C') score += TEEN_SCORES.C
  }

  let type
  if (score <= TEEN_SCORE_THRESHOLDS.taskDrivenMax) {
    type = 'task_driven'
  } else if (score <= TEEN_SCORE_THRESHOLDS.interestDrivenMax) {
    type = 'interest_driven'
  } else {
    type = 'value_driven'
  }

  return { score, type, typeName: TEEN_TYPE_NAMES[type] }
}

function calculateParentResult(answers) {
  const scores = {
    supervisor: 0,
    emotional: 0,
    coach: 0,
    laissez_faire: 0
  }

  for (let i = PARENT_SCORING_START; i <= PARENT_SCORING_END; i++) {
    const answer = answers[i]
    if (!answer) continue

    const typeMap = PARENT_QUESTION_TYPE_MAP[i]
    if (typeMap && typeMap[answer]) {
      scores[typeMap[answer]]++
    }
  }

  if (scores.coach >= COACH_TYPE_THRESHOLD) {
    return { score: scores.coach, type: 'coach', typeName: PARENT_TYPE_NAMES.coach, scores }
  }

  const maxScore = Math.max(scores.supervisor, scores.emotional, scores.coach, scores.laissez_faire)
  let type = 'supervisor'
  for (const t of PARENT_TYPE_PRIORITY) {
    if (scores[t] === maxScore) {
      type = t
      break
    }
  }

  return { score: maxScore, type, typeName: PARENT_TYPE_NAMES[type], scores }
}

function generateReport(version, result) {
  const { getReport } = require('../data/reports')
  return getReport(version, result.type, result.score)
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
  generateTokens,
  verifyToken,
  signVisitorToken,
  verifyVisitorToken,
  hashPassword,
  verifyPassword,
  calculateChildResult,
  calculateTeenResult,
  calculateParentResult,
  generateReport,
  formatResponse
}
