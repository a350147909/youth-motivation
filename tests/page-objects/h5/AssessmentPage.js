/**
 * H5 Assessment Page Object
 */
const H5_BASE_URL = 'http://localhost:3001'

class AssessmentPage {
  constructor(page) {
    this.page = page
  }

  async goto(version) {
    await this.page.goto(`${H5_BASE_URL}/assessment/${version}`)
    await this.page.waitForSelector('.assessment-page', { timeout: 10000 })
  }

  async answerQuestion(choice) {
    await this.page.click(`.option:has(.option-label:has-text("${choice}"))`)
    await this.waitForOptionSelected()
  }

  async waitForOptionSelected() {
    // Wait for option to be selected (visual feedback)
    await this.page.waitForFunction(() => {
      const selected = document.querySelector('.option.selected')
      return selected !== null
    }, { timeout: 5000 }).catch(() => {})
    // Small delay for UI transition
    await this.page.waitForTimeout(300)
  }

  async getQuestionText() {
    return await this.page.locator('.question h2').textContent()
  }

  async goBack() {
    await this.page.click('.back-btn')
  }

  async submit() {
    // Wait for the next button to be enabled
    await this.page.waitForFunction(() => {
      const btn = document.querySelector('.btn-next')
      return btn && !btn.disabled
    }, { timeout: 10000 })
    await this.page.click('.btn-next')
    // Wait for navigation to report page
    await this.page.waitForURL('**/report/**', { timeout: 30000 })
  }

  async submitAssessment() {
    // Wait for the next button to be enabled
    await this.page.waitForFunction(() => {
      const btn = document.querySelector('.btn-next')
      return btn && !btn.disabled
    }, { timeout: 10000 })
    await this.page.click('.btn-next')
    // Wait for navigation to report page
    await this.page.waitForURL('**/report/**', { timeout: 30000 })
  }

  async getProgress() {
    return await this.page.locator('.progress-text').textContent()
  }
}

module.exports = { AssessmentPage }
