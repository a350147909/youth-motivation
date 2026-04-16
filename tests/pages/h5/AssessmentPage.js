/**
 * H5 Assessment Page Object
 */
class AssessmentPage {
  constructor(page) {
    this.page = page
  }

  async answerQuestion(choice) {
    await this.page.click(`.option:has(.option-label:has-text("${choice}"))`)
    await this.page.waitForTimeout(400)
  }

  async goBack() {
    await this.page.click('.back-btn')
  }

  async submitAssessment() {
    await this.page.click('.btn-next')
    await this.page.waitForURL('**/report/**', { timeout: 30000 })
  }

  async getProgress() {
    return await this.page.locator('.progress-text').textContent()
  }
}

module.exports = { AssessmentPage }