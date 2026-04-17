const { test, expect } = require('@playwright/test');
const { HomePage } = require('../../../page-objects/h5/HomePage');
const { AssessmentPage } = require('../../../page-objects/h5/AssessmentPage');
const { ReportPage } = require('../../../page-objects/h5/ReportPage');
const { AuthCodesPage } = require('../../../page-objects/admin/AuthCodesPage');
const { adminLogin } = require('../../../utils/admin-login');
const { setupH5Device, clearH5Device } = require('../../../utils/device-setup');
const { generateTestAuthCode } = require('../../../fixtures/test-data');

const H5_BASE_URL = 'http://localhost:3001';
const ADMIN_BASE_URL = 'http://localhost:3002';

/**
 * Helper function to complete an assessment and get the assessment ID
 */
async function completeAssessment(page, version = 'child') {
  const homePage = new HomePage(page);
  const assessmentPage = new AssessmentPage(page);

  // Navigate to home and select version
  await homePage.goto();
  await homePage.selectVersion(version);

  // Answer all questions (child version has 15 questions, teen has 10, parent has 11)
  const questionCount = version === 'child' ? 15 : version === 'teen' ? 10 : 11;

  for (let i = 0; i < questionCount; i++) {
    // Click the first option for each question
    await page.click('.option:first-child');
    // Wait for auto-advance (300ms delay in the app)
    await page.waitForTimeout(600);
  }

  // Submit and wait for report page
  await assessmentPage.submit();

  // Extract assessment ID from URL
  const url = page.url();
  const match = url.match(/\/report\/(\d+)/);
  return match ? match[1] : null;
}

/**
 * Helper function to generate a C-code via admin panel
 */
async function generateCCode(adminPage) {
  const authCodesPage = new AuthCodesPage(adminPage);
  await authCodesPage.goto();

  // Generate a C code
  await authCodesPage.generateAuthCodes(1, 'C');
  await adminPage.waitForTimeout(1000);
  const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
  return await codeCell.textContent();
}

