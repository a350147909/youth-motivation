const { chromium } = require('@playwright/test')
const { adminLogin } = require('../utils/admin-login')
const { cleanupTestData } = require('../utils/cleanup')

async function main() {
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await context.newPage()

  try {
    console.log('[Cleanup] Logging into admin dashboard...')
    await adminLogin(page)

    console.log('[Cleanup] Removing residual test data...')
    await cleanupTestData(page, true)

    console.log('[Cleanup] Done.')
  } catch (error) {
    console.error('[Cleanup] Failed:', error.message)
    process.exitCode = 1
  } finally {
    await context.close()
    await browser.close()
  }
}

main()
