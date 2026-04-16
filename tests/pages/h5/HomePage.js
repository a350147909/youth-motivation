/**
 * H5 Home Page Object
 */
class HomePage {
  constructor(page) {
    this.page = page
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

  async goToHistory() {
    await this.page.click('.history-entry')
    await this.page.waitForURL('**/history')
  }

  async goToAuthLookup() {
    await this.page.click('.auth-lookup-entry')
    await this.page.waitForURL('**/auth-lookup')
  }
}

module.exports = { HomePage }