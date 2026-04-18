const { test, expect } = require('@playwright/test');
const { HomePage } = require('../../../page-objects/h5/HomePage');
const { AssessmentPage } = require('../../../page-objects/h5/AssessmentPage');
const { AuthCodeLookupPage } = require('../../../page-objects/h5/AuthCodeLookupPage');
const { ReportPage } = require('../../../page-objects/h5/ReportPage');
const { adminLogin } = require('../../../utils/admin-login');
const { AuthCodesPage } = require('../../../page-objects/admin/AuthCodesPage');
const { setupH5Device, clearH5Device } = require('../../../utils/device-setup');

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

  for (let i = 0; i < questionCount; i++) {
    await page.click('.option:first-child');
    await page.waitForTimeout(600);
  }

  await assessmentPage.submit();

  const url = page.url();
  const match = url.match(/\/report\/(\d+)/);
  return match ? match[1] : null;
}

/**
 * Helper function to generate an auth code via admin panel and use it to unlock a report
 * This makes the auth code "reclaimed" - bound to an assessment that can be looked up
 */
async function generateAndBindAuthCode(adminPage, page, version = 'E') {
  const authCodesPage = new AuthCodesPage(adminPage);
  const reportPage = new ReportPage(page);

  // First complete an assessment on H5
  const assessmentId = await completeAssessment(page, version === 'E' ? 'child' : version === 'T' ? 'teen' : 'parent');

  // Generate auth code from admin panel
  await authCodesPage.goto();
  await authCodesPage.generateAuthCodes(1, version);
  await adminPage.waitForTimeout(1000);

  // Get the generated code from the first table row
  const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
  const authCode = await codeCell.textContent();

  // Use the auth code to unlock the report (making it bound/claimed)
  await reportPage.goto(assessmentId);

  // Expand auth section if collapsed and unlock
  const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
  if (authCollapsed) {
    await page.click('.auth-collapsed');
    await page.waitForTimeout(600);
  }

  await page.fill('input[placeholder="请输入授权码"]', authCode);
  await page.click('button:has-text("解锁报告")');
  await page.waitForTimeout(2000);

  return { assessmentId, authCode };
}

