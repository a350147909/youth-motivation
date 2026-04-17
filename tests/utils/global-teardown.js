const { chromium } = require('@playwright/test')
const { adminLogin } = require('./admin-login')
const { cleanupTestData } = require('./cleanup')

async function globalTeardown() {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await context.newPage()

  try {
    console.log('[GlobalTeardown] Starting cleanup of residual test data...')
    await adminLogin(page)
    await cleanupTestData(page, true)
    console.log('[GlobalTeardown] Cleanup completed successfully.')
  } catch (error) {
    console.error('[GlobalTeardown] Cleanup failed:', error.message)
  } finally {
    await context.close()
    await browser.close()
  }
}

module.exports = globalTeardown
