const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../../../page-objects/admin/LoginPage');
const { AdminsPage } = require('../../../page-objects/admin/AdminsPage');

const ADMIN_BASE_URL = 'http://localhost:3002';
const SUPERADMIN_USER = { username: 'admin', password: 'admin123' };

function generateTestUsername() {
  return `TEST_${Date.now()}_admin`;
}

test.describe('Admin User Management - Permission Tests', () => {
  let loginPage;
  let adminsPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    adminsPage = new AdminsPage(page);
  });

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`
      });
    }
  });

  test('Superadmin sees 管理员管理 menu in sidebar', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await expect(page.locator('aside')).toBeVisible();
    await expect(page.locator('.nav-item:has-text("管理员")')).toBeVisible();
  });

  test('Superadmin can access /admins page', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();
    await expect(page.locator('.el-table')).toBeVisible();
    await expect(page.locator('.card-header span:has-text("管理员管理")')).toBeVisible();
  });

  test('Admin list displays role tags (超级管理员/普通管理员)', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    const roleTags = await adminsPage.getRoleTags();
    expect(roleTags.length).toBeGreaterThan(0);

    const tagTexts = await Promise.all(roleTags.map(tag => tag.textContent()));
    expect(tagTexts.some(t => t.includes('超级管理员') || t.includes('普通管理员'))).toBe(true);

    await page.screenshot({ path: '.sisyphus/evidence/admin-role-tags.png' });
  });

  test('Superadmin sees 创建管理员 button', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();
    await expect(page.locator('button:has-text("新增管理员")')).toBeVisible();
  });

  test('Superadmin sees operation column (reset password, delete buttons)', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    const rows = await page.locator('.el-table__body .el-table__row').all();
    let foundOpButtons = false;
    for (const row of rows) {
      const resetBtn = row.locator('button:has-text("重置密码")');
      if (await resetBtn.isVisible().catch(() => false)) {
        foundOpButtons = true;
        break;
      }
    }
    expect(foundOpButtons).toBe(true);
  });
});

test.describe('Admin User Management - Regular Admin Permissions', () => {
  let loginPage
  let adminsPage

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page)
    adminsPage = new AdminsPage(page)
  })

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`
      })
    }
  })

  test('Regular admin cannot see 管理员管理 menu in sidebar', async ({ page }) => {
    const testRegularAdmin = `TEST_${Date.now()}_reg1`

    await loginPage.goto()
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password)
    await adminsPage.goto()

    await adminsPage.clickCreateAdmin()
    await adminsPage.fillCreateForm(testRegularAdmin, 'test123', false)
    await adminsPage.submitCreateForm()
    await adminsPage.waitForSuccessMessage()

    await loginPage.goto()
    await loginPage.login(testRegularAdmin, 'test123')
    await expect(page.locator('aside')).toBeVisible()
    await expect(page.locator('.nav-item:has-text("管理员")')).not.toBeVisible()
  })

  test('Regular admin sees only 仪表盘, 授权码, 用户, 评测 menus', async ({ page }) => {
    const testRegularAdmin = `TEST_${Date.now()}_reg2`

    await loginPage.goto()
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password)
    await adminsPage.goto()

    await adminsPage.clickCreateAdmin()
    await adminsPage.fillCreateForm(testRegularAdmin, 'test123', false)
    await adminsPage.submitCreateForm()
    await adminsPage.waitForSuccessMessage()

    await loginPage.goto()
    await loginPage.login(testRegularAdmin, 'test123')

    await expect(page.locator('.nav-item:has-text("仪表盘")')).toBeVisible()
    await expect(page.locator('.nav-item:has-text("授权码")')).toBeVisible()
    await expect(page.locator('.nav-item:has-text("用户")')).toBeVisible()
    await expect(page.locator('.nav-item:has-text("评测")')).toBeVisible()
    await expect(page.locator('.nav-item:has-text("管理员")')).not.toBeVisible()
  })
})

