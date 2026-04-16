const ADMIN_BASE_URL = 'http://localhost:3002';

class AdminsPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(`${ADMIN_BASE_URL}/admins`);
    await this.page.waitForSelector('.el-table', { timeout: 10000 });
  }

  async waitForTable() {
    await this.page.waitForSelector('.el-table');
  }

  async getAdminList() {
    return await this.page.locator('.el-table__body .el-table__row').all();
  }

  async getRoleTags() {
    return await this.page.locator('.el-table .el-tag').all();
  }

  async getUsernameForRow(row) {
    return await row.locator('td').nth(1).textContent();
  }

  async clickCreateAdmin() {
    await this.page.click('button:has-text("新增管理员")');
    await this.page.waitForSelector('.el-dialog', { timeout: 5000 });
  }

  async fillCreateForm(username, password, isSuperAdmin = false) {
    await this.page.fill('input[placeholder="请输入用户名（3-50字符）"]', username);
    await this.page.fill('input[placeholder="请输入密码（至少6位）"]', password);
    await this.page.fill('input[placeholder="请再次输入密码"]', password);

    // Role selection uses el-radio
    if (isSuperAdmin) {
      await this.page.locator('.el-dialog input[value="true"]').click();
    } else {
      await this.page.locator('.el-dialog input[value="false"]').click();
    }
  }

  async submitCreateForm() {
    await this.page.locator('.el-dialog button:has-text("创建")').click();
    await this.page.waitForTimeout(1000);
  }

  async closeCreateDialog() {
    await this.page.locator('.el-dialog button:has-text("取消")').click();
    await this.page.waitForTimeout(500);
  }

  async isCreateDialogVisible() {
    return await this.page.locator('.el-dialog').isVisible().catch(() => false);
  }

  async clickResetPassword(username) {
    const rows = await this.getAdminList();
    for (const row of rows) {
      const uname = await this.getUsernameForRow(row);
      if (uname === username) {
        await row.locator('button:has-text("重置密码")').click();
        await this.page.waitForSelector('.el-dialog', { timeout: 5000 });
        return true;
      }
    }
    return false;
  }

  async fillResetPasswordForm(newPassword) {
    await this.page.fill('input[placeholder="请输入新密码（至少6位）"]', newPassword);
    await this.page.fill('input[placeholder="请再次输入新密码"]', newPassword);
  }

  async submitResetPassword() {
    await this.page.locator('.el-dialog button:has-text("确认")').click();
    await this.page.waitForTimeout(1000);
  }

  async clickDelete(username) {
    const rows = await this.getAdminList();
    for (const row of rows) {
      const uname = await this.getUsernameForRow(row);
      if (uname === username) {
        await row.locator('button:has-text("删除")').click();
        await this.page.waitForSelector('.el-message-box', { timeout: 5000 });
        return true;
      }
    }
    return false;
  }

  async confirmDelete() {
    await this.page.locator('.el-message-box__btns .el-button--primary').click();
    await this.page.waitForTimeout(1000);
  }

  async cancelDelete() {
    await this.page.locator('.el-message-box__btns .el-button--default').click();
    await this.page.waitForTimeout(500);
  }

  async isAdminMenuVisible() {
    return await this.page.locator('.nav-item:has-text("管理员")').isVisible().catch(() => false);
  }

  async isOperationColumnVisible() {
    return await this.page.locator('.el-table__body .el-table__row button:has-text("重置密码")').first().isVisible().catch(() => false);
  }

  async getValidationError() {
    return await this.page.locator('.el-form-item__error').first().textContent().catch(() => null);
  }

  async getSuccessMessage() {
    return await this.page.locator('.el-message--success').textContent().catch(() => null);
  }

  async getErrorMessage() {
    return await this.page.locator('.el-message--error').textContent().catch(() => null);
  }

  async waitForSuccessMessage() {
    await this.page.waitForSelector('.el-message--success', { timeout: 5000 }).catch(() => null);
  }
}

module.exports = { AdminsPage };