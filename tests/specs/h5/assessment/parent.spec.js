const { test, expect } = require('@playwright/test');
const { AssessmentPage } = require('../../../page-objects/h5/AssessmentPage');
const { ReportPage } = require('../../../page-objects/h5/ReportPage');
const { setupH5Device } = require('../../../utils/device-setup');

const H5_BASE_URL = 'http://localhost:3001';

const TEST_ANSWERS = {
  'Q1': { type: 'text', value: 'test-parent@example.com' },
  'Q2': { type: 'text', value: '张家长' },
  'Q3': { type: 'text', value: '13800138000' },
  'Q4': { type: 'option', value: 'A' },
  'Q5': { type: 'option', value: 'B' },
  'Q6': { type: 'option', value: 'C' },
  'Q7': { type: 'option', value: 'A' },
  'Q8': { type: 'option', value: 'B' },
  'Q9': { type: 'option', value: 'C' },
  'Q10': { type: 'option', value: 'A' },
  'Q11': { type: 'option', value: 'B' },
};

test.describe('Parent Assessment Flow', () => {
  let assessmentPage;
  let reportPage;

  test.beforeEach(async ({ page }) => {
    await setupH5Device(page);
    assessmentPage = new AssessmentPage(page);
    reportPage = new ReportPage(page);
  });

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`
      });
    }
  });

  test('Navigate to parent assessment and load 11 questions', async ({ page }) => {
    await assessmentPage.goto('parent');
    
    await expect(page.locator('.assessment-page')).toBeVisible();
    await expect(page.locator('.assessment-page.parent')).toBeVisible();
    
    const progressText = await assessmentPage.getProgress();
    expect(progressText).toContain('1/11');
    
    await page.screenshot({
      path: '.sisyphus/evidence/parent_assessment_q1.png'
    });
  });

  test('Complete all 11 questions and submit', async ({ page }) => {
    await assessmentPage.goto('parent');
    
    await page.waitForSelector('.question h2');
    const q1Text = await page.locator('.question h2').textContent();
    expect(q1Text).toBeTruthy();
    
    const emailInput = page.locator('input[type="email"], input[type="text"]').first();
    if (await emailInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await emailInput.fill(TEST_ANSWERS['Q1'].value);
      await page.click('button:has-text("下一题")');
    } else {
      await page.click('.option:has(.option-label:has-text("A"))');
    }
    
    await page.waitForTimeout(600);
    
    const nameInput = page.locator('input[type="text"]').first();
    if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nameInput.fill(TEST_ANSWERS['Q2'].value);
      await page.click('button:has-text("下一题")');
    } else {
      await page.click('.option:has(.option-label:has-text("A"))');
    }
    
    await page.waitForTimeout(600);
    
    const phoneInput = page.locator('input[type="tel"], input[type="text"]').first();
    if (await phoneInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await phoneInput.fill(TEST_ANSWERS['Q3'].value);
      await page.click('button:has-text("下一题")');
    } else {
      await page.click('.option:has(.option-label:has-text("A"))');
    }
    
    await page.waitForTimeout(600);
    
    for (let i = 4; i <= 11; i++) {
      const questionNo = `Q${i}`;
      const answer = TEST_ANSWERS[questionNo];
      
      await page.waitForSelector('.question h2');
      
      const optionSelector = `.option:has(.option-label:has-text("${answer.value}"))`;
      await page.click(optionSelector);
      
      if (i === 11) {
        await page.waitForTimeout(600);
        const submitButton = page.locator('button:has-text("完成测评")');
        await expect(submitButton).toBeVisible({ timeout: 5000 });
        await submitButton.click();
      } else {
        await page.waitForTimeout(600);
      }
    }
    
    await page.waitForURL('**/report/**', { timeout: 30000 });
    
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: '.sisyphus/evidence/parent_report_submitted.png'
    });
    
    const currentUrl = page.url();
    expect(currentUrl).toContain('/report/');
  });

  test('Parent report page displays correctly after submission', async ({ page }) => {
    await assessmentPage.goto('parent');
    
    for (let i = 1; i <= 11; i++) {
      await page.waitForSelector('.question h2', { timeout: 10000 });
      
      const textInput = page.locator('input[type="text"], input[type="email"], input[type="tel"]').first();
      const hasTextInput = await textInput.isVisible({ timeout: 1000 }).catch(() => false);
      
      if (hasTextInput) {
        if (i === 1) await textInput.fill('test-parent@example.com');
        else if (i === 2) await textInput.fill('张家长');
        else if (i === 3) await textInput.fill('13800138000');
        else await textInput.fill('测试答案');
        
        if (i === 11) {
          await page.click('button:has-text("完成测评")');
        } else {
          await page.click('button:has-text("下一题")');
        }
      } else {
        await page.click('.option:has(.option-label:has-text("B"))');
        
        if (i === 11) {
          await page.waitForTimeout(600);
          const submitButton = page.locator('button:has-text("完成测评")');
          if (await submitButton.isVisible({ timeout: 2000 }).catch(() => false)) {
            await submitButton.click();
          }
        }
      }
      
      await page.waitForTimeout(600);
    }
    
    await page.waitForURL('**/report/**', { timeout: 30000 });
    await page.waitForSelector('.report-page', { timeout: 10000 });
    
    await expect(page.locator('.report-container')).toBeVisible();
    await expect(page.locator('.report-header')).toBeVisible();
    await expect(page.locator('.report-title')).toBeVisible();
    await expect(page.locator('.type-badge')).toBeVisible();
    
    const reportPage = page.locator('.report-page');
    await expect(reportPage).toHaveClass(/professional/);
    
    await expect(page.locator('.report-summary')).toBeVisible();
    await expect(page.locator('.report-section.traits')).toBeVisible();
    await expect(page.locator('.report-section.advantages')).toBeVisible();
    await expect(page.locator('.report-section.weaknesses')).toBeVisible();
    
    await page.screenshot({
      path: '.sisyphus/evidence/parent_report_full.png'
    });
    
    const currentUrl = page.url();
    expect(currentUrl).toContain('/report/');
  });

  test('Assessment progress updates correctly while answering', async ({ page }) => {
    await assessmentPage.goto('parent');
    
    let progressText = await assessmentPage.getProgress();
    expect(progressText).toContain('1/11');
    
    const textInput = page.locator('input[type="text"], input[type="email"]').first();
    if (await textInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await textInput.fill('test@example.com');
      await page.click('button:has-text("下一题")');
    } else {
      await page.click('.option:has(.option-label:has-text("A"))');
    }
    
    await page.waitForTimeout(600);
    
    progressText = await assessmentPage.getProgress();
    expect(progressText).toContain('2/11');
    
    await page.screenshot({
      path: '.sisyphus/evidence/parent_assessment_progress.png'
    });
  });

  test('Submit button appears on last question', async ({ page }) => {
    await assessmentPage.goto('parent');
    
    for (let i = 1; i <= 10; i++) {
      await page.waitForSelector('.question h2', { timeout: 10000 });
      
      const textInput = page.locator('input[type="text"], input[type="email"], input[type="tel"]').first();
      const hasTextInput = await textInput.isVisible({ timeout: 1000 }).catch(() => false);
      
      if (hasTextInput) {
        await textInput.fill(i === 1 ? 'test@example.com' : '测试');
        await page.click('button:has-text("下一题")');
      } else {
        await page.click('.option:has(.option-label:has-text("A"))');
      }
      
      await page.waitForTimeout(600);
    }
    
    await page.waitForSelector('.question h2', { timeout: 10000 });
    
    await page.click('.option:has(.option-label:has-text("A"))');
    await page.waitForTimeout(600);
    
    const submitButton = page.locator('button:has-text("完成测评")');
    await expect(submitButton).toBeVisible({ timeout: 5000 });
    
    await page.screenshot({
      path: '.sisyphus/evidence/parent_assessment_submit_button.png'
    });
    
    await submitButton.click();
    
    await page.waitForURL('**/report/**', { timeout: 30000 });
  });
});
