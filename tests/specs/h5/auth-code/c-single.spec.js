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

  // Answer all questions (child version has 15 questions, teen has 10)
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

test.describe('C码首次使用与单版本解锁测试', () => {
  let assessmentId;
  let cCode;

  test.beforeEach(async ({ page, browser }) => {
    // Setup H5 device
    await setupH5Device(page);

    // Complete a child assessment (single version only - NOT both versions)
    assessmentId = await completeAssessment(page, 'child');
    expect(assessmentId).toBeTruthy();

    // Generate a C-code using admin panel
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    cCode = await generateCCode(adminPage);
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

  test('C-code first use shows single version unlock prompt and unlocks current version report', async ({ page }) => {
    const reportPage = new ReportPage(page);

    // Navigate to report
    await reportPage.goto(assessmentId);

    // Verify initial locked state - blur overlays should be visible
    const blurOverlays = await page.locator('.blur-overlay').all();
    expect(blurOverlays.length).toBeGreaterThan(0);

    // Expand auth section if collapsed
    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    // Enter C-code and unlock
    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');

    // Wait for unlock to complete
    await page.waitForSelector('.combo-guidance', { timeout: 10000 });

    // Verify "first use" message appears - "已解锁当前版本报告" prompt
    const pageContent = await page.locator('.report-container').textContent();
    expect(pageContent).toContain('已解锁当前版本报告');

    // Take screenshot of first-use prompt
    await page.screenshot({
      path: '.sisyphus/evidence/c_code_first_use_prompt.png',
      fullPage: true
    });

    // Verify single version report is now unlocked (no blur overlays)
    const unlockedBlurOverlays = await page.locator('.blur-overlay').all();
    expect(unlockedBlurOverlays.length).toBe(0);

    // Verify full report content is visible
    await expect(page.locator('.report-section.traits')).toBeVisible();
    await expect(page.locator('.report-section.advantages')).toBeVisible();
    await expect(page.locator('.report-section.weaknesses')).toBeVisible();

    // Verify type badge is displayed
    await expect(page.locator('.type-badge')).toBeVisible();

    // Take screenshot of unlocked single version report
    await page.screenshot({
      path: '.sisyphus/evidence/c_code_single_version_unlocked.png',
      fullPage: true
    });
  });

  test('C-code first use does NOT show combo report button when parent version is missing', async ({ page }) => {
    const reportPage = new ReportPage(page);

    // Navigate to report
    await reportPage.goto(assessmentId);

    // Expand auth section if collapsed
    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    // Enter C-code and unlock
    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');

    await page.waitForFunction(() => {
      return document.querySelectorAll('.auth-expanded, .auth-collapsed').length === 0
    }, { timeout: 10000 });
    await page.waitForTimeout(300);

    await page.waitForSelector('.combo-guidance', { timeout: 15000 });

    // Verify combo guidance card is shown (indicating incomplete sibling version)
    const comboGuidance = await page.locator('.combo-guidance').isVisible().catch(() => false);
    expect(comboGuidance).toBe(true);

    // Verify the guidance text mentions completing parent version
    const guidanceText = await page.locator('.combo-guidance').textContent();
    expect(guidanceText).toContain('家长版');
    expect(guidanceText).toContain('待完成');

    // Verify combo report button is NOT visible (combo-section should not exist or be hidden)
    const comboButton = await page.locator('.combo-section, .combo-card').isVisible().catch(() => false);
    expect(comboButton).toBe(false);

    // Verify "查看亲子组合报告" button is NOT present
    const comboReportButton = await page.locator('button:has-text("查看亲子组合报告")').isVisible().catch(() => false);
    expect(comboReportButton).toBe(false);

    // Take screenshot showing combo guidance (not combo button)
    await page.screenshot({
      path: '.sisyphus/evidence/c_code_no_combo_button_yet.png',
      fullPage: true
    });
  });

  test('C-code first use shows guidance to complete missing parent version', async ({ page }) => {
    const reportPage = new ReportPage(page);

    // Navigate to report
    await reportPage.goto(assessmentId);

    // Expand auth section if collapsed
    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }

    // Enter C-code and unlock
    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');

    // Wait for unlock to complete
    await page.waitForSelector('.combo-guidance', { timeout: 10000 });

    // Verify combo guidance section is visible
    await expect(page.locator('.combo-guidance')).toBeVisible();

    // Verify guidance title
    await expect(page.locator('.combo-guidance .guidance-title')).toHaveText('解锁亲子组合报告');

    // Verify guidance description mentions C-code
    const guidanceDesc = await page.locator('.combo-guidance .guidance-desc').textContent();
    expect(guidanceDesc).toContain('C码');
    expect(guidanceDesc).toContain('已解锁当前版本报告');

    // Verify progress items show completed child version
    const completedItem = await page.locator('.progress-item.completed').textContent();
    expect(completedItem).toContain('儿童版');
    expect(completedItem).toContain('已完成');

    // Verify pending item shows parent version needed
    const pendingItem = await page.locator('.progress-item.pending').textContent();
    expect(pendingItem).toContain('家长版');
    expect(pendingItem).toContain('待完成');

    // Verify "去做家长版测评" button is available
    const parentButton = await page.locator('button:has-text("去做家长版测评")').isVisible().catch(() => false);
    expect(parentButton).toBe(true);

    // Take screenshot of guidance card
    await page.screenshot({
      path: '.sisyphus/evidence/c_code_guidance_card.png',
      fullPage: true
    });
  });

  test('同设备兄妹测评数据 — 完成儿童版+家长版后通过C码解锁，调用兄妹接口返回对方测评数据', async ({ page, browser }) => {
    const reportPage = new ReportPage(page);

    await reportPage.goto(assessmentId);

    const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (authCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }
    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');
    await page.waitForSelector('.report-container:has-text("已解锁当前版本报告")', { timeout: 10000 });

    const homePage = new HomePage(page);
    await homePage.goto();
    await homePage.selectVersion('parent');

    for (let i = 0; i < 11; i++) {
      await page.click('.option:first-child');
      await page.waitForTimeout(600);
    }

    const assessmentPage = new AssessmentPage(page);
    await assessmentPage.submit();
    const parentUrl = page.url();
    const parentAssessmentIdMatch = parentUrl.match(/\/report\/(\d+)/);
    const parentAssessmentId = parentAssessmentIdMatch ? parentAssessmentIdMatch[1] : null;
    expect(parentAssessmentId).toBeTruthy();

    await reportPage.goto(parentAssessmentId);

    const parentAuthCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
    if (parentAuthCollapsed) {
      await page.click('.auth-collapsed');
      await page.waitForTimeout(600);
    }
    await page.fill('input[placeholder="请输入授权码"]', cCode);
    await page.click('button:has-text("解锁报告")');
    await page.waitForSelector('.report-container:has-text("已解锁当前版本报告")', { timeout: 10000 });

    const siblingResponse = await page.evaluate(async (childId) => {
      const token = localStorage.getItem('visitorToken') || localStorage.getItem('visitorId');
      const res = await fetch(`/api/v1/assessments/${childId}/sibling`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      return { status: res.status, body: data };
    }, assessmentId);

    expect(siblingResponse.status).toBe(200);
    expect(siblingResponse.body.code).toBe(0);
    expect(siblingResponse.body.data).not.toBeNull();

    const siblingData = siblingResponse.body.data;
    expect(siblingData).toHaveProperty('id');
    expect(siblingData).toHaveProperty('version', 'parent');
    expect(siblingData).toHaveProperty('typeName');
    expect(siblingData).toHaveProperty('score');
    expect(siblingData).toHaveProperty('isAuthorized', true);
    expect(siblingData).toHaveProperty('createdAt');

    await page.screenshot({
      path: '.sisyphus/evidence/sibling_endpoint_verification.png',
      fullPage: true
    });
  });
});
