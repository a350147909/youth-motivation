const ADMIN_BASE_URL = 'http://localhost:3002';

class UsersPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(`${ADMIN_BASE_URL}/admin/users`);
    await this.page.waitForSelector('.el-table');
  }

  async getUserList() {
    return await this.page.locator('.el-table__body .el-table__row').all();
  }

  async viewUserDetail(index = 0) {
    const rows = await this.getUserList();
    if (rows[index]) {
      await rows[index].locator('button:has-text("查看详情")').click();
      await this.page.waitForSelector('.el-dialog');
    }
  }

  async search(keyword) {
    await this.page.fill('input[placeholder="搜索访客ID或用户ID"]', keyword);
    await this.page.click('button:has-text("搜索")');
    await this.page.waitForTimeout(1000);
  }

  async selectDateRange(startDate, endDate) {
    // Fill start date
    const startInput = this.page.locator('input[placeholder="开始日期"]').first();
    await startInput.click();
    await startInput.fill(startDate);
    await this.page.keyboard.press('Escape');
    
    // Fill end date
    const endInput = this.page.locator('input[placeholder="结束日期"]').first();
    await endInput.click();
    await endInput.fill(endDate);
    await this.page.keyboard.press('Escape');
    
    await this.page.waitForTimeout(500);
  }

  async resetFilters() {
    await this.page.click('button:has-text("重置")');
    await this.page.waitForTimeout(1000);
  }

  async getPaginationInfo() {
    const paginationText = await this.page.locator('.el-pagination__total').textContent();
    return paginationText;
  }

  async goToPage(pageNum) {
    await this.page.click(`.el-pager li:has-text("${pageNum}")`);
    await this.page.waitForTimeout(1000);
  }

  async getUserDetailInfo() {
    return await this.page.locator('.el-dialog .user-info').textContent();
  }

  async closeUserDetail() {
    await this.page.click('.el-dialog__headerbtn');
    await this.page.waitForTimeout(500);
  }
}

module.exports = { UsersPage };
