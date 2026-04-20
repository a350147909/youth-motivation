/**
 * H5 History Page Object
 */
const H5_BASE_URL = 'http://localhost:3001'

class HistoryPage {
  constructor(page) {
    this.page = page
  }

  async goto() {
    await this.page.goto(`${H5_BASE_URL}/history`)
    await this.page.waitForSelector('.history-container', { timeout: 10000 })
  }

  async getAssessmentCount() {
    return await this.page.locator('.history-item').count()
  }

  async getHistoryList() {
    return await this.page.locator('.history-item-wrapper').all()
  }

  async viewReport(index) {
    const items = this.page.locator('.history-item')
    await items.nth(index).click()
    await this.page.waitForURL('**/report/**')
  }

  async unlockFromHistory(index, code) {
    const items = this.page.locator('.history-item-wrapper')
    const item = items.nth(index)
    await item.locator('.history-item').click()
    await this.page.waitForSelector('.unlock-input-section')
    await this.page.fill('.unlock-input-section input', code)
    await this.page.click('.unlock-input-section .unlock-btn')
    await this.page.waitForSelector('.history-item-wrapper:not(:has(.unlock-input-section))', { timeout: 10000 })
  }
}

module.exports = { HistoryPage }
