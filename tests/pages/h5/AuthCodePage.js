/**
 * H5 Auth Code Page Object
 */
class AuthCodePage {
  constructor(page) {
    this.page = page
  }

  async enterCode(code) {
    await this.page.fill('input', code)
  }

  async submitCode() {
    await this.page.click('button[type="submit"]')
    await this.page.waitForTimeout(2000)
  }
}

module.exports = { AuthCodePage }