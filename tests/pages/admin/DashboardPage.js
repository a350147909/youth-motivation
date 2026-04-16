/**
 * Admin Dashboard Page Object
 */
class DashboardPage {
  constructor(page) {
    this.page = page
  }

  async waitForStatsLoad() {
    await this.page.waitForSelector('.stat-card')
    await this.page.waitForSelector('.stat-value')
  }

  async selectDateRange(start, end) {
    const datePicker = this.page.locator('.el-date-editor').first()
    await datePicker.click()
    await this.page.waitForSelector('.el-picker-panel')
    // Clear and enter dates
    const inputs = this.page.locator('.el-date-editor .el-input__inner')
    await inputs.first().fill(start)
    await inputs.last().fill(end)
    await this.page.keyboard.press('Enter')
    await this.page.waitForTimeout(500)
  }
}

module.exports = { DashboardPage }