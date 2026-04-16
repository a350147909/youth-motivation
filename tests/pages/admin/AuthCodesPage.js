const ADMIN_BASE_URL = 'http://localhost:3002';
const { generateTestAuthCode } = require('../../helpers/test-data');

class AuthCodesPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(`${ADMIN_BASE_URL}/admin/auth-codes`);
    await this.page.waitForSelector('.el-table');
  }

  async generateAuthCode(version = 'E', count = 1) {
    await this.page.click('button:has-text("生成授权码")');
    await this.page.waitForSelector('.el-dialog');
    
    await this.page.selectOption('.el-dialog select', version);
    await this.page.fill('.el-dialog input[type="number"]', count.toString());
    await this.page.click('.el-dialog button:has-text("确认")');
    
    await this.page.waitForTimeout(1000);
    
    const codes = [];
    for (let i = 0; i < count; i++) {
      codes.push(generateTestAuthCode(version));
    }
    return codes;
  }

  async deleteAuthCode(code) {
    const rows = await this.page.locator('.el-table__body .el-table__row').all();
    for (const row of rows) {
      const codeText = await row.locator('td').first().textContent();
      if (codeText.includes(code)) {
        await row.locator('button:has-text("删除")').click();
        await this.page.waitForSelector('.el-message-box');
        await this.page.click('.el-message-box__btns .el-button--primary');
        await this.page.waitForTimeout(500);
        return true;
      }
    }
    return false;
  }

  async search(keyword) {
    await this.page.fill('input[placeholder="搜索授权码"]', keyword);
    await this.page.click('button:has-text("搜索")');
    await this.page.waitForTimeout(1000);
  }

  async filterByVersion(version) {
    await this.page.selectOption('select:has-text("版本")', version);
    await this.page.waitForTimeout(1000);
  }

  async filterByStatus(status) {
    await this.page.selectOption('select:has-text("状态")', status);
    await this.page.waitForTimeout(1000);
  }

  async getAuthCodeList() {
    return await this.page.locator('.el-table__body .el-table__row').all();
  }
}

module.exports = { AuthCodesPage };
