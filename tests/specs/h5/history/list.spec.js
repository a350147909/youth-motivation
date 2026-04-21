const { test, expect } = require('@playwright/test');
const { HomePage } = require('../../../page-objects/h5/HomePage');
const { HistoryPage } = require('../../../page-objects/h5/HistoryPage');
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

  await homePage.goto();
  await homePage.selectVersion(version);

  const questionCount = version === 'child' ? 15 : version === 'teen' ? 10 : 11;
  const answerPattern = ['A', 'B', 'C', 'A', 'B', 'A', 'C', 'B', 'A', 'C', 'B', 'A', 'C', 'B', 'A'];

  for (let i = 0; i < questionCount; i++) {
    // Click the first option for each question
    await page.click('.option:first-child');
    // Wait for auto-advance animation to complete (300ms delay + buffer)
    await page.waitForTimeout(700);
  }

  await assessmentPage.submit();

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
  await authCodesPage.generateAuthCodes(1, version);
  await adminPage.waitForTimeout(1000);
  const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
  return await codeCell.textContent();
}

test.describe('历史记录页面测试', () => {
  test.beforeEach(async ({ page }) => {
    await setupH5Device(page);
  });

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`,
        fullPage: true
      });
    }
    await clearH5Device(page);
  });

  test('History page loads showing past assessment list', async ({ page }) => {
    const homePage = new HomePage(page);
    const historyPage = new HistoryPage(page);

    // Complete an assessment first
    const assessmentId = await completeAssessment(page, 'child');
    expect(assessmentId).toBeTruthy();

    // Navigate to history page
    await homePage.goto();
    await homePage.gotoHistory();

    // Verify history container is visible
    await expect(page.locator('.history-container')).toBeVisible();

    // Verify history list has items
    const historyItems = await historyPage.getHistoryList();
    expect(historyItems.length).toBeGreaterThan(0);

    // Verify history item contains expected elements
    const firstItem = historyItems[0];
    await expect(firstItem.locator('.item-title')).toBeVisible();
    await expect(firstItem.locator('.item-date')).toBeVisible();

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/history_with_items.png',
      fullPage: true
    });
  });

  test('Empty state shows friendly message when no assessments', async ({ page }) => {
    const historyPage = new HistoryPage(page);

    // Setup fresh device with unique visitorId to ensure no history
    await setupH5Device(page);
    await historyPage.goto();

    // Wait for loading to complete
    await page.waitForTimeout(2000);

    // Check if empty state is shown
    const emptyState = await page.locator('.empty-state').isVisible().catch(() => false);
    const noRecordsText = await page.locator('text=暂无测评记录').isVisible().catch(() => false);

    // Either empty state component or "no records" text should be visible
    expect(emptyState || noRecordsText).toBeTruthy();

    // Verify "去测评" button is present (check both button and .base-button class)
    const startButton = await page.locator('button:has-text("去测评"), .base-button:has-text("去测评")').isVisible().catch(() => false);
    expect(startButton).toBeTruthy();

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/history_empty_state.png',
      fullPage: true
    });
  });

  test('Click view report navigates to corresponding report page', async ({ page }) => {
    const homePage = new HomePage(page);
    const historyPage = new HistoryPage(page);

    // Complete an assessment
    const assessmentId = await completeAssessment(page, 'child');
    expect(assessmentId).toBeTruthy();

    // Navigate to history
    await homePage.goto();
    await homePage.gotoHistory();

    // Wait for history to load
    await page.waitForTimeout(800);

    // Get history items
    const historyItems = await historyPage.getHistoryList();
    expect(historyItems.length).toBeGreaterThan(0);

    // Click on first item to view report
    await historyItems[0].click();

    // Wait for navigation to report page
    await page.waitForURL('**/report/**', { timeout: 5000 });

    // Verify we're on the report page
    await expect(page.locator('.report-container')).toBeVisible();

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/history_navigate_to_report.png',
      fullPage: true
    });
  });

  test('History unlock flow via report page', async ({ page, browser }) => {
    const homePage = new HomePage(page);
    const historyPage = new HistoryPage(page);
    const reportPage = new ReportPage(page);

    // 1. Complete an assessment
    const assessmentId = await completeAssessment(page, 'child');
    expect(assessmentId).toBeTruthy();

    // 2. Generate an auth code using admin panel
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    const authCode = await generateAuthCode(adminPage, 'E');
    await adminContext.close();

    // 3. Go to history page and click the first locked item (navigates to report)
    await homePage.goto();
    await homePage.gotoHistory();
    await page.waitForTimeout(800);

    const historyItems = await historyPage.getHistoryList();
    expect(historyItems.length).toBeGreaterThan(0);

    // Find and click a locked item
    let lockedItem = null;
    for (const item of historyItems) {
      const hasLockedBadge = await item.locator('.item-badge.locked').isVisible().catch(() => false);
      if (hasLockedBadge) {
        lockedItem = item;
        break;
      }
    }

    // If no locked item found, navigate directly to report
    if (lockedItem) {
      await lockedItem.click();
    } else {
      await reportPage.goto(assessmentId);
    }

    // Wait for navigation to report page
    await page.waitForURL('**/report/**', { timeout: 5000 });
    await expect(page.locator('.report-container')).toBeVisible();

    // 4. Unlock on the report page
    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    await page.fill('input[placeholder="请输入授权码"]', authCode);
    await page.click('button:has-text("解锁报告")');

    await page.waitForFunction(() => {
      return document.querySelectorAll('.auth-expanded, .auth-collapsed').length === 0
    }, { timeout: 10000 });
    await page.waitForTimeout(300);

    // 5. Go back to history and verify the item no longer shows locked badge
    await homePage.goto();
    await homePage.gotoHistory();
    await page.waitForTimeout(800);

    const updatedHistoryItems = await historyPage.getHistoryList();
    expect(updatedHistoryItems.length).toBeGreaterThan(0);

    // Find the same item and verify it's now unlocked
    const firstItem = updatedHistoryItems[0];
    const hasLockedBadge = await firstItem.locator('.item-badge.locked').isVisible().catch(() => false);
    expect(hasLockedBadge).toBeFalsy();

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/history_unlock_via_report.png',
      fullPage: true
    });
  });

  test('History shows correct version icons and badges', async ({ page }) => {
    const homePage = new HomePage(page);
    const historyPage = new HistoryPage(page);

    // Complete an assessment
    const assessmentId = await completeAssessment(page, 'child');
    expect(assessmentId).toBeTruthy();

    // Navigate to history
    await homePage.goto();
    await homePage.gotoHistory();

    await page.waitForSelector('.history-item-wrapper', { timeout: 10000 });

    // Get history items
    const historyItems = await historyPage.getHistoryList();
    expect(historyItems.length).toBeGreaterThan(0);

    // Verify item has icon
    const firstItem = historyItems[0];
    await expect(firstItem.locator('.item-icon')).toBeVisible();

    // Verify item has badge (locked or unlocked)
    const badge = firstItem.locator('.item-badge');
    await expect(badge).toBeVisible();

    // Verify item has score
    await expect(firstItem.locator('.item-score')).toBeVisible();

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/history_item_details.png',
      fullPage: true
    });
  });

  test('History page back button returns to home', async ({ page }) => {
    const historyPage = new HistoryPage(page);

    // Navigate to history
    await historyPage.goto();

    // Click back button
    await page.click('button:has-text("返回首页")');

    // Wait for navigation
    await page.waitForURL('**/', { timeout: 5000 });

    // Verify we're on home page
    await expect(page.locator('.home-page')).toBeVisible();

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/history_back_to_home.png',
      fullPage: true
    });
  });
});
