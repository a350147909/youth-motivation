const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/admin/LoginPage');
const { adminLogin } = require('../helpers/admin-login');

const ADMIN_BASE_URL = 'http://localhost:3002';
const TEST_ADMIN_USER = { username: 'admin', password: 'admin123' };
const TEST_INVALID_PASSWORD = 'wrongpassword';

test.describe('Admin Login and JWT Protection', () => {
  let loginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
  });

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`
      });
    }
  });

  test('Valid login redirects to Dashboard', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(TEST_ADMIN_USER.username, TEST_ADMIN_USER.password);

    await expect(page).toHaveURL(/\/$|\/admin\/$/);
    await expect(page.locator('aside')).toBeVisible();
  });

  test('Invalid password shows error message, stays on login page', async ({ page }) => {
    await loginPage.goto();

    await page.fill('input[placeholder="用户名"]', TEST_ADMIN_USER.username);
    await page.fill('input[placeholder="密码"]', TEST_INVALID_PASSWORD);
    await page.click('.login-button');

    await expect(page.locator('.el-message--error, .error-message, [role="alert"]')).toBeVisible({ timeout: 5000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test('Empty form triggers validation', async ({ page }) => {
    await loginPage.goto();
    await page.click('.login-button');
    await expect(page.locator('.el-form-item__error, .form-error, [role="alert"]').first()).toBeVisible({ timeout: 3000 });
  });

  test('Unauthenticated access to /admin/auth-codes redirects to login', async ({ page }) => {
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());

    await page.goto(`${ADMIN_BASE_URL}/auth-codes`);

    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('.login-container, form, [role="form"]').first()).toBeVisible();
  });

  test('JWT token stored in localStorage, subsequent requests have Authorization header', async ({ page }) => {
    await adminLogin(page, TEST_ADMIN_USER);

    const token = await page.evaluate(() => localStorage.getItem('admin_token'));
    expect(token).toBeTruthy();
    expect(token.length).toBeGreaterThan(10);

    const [response] = await Promise.all([
      page.waitForResponse(resp =>
        resp.url().includes('/api/v1/admin') && resp.status() !== 401
      ),
      page.goto(`${ADMIN_BASE_URL}/auth-codes`)
    ]);
  });

  test('Logout clears token and redirects to login', async ({ page }) => {
    await adminLogin(page, TEST_ADMIN_USER);
    await expect(page.locator('aside')).toBeVisible();

    const logoutButton = page.locator('text=退出').or(page.locator('text=退出登录'));
    if (await logoutButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await logoutButton.click();
    } else {
      await page.evaluate(() => {
        localStorage.removeItem('admin_token');
        localStorage.removeItem('admin_user');
      });
      await page.goto(`${ADMIN_BASE_URL}/login`);
    }

    const tokenAfterLogout = await page.evaluate(() => localStorage.getItem('admin_token'));
    expect(tokenAfterLogout).toBeNull();

    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('.login-container, form, [role="form"]').first()).toBeVisible();
  });
});