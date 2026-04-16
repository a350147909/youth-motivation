const ADMIN_BASE_URL = 'http://localhost:3002';

class AdminsPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(`${ADMIN_BASE_URL}/admin/admins`);
    await this.page.waitForSelector('.el-table');
  }

  async getAdminList() {
    return await this.page.locator('.el-table__body .el-table__row').all();
  }

  async createAdmin(username, password, role = 'admin') {
    await this.page.click('button:has-text("新增管理员")');
    await this.page.waitForSelector('.el-dialog');
    
    await this.page.fill('input[placeholder="请输入用户名"]', username);
    await this.page.fill('input[placeholder="请输入密码"]', password);
    await this.page.selectOption('.el-dialog select', role);
    
    await this.page.click('.el-dialog button:has-text("确认")');
    await this.page.waitForTimeout(1000);
  }

  async resetPassword(index = 0, newPassword) {
    const rows = await this.getAdminList();
    if (rows[index]) {
      await rows[index].locator('button:has-text("重置密码")').click();
      await this.page.waitForSelector('.el-dialog');
      await this.page.fill('input[placeholder="请输入新密码"]', newPassword);
      await this.page.click('.el-dialog button:has-text("确认")');
      await this.page.waitForTimeout(1000);
    }
  }

  async deleteAdmin(index = 0) {
    const rows = await this.getAdminList();
    if (rows[index]) {
      await rows[index].locator('button:has-text("删除")').click();
      await this.page.waitForSelector('.el-message-box');
      await this.page.click('.el-message-box__btns .el-button--primary');
      await this.page.waitForTimeout(1000);
    }
  }

  async isAdminMenuVisible() {
    return await this.page.locator('.el-menu-item:has-text("管理员管理")').isVisible().catch(() => false);
  }
}

module.exports = { AdminsPage };
