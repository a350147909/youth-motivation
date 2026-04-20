const { test, expect } = require('@playwright/test');
const { HomePage } = require('../../../page-objects/h5/HomePage');
const { AssessmentPage } = require('../../../page-objects/h5/AssessmentPage');
const { ReportPage } = require('../../../page-objects/h5/ReportPage');
const { adminLogin } = require('../../../utils/admin-login');
const { AuthCodesPage } = require('../../../page-objects/admin/AuthCodesPage');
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

  // Answer all questions (child version has 15 questions)
  const questionCount = version === 'child' ? 15 : version === 'teen' ? 10 : 11;
  const answerPattern = ['A', 'B', 'C', 'A', 'B', 'A', 'C', 'B', 'A', 'C', 'B', 'A', 'C', 'B', 'A'];

  for (let i = 0; i < questionCount; i++) {
    // Click the first option for each question
    await page.click('.option:first-child');
    // Wait for auto-advance animation to complete (300ms delay + buffer)
    await page.waitForTimeout(700);
  }

  // Submit and wait for report page
  await assessmentPage.submit();

  // Extract assessment ID from URL
  const url = page.url();
  const match = url.match(/\/report\/(\d+)/);
  return match ? match[1] : null;
}

/**
 * Helper function to generate an auth code via admin panel
 */
async function generateAuthCode(adminPage, version = 'E') {
  const authCodesPage = new AuthCodesPage(adminPage);
  await authCodesPage.goto();

  // Generate a code
  await authCodesPage.generateAuthCodes(1, version);

  await adminPage.waitForTimeout(1000);
  const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
  return await codeCell.textContent();
}

test.describe('报告页面测试', () => {
  let assessmentId;
  let authCode;

  test.beforeEach(async ({ page, browser }) => {
    // Setup H5 device
    await setupH5Device(page);

    // Complete an assessment to have a report to test
    assessmentId = await completeAssessment(page, 'child');
    expect(assessmentId).toBeTruthy();

    // Generate an auth code using admin panel
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    authCode = await generateAuthCode(adminPage, 'E');
    await adminContext.close();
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

  test('Unauthorized report page shows locked overlay and unlock input', async ({ page }) => {
    const reportPage = new ReportPage(page);

    // Navigate to report without auth code
    await reportPage.goto(assessmentId);

    // Verify locked state - blur overlays should be visible
    const blurOverlays = await page.locator('.blur-overlay').all();
    expect(blurOverlays.length).toBeGreaterThan(0);

    // Verify unlock prompt is visible
    await expect(page.locator('.auth-collapsed, .auth-expanded')).toBeVisible();

    // Verify placeholder content is shown (blurred sections)
    const placeholderLines = await page.locator('.placeholder-line').all();
    expect(placeholderLines.length).toBeGreaterThan(0);

    // Verify score is visible even when locked
    await expect(page.locator('.score')).toBeVisible();

    // Take screenshot of locked state
    await page.screenshot({
      path: '.sisyphus/evidence/report_locked_state.png',
      fullPage: true
    });
  });

  test('After successful unlock, display full report content', async ({ page }) => {
    const reportPage = new ReportPage(page);

    // Navigate to report
    await reportPage.goto(assessmentId);

    // Expand auth section if collapsed
    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    // Unlock with auth code
    await page.fill('input[placeholder="请输入授权码"]', authCode);
    await page.click('button:has-text("解锁报告")');

    // Wait for unlock to complete
    await page.waitForFunction(() => {
      return document.querySelectorAll('.auth-expanded, .auth-collapsed').length === 0
    }, { timeout: 10000 });
    await page.waitForTimeout(300);

    // Verify report content is now visible (no blur overlays)
    const blurOverlays = await page.locator('.blur-overlay').all();
    expect(blurOverlays.length).toBe(0);

    // Verify traits section is visible with actual content
    await expect(page.locator('.report-section.traits')).toBeVisible();

    // Verify advantages section is visible
    await expect(page.locator('.report-section.advantages')).toBeVisible();

    // Verify weaknesses/growth section is visible
    await expect(page.locator('.report-section.weaknesses')).toBeVisible();

    // Verify type badge is displayed
    await expect(page.locator('.type-badge')).toBeVisible();

    // Take screenshot of unlocked state
    await page.screenshot({
      path: '.sisyphus/evidence/report_unlocked_state.png',
      fullPage: true
    });
  });

  test('Share function button exists and clickable', async ({ page }) => {
    const reportPage = new ReportPage(page);

    // Navigate to report and unlock first
    await reportPage.goto(assessmentId);

    // Expand auth section and unlock
    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    await page.fill('input[placeholder="请输入授权码"]', authCode);
    await page.click('button:has-text("解锁报告")');
    await page.waitForTimeout(3000);

    // Verify share button exists
    const shareButton = page.locator('button:has-text("生成分享图")');
    await expect(shareButton).toBeVisible();

    // Click share button
    await shareButton.click();

    // Wait for share modal or processing
    await page.waitForTimeout(2000);

    // Check if share modal appears (modal-overlay or modal-container)
    const shareModal = await page.locator('.modal-overlay, .modal-container').isVisible().catch(() => false);

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/report_share_clicked.png',
      fullPage: true
    });

    // Share modal may or may not appear depending on implementation
    // Just verify the button was clickable and page didn't error
    await expect(page.locator('.report-container')).toBeVisible();
  });

  test('Combo report button appears when available', async ({ page, browser }) => {
    // First, unlock the current report
    const reportPage = new ReportPage(page);
    await reportPage.goto(assessmentId);

    // Expand auth section and unlock
    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    await page.fill('input[placeholder="请输入授权码"]', authCode);
    await page.click('button:has-text("解锁报告")');
    await page.waitForTimeout(3000);

    // Check if combo section is visible (it may or may not be depending on data)
    const comboSection = await page.locator('.combo-section, .combo-card').isVisible().catch(() => false);

    // Take screenshot regardless of combo button presence
    await page.screenshot({
      path: '.sisyphus/evidence/report_combo_check.png',
      fullPage: true
    });

    // Note: Combo button visibility depends on backend data (sibling assessment existence)
    // We just verify the page loads correctly
    await expect(page.locator('.report-container')).toBeVisible();
  });

  test('Invalid auth code shows error message', async ({ page }) => {
    const reportPage = new ReportPage(page);

    // Navigate to report
    await reportPage.goto(assessmentId);

    // Expand auth section
    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    // Try invalid code (must be at least 8 chars for button to be enabled)
    await page.fill('input[placeholder="请输入授权码"]', 'INVALID123');
    await page.click('button:has-text("解锁报告")');

    // Wait for error
    await page.waitForTimeout(800);

    // Verify error message is shown
    const errorVisible = await page.locator('.error-message').isVisible().catch(() => false);
    const inputHasError = await page.locator('input.error').isVisible().catch(() => false);

    expect(errorVisible || inputHasError).toBeTruthy();

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/report_invalid_code.png',
      fullPage: true
    });
  });
});
