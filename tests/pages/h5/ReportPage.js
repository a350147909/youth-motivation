const H5_BASE_URL = 'http://localhost:3001';

class ReportPage {
  constructor(page) {
    this.page = page;
  }

  async goto(assessmentId) {
    await this.page.goto(`${H5_BASE_URL}/report/${assessmentId}`);
    await this.page.waitForSelector('.report-container');
  }

  async isLocked() {
    return await this.page.locator('.locked-overlay').isVisible().catch(() => false);
  }

  async unlock(authCode) {
    await this.page.fill('input[placeholder="请输入授权码"]', authCode);
    await this.page.click('button:has-text("解锁")');
    await this.page.waitForTimeout(2000);
  }

  async getReportContent() {
    return await this.page.locator('.report-content').textContent();
  }

  async clickShare() {
    await this.page.click('button:has-text("分享")');
    await this.page.waitForSelector('.share-modal');
  }

  async viewComboReport() {
    await this.page.click('button:has-text("查看组合报告")');
    await this.page.waitForTimeout(1000);
  }

  async getTypeName() {
    return await this.page.locator('.type-name').textContent();
  }
}

module.exports = { ReportPage };
