/**
 * Admin Users Page Object
 */
class UsersPage {
  constructor(page) {
    this.page = page
  }

  async goto() {
    await this.page.goto('http://localhost:3002/admin/users')
    await this.page.waitForSelector('.el-table', { timeout: 10000 })
  }

  async getUserList() {
    return await this.page.locator('.el-table__body .el-table__row').all()
  }

  async getPaginationInfo() {
    const pagination = await this.page.locator('.el-pagination').textContent()
    return pagination || ''
  }

  async search(keyword) {
    await this.page.fill('.filter-form input[placeholder="搜索访客ID或用户ID"]', keyword)
    await this.page.click('.filter-form button:has-text("搜索")')
    await this.page.waitForTimeout(500)
  }

  async resetFilters() {
    await this.page.click('.filter-form button:has-text("重置")')
    await this.page.waitForTimeout(500)
  }

  async selectDateRange(startDate, endDate) {
    const dateInputs = await this.page.locator('.el-date-editor input').all()
    if (dateInputs.length >= 2) {
      await dateInputs[0].fill(startDate)
      await dateInputs[1].fill(endDate)
    }
  }

  async viewUserDetail(index) {
    const rows = await this.getUserList()
    if (rows.length > index) {
      await rows[index].locator('button:has-text("查看")').click()
      await this.page.waitForSelector('.el-dialog', { timeout: 10000 })
    }
  }

  async closeUserDetail() {
    await this.page.keyboard.press('Escape')
    await this.page.waitForTimeout(500)
  }

  async getFirstRowUserId() {
    const rows = await this.getUserList()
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
    const pageButton = this.page.locator(`.el-pager li.number:has-text("${pageNum}")`)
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

module.exports = { UsersPage }
