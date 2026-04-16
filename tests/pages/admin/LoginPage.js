const ADMIN_BASE_URL = 'http://localhost:3002';

class LoginPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(`${ADMIN_BASE_URL}/admin/login`);
    await this.page.waitForSelector('.login-container');
  }

  async login(username = 'admin', password = 'admin123') {
    await this.page.fill('input[placeholder="用户名"]', username);
    await this.page.fill('input[placeholder="密码"]', password);
    await this.page.click('.login-button');
    await this.page.waitForURL(`${ADMIN_BASE_URL}/**`, { timeout: 10000 });
    await this.page.waitForSelector('.el-menu', { timeout: 10000 });
  }

  async isLoggedIn() {
    return await this.page.locator('.el-menu').isVisible();
  }

  async getErrorMessage() {
    return await this.page.locator('.el-message--error').textContent();
  }
}

module.exports = { LoginPage };
