/**
 * H5 Report Page Object
 */
class ReportPage {
  constructor(page) {
    this.page = page
  }

  async isLocked() {
    return await this.page.locator('.blur-overlay').isVisible()
  }

  async unlockReport(code) {
    await this.page.click('.auth-collapsed')
    await this.page.waitForSelector('.auth-expanded')
    await this.page.fill('.auth-expanded input', code)
    await this.page.click('.auth-expanded .auth-submit')
    await this.page.waitForTimeout(2000)
  }

  async getReportTypeName() {
    return await this.page.locator('.type-badge .badge-text').textContent()
  }
}

module.exports = { ReportPage }