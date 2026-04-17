const ADMIN_BASE_URL = 'http://localhost:3002'

async function adminLogin(page, credentials = { username: 'admin', password: 'admin123' }) {
  await page.goto(`${ADMIN_BASE_URL}/admin/login`, { waitUntil: 'domcontentloaded' })
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(2000)
  await page.waitForSelector('.login-container', { timeout: 30000 })

  await page.fill('input[placeholder="用户名"]', credentials.username)
  await page.fill('input[placeholder="密码"]', credentials.password)
  await page.click('.login-button')

  await page.waitForSelector('aside', { timeout: 30000 })

  return page
}

module.exports = { adminLogin }