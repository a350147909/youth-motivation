const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../../../page-objects/admin/LoginPage');
const { LayoutPage } = require('../../../page-objects/admin/LayoutPage');
const { AdminsPage } = require('../../../page-objects/admin/AdminsPage');

const ADMIN_BASE_URL = 'http://localhost:3002';
const SUPERADMIN_USER = { username: 'admin', password: 'admin123' };

test.describe('普通管理员权限测试', () => {
  let loginPage;
  let layoutPage;
  let adminsPage;
  let testAdminUsername;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    layoutPage = new LayoutPage(page);
    adminsPage = new AdminsPage(page);
    testAdminUsername = `TEST_${Date.now()}_perm`;

    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    await adminsPage.clickCreateAdmin();
    await adminsPage.fillCreateForm(testAdminUsername, 'test123', false);
    await adminsPage.submitCreateForm();
    await adminsPage.waitForSuccessMessage();

    await loginPage.goto();
    await loginPage.login(testAdminUsername, 'test123');
    await layoutPage.waitForPageLoad();
  });

  test.afterEach(async ({ page }, testInfo) => {
    try {
      await loginPage.goto();
      await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
      await adminsPage.goto();
      await page.waitForTimeout(500);
      const deleted = await adminsPage.clickDelete(testAdminUsername);
      if (deleted) {
        await adminsPage.confirmDelete();
        await page.waitForTimeout(500);
      }
    } catch {
      // TEST_ data handled by global teardown
    }

    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`
      }).catch(() => {});
    }
  });

  test('普通管理员菜单可见性', async ({ page }) => {
    await expect(page.locator('.nav-item:has-text("仪表盘")')).toBeVisible();
    await expect(page.locator('.nav-item:has-text("授权码")')).toBeVisible();
    await expect(page.locator('.nav-item:has-text("用户")')).toBeVisible();
    await expect(page.locator('.nav-item:has-text("评测")')).toBeVisible();

    await expect(page.locator('.nav-item:has-text("管理员")')).not.toBeVisible();
  });

  test('跨页面导航', async ({ page }) => {
    await layoutPage.clickNavItem('仪表盘');
    await expect(page.locator('.page-title:has-text("仪表盘")')).toBeVisible();

    await layoutPage.clickNavItem('授权码');
    await expect(page.locator('.card-header span:has-text("授权码管理")')).toBeVisible();

    await layoutPage.clickNavItem('用户');
    await expect(page.locator('.card-header span:has-text("用户管理")')).toBeVisible();

    await layoutPage.clickNavItem('评测');
    await expect(page.locator('.card-header span:has-text("测评管理")')).toBeVisible();

    await expect(page.locator('.el-message--error')).not.toBeVisible();
  });

  test('超级管理员功能受限', async ({ page }) => {
    await page.goto(`${ADMIN_BASE_URL}/admin/admins`);
    await page.waitForLoadState('networkidle');

    await expect(page.locator('.page-title:has-text("仪表盘")')).toBeVisible();
    await expect(page).not.toHaveURL(/\/admins/);
  });

  test('普通管理员操作范围', async ({ page }) => {
    await layoutPage.clickNavItem('授权码');
    await expect(page.locator('.card-header span:has-text("授权码管理")')).toBeVisible();
    await expect(page.locator('button:has-text("生成授权码")')).toBeVisible();

    await page.goto(`${ADMIN_BASE_URL}/admin/admins`);
    await page.waitForLoadState('networkidle');

    await expect(page.locator('.page-title:has-text("仪表盘")')).toBeVisible();
    await expect(page.locator('button:has-text("新增管理员")')).not.toBeVisible();
  });
});