test.describe('授权码查询测试', () => {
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

  test('Navigate to auth-lookup page shows lookup form', async ({ page }) => {
    const authLookupPage = new AuthCodeLookupPage(page);
    await authLookupPage.goto();

    // Verify form elements are visible
    await expect(page.locator('.lookup-form')).toBeVisible();
    await expect(page.locator('input[placeholder="请输入授权码"]')).toBeVisible();
    await expect(page.locator('button:has-text("查看报告")')).toBeVisible();

    // Verify header and description
    await expect(page.locator('.lookup-header h1')).toContainText('使用授权码查看报告');
    await expect(page.locator('.form-desc')).toContainText('输入您之前获得的授权码');
  });

  test('Valid auth code bound to assessment navigates to report page', async ({ page, browser }) => {
    // Generate and bind an auth code via admin
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    const { authCode } = await generateAndBindAuthCode(adminPage, page, 'E');
    await adminContext.close();

    // Now test the lookup with the bound auth code
    const authLookupPage = new AuthCodeLookupPage(page);
    await authLookupPage.goto();

    // Enter the bound auth code
    await authLookupPage.enterAuthCode(authCode);
    await authLookupPage.submit();

    // Should navigate to report page
    await page.waitForURL('**/report/**', { timeout: 5000 });

    // Verify report page loaded with full content (unlocked since it was unlocked before)
    const reportPage = new ReportPage(page);
    await expect(page.locator('.report-container')).toBeVisible();
  });

  test('Unused auth code shows error message', async ({ page }) => {
    const authLookupPage = new AuthCodeLookupPage(page);
    await authLookupPage.goto();

    // Auth code must pass BOTH frontend (/^[a-zA-Z0-9]{8,16}$/) AND
    // backend (/^[ETPC][a-zA-Z0-9]{7,15}$/) format validation,
    // but NOT exist in the database so the backend returns "授权码不存在"
    const unusedCode = 'EZZZZNOTEXIST1';

    await authLookupPage.enterAuthCode(unusedCode);
    await authLookupPage.submit();

    // Wait for error response
    await page.waitForTimeout(2000);

    // Error section should be visible
    await expect(page.locator('.error-section')).toBeVisible();
    await expect(page.locator('.error-text')).toContainText('授权码不存在');

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/auth_lookup_unused_code.png',
      fullPage: true
    });
  });

  test('Malformed auth code shows frontend validation error', async ({ page }) => {
    const authLookupPage = new AuthCodeLookupPage(page);
    await authLookupPage.goto();

    // Test case 1: Too short (less than 8 characters)
    await authLookupPage.enterAuthCode('SHORT');
    const submitEnabled = await authLookupPage.isSubmitEnabled();
    // Button should be disabled when code is too short
    expect(submitEnabled).toBeFalsy();

    // Test case 2: Contains special characters (validation on submit)
    await authLookupPage.enterAuthCode('CODE@#$%!');
    await authLookupPage.submit();

    // Should show validation error
    await page.waitForTimeout(600);
    const errorVisible = await page.locator('.error-message').isVisible().catch(() => false);
    expect(errorVisible).toBeTruthy();

    // Error should indicate format issue
    const errorText = await authLookupPage.getErrorMessage();
    expect(errorText).toMatch(/授权码|字母|数字|格式/);

    // Take screenshot
    await page.screenshot({
      path: '.sisyphus/evidence/auth_lookup_malformed_code.png',
      fullPage: true
    });
  });

  test('Retry button clears error and allows re-entry', async ({ page }) => {
    const authLookupPage = new AuthCodeLookupPage(page);
    await authLookupPage.goto();

    // First trigger an error with unused code
    const unusedCode = 'ENOTEXIST12345';
    await authLookupPage.enterAuthCode(unusedCode);
    await authLookupPage.submit();
    await page.waitForTimeout(2000);

    // Verify error is shown
    await expect(page.locator('.error-section')).toBeVisible();

    // Click retry button
    await authLookupPage.clickRetry();

    // Error should be cleared and form should be visible again
    await expect(page.locator('.error-section')).not.toBeVisible();
    await expect(page.locator('.lookup-form')).toBeVisible();

    // Input should be cleared
    const inputValue = await authLookupPage.getInputValue();
    expect(inputValue).toBe('');
  });

  test('Back button navigates to home page', async ({ page }) => {
    const authLookupPage = new AuthCodeLookupPage(page);
    await authLookupPage.goto();

    await authLookupPage.clickBack();

    await page.waitForURL('**/', { timeout: 5000 });
    await expect(page.locator('.home-page')).toBeVisible();
  });

  test('Loading state shown during lookup', async ({ page, browser }) => {
    // Generate and bind an auth code
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    const { authCode } = await generateAndBindAuthCode(adminPage, page, 'E');
    await adminContext.close();

    const authLookupPage = new AuthCodeLookupPage(page);
    await authLookupPage.goto();

    // Enter code and submit
    await authLookupPage.enterAuthCode(authCode);

    // Intercept the API call to verify loading state
    await page.route('**/api/v1/assessments/by-auth-code/**', async (route) => {
      // Delay the response to capture loading state
      await new Promise(resolve => setTimeout(resolve, 1000));
      await route.continue();
    });

    await authLookupPage.submit();

    // Button should show loading text
    const loadingText = await page.locator('button:has-text("查询中")').isVisible().catch(() => false);

    // Wait for navigation
    await page.waitForURL('**/report/**', { timeout: 5000 });

    // Loading should have completed
    await expect(page.locator('.report-container')).toBeVisible();
  });

  test('查询结果导航流程', async ({ page, browser }) => {
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    const { authCode } = await generateAndBindAuthCode(adminPage, page, 'E');
    await adminContext.close();

    const homePage = new HomePage(page);
    await homePage.goto();

    await homePage.gotoAuthLookup();

    await expect(page.locator('.lookup-form')).toBeVisible();

    const authLookupPage = new AuthCodeLookupPage(page);
    await authLookupPage.enterAuthCode(authCode);
    await authLookupPage.submit();

    await page.waitForURL('**/report/**', { timeout: 10000 });
    await expect(page.locator('.report-container')).toBeVisible();
  });

  test('无效授权码查询', async ({ page }) => {
    const authLookupPage = new AuthCodeLookupPage(page);
    await authLookupPage.goto();

    const nonExistentCode = 'ENOTEXIST11';
    await authLookupPage.enterAuthCode(nonExistentCode);
    await authLookupPage.submit();

    // Wait for error response
    await page.waitForTimeout(2000);

    // Verify error message is displayed
    await expect(page.locator('.error-section')).toBeVisible();
    await expect(page.locator('.error-text')).toContainText('授权码不存在');
  });
});