test.describe('C码组合报告测试', () => {
  let childAssessmentId;
  let parentAssessmentId;
  let cCode;

  test.beforeEach(async ({ page, browser }) => {
    // Setup H5 device
    await setupH5Device(page);

    // Generate a C-code using admin panel first
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    cCode = await generateCCode(adminPage);
    await adminContext.close();

    // Complete child assessment
    childAssessmentId = await completeAssessment(page, 'child');
    expect(childAssessmentId).toBeTruthy();
  });

  test.afterEach(async ({ page }, testInfo) => {
    // Capture screenshot on failure
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`,
        fullPage: true
      });
    }
    // Cleanup
    await clearH5Device(page);
  });

  test('Complete child + parent with same C-code and view combo report', async ({ page }) => {
    const reportPage = new ReportPage(page);
    const homePage = new HomePage(page);

    // 1. Login admin and generate C-code (already done in beforeEach)
    // 2. Unlock child assessment with C-code
    await reportPage.goto(childAssessmentId);

    // Expand auth section if collapsed
    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    // Enter C-code and unlock
    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');
    await page.waitForTimeout(3000);

    // Verify child report is unlocked
    const childUnlockedBlurOverlays = await page.locator('.blur-overlay').all();
    expect(childUnlockedBlurOverlays.length).toBe(0);

    // 3. Complete parent assessment with same C-code
    // Navigate to home and select parent version
    await homePage.goto();
    await homePage.selectVersion('parent');
    await page.waitForSelector('.question h2', { timeout: 10000 });

    // Parent assessment has 11 multiple-choice questions
    for (let i = 0; i < 11; i++) {
      await page.waitForSelector('.question h2');
      await page.click('.option:first-child');
      await page.waitForTimeout(600);
    }

    // Submit
    const assessmentPage = new AssessmentPage(page);
    await assessmentPage.submit();

    // Extract parent assessment ID
    const url = page.url();
    const match = url.match(/\/report\/(\d+)/);
    parentAssessmentId = match ? match[1] : null;
    expect(parentAssessmentId).toBeTruthy();

    // Navigate to parent report
    await reportPage.goto(parentAssessmentId);

    // Expand auth section if collapsed
    const parentAuthCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (parentAuthCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    // Enter same C-code and unlock
    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');
    await page.waitForTimeout(3000);

    // Verify parent report is unlocked
    const parentUnlockedBlurOverlays = await page.locator('.blur-overlay').all();
    expect(parentUnlockedBlurOverlays.length).toBe(0);

    await reportPage.goto(parentAssessmentId);
    await page.waitForTimeout(1000);

    // 4. Verify combo report button appears
    const comboReportButton = await page.locator('button:has-text("查看亲子组合报告")').isVisible().catch(() => false);
    expect(comboReportButton).toBe(true);

    // Take screenshot of combo report button
    await page.screenshot({
      path: '.sisyphus/evidence/c_code_combo_button_visible.png',
      fullPage: true
    });

    // 5. Click combo report and verify match score/content
    await page.click('button:has-text("查看亲子组合报告")');
    await page.waitForTimeout(2000);

    // Verify combo report content is visible
    await expect(page.locator('.combo-report-content')).toBeVisible();

    const matchAnalysis = await page.locator('.combo-analysis, .analysis-text').first().isVisible().catch(() => false);
    expect(matchAnalysis).toBe(true);

    // Take screenshot of combo report
    await page.screenshot({
      path: '.sisyphus/evidence/c_code_combo_report.png',
      fullPage: true
    });
  });
});

test.describe('C码青少年家长组合报告测试', () => {
  let teenAssessmentId;
  let parentAssessmentId;
  let cCode;

  test.beforeEach(async ({ page, browser }) => {
    // Setup H5 device
    await setupH5Device(page);

    // Generate a C-code using admin panel
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    cCode = await generateCCode(adminPage);
    await adminContext.close();

    // Complete teen assessment
    teenAssessmentId = await completeAssessment(page, 'teen');
    expect(teenAssessmentId).toBeTruthy();
  });

  test.afterEach(async ({ page }, testInfo) => {
    // Capture screenshot on failure
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`,
        fullPage: true
      });
    }
    // Cleanup
    await clearH5Device(page);
  });

  test('C码青少年家长组合报告', async ({ page }) => {
    const reportPage = new ReportPage(page);
    const homePage = new HomePage(page);

    // 1. Unlock teen assessment with C-code
    await reportPage.goto(teenAssessmentId);

    // Expand auth section if collapsed
    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    // Enter C-code and unlock teen report
    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');
    await page.waitForTimeout(3000);

    // Verify teen report is unlocked
    const teenUnlockedBlurOverlays = await page.locator('.blur-overlay').all();
    expect(teenUnlockedBlurOverlays.length).toBe(0);

    // 2. Complete parent assessment with same C-code
    await homePage.goto();
    await homePage.selectVersion('parent');
    await page.waitForSelector('.question h2', { timeout: 10000 });

    // Parent assessment has 11 questions
    for (let i = 0; i < 11; i++) {
      await page.waitForSelector('.question h2');
      await page.click('.option:first-child');
      await page.waitForTimeout(600);
    }

    // Submit parent assessment
    const assessmentPage = new AssessmentPage(page);
    await assessmentPage.submit();

    // Extract parent assessment ID from URL
    const parentUrl = page.url();
    const parentMatch = parentUrl.match(/\/report\/(\d+)/);
    parentAssessmentId = parentMatch ? parentMatch[1] : null;
    expect(parentAssessmentId).toBeTruthy();

    // 3. Navigate to parent report and unlock with same C-code
    await reportPage.goto(parentAssessmentId);

    // Expand auth section if collapsed
    const parentAuthCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (parentAuthCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    // Enter same C-code and unlock parent report
    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');
    await page.waitForTimeout(3000);

    // Verify parent report is unlocked
    const parentUnlockedBlurOverlays = await page.locator('.blur-overlay').all();
    expect(parentUnlockedBlurOverlays.length).toBe(0);

    // 4. Go back to teen report to verify combo section
    await reportPage.goto(teenAssessmentId);
    await page.waitForTimeout(1000);

    // Verify combo section is visible
    await expect(page.locator('.combo-section')).toBeVisible();

    // 5. Click combo report button and verify modal opens
    await page.click('button:has-text("查看亲子组合报告")');
    await page.waitForTimeout(2000);

    // Verify combo report modal content is visible
    await expect(page.locator('.combo-report-content')).toBeVisible();

    // Verify combo analysis content
    const matchAnalysis = await page.locator('.combo-analysis, .analysis-text').first().isVisible().catch(() => false);
    expect(matchAnalysis).toBe(true);

    // Take screenshot of teen+parent combo report
    await page.screenshot({
      path: '.sisyphus/evidence/c_code_teen_parent_combo_report.png',
      fullPage: true
    });
  });

  test('组合按钮在双报告可见', async ({ page }) => {
    const reportPage = new ReportPage(page);
    const homePage = new HomePage(page);

    // 1. Unlock teen assessment with C-code
    await reportPage.goto(teenAssessmentId);

    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');
    await page.waitForTimeout(3000);

    // 2. Complete parent assessment with same C-code
    await homePage.goto();
    await homePage.selectVersion('parent');
    await page.waitForSelector('.question h2', { timeout: 10000 });

    for (let i = 0; i < 11; i++) {
      await page.waitForSelector('.question h2');
      await page.click('.option:first-child');
      await page.waitForTimeout(600);
    }

    const assessmentPage = new AssessmentPage(page);
    await assessmentPage.submit();

    const parentUrl = page.url();
    const parentMatch = parentUrl.match(/\/report\/(\d+)/);
    parentAssessmentId = parentMatch ? parentMatch[1] : null;
    expect(parentAssessmentId).toBeTruthy();

    // Unlock parent report with same C-code
    await reportPage.goto(parentAssessmentId);

    const parentAuthCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (parentAuthCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');
    await page.waitForTimeout(3000);

    // 3. View teen report — verify combo section is visible
    await reportPage.goto(teenAssessmentId);
    await page.waitForTimeout(1000);

    const teenComboSection = await page.locator('.combo-section').isVisible().catch(() => false);
    expect(teenComboSection).toBe(true);

    // Verify button text on teen report
    const teenButtonText = await page.locator('button:has-text("查看亲子组合报告")').textContent();
    expect(teenButtonText).toContain('查看亲子组合报告');

    // 4. View parent report — verify combo section is visible
    await reportPage.goto(parentAssessmentId);
    await page.waitForTimeout(1000);

    const parentComboSection = await page.locator('.combo-section').isVisible().catch(() => false);
    expect(parentComboSection).toBe(true);

    // Verify button text on parent report
    const parentButtonText = await page.locator('button:has-text("查看亲子组合报告")').textContent();
    expect(parentButtonText).toContain('查看亲子组合报告');

    // Take screenshot showing combo button on both reports
    await page.screenshot({
      path: '.sisyphus/evidence/c_code_combo_button_both_reports.png',
      fullPage: true
    });
  });
});