const { test, expect } = require('@playwright/test')
const { LoginPage } = require('../../../page-objects/admin/LoginPage')
const { LayoutPage } = require('../../../page-objects/admin/LayoutPage')
const { AdminsPage } = require('../../../page-objects/admin/AdminsPage')

const SUPERADMIN_USER = { username: 'admin', password: 'admin123' }
const TEST_ADMIN_PASSWORD = 'test123456'
const NEW_PASSWORD = 'newpass123456'

function generateTestUsername() {
  return `TEST_${Date.now()}_pwd`
}

test.describe('密码修改流程', () => {
  let loginPage
  let layoutPage
  let adminsPage
  let testUsername
  let passwordChanged = false

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page)
    layoutPage = new LayoutPage(page)
    adminsPage = new AdminsPage(page)
    testUsername = generateTestUsername()
    passwordChanged = false

    // Login as superadmin, create TEST_ admin
    await loginPage.goto()
    await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password)
    await adminsPage.goto()
    await adminsPage.clickCreateAdmin()
    await adminsPage.fillCreateForm(testUsername, TEST_ADMIN_PASSWORD, false)
    await adminsPage.submitCreateForm()
    await adminsPage.waitForSuccessMessage()

    // Logout superadmin, login as TEST_ admin
    await layoutPage.logout()
    await loginPage.goto()
    await loginPage.login(testUsername, TEST_ADMIN_PASSWORD)
    await layoutPage.waitForPageLoad()
  })

  test.afterEach(async ({ page }, testInfo) => {
    // Restore password if changed, then cleanup admin
    if (passwordChanged) {
      try {
        await layoutPage.openPasswordDialog()
        await layoutPage.fillPasswordForm(NEW_PASSWORD, TEST_ADMIN_PASSWORD, TEST_ADMIN_PASSWORD)
        await layoutPage.submitPassword()
        await page.waitForSelector('.el-message--success', { timeout: 5000 }).catch(() => {})
      } catch (e) {
        // Password restore failed, admin will be cleaned up by superadmin
      }
    }

    // Login as superadmin and delete TEST_ admin
    try {
      await loginPage.goto()
      await loginPage.login(SUPERADMIN_USER.username, SUPERADMIN_USER.password)
      await adminsPage.goto()
      await page.waitForTimeout(500)
      const deleted = await adminsPage.clickDelete(testUsername)
      if (deleted) {
        await adminsPage.confirmDelete()
        await page.waitForTimeout(500)
      }
    } catch (e) {
      // Cleanup failed, TEST_ data handled by global teardown
    }

    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/${testInfo.title.replace(/\s+/g, '_')}_failure.png`
      })
    }
  })

  test('正常修改密码', async ({ page }) => {
    // Open password dialog and fill form
    await layoutPage.openPasswordDialog()
    await layoutPage.fillPasswordForm(TEST_ADMIN_PASSWORD, NEW_PASSWORD, NEW_PASSWORD)
    await layoutPage.submitPassword()

    // Verify success message
    await page.waitForSelector('.el-message--success', { timeout: 5000 })
    const successMsg = await page.locator('.el-message--success').first().textContent()
    expect(successMsg).toBeTruthy()
    passwordChanged = true

    // Logout and login with new password
    await layoutPage.logout()
    await loginPage.goto()
    await loginPage.login(testUsername, NEW_PASSWORD)
    await expect(page.locator('aside')).toBeVisible()
  })

  test('旧密码错误', async ({ page }) => {
    await layoutPage.openPasswordDialog()
    await layoutPage.fillPasswordForm('wrong_old_password', NEW_PASSWORD, NEW_PASSWORD)
    await layoutPage.submitPassword()

    // Verify error message
    await page.waitForSelector('.el-message--error', { timeout: 5000 })
    const errorMsg = await page.locator('.el-message--error').first().textContent()
    expect(errorMsg).toBeTruthy()

    // Dialog should stay open
    await expect(page.locator('.el-dialog')).toBeVisible()
  })

  test('新密码过短', async ({ page }) => {
    await layoutPage.openPasswordDialog()
    await layoutPage.fillPasswordForm(TEST_ADMIN_PASSWORD, '123', '123')
    await layoutPage.submitPassword()

    // Form validation should block submit — look for validation error
    await page.waitForSelector('.el-form-item__error', { timeout: 3000 })
    const validationError = await page.locator('.el-form-item__error').first().textContent()
    expect(validationError).toBeTruthy()

    // Dialog should still be visible (no API call made)
    await expect(page.locator('.el-dialog')).toBeVisible()
  })

  test('取消修改', async ({ page }) => {
    await layoutPage.openPasswordDialog()
    await layoutPage.fillPasswordForm(TEST_ADMIN_PASSWORD, NEW_PASSWORD, NEW_PASSWORD)
    await layoutPage.cancelPassword()

    // Dialog should be closed
    await expect(page.locator('.el-dialog')).not.toBeVisible()

    // Login with OLD password should still work — logout then re-login
    await layoutPage.logout()
    await loginPage.goto()
    await loginPage.login(testUsername, TEST_ADMIN_PASSWORD)
    await expect(page.locator('aside')).toBeVisible()
  })

  test('修改后重新登录', async ({ page }) => {
    // Change password
    await layoutPage.openPasswordDialog()
    await layoutPage.fillPasswordForm(TEST_ADMIN_PASSWORD, NEW_PASSWORD, NEW_PASSWORD)
    await layoutPage.submitPassword()
    await page.waitForSelector('.el-message--success', { timeout: 5000 })
    passwordChanged = true

    // Logout
    await layoutPage.logout()

    // Login with new password and verify dashboard loads
    await loginPage.goto()
    await loginPage.login(testUsername, NEW_PASSWORD)
    await expect(page.locator('aside')).toBeVisible()
    await expect(page.locator('.nav-item:has-text("仪表盘")')).toBeVisible()

    // Restore original password in afterEach via passwordChanged flag
  })
})
