const { test, expect } = require('@playwright/test');
const { AssessmentPage } = require('../pages/h5/AssessmentPage');
const { ReportPage } = require('../pages/h5/ReportPage');
const { setupH5Device } = require('../helpers/h5-device');

const H5_BASE_URL = 'http://localhost:3001';

test.describe('Child Assessment Flow', () => {
  test.use({
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });

  test.beforeEach(async ({ page }) => {
    // Setup device and clear any previous state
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
      
      // Verify page loaded with assessment container
      await expect(page.locator('.assessment-page.child')).toBeVisible();
      
      // Take screenshot of initial state
      await page.screenshot({
        path: '.sisyphus/evidence/child_assessment_initial.png'
      });
    });

    // Step 2: Verify 15 questions are loaded
    await test.step('Verify 15 questions are loaded', async () => {
      // Wait for questions to be fetched
      await page.waitForTimeout(1000);
      
      // Check initial progress shows 1/15
      const progressText = await assessmentPage.getProgress();
      expect(progressText).toMatch(/1\/15/);
      
      // Verify question content is visible
      const questionText = await assessmentPage.getQuestionText();
      expect(questionText).toBeTruthy();
      expect(questionText.length).toBeGreaterThan(0);
    });

    // Step 3: Answer all 15 questions with progress verification
    await test.step('Answer all 15 questions', async () => {
      for (let i = 0; i < 15; i++) {
        // Get current question number
        const progressText = await assessmentPage.getProgress();
        const currentQuestion = i + 1;
        expect(progressText).toMatch(new RegExp(`${currentQuestion}/15`));
        
        // Click the first option (A) for each question
        // Options are labeled A, B, C typically
        await page.click('.option:first-child');
        
        // Wait for auto-advance (300ms delay in the app)
        await page.waitForTimeout(500);
        
        // Verify progress bar has updated
        const progressFill = await page.locator('.progress-fill').evaluate(el => el.style.width);
        const expectedWidth = ((currentQuestion) / 15) * 100;
        expect(parseFloat(progressFill)).toBeCloseTo(expectedWidth, 0);
      }
    });

    // Step 4: Verify we're on the last question and submit button is visible
    await test.step('Verify last question and submit', async () => {
      // Should be on question 15/15
      const progressText = await assessmentPage.getProgress();
      expect(progressText).toMatch(/15\/15/);
      
      // Answer the last question
      await page.click('.option:first-child');
      await page.waitForTimeout(500);
      
      // Click the "完成测评" (Complete Assessment) button
      await page.click('button:has-text("完成测评")');
    });

    // Step 5: Verify loading state appears
    await test.step('Verify loading state', async () => {
      // Loading overlay should appear
      await expect(page.locator('.loading')).toBeVisible();
      await expect(page.locator('.loading p')).toHaveText('正在生成测评报告...');
      
      // Take screenshot of loading state
      await page.screenshot({
        path: '.sisyphus/evidence/child_assessment_loading.png'
      });
    });

    // Step 6: Verify redirect to report page
    await test.step('Verify redirect to report page', async () => {
      // Wait for navigation to report page
      await page.waitForURL('**/report/**', { timeout: 10000 });
      
      // Verify URL contains /report/
      expect(page.url()).toContain('/report/');
      
      // Wait for report container to be visible
      await expect(page.locator('.report-container')).toBeVisible({ timeout: 5000 });
    });

    // Step 7: Verify report page shows basic results with locked content
    await test.step('Verify report page content', async () => {
      const reportPage = new ReportPage(page);
      
      // Wait for report to load
      await page.waitForTimeout(1500);
      
      // Verify basic results are shown (score, type name, portrait)
      await expect(page.locator('.score-circle')).toBeVisible();
      await expect(page.locator('.type-badge')).toBeVisible();
      await expect(page.locator('.portrait-section')).toBeVisible();
      
      // Get type name - should exist
      const typeName = await reportPage.getTypeName();
      expect(typeName).toBeTruthy();
      
      // Take screenshot of report page
      await page.screenshot({
        path: '.sisyphus/evidence/child_report_basic.png'
      });
    });

    // Step 8: Verify locked content indicators
    await test.step('Verify locked content sections', async () => {
      // Check for blur overlays on locked sections
      const blurOverlays = await page.locator('.blur-overlay').count();
      expect(blurOverlays).toBeGreaterThan(0);
      
      // Verify locked content text
      const lockedTexts = await page.locator('.blur-text').allTextContents();
      expect(lockedTexts.some(text => text.includes('解锁'))).toBe(true);
      
      // Verify auth section is present
      await expect(page.locator('.auth-section')).toBeVisible();
      
      // Take screenshot showing locked content
      await page.screenshot({
        path: '.sisyphus/evidence/child_report_locked.png',
        fullPage: true
      });
    });
  });

  test('should allow going back to modify answers', async ({ page }) => {
    const assessmentPage = new AssessmentPage(page);
    
    await assessmentPage.goto('child');
    await page.waitForTimeout(1000);
    
    // Answer first 3 questions
    for (let i = 0; i < 3; i++) {
      await page.click('.option:first-child');
      await page.waitForTimeout(500);
    }
    
    // Verify we're on question 4
    let progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/4\/15/);
    
    // Click "上一题" (Previous) button
    await page.click('button:has-text("上一题")');
    await page.waitForTimeout(300);
    
    // Verify we're back on question 3
    progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/3\/15/);
    
    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/child_assessment_go_back.png'
    });
    
    // Select a different option for question 3
    await page.click('.option:nth-child(2)');
    await page.waitForTimeout(500);
    
    // Verify we moved forward again
    progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/4\/15/);
  });

  test('should show progress bar updates correctly', async ({ page }) => {
    const assessmentPage = new AssessmentPage(page);
    
    await assessmentPage.goto('child');
    await page.waitForTimeout(1000);
    
    // Check initial progress bar (should be ~6.67% for 1/15)
    let progressFill = await page.locator('.progress-fill').evaluate(el => el.style.width);
    expect(parseFloat(progressFill)).toBeGreaterThan(0);
    expect(parseFloat(progressFill)).toBeLessThan(10);
    
    // Answer first question
    await page.click('.option:first-child');
    await page.waitForTimeout(500);
    
    // Check progress bar after first question (should be ~13.33% for 2/15)
    progressFill = await page.locator('.progress-fill').evaluate(el => el.style.width);
    expect(parseFloat(progressFill)).toBeGreaterThan(10);
    expect(parseFloat(progressFill)).toBeLessThan(20);
    
    // Take screenshot showing progress
    await page.screenshot({
      path: '.sisyphus/evidence/child_assessment_progress.png'
    });
    
    // Verify progress text format
    const progressText = await assessmentPage.getProgress();
    expect(progressText).toMatch(/^\d+\/15$/);
  });
});
