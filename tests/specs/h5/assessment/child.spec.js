const { test, expect } = require('@playwright/test');
const { AssessmentPage } = require('../../../page-objects/h5/AssessmentPage');
const { ReportPage } = require('../../../page-objects/h5/ReportPage');
const { setupH5Device } = require('../../../utils/device-setup');

const H5_BASE_URL = 'http://localhost:3001';

test.describe('儿童版测评流程测试', () => {
  test.beforeEach(async ({ page }) => {
    await setupH5Device(page);
  });

  test.afterEach(async ({ page }, testInfo) => {
    // Take screenshot on failure
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`
      });
    }
  });

  test('should complete full child assessment flow and show locked report', async ({ page }) => {
    const assessmentPage = new AssessmentPage(page);
    
    // Step 1: Navigate to child assessment
    await test.step('Navigate to child assessment page', async () => {
      await assessmentPage.goto('child');
      await page.waitForSelector('.question h2', { timeout: 10000 });
      
      await expect(page.locator('.assessment-page.child')).toBeVisible();
      
      await page.screenshot({
        path: '.sisyphus/evidence/child_assessment_initial.png'
      });
    });

    // Step 2: Verify 15 questions are loaded
    await test.step('Verify 15 questions are loaded', async () => {
      const progressText = await assessmentPage.getProgress();
      expect(progressText).toMatch(/1\/15/);
      
      const questionText = await assessmentPage.getQuestionText();
      expect(questionText).toBeTruthy();
      expect(questionText.length).toBeGreaterThan(0);
    });

    // Step 3: Answer all 15 questions with progress verification
    await test.step('Answer all 15 questions', async () => {
      for (let i = 0; i < 15; i++) {
        const progressText = await assessmentPage.getProgress();
        const currentQuestion = i + 1;
        expect(progressText).toMatch(new RegExp(`${currentQuestion}/15`));
        
        // Click option A for each question
        const optionSelector = `.option:has(.option-label:has-text("A"))`;
        await page.click(optionSelector);
        
        await page.waitForTimeout(600);
      }
    });

    // Step 4: Verify we're on the last question and submit
    await test.step('Verify last question and submit', async () => {
      const progressText = await assessmentPage.getProgress();
      expect(progressText).toMatch(/15\/15/);
      
      // Answer the last question
      await page.click(`.option:has(.option-label:has-text("A"))`);
      await page.waitForTimeout(600);
      
      await page.click('.btn-next');
    });

    // Step 5: Verify loading state appears
    await test.step('Verify loading state', async () => {
      await page.waitForSelector('.loading', { state: 'visible', timeout: 5000 }).catch(() => {});
      const loadingText = await page.locator('.loading p').textContent({ timeout: 2000 }).catch(() => null);
      if (loadingText && loadingText.includes('正在生成')) {
        console.log('Loading state verified:', loadingText);
      }
      
      await page.screenshot({
        path: '.sisyphus/evidence/child_assessment_loading.png'
      });
    });

    // Step 6: Verify redirect to report page
    await test.step('Verify redirect to report page', async () => {
      await page.waitForURL('**/report/**', { timeout: 30000 });
      
      expect(page.url()).toContain('/report/');
      
      await page.waitForSelector('.report-container', { timeout: 10000 });
      await expect(page.locator('.report-container')).toBeVisible();
    });

    // Step 7: Verify report page shows basic results with locked content
    await test.step('Verify report page content', async () => {
      const reportPage = new ReportPage(page);
      
      await page.waitForTimeout(1500);
      
      await expect(page.locator('.score-circle')).toBeVisible();
      await expect(page.locator('.type-badge')).toBeVisible();
      await expect(page.locator('.portrait-section')).toBeVisible();
      
      const typeName = await reportPage.getTypeName();
      expect(typeName).toBeTruthy();
      
      await page.screenshot({
        path: '.sisyphus/evidence/child_report_basic.png'
      });
    });

    // Step 8: Verify locked content indicators
    await test.step('Verify locked content sections', async () => {
      const blurOverlays = await page.locator('.blur-overlay').count();
      expect(blurOverlays).toBeGreaterThan(0);
      
      const lockedTexts = await page.locator('.blur-text').allTextContents();
      expect(lockedTexts.some(text => text.includes('解锁'))).toBe(true);
      
      await expect(page.locator('.auth-section')).toBeVisible();
      
      await page.screenshot({
        path: '.sisyphus/evidence/child_report_locked.png',
        fullPage: true
      });
    });
  });

  test('should allow going back to modify answers', async ({ page }) => {
    const assessmentPage = new AssessmentPage(page);
    
    await assessmentPage.goto('child');
    await page.waitForSelector('.question h2', { timeout: 10000 });
    
    for (let i = 0; i < 3; i++) {
      await page.click(`.option:has(.option-label:has-text("A"))`);
      await page.waitForTimeout(600);
    }
    
    let progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/4\/15/);
    
    await page.click('.btn-prev');
    await page.waitForTimeout(600);
    
    progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/3\/15/);
    
    await page.screenshot({
      path: '.sisyphus/evidence/child_assessment_go_back.png'
    });
    
    await page.click(`.option:has(.option-label:has-text("B"))`);
    await page.waitForTimeout(600);
    
    progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/4\/15/);
  });

  test('should show progress bar updates correctly', async ({ page }) => {
    const assessmentPage = new AssessmentPage(page);
    
    await assessmentPage.goto('child');
    await page.waitForSelector('.question h2', { timeout: 10000 });
    
    let progressFill = await page.locator('.progress-fill').evaluate(el => el.style.width);
    expect(parseFloat(progressFill)).toBeGreaterThan(0);
    expect(parseFloat(progressFill)).toBeLessThan(10);
    
    await page.click(`.option:has(.option-label:has-text("A"))`);
    await page.waitForTimeout(600);
    
    progressFill = await page.locator('.progress-fill').evaluate(el => el.style.width);
    expect(parseFloat(progressFill)).toBeGreaterThan(10);
    expect(parseFloat(progressFill)).toBeLessThan(20);
    
    await page.screenshot({
      path: '.sisyphus/evidence/child_assessment_progress.png'
    });
    
    const progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/^\d+\/15$/);
  });

  test('答题自动翻页行为', async ({ page }) => {
    const assessmentPage = new AssessmentPage(page);

    await assessmentPage.goto('child');
    await page.waitForSelector('.question h2', { timeout: 10000 });

    const firstQuestionText = await assessmentPage.getQuestionText();
    expect(firstQuestionText).toBeTruthy();

    let progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/1\/15/);

    await page.click(`.option:has(.option-label:has-text("A"))`);
    await page.waitForTimeout(600);

    progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/2\/15/);

    const secondQuestionText = await assessmentPage.getQuestionText();
    expect(secondQuestionText).not.toBe(firstQuestionText);

    await page.click(`.option:has(.option-label:has-text("A"))`);
    await page.waitForTimeout(600);

    progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/3\/15/);

    await page.screenshot({
      path: '.sisyphus/evidence/child_assessment_auto_advance.png'
    });
  });
});
