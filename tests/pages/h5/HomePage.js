const H5_BASE_URL = 'http://localhost:3001';

class HomePage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(H5_BASE_URL);
    await this.page.waitForSelector('.home-container');
  }

  async selectVersion(version) {
    const versionMap = {
      'child': '儿童版',
      'teen': '青少年版',
      'parent': '家长版'
    };
    const versionText = versionMap[version] || version;
    await this.page.click(`.version-card:has-text("${versionText}")`);
    await this.page.waitForURL(`**/assessment/${version}`);
  }

  async gotoHistory() {
    await this.page.click('button:has-text("查看历史")');
    await this.page.waitForURL('**/history');
  }

  async gotoAuthLookup() {
    await this.page.click('button:has-text("授权码查询")');
    await this.page.waitForURL('**/auth-lookup');
  }

  async isLoaded() {
    return await this.page.locator('.home-container').isVisible();
  }
}

module.exports = { HomePage };
