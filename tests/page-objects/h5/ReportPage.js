/**
 * H5 Report Page Object
 */
const H5_BASE_URL = 'http://localhost:3001'

class ReportPage {
  constructor(page) {
    this.page = page
  }

  async goto(assessmentId) {
    await this.page.goto(`${H5_BASE_URL}/report/${assessmentId}`)
    await this.page.waitForSelector('.report-container', { timeout: 10000 })
  }

  async isLocked() {
    return await this.page.locator('.blur-overlay').first().isVisible().catch(() => false)
  }

  async unlock(code) {
    // Expand auth section if collapsed
    const authCollapsed = await this.page.locator('.auth-collapsed').isVisible().catch(() => false)
    if (authCollapsed) {
      await this.page.click('.auth-collapsed')
      await this.page.waitForTimeout(500)
    }

    await this.page.fill('input[placeholder="请输入授权码"]', code)
    await this.page.click('button:has-text("解锁报告")')
    await this.page.waitForTimeout(3000)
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

  async getTypeName() {
    return await this.page.locator('.type-badge .badge-text').textContent()
  }

  async submit() {
    await this.page.click('.btn-next')
    await this.page.waitForURL('**/report/**', { timeout: 30000 })
  }
}

module.exports = { ReportPage }