test.describe('Admin User Management - CRUD Tests', () => {
  let loginPage
  let adminsPage
  const createdAdmins = []

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page)
    adminsPage = new AdminsPage(page)
  })

  test.afterEach(async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);

    for (const username of createdAdmins) {
      try {
        await adminsPage.goto();
        await page.waitForTimeout(500);
        const deleted = await adminsPage.clickDelete(username);
        if (deleted) {
          await adminsPage.confirmDelete();
          await page.waitForTimeout(500);
        }
      } catch (e) {
        console.log(`Failed to cleanup admin: ${username}`);
      }
    }
    createdAdmins.length = 0;
  });

  test('Create new regular admin with TEST_ prefix', async ({ page }) => {
    const testUsername = `TEST_${Date.now()}_regular`;
    createdAdmins.push(testUsername);

    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    await adminsPage.clickCreateAdmin();
    await expect(page.locator('.el-dialog')).toBeVisible();

    await adminsPage.fillCreateForm(testUsername, 'test123', false);
    await adminsPage.submitCreateForm();

    await adminsPage.waitForSuccessMessage();
    const successMsg = await adminsPage.getSuccessMessage();
    expect(successMsg).toContain('成功');

    await page.screenshot({ path: '.sisyphus/evidence/admin-created-regular.png' });

    await adminsPage.goto();
    const rows = await adminsPage.getAdminList();
    const found = await Promise.all(rows.map(async row => {
      const uname = await adminsPage.getUsernameForRow(row);
      return uname === testUsername;
    }));
    expect(found.some(f => f)).toBe(true);
  });

  test('Create new superadmin with TEST_ prefix', async ({ page }) => {
    const testUsername = `TEST_${Date.now()}_superadmin`;
    createdAdmins.push(testUsername);

    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    await adminsPage.clickCreateAdmin();
    await expect(page.locator('.el-dialog')).toBeVisible();

    await adminsPage.fillCreateForm(testUsername, 'test123', true);
    await adminsPage.submitCreateForm();

    await adminsPage.waitForSuccessMessage();
    const successMsg = await adminsPage.getSuccessMessage();
    expect(successMsg).toContain('成功');

    await page.screenshot({ path: '.sisyphus/evidence/admin-created-superadmin.png' });
  });

  test('Create admin form validation - empty username', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    await adminsPage.clickCreateAdmin();
    await expect(page.locator('.el-dialog')).toBeVisible();

    await page.fill('input[placeholder="请输入密码（至少6位）"]', 'test123');
    await page.fill('input[placeholder="请再次输入密码"]', 'test123');
    await page.locator('.el-dialog button:has-text("创建")').click();

    await page.waitForSelector('.el-form-item__error', { timeout: 3000 });
    const error = await adminsPage.getValidationError();
    expect(error).toBeTruthy();

    await page.screenshot({ path: '.sisyphus/evidence/admin-validation-empty-username.png' });
  });

  test('Create admin form validation - password too short', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    await adminsPage.clickCreateAdmin();
    await expect(page.locator('.el-dialog')).toBeVisible();

    await page.fill('input[placeholder="请输入用户名（3-50字符）"]', 'testshort');
    await page.fill('input[placeholder="请输入密码（至少6位）"]', '123');
    await page.fill('input[placeholder="请再次输入密码"]', '123');
    await page.locator('.el-dialog button:has-text("创建")').click();

    await page.waitForSelector('.el-form-item__error', { timeout: 3000 });
    const error = await adminsPage.getValidationError();
    expect(error).toBeTruthy();

    await page.screenshot({ path: '.sisyphus/evidence/admin-validation-short-password.png' });
  });

  test('Create admin form validation - password mismatch', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    await adminsPage.clickCreateAdmin();
    await expect(page.locator('.el-dialog')).toBeVisible();

    await page.fill('input[placeholder="请输入用户名（3-50字符）"]', 'testmismatch');
    await page.fill('input[placeholder="请输入密码（至少6位）"]', 'test123');
    await page.fill('input[placeholder="请再次输入密码"]', 'test456');
    await page.locator('.el-dialog button:has-text("创建")').click();

    await page.waitForSelector('.el-form-item__error', { timeout: 3000 });
    const error = await adminsPage.getValidationError();
    expect(error).toBeTruthy();

    await page.screenshot({ path: '.sisyphus/evidence/admin-validation-mismatch.png' });
  });

  test('Reset password for regular admin', async ({ page }) => {
    const testUsername = `TEST_${Date.now()}_resetpwd`;
    createdAdmins.push(testUsername);

    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    await adminsPage.clickCreateAdmin();
    await adminsPage.fillCreateForm(testUsername, 'original123', false);
    await adminsPage.submitCreateForm();
    await adminsPage.waitForSuccessMessage();

    await adminsPage.goto();
    const resetSuccess = await adminsPage.clickResetPassword(testUsername);
    expect(resetSuccess).toBe(true);

    await expect(page.locator('.el-dialog')).toBeVisible();
    await adminsPage.fillResetPasswordForm('newpassword123');
    await adminsPage.submitResetPassword();

    await adminsPage.waitForSuccessMessage();
    const successMsg = await adminsPage.getSuccessMessage();
    expect(successMsg).toContain('成功');

    await page.screenshot({ path: '.sisyphus/evidence/admin-reset-password.png' });
  });

  test('Reset password form validation', async ({ page }) => {
    const testUsername = `TEST_${Date.now()}_rpvalidation`;
    createdAdmins.push(testUsername);

    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    await adminsPage.clickCreateAdmin();
    await adminsPage.fillCreateForm(testUsername, 'test123', false);
    await adminsPage.submitCreateForm();
    await adminsPage.waitForSuccessMessage();

    await adminsPage.goto();
    await adminsPage.clickResetPassword(testUsername);
    await expect(page.locator('.el-dialog')).toBeVisible();

    await page.fill('input[placeholder="请输入新密码（至少6位）"]', '123');
    await page.fill('input[placeholder="请再次输入新密码"]', '123');
    await page.locator('.el-dialog button:has-text("确认")').click();

    await page.waitForSelector('.el-form-item__error', { timeout: 3000 });
    const error = await adminsPage.getValidationError();
    expect(error).toBeTruthy();

    await page.screenshot({ path: '.sisyphus/evidence/admin-rp-validation.png' });
  });

  test('Delete admin - cannot delete self', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    const rows = await adminsPage.getAdminList();
    for (const row of rows) {
      const uname = await adminsPage.getUsernameForRow(row);
      if (uname === SUPERADMIN_USER.username) {
        const deleteBtn = row.locator('button:has-text("删除")');
        const isDeleteVisible = await deleteBtn.isVisible().catch(() => false);
        expect(isDeleteVisible).toBe(false);
        break;
      }
    }

    await page.screenshot({ path: '.sisyphus/evidence/admin-no-delete-self.png' });
  });

  test('Delete regular admin successfully', async ({ page }) => {
    const testUsername = `TEST_${Date.now()}_delete`;
    createdAdmins.push(testUsername);

    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    await adminsPage.clickCreateAdmin();
    await adminsPage.fillCreateForm(testUsername, 'test123', false);
    await adminsPage.submitCreateForm();
    await adminsPage.waitForSuccessMessage();

    await adminsPage.goto();
    const deleteSuccess = await adminsPage.clickDelete(testUsername);
    expect(deleteSuccess).toBe(true);

    await adminsPage.confirmDelete();
    await adminsPage.waitForSuccessMessage();

    const successMsg = await adminsPage.getSuccessMessage();
    expect(successMsg).toContain('成功');

    createdAdmins.pop();

    await page.screenshot({ path: '.sisyphus/evidence/admin-deleted.png' });
  });

  test('Cancel delete admin', async ({ page }) => {
    const testUsername = `TEST_${Date.now()}_canceldelete`;

    await loginPage.goto();
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password);
    await adminsPage.goto();

    await adminsPage.clickCreateAdmin();
    await adminsPage.fillCreateForm(testUsername, 'test123', false);
    await adminsPage.submitCreateForm();
    await adminsPage.waitForSuccessMessage();

    createdAdmins.push(testUsername);

    await adminsPage.goto();
    const deleteSuccess = await adminsPage.clickDelete(testUsername);
    expect(deleteSuccess).toBe(true);

    await adminsPage.cancelDelete();
    await page.waitForTimeout(500);

    const rows = await adminsPage.getAdminList();
    const stillExists = await Promise.all(rows.map(async row => {
      const uname = await adminsPage.getUsernameForRow(row);
      return uname === testUsername;
    }));
    expect(stillExists.some(f => f)).toBe(true);

    await page.screenshot({ path: '.sisyphus/evidence/admin-delete-cancelled.png' });
  });
});