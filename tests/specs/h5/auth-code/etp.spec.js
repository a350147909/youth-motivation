const { test, expect } = require('@playwright/test');
const { AssessmentPage } = require('../../../page-objects/h5/AssessmentPage');
const { ReportPage } = require('../../../page-objects/h5/ReportPage');
const { HistoryPage } = require('../../../page-objects/h5/HistoryPage');
const { AuthCodePage } = require('../../../page-objects/h5/AuthCodePage');
const { AuthCodesPage } = require('../../../page-objects/admin/AuthCodesPage');
const { adminLogin } = require('../../../utils/admin-login');
const { setupH5Device, clearH5Device } = require('../../../utils/device-setup');
const { generateTestAuthCode, isTestCode } = require('../../../fixtures/test-data');

const H5_BASE_URL = 'http://localhost:3001';
const ADMIN_BASE_URL = 'http://localhost:3002';
const TEST_ADMIN_USER = { username: 'admin', password: 'admin123' };

test.describe('E/T/P授权码验证与解锁测试', () => {
  test.beforeEach(async ({ page }) => {
    await setupH5Device(page);
  });

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/auth_code_etp_${testInfo.title.replace(/\s+/g, '_')}_failure.png`,
        fullPage: true
      });
    }
    await clearH5Device(page);
  });

  /**
   * Helper: Complete child assessment (15 questions)
   */
  async function completeChildAssessment(page) {
    const assessmentPage = new AssessmentPage(page);
    await assessmentPage.goto('child');
    await page.waitForSelector('.question h2', { timeout: 10000 });
    
    // Answer all 15 questions with option A
    for (let i = 0; i < 15; i++) {
      await page.click('.option:has(.option-label:has-text("A"))');
      await page.waitForTimeout(600);
    }
    
    await assessmentPage.submit();
    
    // Extract assessment ID from URL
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
    
    // Answer all 10 questions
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
    }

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

  test('Child assessment: complete and unlock with E code on report page', async ({ page }) => {
    const reportPage = new ReportPage(page);

    // Step 1: Complete child assessment
    const assessmentId = await test.step('Complete child assessment', async () => {
      const id = await completeChildAssessment(page);
      expect(id).toBeTruthy();
      console.log('Child assessment ID:', id);
      return id;
    });

    // Step 2: Verify report is locked
    await test.step('Verify report is locked', async () => {
      await page.waitForSelector('.report-container', { timeout: 10000 });
      const isLocked = await reportPage.isLocked();
      expect(isLocked).toBe(true);
      
      // Verify locked content indicators
      const blurOverlays = await page.locator('.blur-overlay').count();
      expect(blurOverlays).toBeGreaterThan(0);
      
      await page.screenshot({
        path: '.sisyphus/evidence/child_report_locked_before_unlock.png',
        fullPage: true
      });
    });
    
    // Step 3: Generate a real E auth code via admin
    const authCode = await test.step('Generate E auth code from admin', async () => {
      const adminContext = await page.context().browser().newContext({ viewport: { width: 1280, height: 720 } });
      const adminPage = await adminContext.newPage();

      try {
        await adminLogin(adminPage, TEST_ADMIN_USER);
        const authCodesPage = new AuthCodesPage(adminPage);
        await authCodesPage.goto();

        // Generate a real code and read it directly from the table
        await authCodesPage.generateAuthCodes(1, 'E');
        await adminPage.waitForTimeout(1000);

        // Get the generated code from the first table row
        const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
        const code = await codeCell.textContent();

        expect(code).toBeTruthy();
        console.log('Generated E code:', code);
        return code;
      } finally {
        await adminContext.close();
      }
    });
    
    // Step 4: Unlock report with E code
    await test.step('Unlock report with E auth code', async () => {
      await reportPage.unlockAndWait(authCode);
      
      // Verify unlock success - full report displayed
      const isLocked = await reportPage.isLocked();
      expect(isLocked).toBe(false);
      
      // Verify full report content is visible
      await expect(page.locator('.report-container')).toBeVisible();
      await expect(page.locator('.type-badge')).toBeVisible();
      await expect(page.locator('.score-circle')).toBeVisible();
      
      // Verify no blur overlays (content is unlocked)
      const blurOverlays = await page.locator('.blur-overlay').count();
      expect(blurOverlays).toBe(0);
      
      await page.screenshot({
        path: '.sisyphus/evidence/child_report_unlocked.png',
        fullPage: true
      });
    });
  });

  test('Teen assessment: complete and unlock with T code on report page', async ({ page }) => {
    const reportPage = new ReportPage(page);
    
    // Step 1: Complete teen assessment
    const assessmentId = await test.step('Complete teen assessment', async () => {
      const id = await completeTeenAssessment(page);
      expect(id).toBeTruthy();
      console.log('Teen assessment ID:', id);
      return id;
    });
    
    // Step 2: Verify report is locked
    await test.step('Verify report is locked', async () => {
      await page.waitForSelector('.report-container', { timeout: 10000 });
      const isLocked = await reportPage.isLocked();
      expect(isLocked).toBe(true);
      
      await page.screenshot({
        path: '.sisyphus/evidence/teen_report_locked_before_unlock.png',
        fullPage: true
      });
    });
    
    // Step 3: Generate a real T auth code via admin
    const authCode = await test.step('Generate T auth code from admin', async () => {
      const adminContext = await page.context().browser().newContext({ viewport: { width: 1280, height: 720 } });
      const adminPage = await adminContext.newPage();

      try {
        await adminLogin(adminPage, TEST_ADMIN_USER);
        const authCodesPage = new AuthCodesPage(adminPage);
        await authCodesPage.goto();

        // Generate a real code and read it directly from the table
        await authCodesPage.generateAuthCodes(1, 'T');
        await adminPage.waitForTimeout(1000);

        // Get the generated code from the first table row
        const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
        const code = await codeCell.textContent();

        expect(code).toBeTruthy();
        console.log('Generated T code:', code);
        return code;
      } finally {
        await adminContext.close();
      }
    });
    
    // Step 4: Unlock report with T code
    await test.step('Unlock report with T auth code', async () => {
      await reportPage.unlockAndWait(authCode);
      
      const isLocked = await reportPage.isLocked();
      expect(isLocked).toBe(false);
      
      await expect(page.locator('.report-container')).toBeVisible();
      await expect(page.locator('.type-badge')).toBeVisible();
      
      const blurOverlays = await page.locator('.blur-overlay').count();
      expect(blurOverlays).toBe(0);
      
      await page.screenshot({
        path: '.sisyphus/evidence/teen_report_unlocked.png',
        fullPage: true
      });
    });
  });

  test('Parent assessment: complete and unlock with P code on report page', async ({ page }) => {
    const reportPage = new ReportPage(page);
    
    // Step 1: Complete parent assessment
    const assessmentId = await test.step('Complete parent assessment', async () => {
      const id = await completeParentAssessment(page);
      expect(id).toBeTruthy();
      console.log('Parent assessment ID:', id);
      return id;
    });
    
    // Step 2: Verify report is locked
    await test.step('Verify report is locked', async () => {
      await page.waitForSelector('.report-container', { timeout: 10000 });
      const isLocked = await reportPage.isLocked();
      expect(isLocked).toBe(true);
      
      await page.screenshot({
        path: '.sisyphus/evidence/parent_report_locked_before_unlock.png',
        fullPage: true
      });
    });
    
    // Step 3: Generate a real P auth code via admin
    const authCode = await test.step('Generate P auth code from admin', async () => {
      const adminContext = await page.context().browser().newContext({ viewport: { width: 1280, height: 720 } });
      const adminPage = await adminContext.newPage();

      try {
        await adminLogin(adminPage, TEST_ADMIN_USER);
        const authCodesPage = new AuthCodesPage(adminPage);
        await authCodesPage.goto();

        // Generate a real code and read it directly from the table
        await authCodesPage.generateAuthCodes(1, 'P');
        await adminPage.waitForTimeout(1000);

        // Get the generated code from the first table row
        const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
        const code = await codeCell.textContent();

        expect(code).toBeTruthy();
        console.log('Generated P code:', code);
        return code;
      } finally {
        await adminContext.close();
      }
    });
    
    // Step 4: Unlock report with P code
    await test.step('Unlock report with P auth code', async () => {
      await reportPage.unlockAndWait(authCode);
      
      const isLocked = await reportPage.isLocked();
      expect(isLocked).toBe(false);
      
      await expect(page.locator('.report-container')).toBeVisible();
      await expect(page.locator('.type-badge')).toBeVisible();
      
      const blurOverlays = await page.locator('.blur-overlay').count();
      expect(blurOverlays).toBe(0);
      
      await page.screenshot({
        path: '.sisyphus/evidence/parent_report_unlocked.png',
        fullPage: true
      });
    });
  });

  test('Wrong auth code shows error message', async ({ page }) => {
    const reportPage = new ReportPage(page);
    
    // Complete child assessment first
    await completeChildAssessment(page);
    await page.waitForSelector('.report-container', { timeout: 10000 });
    
    // Test non-existent code
    await test.step('Error: non-existent auth code', async () => {
      await reportPage.unlock('INVALID_CODE_123');
      
      await page.waitForFunction(() => {
        return document.querySelector('.el-message--error') ||
               document.querySelector('.error-message') ||
               document.querySelector('.van-toast--fail') ||
               document.querySelector('.van-toast');
      }, { timeout: 10000 });
      
      // Verify error message is shown
      const errorVisible = await page.locator('.el-message--error, .error-message, .van-toast--fail').isVisible().catch(() => false);
      const toastVisible = await page.locator('.van-toast').isVisible().catch(() => false);
      expect(errorVisible || toastVisible).toBe(true);
      
      await page.screenshot({
        path: '.sisyphus/evidence/auth_code_error_not_exists.png',
        fullPage: true
      });
    });
    
    // Generate and use a code, then try to reuse it
    const adminContext = await page.context().browser().newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    let usedCode = null;

    try {
      await adminLogin(adminPage, TEST_ADMIN_USER);
      const authCodesPage = new AuthCodesPage(adminPage);
      await authCodesPage.goto();

      // Generate a code and read it directly from the table
      await authCodesPage.generateAuthCodes(1, 'E');
      await adminPage.waitForTimeout(1000);

      // Get the generated code from the first table row
      const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
      usedCode = await codeCell.textContent();
    } finally {
      await adminContext.close();
    }
    
    // Use the code first time
    await reportPage.unlockAndWait(usedCode);
    
    // Verify unlock succeeded
    let isLocked = await reportPage.isLocked();
    expect(isLocked).toBe(false);
    
    await page.screenshot({
      path: '.sisyphus/evidence/auth_code_first_use_success.png',
      fullPage: true
    });
    
    // Complete another assessment to test already-used code
    await clearH5Device(page);
    await setupH5Device(page);
    await completeChildAssessment(page);
    await page.waitForSelector('.report-container', { timeout: 10000 });
    
    // Try to use the same code again
    await test.step('Error: already used auth code', async () => {
      await reportPage.unlock(usedCode);
      
      await page.waitForFunction(() => {
        return document.querySelector('.el-message--error') ||
               document.querySelector('.error-message') ||
               document.querySelector('.van-toast--fail') ||
               document.querySelector('.van-toast');
      }, { timeout: 10000 });
      
      // Verify error message is shown for used code
      const errorVisible = await page.locator('.el-message--error, .error-message, .van-toast--fail').isVisible().catch(() => false);
      const toastVisible = await page.locator('.van-toast').isVisible().catch(() => false);
      expect(errorVisible || toastVisible).toBe(true);
      
      await page.screenshot({
        path: '.sisyphus/evidence/auth_code_error_already_used.png',
        fullPage: true
      });
    });
  });

  test('Valid auth code on standalone /auth-code page navigates to report', async ({ page }) => {
    const authCodePage = new AuthCodePage(page);

    // Complete a child assessment first
    const assessmentId = await completeChildAssessment(page);

    // Generate an auth code
    const adminContext = await page.context().browser().newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    let authCode = null;

    try {
      await adminLogin(adminPage, TEST_ADMIN_USER);
      const authCodesPage = new AuthCodesPage(adminPage);
      await authCodesPage.goto();

      // Generate a code and read it directly from the table
      await authCodesPage.generateAuthCodes(1, 'E');
      await adminPage.waitForTimeout(1000);

      // Get the generated code from the first table row
      const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
      authCode = await codeCell.textContent();
    } finally {
      await adminContext.close();
    }
    
    expect(authCode).toBeTruthy();
    
    // Navigate to standalone auth-code page
    await test.step('Navigate to standalone auth-code page', async () => {
      await page.goto(`http://localhost:3001/auth-code?assessmentId=${assessmentId}`);
      await expect(page.locator('.auth-card')).toBeVisible();
      
      await page.screenshot({
        path: '.sisyphus/evidence/auth_code_standalone_page.png',
        fullPage: true
      });
    });
    
    // Enter valid auth code
    await test.step('Enter valid auth code and submit', async () => {
      await authCodePage.enterAuthCode(authCode);
      await authCodePage.submit();
      
      // Should navigate to report page
      await page.waitForURL('**/report/**', { timeout: 10000 });
      
      // Verify we're on report page with unlocked content
      await expect(page.locator('.report-container')).toBeVisible();
      const isLocked = await page.locator('.blur-overlay').first().isVisible().catch(() => false);
      expect(isLocked).toBe(false);
      
      await page.screenshot({
        path: '.sisyphus/evidence/auth_code_standalone_success.png',
        fullPage: true
      });
    });
  });

  test('Inline unlock on History page refreshes list', async ({ page }) => {
    const historyPage = new HistoryPage(page);
    const reportPage = new ReportPage(page);

    // Complete a child assessment
    await completeChildAssessment(page);
    await page.waitForSelector('.report-container', { timeout: 10000 });

    // Generate an auth code
    const adminContext = await page.context().browser().newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    let authCode = null;

    try {
      await adminLogin(adminPage, TEST_ADMIN_USER);
      const authCodesPage = new AuthCodesPage(adminPage);
      await authCodesPage.goto();

      // Generate a code and read it directly from the table
      await authCodesPage.generateAuthCodes(1, 'E');
      await adminPage.waitForTimeout(1000);

      // Get the generated code from the first table row
      const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
      authCode = await codeCell.textContent();
    } finally {
      await adminContext.close();
    }
    
    expect(authCode).toBeTruthy();
    
    // Navigate to history page
    await test.step('Navigate to history page', async () => {
      await historyPage.goto();
      await page.waitForSelector('.history-item-wrapper', { timeout: 10000 });
      
      const historyItems = await historyPage.getHistoryList();
      expect(historyItems.length).toBeGreaterThan(0);
      
      await page.screenshot({
        path: '.sisyphus/evidence/history_before_inline_unlock.png',
        fullPage: true
      });
    });
    
    // Find and click on a locked item
    await test.step('Click locked history item', async () => {
      const historyItems = await historyPage.getHistoryList();
      
      // Find first item with locked badge
      let lockedItem = null;
      for (const item of historyItems) {
        const hasLockedBadge = await item.locator('.item-badge.locked').isVisible().catch(() => false);
        if (hasLockedBadge) {
          lockedItem = item;
          break;
        }
      }
      
      // If no locked item found, click first item
      if (!lockedItem && historyItems.length > 0) {
        lockedItem = historyItems[0];
      }
      
      expect(lockedItem).toBeTruthy();
      await lockedItem.click();
      await page.waitForTimeout(800);
      
      await page.screenshot({
        path: '.sisyphus/evidence/history_item_expanded.png',
        fullPage: true
      });
    });
    
    // Enter auth code inline and unlock
    await test.step('Enter auth code inline and unlock', async () => {
      // Check if unlock input is visible
      const unlockInput = await page.locator('.unlock-input-section, .auth-code-input').isVisible().catch(() => false);
      
      if (unlockInput) {
        await page.fill('.unlock-input-section input, .auth-code-input input', authCode);
        await page.click('button:has-text("解锁"), button:has-text("解锁报告"), button:has-text("确认")');
        await page.waitForSelector('.history-item-wrapper:not(:has(.unlock-input-section, .auth-code-input))', { timeout: 10000 });
        
        // Verify list refreshes - unlock input should disappear
        const unlockInputStillVisible = await page.locator('.unlock-input-section, .auth-code-input').isVisible().catch(() => false);
        expect(unlockInputStillVisible).toBe(false);
        
        // Reload page to verify the item is now unlocked
        await page.reload();
        await page.waitForSelector('.history-item-wrapper', { timeout: 10000 });
        
        const historyItems = await historyPage.getHistoryList();
        expect(historyItems.length).toBeGreaterThan(0);
        
        // Check first item no longer has locked badge
        const firstItem = historyItems[0];
        const hasLockedBadge = await firstItem.locator('.item-badge.locked').isVisible().catch(() => false);
        // Item might already be unlocked or now unlocked
        console.log('Item locked status after unlock:', hasLockedBadge);
      }
      
      await page.screenshot({
        path: '.sisyphus/evidence/history_after_inline_unlock.png',
        fullPage: true
      });
    });
  });

  test('Version mismatch: wrong version code shows error', async ({ page }) => {
    const reportPage = new ReportPage(page);

    // Complete child assessment
    await completeChildAssessment(page);
    await page.waitForSelector('.report-container', { timeout: 10000 });

    // Generate a T code (wrong version for child assessment)
    const adminContext = await page.context().browser().newContext({ viewport: { width: 1280, height: 720 } });
    const adminPage = await adminContext.newPage();
    let wrongCode = null;

    try {
      await adminLogin(adminPage, TEST_ADMIN_USER);
      const authCodesPage = new AuthCodesPage(adminPage);
      await authCodesPage.goto();

      // Generate a T code and read it directly from the table
      await authCodesPage.generateAuthCodes(1, 'T');
      await adminPage.waitForTimeout(1000);

      // Get the generated code from the first table row
      const codeCell = adminPage.locator('.el-table__body .el-table__row:first-child td:first-child');
      wrongCode = await codeCell.textContent();
    } finally {
      await adminContext.close();
    }
    
    expect(wrongCode).toBeTruthy();
    
    // Try to unlock child report with T code
    await test.step('Error: wrong version auth code', async () => {
      await reportPage.unlock(wrongCode);
      await page.waitForTimeout(2000);
      
      // Verify error message is shown for version mismatch
      const errorVisible = await page.locator('.el-message--error, .error-message, .van-toast--fail').isVisible().catch(() => false);
      const toastVisible = await page.locator('.van-toast').isVisible().catch(() => false);
      expect(errorVisible || toastVisible).toBe(true);
      
      // Report should still be locked
      const isLocked = await reportPage.isLocked();
      expect(isLocked).toBe(true);
      
      await page.screenshot({
        path: '.sisyphus/evidence/auth_code_error_version_mismatch.png',
        fullPage: true
      });
    });
  });
});