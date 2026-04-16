const H5_BASE_URL = 'http://localhost:3001';

class HistoryPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(`${H5_BASE_URL}/history`);
    await this.page.waitForSelector('.history-container');
  }

  async getHistoryList() {
    return await this.page.locator('.history-item').all();
  }

  async viewReport(index = 0) {
    const items = await this.getHistoryList();
    if (items[index]) {
      await items[index].locator('button:has-text("查看报告")').click();
      await this.page.waitForURL('**/report/**');
    }
  }

  async unlockInline(index = 0, authCode) {
    const items = await this.getHistoryList();
    if (items[index]) {
      await items[index].locator('button:has-text("解锁")').click();
      await this.page.fill('input[placeholder="请输入授权码"]', authCode);
      await this.page.click('button:has-text("确认")');
      await this.page.waitForTimeout(2000);
    }
  }

  async isEmpty() {
    return await this.page.locator('.empty-state').isVisible().catch(() => false);
  }
}

module.exports = { HistoryPage };
