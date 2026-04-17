const { execSync } = require('child_process')
const path = require('path')

async function globalTeardown() {
  const backendScript = path.resolve(__dirname, '../../backend/scripts/cleanup-test-data.js')
  try {
    console.log('[GlobalTeardown] Starting cleanup of residual test data...')
    execSync(`node "${backendScript}"`, { stdio: 'inherit' })
    console.log('[GlobalTeardown] Cleanup completed successfully.')
  } catch (error) {
    console.error('[GlobalTeardown] Cleanup failed:', error.message)
  }
}

module.exports = globalTeardown
