/**
 * H5 Home Page Object
 */
const H5_BASE_URL = 'http://localhost:3001'

class HomePage {
  constructor(page) {
    this.page = page
  }

  async goto() {
    await this.page.goto(H5_BASE_URL)
    await this.page.waitForSelector('.home-page, .version-cards, .title', { timeout: 10000 })
  }

  async getVersionCardBorderColor(version) {
    const card = this.page.locator(`.version-card.${version}`).first()
    return card.evaluate(el => window.getComputedStyle(el).borderLeftColor)
  }

  async selectVersion(version) {
    const versionMap = {
      child: '儿童版',
      teen: '青少年版',
      parent: '家长版'
    }
    await this.page.click(`.version-card:has-text("${versionMap[version]}")`)
    await this.page.waitForURL(`**/assessment/${version}`)
  }

  async gotoHistory() {
    await this.page.click('.history-entry')
    await this.page.waitForURL('**/history')
  }

  async gotoAuthLookup() {
    await this.page.click('.auth-lookup-entry')
    await this.page.waitForURL('**/auth-lookup')
  }
}

module.exports = { HomePage }
