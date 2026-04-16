/**
 * 轻量级日志工具
 * 基于 console，但统一格式并在生产环境控制输出
 */
const isDev = import.meta.env?.DEV || false

function formatMessage(level, message) {
  const timestamp = new Date().toISOString()
  return `[${timestamp}] [${level.toUpperCase()}] ${message}`
}

/* eslint-disable no-console */
export const logger = {
  error(message, meta) {
    console.error(formatMessage('error', message), meta || '')
  },

  warn(message, meta) {
    if (!isDev) return
    console.warn(formatMessage('warn', message), meta || '')
  },

  info(message, meta) {
    if (!isDev) return
    console.info(formatMessage('info', message), meta || '')
  },

  debug(message, meta) {
    if (!isDev) return
    console.debug(formatMessage('debug', message), meta || '')
  }
}
