/**
 * Admin Auth Codes Page Object
 */
class AuthCodesPage {
  constructor(page) {
    this.page = page
  }

  async generateAuthCodes(count, version) {
    await this.page.click('button:has-text("生成授权码")')
    await this.page.waitForSelector('.el-dialog')

    // Set count
    const numberInput = this.page.locator('.el-dialog .el-input-number input')
    await numberInput.fill(String(count))

    // Select version
    await this.page.click('.el-dialog .el-select')
    await this.page.waitForSelector('.el-select-dropdown')
    const versionLabels = { E: '儿童版', T: '青少年版', P: '家长版', C: '组合版' }
    await this.page.click(`.el-select-dropdown .el-option:has-text("${versionLabels[version]}")`)

    // Submit
    await this.page.click('.el-dialog button:has-text("生成")')
    await this.page.waitForSelector('.el-message--success')
  }

  async deleteAuthCode(code) {
    const row = this.page.locator('.el-table__row').filter({ hasText: code })
    await row.locator('button:has-text("删除")').click()
    await this.page.waitForSelector('.el-message-box')
    await this.page.click('.el-message-box__wrapper button:has-text("确定")')
    await this.page.waitForSelector('.el-message--success')
  }

  async searchCode(keyword) {
    await this.page.fill('.filter-form input[placeholder="搜索授权码"]', keyword)
    await this.page.click('.filter-form button:has-text("搜索")')
    await this.page.waitForTimeout(500)
  }

  async exportCodes() {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.page.click('button:has-text("导出Excel")')
    ])
    return download.suggestedFilename()
  }
}

module.exports = { AuthCodesPage }