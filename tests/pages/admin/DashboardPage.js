const ADMIN_BASE_URL = 'http://localhost:3002';

class DashboardPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(`${ADMIN_BASE_URL}/admin/dashboard`);
    await this.page.waitForSelector('.dashboard-container');
  }

  async getStatsCards() {
    return await this.page.locator('.stat-card').all();
  }

  async getTrendsTable() {
    return await this.page.locator('.el-table__body .el-table__row').all();
  }

  async selectDateRange(startDate, endDate) {
    await this.page.fill('input[placeholder="开始日期"]', startDate);
    await this.page.fill('input[placeholder="结束日期"]', endDate);
    await this.page.click('button:has-text("筛选")');
    await this.page.waitForTimeout(1000);
  }

  async isLoaded() {
    return await this.page.locator('.dashboard-container').isVisible();
  }
}

module.exports = { DashboardPage };
