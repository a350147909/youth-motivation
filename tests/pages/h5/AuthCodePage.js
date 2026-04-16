const H5_BASE_URL = 'http://localhost:3001';

class AuthCodePage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(`${H5_BASE_URL}/auth-code`);
    await this.page.waitForSelector('.auth-code-container');
  }

  async enterAuthCode(code) {
    await this.page.fill('input[placeholder="请输入授权码"]', code);
  }

  async submit() {
    await this.page.click('button:has-text("提交")');
    await this.page.waitForTimeout(2000);
  }

  async getErrorMessage() {
    return await this.page.locator('.error-message').textContent().catch(() => '');
  }

  async isLoaded() {
    return await this.page.locator('.auth-code-container').isVisible();
  }
}

module.exports = { AuthCodePage };
