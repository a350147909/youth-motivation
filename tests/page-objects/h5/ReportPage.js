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
    const count = await this.page.locator('.blur-overlay').filter({ visible: true }).count()
    return count > 0
  }

  async unlock(code) {
    const authCollapsed = await this.page.locator('.auth-collapsed').isVisible().catch(() => false)
    if (authCollapsed) {
      await this.page.click('.auth-collapsed')
      await this.page.waitForSelector('.auth-expanded', { timeout: 5000 })
    }

    const input = this.page.locator('.auth-expanded input')
    await input.waitFor({ state: 'visible', timeout: 5000 })
    await input.fill(code)

    const button = this.page.locator('.auth-expanded button:has-text("解锁报告")')
    await button.waitFor({ state: 'visible', timeout: 5000 })
    await button.click()
  }

  async unlockAndWait(code) {
    await this.unlock(code)
    await this.page.waitForFunction(() => {
      return document.querySelectorAll('.auth-expanded, .auth-collapsed').length === 0
    }, { timeout: 10000 })
    await this.page.waitForTimeout(300)
  }

  async unlockReport(code) {
    await this.page.click('.auth-collapsed')
    await this.page.waitForSelector('.auth-expanded', { timeout: 5000 })

    const input = this.page.locator('.auth-expanded input')
    await input.waitFor({ state: 'visible', timeout: 5000 })
    await input.fill(code)

    const button = this.page.locator('.auth-expanded .auth-submit')
    await button.waitFor({ state: 'visible', timeout: 5000 })
    await button.click()
  }

  async unlockReportAndWait(code) {
    await this.unlockReport(code)
    await this.page.waitForFunction(() => {
      return document.querySelectorAll('.auth-expanded, .auth-collapsed').length === 0
    }, { timeout: 10000 })
    await this.page.waitForTimeout(300)
  }

  async getReportTypeName() {
    return await this.page.locator('.type-badge .badge-text').textContent()
  }

  async getTypeName() {
    return await this.page.locator('.type-badge .badge-text').textContent()
  }

  async submit() {
    const button = this.page.locator('.btn-next')
    await button.waitFor({ state: 'visible', timeout: 5000 })
    await button.waitFor({ state: 'enabled', timeout: 10000 })
    await button.click()
    await this.page.waitForURL('**/report/**', { timeout: 30000 })
  }
}

module.exports = { ReportPage }
