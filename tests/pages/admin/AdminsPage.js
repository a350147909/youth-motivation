/**
 * Admin Admins Page Object
 */
const ADMIN_BASE_URL = 'http://localhost:3002'

class AdminsPage {
  constructor(page) {
    this.page = page
  }

  async goto() {
    await this.page.goto(`${ADMIN_BASE_URL}/admin/admins`)
    await this.page.waitForSelector('.el-table')
  }

  async getRoleTags() {
    return this.page.locator('.el-table .el-tag').all()
  }

  async clickCreateAdmin() {
    await this.page.click('button:has-text("新增管理员")')
    await this.page.waitForSelector('.el-dialog')
  }

  async fillCreateForm(username, password, isSuperAdmin = false) {
    await this.page.fill('.el-dialog input[placeholder*="用户名"]', username)
    const pwInputs = this.page.locator('.el-dialog input[type="password"]')
    await pwInputs.nth(0).fill(password)
    await pwInputs.nth(1).fill(password)

    if (isSuperAdmin) {
      await this.page.click('.el-dialog .el-radio:has-text("超级管理员")')
    } else {
      await this.page.click('.el-dialog .el-radio:has-text("普通管理员")')
    }
  }

  async submitCreateForm() {
    await this.page.click('.el-dialog button:has-text("创建")')
  }

  async waitForSuccessMessage() {
    await this.page.waitForSelector('.el-message--success', { timeout: 5000 })
  }

  async getSuccessMessage() {
    const msg = await this.page.locator('.el-message--success').first()
    return msg.textContent()
  }

  async getAdminList() {
    return this.page.locator('.el-table__body .el-table__row').all()
  }

  async getUsernameForRow(row) {
    return row.locator('.el-table__cell').nth(1).textContent()
  }

  async clickDelete(username) {
    const rows = await this.getAdminList()
    for (const row of rows) {
      const uname = await this.getUsernameForRow(row)
      if (uname.trim() === username) {
        const deleteBtn = row.locator('button:has-text("删除")')
        if (await deleteBtn.isVisible()) {
          await deleteBtn.click()
          await this.page.waitForSelector('.el-message-box')
          return true
        }
      }
    }
    return false
  }

  async confirmDelete() {
    await this.page.click('.el-message-box button:has-text("删除")')
  }

  async cancelDelete() {
    await this.page.click('.el-message-box button:has-text("取消")')
  }

  async clickResetPassword(username) {
    const rows = await this.getAdminList()
    for (const row of rows) {
      const uname = await this.getUsernameForRow(row)
      if (uname.trim() === username) {
        const resetBtn = row.locator('button:has-text("重置密码")')
        if (await resetBtn.isVisible()) {
          await resetBtn.click()
          await this.page.waitForSelector('.el-dialog')
          return true
        }
      }
    }
    return false
  }

  async fillResetPasswordForm(newPassword) {
    const pwInputs = this.page.locator('.el-dialog input[type="password"]')
    await pwInputs.nth(0).fill(newPassword)
    await pwInputs.nth(1).fill(newPassword)
  }

  async submitResetPassword() {
    await this.page.click('.el-dialog button:has-text("确认")')
  }

  async getValidationError() {
    const error = await this.page.locator('.el-form-item__error').first()
    if (await error.isVisible()) {
      return error.textContent()
    }
    return null
  }
}

module.exports = { AdminsPage }