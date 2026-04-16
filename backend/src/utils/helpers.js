const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')
const config = require('../config')

function generateUUID() {
  return crypto.randomUUID()
}

function generateAuthCode(version, length = 12) {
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
  const salt = await bcrypt.genSalt(10)
  return bcrypt.hash(password, salt)
}

async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash)
}

const CHILD_SCORE_THRESHOLDS = {
  taskDrivenMax: 25,
  interestDrivenMax: 35
}

const TEEN_SCORE_THRESHOLDS = {
  taskDrivenMax: 16,
  interestDrivenMax: 23
}

const CHILD_TYPE_NAMES = {
  task_driven: '任务驱动型探险家',
  interest_driven: '兴趣驱动型探险家',
  value_driven: '价值驱动型探险家'
}

const TEEN_TYPE_NAMES = {
  task_driven: '任务驱动型闯关者',
  interest_driven: '兴趣驱动型闯关者',
  value_driven: '价值驱动型闯关者'
}

function calculateChildResult(answers) {
  let score = 0

  for (let i = 1; i <= 15; i++) {
    const answer = answers[i]
    if (!answer) continue

    if (i === 4) {
      if (answer === 'A') score += 3
      else if (answer === 'B') score += 2
      else if (answer === 'C') score += 1
    } else if (i === 5) {
      if (answer === 'A') score += 1
      else if (answer === 'B') score += 3
      else if (answer === 'C') score += 2
    } else {
      if (answer === 'A') score += 1
      else if (answer === 'B') score += 2
      else if (answer === 'C') score += 3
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

  for (let i = 1; i <= 10; i++) {
    const answer = answers[i]
    if (!answer) continue

    if (answer === 'A') score += 1
    else if (answer === 'B') score += 2
    else if (answer === 'C') score += 3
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

  // PRD Section 2.3.5: 每题选项对应的教育模式不同
  // 父母版共11题: Q1-Q3为基本信息(不计分), Q4-Q11为8道计分题
  // Q4: A=监工型, B=悲情型, C=教练支持型, D=监工型
  // Q5: A=监工型, B=教练支持型, C=放任无力型, D=教练支持型
  // Q6: A=放任无力型, B=监工型, C=教练支持型, D=放任无力型
  // Q7: A=监工型, B=悲情型, C=放任无力型, D=教练支持型
  // Q8: A=监工型, B=放任无力型, C=教练支持型, D=监工型
  // Q9: A=悲情型, B=悲情型, C=教练支持型, D=放任无力型
  // Q10: A=监工型, B=监工型, C=教练支持型, D=放任无力型
  // Q11: A=监工型, B=悲情型, C=监工型, D=悲情型
  const questionTypeMap = {
    4: { A: 'supervisor', B: 'emotional', C: 'coach', D: 'supervisor' },
    5: { A: 'supervisor', B: 'coach', C: 'laissez_faire', D: 'coach' },
    6: { A: 'laissez_faire', B: 'supervisor', C: 'coach', D: 'laissez_faire' },
    7: { A: 'supervisor', B: 'emotional', C: 'laissez_faire', D: 'coach' },
    8: { A: 'supervisor', B: 'laissez_faire', C: 'coach', D: 'supervisor' },
    9: { A: 'emotional', B: 'emotional', C: 'coach', D: 'laissez_faire' },
    10: { A: 'supervisor', B: 'supervisor', C: 'coach', D: 'laissez_faire' },
    11: { A: 'supervisor', B: 'emotional', C: 'supervisor', D: 'emotional' }
  }

  for (let i = 4; i <= 11; i++) {
    const answer = answers[i]
    if (!answer) continue

    const typeMap = questionTypeMap[i]
    if (typeMap && typeMap[answer]) {
      scores[typeMap[answer]]++
    }
  }
  
  // Special rule: Coach ≥5 → coach type (PRD requirement)
  if (scores.coach >= 5) {
    return { score: scores.coach, type: 'coach', typeName: '教练支持型家长', scores }
  }

  // Find max frequency, then apply tie-breaking: negative > positive
  // Priority order: supervisor > emotional > laissez_faire > coach
  const maxScore = Math.max(scores.supervisor, scores.emotional, scores.coach, scores.laissez_faire)
  const typePriority = ['supervisor', 'emotional', 'laissez_faire', 'coach']
  let type = 'supervisor'
  for (const t of typePriority) {
    if (scores[t] === maxScore) {
      type = t
      break
    }
  }
  
  const typeNames = {
    supervisor: '监工型家长',
    emotional: '悲情型家长',
    coach: '教练支持型家长',
    laissez_faire: '放任无力型家长'
  }
  
  return { score: maxScore, type, typeName: typeNames[type], scores }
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
