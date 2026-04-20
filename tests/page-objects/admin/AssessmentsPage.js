/**
 * Admin Assessments Page Object
 */
class AssessmentsPage {
  constructor(page) {
    this.page = page
  }

  async goto() {
    await this.page.goto('http://localhost:3002/admin/assessments')
    await this.page.waitForSelector('.el-table', { timeout: 10000 })
  }

  async getAssessmentList() {
    return await this.page.locator('.el-table__body .el-table__row').all()
  }

  async getPaginationInfo() {
    const pagination = await this.page.locator('.el-pagination').textContent()
    return pagination || ''
  }

  async search(keyword) {
    await this.page.fill('.filter-form input[placeholder="搜索用户ID、访客ID或授权码"]', keyword)
    await this.page.click('.filter-form button:has-text("搜索")')
    await this.page.waitForTimeout(500)
  }

  async filterByVersion(version) {
    await this.page.click('.filter-form .el-select:has-text("版本")')
    await this.page.waitForTimeout(200)
    const optionMap = {
      child: '儿童版',
      teen: '青少年版',
      parent: '家长版'
    }
    await this.page.click(`.el-select-dropdown__item:has-text("${optionMap[version]}")`)
    await this.page.waitForTimeout(500)
  }

  async filterByType(type) {
    await this.page.click('.filter-form .el-select:has-text("类型")')
    await this.page.waitForTimeout(200)
    const optionMap = {
      task_driven: '任务驱动型',
      interest_driven: '兴趣驱动型',
      value_driven: '价值驱动型',
      supervisor: '监工型',
      emotional: '悲情型',
      laissez_faire: '放任无力型',
      coach: '教练支持型'
    }
    await this.page.click(`.el-select-dropdown__item:has-text("${optionMap[type]}")`)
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

  async viewAssessmentDetail(index) {
    const rows = await this.getAssessmentList()
    if (rows.length > index) {
      await rows[index].locator('button:has-text("查看")').click()
      await this.page.waitForSelector('.el-dialog', { timeout: 10000 })
    }
  }

  async closeAssessmentDetail() {
    await this.page.keyboard.press('Escape')
    await this.page.waitForTimeout(500)
  }

  async deleteAssessment(index, adminPassword) {
    const rows = await this.getAssessmentList()
    if (rows.length > index) {
      await rows[index].locator('button:has-text("删除")').click()
      await this.page.waitForSelector('.el-dialog', { timeout: 10000 })
      await this.page.fill('.el-dialog input[placeholder="请输入密码确认操作"]', adminPassword)
      await this.page.click('.el-dialog button:has-text("确认删除")')
      await this.page.waitForSelector('.el-message--success', { timeout: 10000 })
    }
  }

  async toggleDeletedView() {
    await this.page.click('.deleted-toggle .el-switch')
    await this.page.waitForTimeout(500)
  }

  async restoreAssessment(index) {
    const rows = await this.getAssessmentList()
    if (rows.length > index) {
      await rows[index].locator('button:has-text("恢复")').click()
      await this.page.waitForSelector('.el-message--success', { timeout: 10000 })
    }
  }

  async exportExcel() {
    await this.page.click('button:has-text("导出")')
    await this.page.waitForTimeout(1000)
  }

  async getFirstRowAssessmentId() {
    const rows = await this.getAssessmentList()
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

module.exports = { AssessmentsPage }
