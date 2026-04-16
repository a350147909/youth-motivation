const ADMIN_BASE_URL = 'http://localhost:3002'

async function adminLogin(page, credentials = { username: 'admin', password: 'admin123' }) {
  await page.goto(`${ADMIN_BASE_URL}/admin/login`)
  await page.waitForSelector('.login-container')

  await page.fill('input[placeholder="用户名"]', credentials.username)
  await page.fill('input[placeholder="密码"]', credentials.password)
  await page.click('.login-button')

  await page.waitForURL(`${ADMIN_BASE_URL}/**`, { timeout: 10000 })
  await page.waitForSelector('.el-menu', { timeout: 10000 })

  return page.context()
}

module.exports = { adminLogin }