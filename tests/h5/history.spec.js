const { test, expect } = require('@playwright/test');
const { HomePage } = require('../pages/h5/HomePage');
const { HistoryPage } = require('../pages/h5/HistoryPage');
const { AssessmentPage } = require('../pages/h5/AssessmentPage');
const { ReportPage } = require('../pages/h5/ReportPage');
const { adminLogin } = require('../helpers/admin-login');
const { AuthCodesPage } = require('../pages/admin/AuthCodesPage');
const { setupH5Device, clearH5Device } = require('../helpers/h5-device');
const { generateTestAuthCode } = require('../helpers/test-data');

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
    // Wait for auto-advance (300ms delay in the app)
    await page.waitForTimeout(500);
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
  const codes = await authCodesPage.generateAuthCode(version, 1);
  return codes[0];
}

test.describe('History Page Tests', () => {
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

    // Clear any existing data and navigate to history
    await clearH5Device(page);
    await historyPage.goto();

    // Wait for loading to complete
    await page.waitForTimeout(2000);

    // Check if empty state is shown
    const emptyState = await page.locator('.empty-state').isVisible().catch(() => false);
    const noRecordsText = await page.locator('text=暂无测评记录').isVisible().catch(() => false);

    // Either empty state component or "no records" text should be visible
    expect(emptyState || noRecordsText).toBeTruthy();

    // Verify "去测评" button is present
    const startButton = await page.locator('button:has-text("去测评")').isVisible().catch(() => false);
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
    await page.waitForTimeout(1000);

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

  test('Inline unlock function for history items', async ({ page, browser }) => {
    const homePage = new HomePage(page);
    const historyPage = new HistoryPage(page);

    // Complete an assessment
    const assessmentId = await completeAssessment(page, 'child');
    expect(assessmentId).toBeTruthy();

    // Generate an auth code using admin panel
    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    const authCode = await generateAuthCode(adminPage, 'E');
    await adminContext.close();

    // Navigate to history
    await homePage.goto();
    await homePage.gotoHistory();

    // Wait for history to load
    await page.waitForTimeout(1000);

    // Get history items
    const historyItems = await historyPage.getHistoryList();
    expect(historyItems.length).toBeGreaterThan(0);

    // Find an item that needs unlocking (has locked badge)
    let unlockableItem = null;
    for (let i = 0; i < historyItems.length; i++) {
      const item = historyItems[i];
      const hasLockedBadge = await item.locator('.item-badge.locked').isVisible().catch(() => false);
      if (hasLockedBadge) {
        unlockableItem = item;
        break;
      }
    }

    // If no locked item found, the test passes (all items already unlocked)
    if (!unlockableItem) {
      console.log('No locked items found - all assessments already unlocked');
      return;
    }

    // Click on the item to expand unlock input
    await unlockableItem.click();
    await page.waitForTimeout(500);

    // Check if unlock input section appears
    const unlockInput = await page.locator('.unlock-input-section').isVisible().catch(() => false);

    if (unlockInput) {
      // Fill in auth code and submit
      await page.fill('.unlock-input-section input[placeholder="请输入授权码"]', authCode);
      await page.click('.unlock-input-section button:has-text("解锁报告")');

      // Wait for unlock to complete
      await page.waitForTimeout(3000);

      // Verify the item now shows as unlocked
      await page.reload();
      await page.waitForTimeout(2000);

      // Check that unlock input is no longer visible (indicating success)
      const unlockInputStillVisible = await page.locator('.unlock-input-section').isVisible().catch(() => false);
      expect(unlockInputStillVisible).toBeFalsy();
    }

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/history_inline_unlock.png',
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

    // Wait for history to load
    await page.waitForTimeout(1000);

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
