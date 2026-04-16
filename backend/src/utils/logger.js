const config = require('../config')

/**
 * 轻量级日志工具
 * 基于 console，但可通过 LOG_LEVEL 环境变量控制输出级别
 * 统一日志格式，便于后续接入外部日志系统
 */
const LOG_LEVEL = config.logLevel || 'info'

const levels = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3
}

const currentLevel = levels[LOG_LEVEL] ?? levels.info

/* eslint-disable no-console */
function shouldLog(level) {
  return levels[level] <= currentLevel
}

function formatMessage(level, message) {
  const timestamp = new Date().toISOString()
  return `[${timestamp}] [${level.toUpperCase()}] ${message}`
}

module.exports = {
  error(message, meta) {
    if (!shouldLog('error')) return
    console.error(formatMessage('error', message), meta || '')
  },

  warn(message, meta) {
    if (!shouldLog('warn')) return
    console.warn(formatMessage('warn', message), meta || '')
  },

  info(message, meta) {
    if (!shouldLog('info')) return
    console.info(formatMessage('info', message), meta || '')
  },

  debug(message, meta) {
    if (!shouldLog('debug')) return
    console.debug(formatMessage('debug', message), meta || '')
  }
}
