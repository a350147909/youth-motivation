const H5_BASE_URL = 'http://localhost:3001';

class AssessmentPage {
  constructor(page) {
    this.page = page;
  }

  async goto(version) {
    await this.page.goto(`${H5_BASE_URL}/assessment/${version}`);
    await this.page.waitForSelector('.assessment-container');
  }

  async answerQuestion(choice) {
    await this.page.click(`.option-item:has-text("${choice}")`);
    await this.page.waitForTimeout(500);
  }

  async getProgress() {
    const progressText = await this.page.locator('.progress-text').textContent();
    return progressText;
  }

  async goBack() {
    await this.page.click('button:has-text("上一题")');
    await this.page.waitForTimeout(500);
  }

  async submit() {
    await this.page.click('button:has-text("提交")');
    await this.page.waitForURL('**/report/**');
  }

  async isComplete() {
    return await this.page.locator('button:has-text("提交")').isVisible();
  }

  async getQuestionText() {
    return await this.page.locator('.question-text').textContent();
  }
}

module.exports = { AssessmentPage };
