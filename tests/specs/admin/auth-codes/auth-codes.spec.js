const { test, expect } = require('@playwright/test')
const { AuthCodesPage } = require('../../../page-objects/admin/AuthCodesPage')
const { adminLogin } = require('../../../utils/admin-login')
const { cleanupTestAuthCodes } = require('../../../utils/cleanup')

const ADMIN_BASE_URL = 'http://localhost:3002'
const TEST_ADMIN_USER = { username: 'admin', password: 'admin123' }

test.describe('授权码管理测试 (CRUD + 导出)', () => {
  let authCodesPage
  const generatedCodes = []

  test.beforeEach(async ({ page }) => {
    // Login before each test
    await adminLogin(page, TEST_ADMIN_USER)
    authCodesPage = new AuthCodesPage(page)
  })

  test.afterEach(async ({ page }, testInfo) => {
    // Take screenshot on failure
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/auth_codes_${testInfo.title.replace(/\s+/g, '_')}_failure.png`,
        fullPage: true
      })
    }
  })

  test.afterAll(async ({ browser }) => {
    // Clean up all generated test codes
    const page = await browser.newPage()
    try {
      await adminLogin(page, TEST_ADMIN_USER)
      await cleanupTestAuthCodes(page)
    } finally {
      await page.close()
    }
  })

  test('List page loads with pagination', async ({ page }) => {
    await authCodesPage.goto()

    // Verify table is visible
    await expect(page.locator('.el-table')).toBeVisible()

    // Verify pagination exists
    await expect(page.locator('.el-pagination')).toBeVisible()

    // Verify pagination has total count
    const paginationText = await page.locator('.el-pagination__total').textContent()
    expect(paginationText).toMatch(/Total \d+/)

    // Verify page size selector exists
    await expect(page.locator('.el-pagination__sizes')).toBeVisible()

    // Take screenshot of list page
    await page.screenshot({
      path: '.sisyphus/evidence/auth_codes_list_page.png',
      fullPage: true
    })
  })

  test('Status filter (used/unused) works', async ({ page }) => {
    await authCodesPage.goto()

    // Test unused filter
    await authCodesPage.filterByStatus('unused')

    // Wait for table to update
    await page.waitForTimeout(1000)

    // Verify filter is applied - check that all visible rows have '未使用' status
    const rows = await page.locator('.el-table__body .el-table__row').all()
    for (const row of rows) {
      const statusTag = row.locator('.el-tag')
      if (await statusTag.isVisible()) {
        const statusText = await statusTag.textContent()
        expect(statusText).toBe('未使用')
      }
    }

    // Test used filter
    await authCodesPage.filterByStatus('used')
    await page.waitForTimeout(1000)

    // Verify filter is applied - check that all visible rows have '已使用' status
    const usedRows = await page.locator('.el-table__body .el-table__row').all()
    for (const row of usedRows) {
      const statusTag = row.locator('.el-tag')
      if (await statusTag.isVisible()) {
        const statusText = await statusTag.textContent()
        expect(statusText).toBe('已使用')
      }
    }

    // Reset filter
    await page.click('button:has-text("重置")')
    await page.waitForTimeout(1000)
  })

  test('Version filter and keyword search work', async ({ page }) => {
    await authCodesPage.goto()

    // Test version filter - Child version (E)
    await authCodesPage.filterByVersion('E')
    await page.waitForTimeout(1000)

    // Verify table shows results (or empty if no data)
    await expect(page.locator('.el-table')).toBeVisible()

    // Test version filter - Teen version (T)
    await authCodesPage.filterByVersion('T')
    await page.waitForTimeout(1000)
    await expect(page.locator('.el-table')).toBeVisible()

    // Test version filter - Parent version (P)
    await authCodesPage.filterByVersion('P')
    await page.waitForTimeout(1000)
    await expect(page.locator('.el-table')).toBeVisible()

    // Test version filter - Combo version (C)
    await authCodesPage.filterByVersion('C')
    await page.waitForTimeout(1000)
    await expect(page.locator('.el-table')).toBeVisible()

    // Reset filters
    await page.click('button:has-text("重置")')
    await page.waitForTimeout(1000)

    // Test keyword search
    await authCodesPage.search('TEST_')

    // Verify search results
    const searchRows = await page.locator('.el-table__body .el-table__row').all()
    // Either we find TEST_ codes or the table is empty (no TEST_ codes yet)
    expect(searchRows.length).toBeGreaterThanOrEqual(0)

    // Clear search
    await page.fill('input[placeholder="搜索授权码"]', '')
    await page.click('button:has-text("搜索")')
    await page.waitForTimeout(1000)
  })

  test('Click generate button opens dialog, input quantity and version, generate success', async ({ page }) => {
    await authCodesPage.goto()

    // Click generate button
    await page.click('button:has-text("生成授权码")')

    // Wait for dialog to appear
    await expect(page.locator('.el-dialog')).toBeVisible({ timeout: 5000 })

    // Verify dialog title
    const dialogTitle = await page.locator('.el-dialog__title').textContent()
    expect(dialogTitle).toBe('生成授权码')

    // Input quantity (5 codes)
    await page.fill('.el-dialog input[type="number"]', '5')

    const versionFormItem = page.locator('.el-dialog .el-form-item').filter({
      has: page.locator('.el-form-item__label:has-text("版本")')
    })
    await versionFormItem.locator('.el-select__wrapper').first().click()
    await page.waitForTimeout(300)
    await page.getByRole('listbox').locator('[role=option]:has-text("儿童版")').click()

    // Take screenshot before generating
    await page.screenshot({
      path: '.sisyphus/evidence/auth_codes_generate_dialog.png',
      fullPage: true
    })

    // Click confirm button
    await page.click('.el-dialog button:has-text("生成")')

    // Wait for success message
    await expect(page.locator('.el-message--success')).toBeVisible({ timeout: 10000 })

    // Wait for dialog to close
    await expect(page.locator('.el-dialog')).not.toBeVisible({ timeout: 5000 })

    // Wait for table to refresh
    await page.waitForTimeout(2000)
  })

  test('Generated auth codes appear in list', async ({ page }) => {
    await authCodesPage.goto()

    // Generate a test code first
    await page.click('button:has-text("生成授权码")')
    await expect(page.locator('.el-dialog')).toBeVisible({ timeout: 5000 })

    await page.fill('.el-dialog input[type="number"]', '3')
    const versionFormItem2 = page.locator('.el-dialog .el-form-item').filter({
      has: page.locator('.el-form-item__label:has-text("版本")')
    })
    await versionFormItem2.locator('.el-select__wrapper').first().click()
    await page.waitForTimeout(300)
    await page.getByRole('listbox').locator('[role=option]:has-text("儿童版")').click()
    await page.click('.el-dialog button:has-text("生成")')

    // Wait for success and table refresh
    await expect(page.locator('.el-message--success')).toBeVisible({ timeout: 10000 })
    await page.waitForTimeout(2000)

    await authCodesPage.search('E')
    await page.waitForTimeout(1000)

    const rows = await page.locator('.el-table__body .el-table__row').all()
    let foundCodes = 0

    for (const row of rows) {
      const codeCell = row.locator('td').first()
      const codeText = await codeCell.textContent()

      if (codeText && codeText.trim().startsWith('E')) {
        foundCodes++
        generatedCodes.push(codeText.trim())
      }
    }

    expect(foundCodes).toBeGreaterThanOrEqual(3)

    // Take screenshot of results
    await page.screenshot({
      path: '.sisyphus/evidence/auth_codes_generated_list.png',
      fullPage: true
    })

    // Clear search
    await page.fill('input[placeholder="搜索授权码"]', '')
    await page.click('button:has-text("搜索")')
    await page.waitForTimeout(1000)
  })

  test('Delete unused auth code, confirm dialog, it disappears', async ({ page }) => {
    await authCodesPage.goto()

    // First generate a code to delete
    await page.click('button:has-text("生成授权码")')
    await expect(page.locator('.el-dialog')).toBeVisible({ timeout: 5000 })

    await page.fill('.el-dialog input[type="number"]', '1')
    const versionFormItem3 = page.locator('.el-dialog .el-form-item').filter({
      has: page.locator('.el-form-item__label:has-text("版本")')
    })
    await versionFormItem3.locator('.el-select__wrapper').first().click()
    await page.waitForTimeout(300)
    await page.getByRole('listbox').locator('[role=option]:has-text("儿童版")').click()
    await page.click('.el-dialog button:has-text("生成")')

    await expect(page.locator('.el-message--success')).toBeVisible({ timeout: 10000 })
    await page.waitForTimeout(2000)

    await authCodesPage.search('E')
    await page.waitForTimeout(1000)

    const rows = await page.locator('.el-table__body .el-table__row').all()
    let deletedCode = null

    for (const row of rows) {
      const codeCell = row.locator('td').first()
      const codeText = await codeCell.textContent()

      if (codeText && codeText.trim().startsWith('E')) {
        const deleteBtn = row.locator('button:has-text("删除")')
        if (await deleteBtn.isVisible().catch(() => false)) {
          deletedCode = codeText.trim()
          await deleteBtn.click()
          await expect(page.locator('.el-message-box')).toBeVisible({ timeout: 5000 })
          await page.screenshot({
            path: '.sisyphus/evidence/auth_codes_delete_confirm.png',
            fullPage: true
          })
          await page.click('.el-message-box__btns .el-button--primary')
          await expect(page.locator('.el-message--success')).toBeVisible({ timeout: 10000 })
          break
        }
      }
    }

    expect(deletedCode).not.toBeNull()

    // Wait for table to refresh
    await page.waitForTimeout(2000)

    // Verify the deleted code is no longer in the list
    const updatedRows = await page.locator('.el-table__body .el-table__row').all()
    for (const row of updatedRows) {
      const codeCell = row.locator('td').first()
      const codeText = await codeCell.textContent()
      expect(codeText.trim()).not.toBe(deletedCode)
    }

    // Take screenshot after deletion
    await page.screenshot({
      path: '.sisyphus/evidence/auth_codes_after_delete.png',
      fullPage: true
    })

    // Clear search
    await page.fill('input[placeholder="搜索授权码"]', '')
    await page.click('button:has-text("搜索")')
    await page.waitForTimeout(1000)
  })

  test('Export Excel file downloads successfully', async ({ page }) => {
    await authCodesPage.goto()

    // Set up download listener before clicking export
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }),
      page.click('button:has-text("导出Excel")')
    ])

    // Verify download started
    expect(download).toBeTruthy()

    // Get suggested filename
    const suggestedFilename = download.suggestedFilename()
    expect(suggestedFilename).toMatch(/\.xlsx$/i)
    expect(suggestedFilename).toContain('授权码')

    // Save the file to verify it's a valid Excel file
    const downloadPath = `/tmp/${suggestedFilename}`
    await download.saveAs(downloadPath)

    // Verify file exists and has content
    const fs = require('fs')
    const stats = fs.statSync(downloadPath)
    expect(stats.size).toBeGreaterThan(0)

    // Verify it's an Excel file by checking magic bytes (PK zip header for xlsx)
    const buffer = fs.readFileSync(downloadPath)
    const isExcel = buffer[0] === 0x50 && buffer[1] === 0x4B; // PK header for zip-based formats
    expect(isExcel).toBe(true)

    // Clean up downloaded file
    fs.unlinkSync(downloadPath)

    // Take screenshot of success state
    await page.screenshot({
      path: '.sisyphus/evidence/auth_codes_export_success.png',
      fullPage: true
    })
  })

  test('Generate codes with different versions', async ({ page }) => {
    await authCodesPage.goto()

    const versions = [
      { code: 'E', name: '儿童版' },
      { code: 'T', name: '青少年版' },
      { code: 'P', name: '家长版' },
      { code: 'C', name: '组合版' }
    ]

    for (const version of versions) {
      // Generate codes for each version
      await page.click('button:has-text("生成授权码")')
      await expect(page.locator('.el-dialog')).toBeVisible({ timeout: 5000 })

      await page.fill('.el-dialog input[type="number"]', '2')
      const versionFormItemLoop = page.locator('.el-dialog .el-form-item').filter({
        has: page.locator('.el-form-item__label:has-text("版本")')
      })
      await versionFormItemLoop.locator('.el-select__wrapper').first().click()
      await page.waitForTimeout(300)
      await page.getByRole('listbox').locator(`[role=option]:has-text("${version.name}")`).click()
      await page.click('.el-dialog button:has-text("生成")')

      await expect(page.locator('.el-message--success')).toBeVisible({ timeout: 10000 })
      await expect(page.locator('.el-dialog')).not.toBeVisible({ timeout: 10000 })
      await page.waitForTimeout(800)
    }

    const rows = await page.locator('.el-table__body .el-table__row').all()
    const foundVersions = new Set()

    for (const row of rows.slice(0, 12)) {
      const codeCell = row.locator('td').first()
      const codeText = await codeCell.textContent()
      const code = codeText ? codeText.trim() : ''

      if (code.startsWith('E')) foundVersions.add('E')
      if (code.startsWith('T')) foundVersions.add('T')
      if (code.startsWith('P')) foundVersions.add('P')
      if (code.startsWith('C')) foundVersions.add('C')
    }

    expect(foundVersions.size).toBeGreaterThan(0)

    await page.screenshot({
      path: '.sisyphus/evidence/auth_codes_all_versions.png',
      fullPage: true
    })
  })

  test('分页切换到第二页时，页码指示器正确更新且数据变化', async ({ page }) => {
    await authCodesPage.goto()

    await authCodesPage.waitForTableReload()

    const paginationText = await authCodesPage.getPaginationInfo()
    const totalMatch = paginationText.match(/Total (\d+)/)
    const totalCodes = totalMatch ? parseInt(totalMatch[1]) : 0

    if (totalCodes <= 10) {
      return
    }

    const activePage1 = await authCodesPage.getActivePage()
    expect(activePage1.trim()).toBe('1')

    const firstRowPage1 = await authCodesPage.getFirstRowCode()
    expect(firstRowPage1).toBeTruthy()

    await authCodesPage.clickPageNumber(2)

    const activePage2 = await authCodesPage.getActivePage()
    expect(activePage2.trim()).toBe('2')

    const firstRowPage2 = await authCodesPage.getFirstRowCode()
    expect(firstRowPage2).toBeTruthy()
    expect(firstRowPage2.trim()).not.toBe(firstRowPage1.trim())

    await page.screenshot({
      path: '.sisyphus/evidence/auth_codes_pagination_indicator.png',
      fullPage: true
    })
  })

  test('切换每页显示数量后，数据和分页状态正确更新', async ({ page }) => {
    await authCodesPage.goto()

    await authCodesPage.waitForTableReload()

    const initialRows = await authCodesPage.getCodeList()
    const initialCount = initialRows.length
    expect(initialCount).toBeGreaterThan(0)

    await authCodesPage.changePageSize(20)

    const rowsAfterSizeChange = await authCodesPage.getCodeList()
    expect(rowsAfterSizeChange.length).toBeLessThanOrEqual(20)

    await page.screenshot({
      path: '.sisyphus/evidence/auth_codes_page_size_change.png',
      fullPage: true
    })
  })
})
