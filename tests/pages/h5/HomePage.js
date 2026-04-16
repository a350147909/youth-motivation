const H5_BASE_URL = 'http://localhost:3001';

class HomePage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto(H5_BASE_URL);
    await this.page.waitForSelector('.home-page');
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
    await this.page.click('.history-entry');
    try {
      await this.page.waitForURL('**/history', { timeout: 2000 });
    } catch (e) {
    }
  }

  async gotoAuthLookup() {
    await this.page.click('.auth-lookup-entry');
    await this.page.waitForURL('**/auth-lookup');
  }

  async isLoaded() {
    return await this.page.locator('.home-page').isVisible();
  }

  async getVersionCardBorderColor(version) {
    const versionMap = {
      'child': '.version-card.child',
      'teen': '.version-card.teen',
      'parent': '.version-card.parent'
    };
    const selector = versionMap[version];
    return await this.page.locator(selector).evaluate(el => 
      window.getComputedStyle(el).borderLeftColor
    );
  }
}

module.exports = { HomePage };
