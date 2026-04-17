const { test, expect } = require('@playwright/test');
const { HomePage } = require('../../../page-objects/h5/HomePage');
const { AssessmentPage } = require('../../../page-objects/h5/AssessmentPage');
const { ReportPage } = require('../../../page-objects/h5/ReportPage');
const { adminLogin } = require('../../../utils/admin-login');
const { AuthCodesPage } = require('../../../page-objects/admin/AuthCodesPage');
const { setupH5Device, clearH5Device } = require('../../../utils/device-setup');

const H5_BASE_URL = 'http://localhost:3001';
const ADMIN_BASE_URL = 'http://localhost:3002';

async function completeAssessment(page, version = 'child') {
  const homePage = new HomePage(page);
  const assessmentPage = new AssessmentPage(page);

  await homePage.goto();
  await homePage.selectVersion(version);

  const questionCount = version === 'child' ? 15 : version === 'teen' ? 10 : 11;

  for (let i = 0; i < questionCount; i++) {
    await page.click('.option:first-child');
    await page.waitForTimeout(400);
  }

  await assessmentPage.submit();

  const url = page.url();
  const match = url.match(/\/report\/(\d+)/);
  return match ? match[1] : null;
}

async function generateAuthCode(adminPage, version = 'E') {
  const authCodesPage = new AuthCodesPage(adminPage);
  await authCodesPage.goto();
  await authCodesPage.generateAuthCodes(1, version);
  await adminPage.waitForTimeout(1000);
  const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
  return await codeCell.textContent();
}

