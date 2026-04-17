const ADMIN_BASE_URL = 'http://localhost:3002'

class LayoutPage {
  constructor(page) {
    this.page = page
  }

  async waitForPageLoad() {
    await this.page.waitForSelector('aside', { timeout: 10000 })
  }

  async openPasswordDialog() {
    await this.page.locator('.admin-name').click()
    await this.page.locator('.el-dropdown-menu__item:has-text("修改密码")').waitFor({ state: 'visible', timeout: 5000 })
    await this.page.locator('.el-dropdown-menu__item:has-text("修改密码")').click()
    await this.page.waitForSelector('.el-dialog')
  }

  async fillPasswordForm(oldPassword, newPassword, confirmPassword) {
    await this.page.fill('input[placeholder="请输入原密码"]', oldPassword)
    await this.page.fill('input[placeholder="请输入新密码（至少6位）"]', newPassword)
    await this.page.fill('input[placeholder="请再次输入新密码"]', confirmPassword)
  }

  async submitPassword() {
    await this.page.click('.el-dialog button:has-text("确认")')
  }

  async cancelPassword() {
    await this.page.click('.el-dialog button:has-text("取消")')
    await this.page.waitForSelector('.el-dialog', { state: 'hidden' })
  }

  async isPasswordDialogVisible() {
    return this.page.locator('.el-dialog').isVisible()
  }

  async getSidebarItems() {
    return this.page.locator('.nav-item').all()
  }

  async hasAdminMenu() {
    return this.page.locator('.nav-item:has-text("管理员")').isVisible()
  }

  async clickNavItem(text) {
    await this.page.click(`.nav-item:has-text("${text}")`)
  }

  async logout() {
    await this.page.locator('.admin-name').click()
    await this.page.locator('.el-dropdown-menu__item:has-text("退出登录")').waitFor({ state: 'visible', timeout: 5000 })
    await this.page.locator('.el-dropdown-menu__item:has-text("退出登录")').click()
    await this.page.waitForSelector('.el-message-box')
    await this.page.click('.el-message-box button:has-text("确定")')
  }

  async getUsername() {
    return this.page.locator('.admin-name').textContent()
  }
}

module.exports = { LayoutPage }