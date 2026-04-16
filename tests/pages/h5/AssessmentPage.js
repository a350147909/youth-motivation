const H5_BASE_URL = 'http://localhost:3001';

class AssessmentPage {
  constructor(page) {
    this.page = page;
  }

  async goto(version) {
    await this.page.goto(`${H5_BASE_URL}/assessment/${version}`);
    await this.page.waitForSelector('.assessment-page', { timeout: 10000 });
  }

  async answerQuestion(choice) {
    await this.page.click(`.option:has(.option-label:has-text("${choice}"))`);
    await this.page.waitForTimeout(600);
  }

  async getProgress() {
    const progressText = await this.page.locator('.progress-text').textContent();
    return progressText;
  }

  async goBack() {
    await this.page.click('.btn-prev');
    await this.page.waitForTimeout(300);
  }

  async submit() {
    await this.page.click('.btn-next');
    await this.page.waitForURL('**/report/**');
  }

  async isComplete() {
    const btnText = await this.page.locator('.btn-next').textContent();
    return btnText.includes('完成测评');
  }

  async getQuestionText() {
    return await this.page.locator('.question h2').textContent();
  }
}

module.exports = { AssessmentPage };
