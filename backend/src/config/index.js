require('dotenv').config()

const PLACEHOLDER_JWT_SECRET = 'your-secret-key-change-in-production'
const isProduction = process.env.NODE_ENV === 'production'
const jwtSecret = process.env.JWT_SECRET || PLACEHOLDER_JWT_SECRET

function validateJwtSecretStrength(secret) {
  const errors = []

  if (secret.length < 32) {
    errors.push(`JWT_SECRET 长度不足: 当前 ${secret.length} 字符, 需要至少 32 字符`)
  }

  if (!/[A-Z]/.test(secret)) {
    errors.push('JWT_SECRET 必须包含至少一个大写字母 (A-Z)')
  }

  if (!/[a-z]/.test(secret)) {
    errors.push('JWT_SECRET 必须包含至少一个小写字母 (a-z)')
  }

  if (!/[0-9]/.test(secret)) {
    errors.push('JWT_SECRET 必须包含至少一个数字 (0-9)')
  }

  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(secret)) {
    errors.push('JWT_SECRET 必须包含至少一个特殊字符 (!@#$%^&*等)')
  }

  return {
    valid: errors.length === 0,
    errors
  }
}

if (isProduction && jwtSecret === PLACEHOLDER_JWT_SECRET) {
  throw new Error(
    '【安全错误】JWT_SECRET 在生产环境中不能使用占位符。\n' +
    '请在环境变量中设置一个安全的密钥。\n' +
    '建议生成方式: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
  )
}

if (isProduction) {
  const strengthCheck = validateJwtSecretStrength(jwtSecret)
  if (!strengthCheck.valid) {
    throw new Error(
      '【安全错误】JWT_SECRET 强度不足，存在安全风险。\n' +
      '请使用更强的密钥，要求:\n' +
      '  - 至少 32 个字符\n' +
      '  - 包含大写字母 (A-Z)\n' +
      '  - 包含小写字母 (a-z)\n' +
      '  - 包含数字 (0-9)\n' +
      '  - 包含特殊字符 (!@#$%^&*等)\n\n' +
      '具体问题:\n' +
      strengthCheck.errors.map(e => '  - ' + e).join('\n') + '\n\n' +
      '建议生成方式: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    )
  }
}

if (!isProduction && jwtSecret === PLACEHOLDER_JWT_SECRET) {
  void 0
}

const corsOrigin = process.env.CORS_ORIGIN
if (isProduction && !corsOrigin) {
  throw new Error('CORS_ORIGIN must be set in production environment.')
}
if (isProduction && corsOrigin === '*') {
  throw new Error('CORS_ORIGIN cannot be "*" in production environment.')
}

module.exports = {
  port: process.env.PORT || 3000,
  env: process.env.NODE_ENV || 'development',
  logLevel: process.env.LOG_LEVEL || 'info',
  
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    username: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'youth_motivation',
    dialect: 'mysql',
    logging: false,
    pool: {
      max: isProduction ? 10 : 50,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  },
  
  jwt: {
    secret: jwtSecret,
    accessExpiresIn: '2h'
  },
  
  rateLimit: {
    windowMs: 60 * 1000,
    max: isProduction ? 60 : 600,
    message: '操作过于频繁，请稍后再试',
    authCode: {
      windowMs: 60 * 1000,
      max: isProduction ? 30 : 300
    },
    submitAssessment: {
      windowMs: 24 * 60 * 60 * 1000,
      max: 100
    },
    adminLogin: {
      windowMs: 5 * 60 * 1000,
      max: 5
    },
    tempIdIp: {
      windowMs: 24 * 60 * 60 * 1000,
      max: 50
    }
  },
  
  assessment: {
    dailyLimit: 100,
    tempIdLimit: 10,
    ipLimit: 50,
    anonymousRetentionDays: 30,
    physicalRetentionDays: 90
  },
  
  authCode: {
    length: 12,
    expiresInDays: null
  },
  
  cors: {
    origin: corsOrigin || (isProduction ? null : 'http://localhost:3001'),
    credentials: true
  }
}