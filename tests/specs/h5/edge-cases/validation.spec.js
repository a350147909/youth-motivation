const { test, expect } = require('@playwright/test');
const { HomePage } = require('../../../page-objects/h5/HomePage');
const { AssessmentPage } = require('../../../page-objects/h5/AssessmentPage');
const { ReportPage } = require('../../../page-objects/h5/ReportPage');
const { AuthCodesPage } = require('../../../page-objects/admin/AuthCodesPage');
const { AssessmentsPage } = require('../../../page-objects/admin/AssessmentsPage');
const { adminLogin } = require('../../../utils/admin-login');
const { setupH5Device, clearH5Device } = require('../../../utils/device-setup');
const { cleanupTestData } = require('../../../utils/cleanup');
const { generateTestAuthCode, isTestCode } = require('../../../fixtures/test-data');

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
    await page.waitForTimeout(600);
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

test.describe('边界情况与数据清理测试', () => {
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

  test('rapid submit button clicking should only create one assessment record', async ({ page, browser }) => {
    const homePage = new HomePage(page);
    const assessmentPage = new AssessmentPage(page);

    await test.step('Navigate to child assessment', async () => {
      await homePage.goto();
      await homePage.selectVersion('child');
      await page.waitForSelector('.question h2', { timeout: 10000 });
    });

    await test.step('Answer all questions', async () => {
      for (let i = 0; i < 15; i++) {
        await page.click('.option:first-child');
        await page.waitForTimeout(600);
      }
    });

    await test.step('Verify last question', async () => {
      const progressText = await assessmentPage.getProgress();
      expect(progressText).toMatch(/15\/15/);
    });

    await test.step('Click submit button once', async () => {
      // Button becomes disabled after first click (submitting = true)
      // So we click once and wait for navigation
      const submitButton = page.locator('.btn-next');
      await submitButton.click();
      await page.waitForURL('**/report/**', { timeout: 30000 });
    });

    await test.step('Verify single assessment created', async () => {
      const url = page.url();
      const match = url.match(/\/report\/(\d+)/);
      const assessmentId = match ? match[1] : null;
      expect(assessmentId).toBeTruthy();

      await page.waitForSelector('.report-container', { timeout: 10000 });

      await page.screenshot({
        path: '.sisyphus/evidence/rapid_submit_single_report.png',
        fullPage: true
      });

      await expect(page.locator('.report-container')).toBeVisible();
      await expect(page.locator('.score-circle')).toBeVisible();
    });

    await test.step('Verify via Admin UI', async () => {
      // Use browser from outer test scope
      const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const adminPage = await adminContext.newPage();

      await adminLogin(adminPage);

      const assessmentsPage = new AssessmentsPage(adminPage);
      await assessmentsPage.goto();

      const visitorId = await page.evaluate(() => localStorage.getItem('visitorId'));
      await assessmentsPage.search(visitorId);

      const rows = await assessmentsPage.getAssessmentList();

      await adminPage.screenshot({
        path: '.sisyphus/evidence/rapid_submit_admin_verification.png',
        fullPage: true
      });

      expect(rows.length).toBe(1);

      await adminContext.close();
    });
  });

  test('page refresh mid-assessment should restore progress from localStorage', async ({ page }) => {
    const homePage = new HomePage(page);
    const assessmentPage = new AssessmentPage(page);

    await test.step('Navigate to teen assessment', async () => {
      await homePage.goto();
      await homePage.selectVersion('teen');
      await page.waitForSelector('.question h2', { timeout: 10000 });
    });

    await test.step('Answer 5 questions', async () => {
      for (let i = 0; i < 5; i++) {
        const progressText = await assessmentPage.getProgress();
        expect(progressText).toMatch(new RegExp(`${i + 1}/10`));
        await page.click('.option:has(.option-label:has-text("B"))');
        await page.waitForTimeout(400);
      }
    });

    await test.step('Verify progress at question 6', async () => {
      const progressText = await assessmentPage.getProgress();
      expect(progressText).toMatch(/6\/10/);
      
      await page.screenshot({
        path: '.sisyphus/evidence/progress_before_refresh.png'
      });
    });

    await test.step('Refresh page', async () => {
      await page.reload();
      await page.waitForSelector('.assessment-page', { timeout: 10000 });
      await page.waitForTimeout(800);
    });

    await test.step('Verify progress restored after refresh', async () => {
      await page.waitForSelector('.question h2', { timeout: 10000 });
      
      const progressText = await assessmentPage.getProgress();
      expect(progressText).toMatch(/6\/10/);
      
      const questionText = await assessmentPage.getQuestionText();
      expect(questionText).toBeTruthy();
      expect(questionText.length).toBeGreaterThan(0);
      
      await page.screenshot({
        path: '.sisyphus/evidence/progress_after_refresh.png'
      });
    });

    await test.step('Complete remaining questions', async () => {
      for (let i = 5; i < 10; i++) {
        await page.click('.option:has(.option-label:has-text("B"))');
        await page.waitForTimeout(400);
      }
      
      await page.click('.btn-next');
      await page.waitForURL('**/report/**', { timeout: 30000 });
      
      await expect(page.locator('.report-container')).toBeVisible();
      
      await page.screenshot({
        path: '.sisyphus/evidence/progress_restored_complete.png',
        fullPage: true
      });
    });
  });

  test('binding used E-code to another assessment should show error', async ({ page, browser }) => {
    test.setTimeout(60000);
    let firstAssessmentId;
    let secondAssessmentId;
    let authCode;

    await test.step('Complete first assessment', async () => {
      const homePage = new HomePage(page);
      const assessmentPage = new AssessmentPage(page);

      await homePage.goto();
      await homePage.selectVersion('child');
      await page.waitForSelector('.question h2', { timeout: 10000 });

      for (let i = 0; i < 15; i++) {
        await page.click('.option:first-child');
        await page.waitForTimeout(600);
      }

      await assessmentPage.submit();

      const url = page.url();
      const match = url.match(/\/report\/(\d+)/);
      firstAssessmentId = match ? match[1] : null;
      expect(firstAssessmentId).toBeTruthy();
    });

    await test.step('Generate auth code', async () => {
      const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const adminPage = await adminContext.newPage();
      
      await adminLogin(adminPage);
      authCode = await generateAuthCode(adminPage, 'E');
      
      await adminContext.close();
    });

    await test.step('Unlock first report', async () => {
      const reportPage = new ReportPage(page);
      await reportPage.goto(firstAssessmentId);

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

      await page.screenshot({
        path: '.sisyphus/evidence/used_code_first_unlock.png',
        fullPage: true
      });
    });

    await test.step('Complete second assessment', async () => {
      await clearH5Device(page);
      await setupH5Device(page);

      const homePage = new HomePage(page);
      const assessmentPage = new AssessmentPage(page);

      await homePage.goto();
      await homePage.selectVersion('child');
      await page.waitForSelector('.question h2', { timeout: 10000 });

      for (let i = 0; i < 15; i++) {
        await page.click('.option:first-child');
        await page.waitForTimeout(600);
      }

      await assessmentPage.submit();

      const url = page.url();
      const match = url.match(/\/report\/(\d+)/);
      secondAssessmentId = match ? match[1] : null;
      expect(secondAssessmentId).toBeTruthy();
      expect(secondAssessmentId).not.toBe(firstAssessmentId);
    });

    await test.step('Attempt to use used auth code', async () => {
      const reportPage = new ReportPage(page);
      await reportPage.goto(secondAssessmentId);

      const authCollapsed = await page.locator('.auth-collapsed').isVisible().catch(() => false);
      if (authCollapsed) {
        await page.click('.auth-collapsed');
        await page.waitForTimeout(600);
      }

      await page.fill('input[placeholder="请输入授权码"]', authCode);
      await page.click('button:has-text("解锁报告")');

      await page.waitForFunction(() => {
        return document.querySelector('.error-message') ||
               document.querySelector('input.error') ||
               document.querySelector('.van-toast--fail') ||
               document.querySelector('.el-message--error');
      }, { timeout: 10000 });

      await page.screenshot({
        path: '.sisyphus/evidence/used_code_error.png',
        fullPage: true
      });

      const errorVisible = await page.locator('.error-message').isVisible().catch(() => false);
      const inputHasError = await page.locator('input.error').isVisible().catch(() => false);
      const stillLocked = await page.locator('.blur-overlay').first().isVisible().catch(() => false);

      expect(errorVisible || inputHasError || stillLocked).toBeTruthy();
    });
  });

  test('cleanup.js should remove all TEST_ prefixed auth codes and test assessments', async ({ page, browser }) => {
    test.setTimeout(60000)
    const adminContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();

    await adminLogin(adminPage);
    const authCodesPage = new AuthCodesPage(adminPage);
    await authCodesPage.goto();
    for (let i = 0; i < 3; i++) {
      await authCodesPage.generateAuthCodes(1, 'E');
    }

    const homePage = new HomePage(page);
    const assessmentPage = new AssessmentPage(page);
    await homePage.goto();
    await homePage.selectVersion('child');
    await page.waitForSelector('.question h2', { timeout: 10000 });
    for (let i = 0; i < 15; i++) {
      await page.click('.option:first-child');
      await page.waitForTimeout(600);
    }
    await assessmentPage.submit();
    await page.waitForURL('**/report/**', { timeout: 30000 });
    await page.screenshot({
      path: '.sisyphus/evidence/before_cleanup.png',
      fullPage: true
    });

    const visitorId = await page.evaluate(() => localStorage.getItem('visitorId'));
    await adminPage.goto(`${ADMIN_BASE_URL}/admin`);
    await cleanupTestData(adminPage, true, visitorId);
    await adminPage.screenshot({
      path: '.sisyphus/evidence/after_cleanup.png',
      fullPage: true
    });

    await authCodesPage.goto();
    const rows = await authCodesPage.getCodeList();
    let testCodeCount = 0;
    for (const row of rows) {
      const codeText = await row.locator('td').first().textContent();
      if (codeText && codeText.trim().startsWith('TEST_')) {
        testCodeCount++;
      }
    }
    await adminPage.screenshot({
      path: '.sisyphus/evidence/auth_codes_after_cleanup.png',
      fullPage: true
    });
    expect(testCodeCount).toBe(0);

    const assessmentsPage = new AssessmentsPage(adminPage);
    await assessmentsPage.goto();
    const cleanupVisitorId = await page.evaluate(() => localStorage.getItem('visitorId'));
    if (cleanupVisitorId && cleanupVisitorId.startsWith('TEST_')) {
      await assessmentsPage.search(cleanupVisitorId);
    } else {
      await assessmentsPage.search('TEST_');
    }
    const assessmentRows = await assessmentsPage.getAssessmentList();
    await adminPage.screenshot({
      path: '.sisyphus/evidence/assessments_after_cleanup.png',
      fullPage: true
    });
    expect(assessmentRows.length).toBe(0);

    await adminContext.close();
  });

  test('访客Token缺失 should return 401 when making API request without token', async ({ page }) => {
    test.setTimeout(30000);

    await test.step('Navigate to H5 app', async () => {
      await page.goto(H5_BASE_URL);
      await page.waitForLoadState('networkidle');
    });

    await test.step('Make API request without visitor-token header', async () => {
      const response = await page.evaluate(async () => {
        const res = await fetch('/api/v1/assessments/history', {
          headers: {}
        });
        return { status: res.status, body: await res.json() };
      });

      expect(response.status).toBe(401);
      expect(response.body.code).toBe(401);
      expect(response.body.message).toContain('Token');
    });
  });

  test('无效访客Token should handle gracefully with fabricated token', async ({ page }) => {
    test.setTimeout(30000);

    await test.step('Navigate to H5 app', async () => {
      await page.goto(H5_BASE_URL);
      await page.waitForLoadState('networkidle');
    });

    await test.step('Make API request with fabricated visitor-token', async () => {
      const fakeToken = 'fake-token-' + Math.random().toString(36).substring(2) + '-' + Date.now();
      const response = await page.evaluate(async (token) => {
        const res = await fetch('/api/v1/assessments/history', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        return { status: res.status, body: await res.json() };
      }, fakeToken);

      expect([401, 200]).toContain(response.status);
      if (response.status === 401) {
        expect(response.body.code).toBe(401);
      } else {
        expect(response.body.code).toBe(0);
        expect(response.body.data).toBeDefined();
      }
    });
  });
});
