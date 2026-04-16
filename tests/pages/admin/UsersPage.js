/**
 * Admin Users Page Object
 */
class UsersPage {
  constructor(page) {
    this.page = page
  }

  async searchUser(keyword) {
    await this.page.fill('.filter-form input[placeholder="搜索访客ID或用户ID"]', keyword)
    await this.page.click('.filter-form button:has-text("搜索")')
    await this.page.waitForTimeout(500)
  }

  async openUserDetail(index) {
    const rows = this.page.locator('.el-table__body .el-table__row')
    await rows.nth(index).locator('button:has-text("查看")').click()
    await this.page.waitForSelector('.el-dialog')
  }
}

module.exports = { UsersPage }