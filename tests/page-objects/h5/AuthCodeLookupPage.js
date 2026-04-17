const H5_BASE_URL = 'http://localhost:3001';

class AuthCodeLookupPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(`${H5_BASE_URL}/auth-lookup`);
    await this.page.waitForSelector('.lookup-container', { timeout: 10000 });
  }

  async enterAuthCode(code) {
    await this.page.fill('input[placeholder="请输入授权码"]', code);
  }

  async submit() {
    await this.page.click('button:has-text("查看报告")');
    await this.page.waitForTimeout(2000);
  }

  async clickRetry() {
    await this.page.click('button:has-text("重新输入")');
    await this.page.waitForTimeout(500);
  }

  async clickBack() {
    await this.page.click('.back-btn');
  }

  async getErrorMessage() {
    return await this.page.locator('.error-message').textContent().catch(() => '');
  }

  async isErrorSectionVisible() {
    return await this.page.locator('.error-section').isVisible().catch(() => false);
  }

  async isFormVisible() {
    return await this.page.locator('.lookup-form').isVisible().catch(() => false);
  }

  async isLoaded() {
    return await this.page.locator('.lookup-container').isVisible();
  }

  async getInputValue() {
    return await this.page.locator('input[placeholder="请输入授权码"]').inputValue();
  }

  async isSubmitEnabled() {
    const btn = this.page.locator('button:has-text("查看报告")');
    return !(await btn.isDisabled());
  }
}

module.exports = { AuthCodeLookupPage };
