const ADMIN_BASE_URL = 'http://localhost:3002';

class AssessmentsPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(`${ADMIN_BASE_URL}/admin/assessments`);
    await this.page.waitForSelector('.el-table');
  }

  async getAssessmentList() {
    return await this.page.locator('.el-table__body .el-table__row').all();
  }

  async viewAssessmentDetail(index = 0) {
    const rows = await this.getAssessmentList();
    if (rows[index]) {
      await rows[index].locator('button:has-text("查看")').click();
      await this.page.waitForSelector('.el-dialog');
    }
  }

  async deleteAssessment(index = 0, password = 'admin123') {
    const rows = await this.getAssessmentList();
    if (rows[index]) {
      await rows[index].locator('button:has-text("删除")').click();
      await this.page.waitForSelector('.el-dialog');
      await this.page.fill('input[placeholder="请输入密码确认删除"]', password);
      await this.page.click('.el-dialog button:has-text("确认删除")');
      await this.page.waitForTimeout(1000);
    }
  }

  async filterByVersion(version) {
    await this.page.selectOption('select:has-text("版本")', version);
    await this.page.waitForTimeout(1000);
  }

  async filterByType(type) {
    await this.page.selectOption('select:has-text("类型")', type);
    await this.page.waitForTimeout(1000);
  }

  async search(keyword) {
    await this.page.fill('input[placeholder="搜索用户ID、访客ID或授权码"]', keyword);
    await this.page.click('button:has-text("搜索")');
    await this.page.waitForTimeout(1000);
  }

  async selectDateRange(startDate, endDate) {
    const startInput = this.page.locator('input[placeholder="开始日期"]').first();
    await startInput.click();
    await startInput.fill(startDate);
    await this.page.keyboard.press('Escape');
    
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

  async exportExcel() {
    await this.page.click('button:has-text("导出Excel")');
    await this.page.waitForTimeout(2000);
  }

  async getAssessmentDetailInfo() {
    return await this.page.locator('.el-dialog .el-descriptions').textContent();
  }

  async closeAssessmentDetail() {
    await this.page.click('.el-dialog__headerbtn');
    await this.page.waitForTimeout(500);
  }

  async getPaginationInfo() {
    const paginationText = await this.page.locator('.el-pagination__total').textContent();
    return paginationText;
  }
}

module.exports = { AssessmentsPage };
