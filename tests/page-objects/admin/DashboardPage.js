class DashboardPage {
  constructor(page) {
    this.page = page
  }

  async waitForStatsLoad() {
    await this.page.waitForSelector('.stat-card')
    await this.page.waitForSelector('.stat-value')
  }

  async selectDateRange(start, end) {
    const datePicker = this.page.locator('input[placeholder="开始日期"]')
    await datePicker.fill(start)
    await this.page.locator('input[placeholder="结束日期"]').fill(end)
    await this.page.keyboard.press('Enter')
    await this.page.waitForTimeout(500)
  }
}

module.exports = { DashboardPage }