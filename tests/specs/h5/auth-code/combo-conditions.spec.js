const { test, expect } = require('@playwright/test');
const { AssessmentPage } = require('../../../page-objects/h5/AssessmentPage');
const { ReportPage } = require('../../../page-objects/h5/ReportPage');
const { AuthCodesPage } = require('../../../page-objects/admin/AuthCodesPage');
const { adminLogin } = require('../../../utils/admin-login');
const { setupH5Device, clearH5Device } = require('../../../utils/device-setup');

const H5_BASE_URL = 'http://localhost:3001';
const TEST_ADMIN_USER = { username: 'admin', password: 'admin123' };

/**
 * Helper: Generate auth code of given type via admin panel
 */
async function generateAuthCodeViaAdmin(browser, codeType) {
  const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const adminPage = await adminContext.newPage();
  try {
    await adminLogin(adminPage, TEST_ADMIN_USER);
    const authCodesPage = new AuthCodesPage(adminPage);
    await authCodesPage.goto();
    await authCodesPage.generateAuthCodes(1, codeType);
    await adminPage.waitForTimeout(1000);
    const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
    const code = await codeCell.textContent();
    expect(code).toBeTruthy();
    return code;
  } finally {
    await adminContext.close();
  }
}

/**
 * Helper: Complete child assessment (15 questions)
 */
async function completeChildAssessment(page) {
  const assessmentPage = new AssessmentPage(page);
  await assessmentPage.goto('child');
  await page.waitForSelector('.question h2', { timeout: 10000 });

  for (let i = 0; i < 15; i++) {
    await page.click('.option:has(.option-label:has-text("A"))');
    await page.waitForTimeout(600);
  }

  await assessmentPage.submit();

  const url = page.url();
  const match = url.match(/\/report\/(\d+)/);
  return match ? match[1] : null;
}

/**
 * Helper: Complete teen assessment (10 questions)
 */
async function completeTeenAssessment(page) {
  const assessmentPage = new AssessmentPage(page);
  await assessmentPage.goto('teen');
  await page.waitForSelector('.question h2', { timeout: 10000 });

  const answers = ['A', 'B', 'A', 'C', 'B', 'A', 'B', 'C', 'A', 'B'];
  for (let i = 0; i < 10; i++) {
    await page.click(`.option:has(.option-label:has-text("${answers[i]}"))`);
    await page.waitForTimeout(600);
  }

  await assessmentPage.submit();

  const url = page.url();
  const match = url.match(/\/report\/(\d+)/);
  return match ? match[1] : null;
}

/**
 * Helper: Complete parent assessment (11 questions)
 */
async function completeParentAssessment(page) {
  const assessmentPage = new AssessmentPage(page);
  await assessmentPage.goto('parent');
  await page.waitForSelector('.question h2', { timeout: 10000 });

  const TEST_ANSWERS = {
    'Q2': { value: '测试姓名' },
    'Q3': { value: '13800138000' }
  };

  // Q1 - multiple choice
  await page.waitForSelector('.question h2');
  await page.click('.option:has(.option-label:has-text("B"))');
  await page.waitForTimeout(600);

  // Q2 - name input
  const nameInput = page.locator('input[type="text"]').first();
  if (await nameInput.isVisible({ timeout: 2000 }).catch(() => false)) {
    await nameInput.fill(TEST_ANSWERS['Q2'].value);
    await page.click('button:has-text("下一题")');
  } else {
    await page.click('.option:has(.option-label:has-text("A"))');
  }
  await page.waitForTimeout(600);

  // Q3 - phone input
  const phoneInput = page.locator('input[type="tel"], input[type="text"]').first();
  if (await phoneInput.isVisible({ timeout: 2000 }).catch(() => false)) {
    await phoneInput.fill(TEST_ANSWERS['Q3'].value);
    await page.click('button:has-text("下一题")');
  } else {
    await page.click('.option:has(.option-label:has-text("A"))');
  }
  await page.waitForTimeout(600);

  // Q4-Q11 - options
  for (let i = 4; i <= 11; i++) {
    await page.waitForSelector('.question h2');
    await page.click('.option:has(.option-label:has-text("B"))');

    if (i === 11) {
      await page.waitForTimeout(600);
      const submitButton = page.locator('button:has-text("完成测评")');
      await submitButton.waitFor({ timeout: 5000 });
      await submitButton.click();
    } else {
      await page.waitForTimeout(600);
    }
  }

  await page.waitForURL('**/report/**', { timeout: 30000 });

  const url = page.url();
  const match = url.match(/\/report\/(\d+)/);
  return match ? match[1] : null;
}

test.describe('组合按钮条件渲染', () => {
  test.beforeEach(async ({ page }) => {
    await setupH5Device(page);
  });

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/combo_conditions_${testInfo.title.replace(/\s+/g, '_')}_failure.png`,
        fullPage: true
      });
    }
    await clearH5Device(page);
  });

  test('E码儿童测评无组合按钮', async ({ page, browser }) => {
    const reportPage = new ReportPage(page);

    // Step 1: Complete child assessment
    const assessmentId = await completeChildAssessment(page);
    expect(assessmentId).toBeTruthy();

    // Step 2: Generate E code via admin
    const authCode = await generateAuthCodeViaAdmin(browser, 'E');

    // Step 3: Navigate to report and unlock
    await reportPage.goto(assessmentId);
    await reportPage.unlock(authCode);
    await page.waitForTimeout(3000);

    // Step 4: Verify combo-section is NOT visible
    const comboSectionVisible = await page.locator('.combo-section').isVisible().catch(() => false);
    expect(comboSectionVisible).toBe(false);

    // Also verify "查看亲子组合报告" button is NOT present
    const comboButtonVisible = await page.locator('button:has-text("查看亲子组合报告")').isVisible().catch(() => false);
    expect(comboButtonVisible).toBe(false);
  });

  test('T码青少年测评无组合按钮', async ({ page, browser }) => {
    const reportPage = new ReportPage(page);

    // Step 1: Complete teen assessment
    const assessmentId = await completeTeenAssessment(page);
    expect(assessmentId).toBeTruthy();

    // Step 2: Generate T code via admin
    const authCode = await generateAuthCodeViaAdmin(browser, 'T');

    // Step 3: Navigate to report and unlock
    await reportPage.goto(assessmentId);
    await reportPage.unlock(authCode);
    await page.waitForTimeout(3000);

    // Step 4: Verify combo-section is NOT visible
    const comboSectionVisible = await page.locator('.combo-section').isVisible().catch(() => false);
    expect(comboSectionVisible).toBe(false);

    const comboButtonVisible = await page.locator('button:has-text("查看亲子组合报告")').isVisible().catch(() => false);
    expect(comboButtonVisible).toBe(false);
  });

  test('P码家长测评无组合按钮', async ({ page, browser }) => {
    const reportPage = new ReportPage(page);

    // Step 1: Complete parent assessment
    const assessmentId = await completeParentAssessment(page);
    expect(assessmentId).toBeTruthy();

    // Step 2: Generate P code via admin
    const authCode = await generateAuthCodeViaAdmin(browser, 'P');

    // Step 3: Navigate to report and unlock
    await reportPage.goto(assessmentId);
    await reportPage.unlock(authCode);
    await page.waitForTimeout(3000);

    // Step 4: Verify combo-section is NOT visible
    const comboSectionVisible = await page.locator('.combo-section').isVisible().catch(() => false);
    expect(comboSectionVisible).toBe(false);

    const comboButtonVisible = await page.locator('button:has-text("查看亲子组合报告")').isVisible().catch(() => false);
    expect(comboButtonVisible).toBe(false);
  });
});
