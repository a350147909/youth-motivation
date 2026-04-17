const { test, expect } = require('@playwright/test');
const { AssessmentPage } = require('../../../page-objects/h5/AssessmentPage');
const { ReportPage } = require('../../../page-objects/h5/ReportPage');
const { setupH5Device } = require('../../../utils/device-setup');

const H5_BASE_URL = 'http://localhost:3001';
const TEST_EMAIL = 'test-teen@example.com';

test.describe('Teen Assessment Flow', () => {
  let assessmentPage;
  let reportPage;

  test.beforeEach(async ({ page }) => {
    assessmentPage = new AssessmentPage(page);
    reportPage = new ReportPage(page);
    await setupH5Device(page);
  });

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`
      });
    }
  });

  test('Navigate to teen assessment loads 10 questions', async ({ page }) => {
    await assessmentPage.goto('teen');
    await page.waitForSelector('.question h2', { timeout: 10000 });
    
    await expect(page.locator('.assessment-page.teen')).toBeVisible();
    
    const progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/1\/10/);
    
    await page.screenshot({
      path: '.sisyphus/evidence/teen_assessment_initial_load.png'
    });
  });

  test('Complete answering all 10 teen questions', async ({ page }) => {
    await assessmentPage.goto('teen');
    await page.waitForSelector('.question h2', { timeout: 10000 });

    for (let i = 0; i < 10; i++) {
      const progressText = await assessmentPage.getProgress();
      expect(progressText).toContain(`${i + 1}/10`);

      const optionLabel = ['A', 'B', 'C'][i % 3];
      const optionSelector = `.option:has(.option-label:has-text("${optionLabel}"))`;
      
      await page.click(optionSelector);
      await page.waitForTimeout(600);

      if (i < 9) {
        await page.waitForTimeout(600);
      }
    }

    const submitButton = page.locator('.btn-next');
    await expect(submitButton).toHaveText('完成测评');
    await expect(submitButton).toBeEnabled();

    await page.screenshot({
      path: '.sisyphus/evidence/teen_assessment_before_submit.png'
    });
  });

  test('Submit assessment and navigate to report page', async ({ page }) => {
    await assessmentPage.goto('teen');
    await page.waitForSelector('.question h2', { timeout: 10000 });

    for (let i = 0; i < 10; i++) {
      const optionLabel = ['A', 'B', 'C'][i % 3];
      const optionSelector = `.option:has(.option-label:has-text("${optionLabel}"))`;
      
      await page.click(optionSelector);
      await page.waitForTimeout(600);

      if (i < 9) {
        await page.waitForTimeout(600);
      }
    }

    await page.click('.btn-next');

    await page.waitForSelector('.loading', { state: 'visible', timeout: 5000 });
    await expect(page.locator('.loading p')).toHaveText('正在生成测评报告...');

    await page.waitForURL('**/report/**', { timeout: 30000 });

    await page.waitForSelector('.report-container', { timeout: 10000 });
    await expect(page.locator('.report-container')).toBeVisible();

    const currentUrl = page.url();
    expect(currentUrl).toContain('/report/');

    await page.screenshot({
      path: '.sisyphus/evidence/teen_report_page_loaded.png'
    });
  });

  test('Full teen assessment flow from start to report', async ({ page }) => {
    await assessmentPage.goto('teen');
    await page.waitForSelector('.question h2', { timeout: 10000 });
    
    await expect(page.locator('.assessment-page.teen')).toBeVisible();
    await expect(page.locator('.progress-fill')).toBeVisible();

    const answers = ['A', 'B', 'A', 'C', 'B', 'A', 'B', 'C', 'A', 'B'];
    
    for (let i = 0; i < 10; i++) {
      const progressText = await assessmentPage.getProgress();
      expect(progressText).toContain(`${i + 1}/10`);

      const optionSelector = `.option:has(.option-label:has-text("${answers[i]}"))`;
      await page.click(optionSelector);
      await page.waitForTimeout(600);
    }

    await expect(page.locator('.btn-next')).toHaveText('完成测评');
    await page.click('.btn-next');

    await page.waitForURL('**/report/**', { timeout: 30000 });
    await page.waitForSelector('.report-container', { timeout: 10000 });

    const currentUrl = page.url();
    expect(currentUrl).toContain('/report/');
    await expect(page.locator('.report-container')).toBeVisible();

    await page.screenshot({
      path: '.sisyphus/evidence/teen_full_flow_report.png',
      fullPage: true
    });

    const reportContent = await page.locator('.report-container').textContent();
    expect(reportContent.length).toBeGreaterThan(50);
  });
});
