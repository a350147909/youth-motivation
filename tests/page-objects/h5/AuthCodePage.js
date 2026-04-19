/**
 * H5 Auth Code Page Object
 */
const H5_BASE_URL = 'http://localhost:3001'

class AuthCodePage {
  constructor(page) {
    this.page = page
  }

  async goto() {
    await this.page.goto(`${H5_BASE_URL}/auth-code`)
    await this.page.waitForSelector('.auth-code-page, .auth-card', { timeout: 10000 })
  }

  async enterCode(code) {
    await this.page.fill('.auth-code-input-form input', code)
  }

  async enterAuthCode(code) {
    await this.page.fill('.auth-code-input-form input', code)
  }

  async submitCode() {
    await this.page.click('.auth-code-input-form button[type="submit"]')
    await this.page.waitForTimeout(2000)
  }

  async submit() {
    await this.page.click('.auth-code-input-form button[type="submit"]')
    await this.page.waitForTimeout(2000)
  }
}

module.exports = { AuthCodePage }
