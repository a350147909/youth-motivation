const { execSync } = require('child_process')
const path = require('path')

const backendScript = path.resolve(__dirname, '../../backend/scripts/cleanup-test-data.js')

try {
  console.log('[Cleanup] Starting database cleanup for test data...')
  execSync(`node "${backendScript}"`, { stdio: 'inherit' })
  console.log('[Cleanup] Done.')
} catch (error) {
  console.error('[Cleanup] Failed:', error.message)
  process.exitCode = 1
}
