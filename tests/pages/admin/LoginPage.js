/**
 * Admin Login Page Object
 */
class LoginPage {
  constructor(page) {
    this.page = page
  }

  async login(username, password) {
    await this.page.fill('input[placeholder="用户名"]', username)
    await this.page.fill('input[placeholder="密码"]', password)
    await this.page.click('button.login-button')
    await this.page.waitForURL('**/')
  }

  async assertOnLoginPage() {
    await this.page.waitForSelector('.login-container')
    await this.page.waitForSelector('input[placeholder="用户名"]')
    await this.page.waitForSelector('input[placeholder="密码"]')
    await this.page.waitForSelector('button.login-button')
  }
}

module.exports = { LoginPage }