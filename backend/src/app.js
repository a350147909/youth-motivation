const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const morgan = require('morgan')
const rateLimit = require('express-rate-limit')
const cron = require('node-cron')
const config = require('./config')
const logger = require('./utils/logger')
const { sequelize } = require('./models')
const { runRetentionCleanup } = require('./services/dataRetention')

const app = express()

// 安全中间件
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:'],
      fontSrc: ["'self'"],
      connectSrc: ["'self'"],
      frameAncestors: ["'none'"]
    }
  }
}))
app.use(cors(config.cors))

// 日志中间件
app.use(morgan('combined'))

// 解析中间件
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// 限流中间件
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  limit: config.rateLimit.max,
  message: { code: 429, message: config.rateLimit.message }
})
app.use('/api/', limiter)

// 路由
app.use('/api/v1', require('./routes/assessment'))
app.use('/api/v1/admin', require('./routes/admin'))

// 健康检查
app.get('/health', (req, res) => {
  res.json({ code: 0, message: 'OK', timestamp: new Date().toISOString() })
})

// 404处理
app.use((req, res) => {
  res.status(404).json({ code: 404, message: '接口不存在' })
})

// 错误处理
app.use((err, req, res, _next) => {
  res.status(500).json({ code: 500, message: '服务器内部错误' })
})

// 启动服务器
const PORT = config.port

async function startServer() {
  try {
    await sequelize.authenticate()
    logger.info('Database connection established successfully.')
    
    await sequelize.sync({ alter: config.env === 'development' })
    logger.info('Database models synchronized.')
    
    app.listen(PORT, () => {
      logger.info(`Server is running on port ${PORT}`)
      logger.info(`Environment: ${config.env}`)
    })
    
    cron.schedule('0 2 * * *', async () => {
      logger.info('[DataRetention] Running daily cleanup at 2:00 AM...')
      try {
        await runRetentionCleanup()
      } catch (error) {
        logger.error('[DataRetention] Cleanup failed:', error)
      }
    })
  } catch (error) {
    logger.error('Unable to start server:', error)
    process.exit(1)
  }
}

startServer()
