/**
 * Admin Admins Page Object
 */
class AdminsPage {
  constructor(page) {
    this.page = page
  }

  async createAdmin(username, password, role) {
    await this.page.click('button:has-text("新增管理员")')
    await this.page.waitForSelector('.el-dialog')

    await this.page.fill('.el-dialog input[placeholder*="用户名"]', username)
    const pwInputs = this.page.locator('.el-dialog input[type="password"]')
    await pwInputs.first().fill(password)
    await pwInputs.nth(1).fill(password)

    if (role === 'super') {
      await this.page.click('.el-dialog input[value="true"]')
    }

    await this.page.click('.el-dialog button:has-text("创建")')
    await this.page.waitForSelector('.el-message--success')
  }

  async resetPassword(username) {
    const row = this.page.locator('.el-table__row').filter({ hasText: username })
    await row.locator('button:has-text("重置密码")').click()
    await this.page.waitForSelector('.el-dialog')

    const pwInputs = this.page.locator('.el-dialog input[type="password"]')
    await pwInputs.first().fill('newPassword123')
    await pwInputs.nth(1).fill('newPassword123')

    await this.page.click('.el-dialog button:has-text("确认")')
    await this.page.waitForSelector('.el-message--success')
  }

  async deleteAdmin(username) {
    const row = this.page.locator('.el-table__row').filter({ hasText: username })
    await row.locator('button:has-text("删除")').click()
    await this.page.waitForSelector('.el-message-box')
    await this.page.click('.el-message-box button:has-text("删除")')
    await this.page.waitForSelector('.el-message--success')
  }
}

module.exports = { AdminsPage }