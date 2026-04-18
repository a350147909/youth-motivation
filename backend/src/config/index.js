require('dotenv').config()

const PLACEHOLDER_JWT_SECRET = 'your-secret-key-change-in-production'
const isProduction = process.env.NODE_ENV === 'production'
const jwtSecret = process.env.JWT_SECRET || PLACEHOLDER_JWT_SECRET

// JWT secret validation
if (isProduction && jwtSecret === PLACEHOLDER_JWT_SECRET) {
  throw new Error('JWT_SECRET cannot be placeholder in production. Set a secure secret in environment variables.')
}
if (!isProduction && jwtSecret === PLACEHOLDER_JWT_SECRET) {
  // JWT_SECRET placeholder warning suppressed
}

// CORS origin validation
const corsOrigin = process.env.CORS_ORIGIN
if (isProduction && !corsOrigin) {
  throw new Error('CORS_ORIGIN must be set in production environment.')
}

module.exports = {
  port: process.env.PORT || 3000,
  env: process.env.NODE_ENV || 'development',
  logLevel: process.env.LOG_LEVEL || 'info',
  
  // 数据库配置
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
  
  // JWT配置
  jwt: {
    secret: jwtSecret,
    accessExpiresIn: '2h',
    refreshExpiresIn: '7d'
  },
  
  // 限流配置
  rateLimit: {
    windowMs: 60 * 1000, // 1分钟
    max: isProduction ? 60 : 600, // 每分钟最多60次(生产) / 600次(开发)
    message: '操作过于频繁，请稍后再试',
    authCode: {
      windowMs: 60 * 1000,
      max: isProduction ? 30 : 300 // 每次30次(生产) / 300次(开发)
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
  
  // 测评配置
  assessment: {
    dailyLimit: 100, // 每日测评次数限制
    tempIdLimit: 10, // 临时ID会话限制
    ipLimit: 50, // IP每日限制
    anonymousRetentionDays: 30, // 匿名数据保留天数
    physicalRetentionDays: 90 // 物理删除保留天数
  },
  
  // 授权码配置
  authCode: {
    length: 12, // 授权码长度（不含前缀）
    expiresInDays: null // null表示永久有效
  },
  
  // 跨域配置
  cors: {
    origin: corsOrigin || '*',
    credentials: true
  }
}
