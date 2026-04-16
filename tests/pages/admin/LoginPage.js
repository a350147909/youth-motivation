/**
 * Admin Login Page Object
 */
const ADMIN_BASE_URL = 'http://localhost:3002'

class LoginPage {
  constructor(page) {
    this.page = page
  }

  async goto() {
    await this.page.goto(`${ADMIN_BASE_URL}/login`)
    await this.page.waitForSelector('.login-container')
  }

  async login(username, password) {
    await this.page.fill('input[placeholder="用户名"]', username)
    await this.page.fill('input[placeholder="密码"]', password)
    await this.page.click('button.login-button')
    await this.page.waitForURL(/\/$|\/admin\/$/)
    await this.page.waitForSelector('aside')
  }

  async assertOnLoginPage() {
    await this.page.waitForSelector('.login-container')
    await this.page.waitForSelector('input[placeholder="用户名"]')
    await this.page.waitForSelector('input[placeholder="密码"]')
    await this.page.waitForSelector('button.login-button')
  }
}

module.exports = { LoginPage }