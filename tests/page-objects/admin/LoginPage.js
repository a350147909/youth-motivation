/**
 * Admin Login Page Object
 */
const ADMIN_BASE_URL = 'http://localhost:3002'

class LoginPage {
  constructor(page) {
    this.page = page
  }

  async goto() {
    await this.page.context().clearCookies()
    await this.page.goto(`${ADMIN_BASE_URL}/admin/login`)
    await this.page.evaluate(() => localStorage.clear())
    await this.page.goto(`${ADMIN_BASE_URL}/admin/login`)
    await this.page.waitForSelector('.login-container', { timeout: 10000 })
  }

  async login(username, password) {
    const uname = username || 'admin'
    const pwd = password || 'admin123'
    await this.page.fill('input[placeholder="用户名"]', uname)
    await this.page.fill('input[placeholder="密码"]', pwd)
    await this.page.click('button.login-button')
    await this.page.waitForLoadState('networkidle')
    await this.page.waitForSelector('aside', { timeout: 30000 })
  }

  async assertOnLoginPage() {
    await this.page.waitForSelector('.login-container')
    await this.page.waitForSelector('input[placeholder="用户名"]')
    await this.page.waitForSelector('input[placeholder="密码"]')
    await this.page.waitForSelector('button.login-button')
  }
}

module.exports = { LoginPage }