test.describe('报告分享测试', () => {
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

  test('Single version share image generates and shows modal', async ({ page, browser }) => {
    const assessmentId = await completeAssessment(page, 'child');
    expect(assessmentId).toBeTruthy();

    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    const authCode = await generateAuthCode(adminPage, 'E');
    await adminContext.close();

    const reportPage = new ReportPage(page);
    await reportPage.goto(assessmentId);
    await reportPage.unlock(authCode);

    const shareButton = page.locator('button:has-text("生成分享图")');
    await expect(shareButton).toBeVisible();
    await shareButton.click();

    await page.waitForTimeout(1500);

    const shareModal = page.locator('.modal-overlay');
    await expect(shareModal).toBeVisible();

    const shareImage = shareModal.locator('img[alt="分享图片预览"]');
    await expect(shareImage).toBeVisible();
    const src = await shareImage.getAttribute('src');
    expect(src).toMatch(/^data:image\/png;base64,/);

    await page.screenshot({
      path: '.sisyphus/evidence/report_single_share_modal.png',
      fullPage: true
    });
  });

  test('C-code combo share image generates with combo params in URL', async ({ page, browser }) => {
    const childAssessmentId = await completeAssessment(page, 'child');
    expect(childAssessmentId).toBeTruthy();

    const parentAssessmentId = await completeAssessment(page, 'parent');
    expect(parentAssessmentId).toBeTruthy();

    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    const authCode = await generateAuthCode(adminPage, 'C');
    await adminContext.close();

    const reportPage = new ReportPage(page);
    await reportPage.goto(childAssessmentId);
    await reportPage.unlock(authCode);

    await page.waitForTimeout(2000);

    const currentUrl = page.url();
    expect(currentUrl).toContain('combo=true');

    const shareButton = page.locator('button:has-text("生成分享图")');
    await expect(shareButton).toBeVisible();
    await shareButton.click();

    await page.waitForTimeout(1500);

    const shareModal = page.locator('.modal-overlay');
    await expect(shareModal).toBeVisible();

    const shareImage = shareModal.locator('img[alt="分享图片预览"]');
    await expect(shareImage).toBeVisible();
    const src = await shareImage.getAttribute('src');
    expect(src).toMatch(/^data:image\/png;base64,/);

    await page.screenshot({
      path: '.sisyphus/evidence/report_combo_share_modal.png',
      fullPage: true
    });
  });

  test('Combo modal share generates combo share image', async ({ page, browser }) => {
    const childAssessmentId = await completeAssessment(page, 'child');
    expect(childAssessmentId).toBeTruthy();

    const parentAssessmentId = await completeAssessment(page, 'parent');
    expect(parentAssessmentId).toBeTruthy();

    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    const authCode = await generateAuthCode(adminPage, 'C');
    await adminContext.close();

    const reportPage = new ReportPage(page);
    await reportPage.goto(childAssessmentId);
    await reportPage.unlock(authCode);

    await page.waitForTimeout(2000);

    const comboTab = page.locator('.report-tabs .tab-item:has-text("亲子组合")');
    const comboTabVisible = await comboTab.isVisible().catch(() => false);
    if (comboTabVisible) {
      const isEnabled = await comboTab.isEnabled().catch(() => false);
      if (isEnabled) {
        await comboTab.click();
        await page.waitForTimeout(1500);
      }
    }

    const shareButton = page.locator('button:has-text("生成分享图")');
    await expect(shareButton).toBeVisible();
    await shareButton.click();

    await page.waitForTimeout(1500);

    const shareModal = page.locator('.modal-overlay');
    await expect(shareModal).toBeVisible();

    const shareImage = shareModal.locator('img[alt="分享图片预览"]');
    await expect(shareImage).toBeVisible();
    const src = await shareImage.getAttribute('src');
    expect(src).toMatch(/^data:image\/png;base64,/);

    await page.screenshot({
      path: '.sisyphus/evidence/report_combo_tab_share_modal.png',
      fullPage: true
    });
  });

  test('分享图内容验证', async ({ page, browser }) => {
    const assessmentId = await completeAssessment(page, 'child');
    expect(assessmentId).toBeTruthy();

    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    await adminLogin(adminPage);
    const authCode = await generateAuthCode(adminPage, 'E');
    await adminContext.close();

    const reportPage = new ReportPage(page);
    await reportPage.goto(assessmentId);
    await reportPage.unlock(authCode);

    const shareButton = page.locator('button:has-text("生成分享图")');
    await expect(shareButton).toBeVisible();
    await shareButton.click();

    await page.waitForTimeout(2000);

    const shareModal = page.locator('.modal-overlay');
    await expect(shareModal).toBeVisible();

    const shareImage = shareModal.locator('img[alt="分享图片预览"]');
    await expect(shareImage).toBeVisible();

    // Verify src starts with data:image/png;base64,
    const src = await shareImage.getAttribute('src');
    expect(src).toMatch(/^data:image\/png;base64,/);

    // Verify image has non-zero dimensions
    const naturalWidth = await shareImage.evaluate((img) => img.naturalWidth);
    expect(naturalWidth).toBeGreaterThan(0);

    await page.screenshot({
      path: '.sisyphus/evidence/report_share_image_content.png',
      fullPage: true
    });
  });

  test('未解锁报告分享限制', async ({ page }) => {
    const assessmentId = await completeAssessment(page, 'child');
    expect(assessmentId).toBeTruthy();

    const reportPage = new ReportPage(page);
    await reportPage.goto(assessmentId);

    // DO NOT unlock - stay on locked report

    const shareButton = page.locator('button:has-text("生成分享图")');
    const shareButtonVisible = await shareButton.isVisible().catch(() => false);

    if (shareButtonVisible) {
      const isDisabled = await shareButton.isDisabled().catch(() => false);

      if (isDisabled) {
        // Button is disabled - test passes
        expect(isDisabled).toBe(true);
      } else {
        // Button is enabled - click and verify error or modal doesn't open
        let dialogMessage = null;
        page.on('dialog', async dialog => {
          dialogMessage = dialog.message();
          await dialog.dismiss();
        });

        await shareButton.click();
        await page.waitForTimeout(2000);

        // Check if share modal opened (for unlocked report)
        const shareModal = page.locator('.modal-overlay');
        const modalVisible = await shareModal.isVisible().catch(() => false);

        // For locked report, either dialog should appear OR modal should not show unlocked content
        const hasErrorDialog = dialogMessage !== null;
        const modalNotVisible = !modalVisible;

        expect(hasErrorDialog || modalNotVisible).toBe(true);
      }
    } else {
      // Button is hidden - test passes
      expect(shareButtonVisible).toBe(false);
    }
  });
});
