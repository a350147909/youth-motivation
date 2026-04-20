/**
 * Admin Auth Codes Page Object
 */
class AuthCodesPage {
  constructor(page) {
    this.page = page
  }

  async goto() {
    await this.page.goto('http://localhost:3002/admin/auth-codes')
    await this.page.waitForSelector('.el-table', { timeout: 10000 })
  }

  async generateAuthCodes(count, version) {
    await this.page.click('button:has-text("生成授权码")')
    await this.page.waitForSelector('.el-dialog')

    // Set count
    const numberInput = this.page.locator('.el-dialog .el-input-number input')
    await numberInput.fill(String(count))

    const versionLabels = { E: '儿童版', T: '青少年版', P: '家长版', C: '组合版' }
    const versionFormItem = this.page.locator('.el-dialog .el-form-item').filter({
      has: this.page.locator('.el-form-item__label:has-text("版本")')
    })
    await versionFormItem.locator('.el-select__wrapper').first().click()
    await this.page.waitForTimeout(300)
    await this.page.getByRole('listbox').locator(`[role=option]:has-text("${versionLabels[version]}")`).click()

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

  async search(keyword) {
    await this.page.fill('.filter-form input[placeholder="搜索授权码"]', keyword)
    await this.page.click('.filter-form button:has-text("搜索")')
    await this.page.waitForTimeout(500)
  }

  async searchCode(keyword) {
    await this.search(keyword)
  }

  async filterByStatus(status) {
    const statusLabels = { unused: '未使用', used: '已使用' }
    const statusFormItem = this.page.locator('.filter-form .el-form-item').filter({
      has: this.page.locator('.el-form-item__label:has-text("状态")')
    })
    await statusFormItem.locator('.el-select__wrapper').first().click()
    await this.page.waitForTimeout(300)
    await this.page.getByRole('listbox').locator(`[role=option]:has-text("${statusLabels[status]}")`).click()
    await this.page.waitForTimeout(1000)
  }

  async filterByVersion(version) {
    const versionLabels = { E: '儿童版', T: '青少年版', P: '家长版', C: '组合版' }
    const versionFormItem = this.page.locator('.filter-form .el-form-item').filter({
      has: this.page.locator('.el-form-item__label:has-text("版本")')
    })
    await versionFormItem.locator('.el-select__wrapper').first().click()
    await this.page.waitForTimeout(300)
    await this.page.getByRole('listbox').locator(`[role=option]:has-text("${versionLabels[version]}")`).click()
    await this.page.waitForTimeout(1000)
  }

  async resetFilters() {
    await this.page.click('button:has-text("重置")')
    await this.page.waitForTimeout(1000)
  }

  async exportCodes() {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.page.click('button:has-text("导出Excel")')
    ])
    return download.suggestedFilename()
  }

  async getCodeList() {
    return this.page.locator('.el-table__body .el-table__row').all()
  }

  async getPaginationInfo() {
    return this.page.locator('.el-pagination__total').textContent()
  }

  async getFirstRowCode() {
    const rows = await this.getCodeList()
    if (rows.length > 0) {
      return rows[0].locator('td').first().textContent()
    }
    return null
  }

  async getActivePage() {
    const active = this.page.locator('.el-pager li.is-active')
    if (await active.count() > 0) {
      return active.textContent()
    }
    return null
  }

  async clickPageNumber(pageNum) {
    const pageButton = this.page.locator('.el-pager li').filter({ hasText: String(pageNum) }).first()
    await pageButton.waitFor({ state: 'visible', timeout: 5000 })
    await pageButton.click()
    await this.waitForTableReload()
  }

  async waitForTableReload() {
    await this.page.waitForSelector('.el-table__body tr', { timeout: 5000 })
    await this.page.waitForTimeout(500)
  }

  async changePageSize(size) {
    await this.page.locator('.el-pagination__sizes .el-select__wrapper').click()
    await this.page.waitForTimeout(300)
    await this.page.locator(`.el-select-dropdown__item:has-text("${size}")`).click()
    await this.waitForTableReload()
  }
}

module.exports = { AuthCodesPage }
