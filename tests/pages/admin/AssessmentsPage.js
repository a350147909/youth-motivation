/**
 * Admin Assessments Page Object
 */
class AssessmentsPage {
  constructor(page) {
    this.page = page
  }

  async searchAssessment(keyword) {
    await this.page.fill('.filter-form input[placeholder="搜索用户ID、访客ID或授权码"]', keyword)
    await this.page.click('.filter-form button:has-text("搜索")')
    await this.page.waitForTimeout(500)
  }

  async openAssessmentDetail(index) {
    const rows = this.page.locator('.el-table__body .el-table__row')
    await rows.nth(index).locator('button:has-text("查看")').click()
    await this.page.waitForSelector('.el-dialog')
  }

  async deleteAssessment(index, adminPassword) {
    const rows = this.page.locator('.el-table__body .el-table__row')
    await rows.nth(index).locator('button:has-text("删除")').click()
    await this.page.waitForSelector('.el-dialog')
    await this.page.fill('.el-dialog input[placeholder="请输入密码确认删除"]', adminPassword)
    await this.page.click('.el-dialog button:has-text("确认删除")')
    await this.page.waitForSelector('.el-message--success')
  }
}

module.exports = { AssessmentsPage }