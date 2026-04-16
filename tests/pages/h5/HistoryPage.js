/**
 * H5 History Page Object
 */
class HistoryPage {
  constructor(page) {
    this.page = page
  }

  async getAssessmentCount() {
    return await this.page.locator('.history-item').count()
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
    await this.page.waitForTimeout(2000)
  }
}

module.exports = { HistoryPage }