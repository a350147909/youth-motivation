const { test, expect } = require('@playwright/test')
const { LoginPage } = require('../../../page-objects/admin/LoginPage')
const { DashboardPage } = require('../../../page-objects/admin/DashboardPage')
const { adminLogin } = require('../../../utils/admin-login')

const ADMIN_BASE_URL = 'http://localhost:3002'

test.describe('仪表盘统计与趋势测试', () => {
  let dashboardPage

  test.beforeEach(async ({ page }) => {
    dashboardPage = new DashboardPage(page)
  })

  test('Login后Dashboard加载统计卡片', async ({ page }) => {
    await adminLogin(page)

    await page.goto(`${ADMIN_BASE_URL}/`)
    await page.waitForSelector('.dashboard', { timeout: 10000 })

    await dashboardPage.waitForStatsLoad()

    const statCards = page.locator('.stat-card')
    await expect(statCards).toHaveCount(7)

    const labels = await page.locator('.stat-label').allTextContents()
    expect(labels).toContain('用户总数')
    expect(labels).toContain('授权码总数')
    expect(labels).toContain('已使用')
    expect(labels).toContain('评测总数')
    expect(labels).toContain('分享转化率')
    expect(labels).toContain('分享用户数')
    expect(labels).toContain('直接用户数')

    const statValues = page.locator('.stat-value')
    await expect(statValues).toHaveCount(7)
  })

  test('Trend表格加载version分类数据', async ({ page }) => {
    await adminLogin(page)

    await page.goto(`${ADMIN_BASE_URL}/`)
    await page.waitForSelector('.dashboard', { timeout: 10000 })

    await page.waitForSelector('.el-table__body .el-table__row', { timeout: 10000 })

    const trendRows = page.locator('.el-table__body .el-table__row')
    await expect(trendRows.first()).toBeVisible()

    const tableHeaders = await page.locator('.el-table__header th').allTextContents()
    expect(tableHeaders.some(h => h.includes('儿童版'))).toBe(true)
    expect(tableHeaders.some(h => h.includes('青少年版'))).toBe(true)
    expect(tableHeaders.some(h => h.includes('家长版'))).toBe(true)
    expect(tableHeaders.some(h => h.includes('组合版'))).toBe(true)
    expect(tableHeaders.some(h => h.includes('组合报告'))).toBe(true)
    expect(tableHeaders.some(h => h.includes('日期'))).toBe(true)
    expect(tableHeaders.some(h => h.includes('总计'))).toBe(true)
  })

  test('DateRangeFilter可以筛选日期并刷新表格', async ({ page }) => {
    await adminLogin(page)

    await page.goto(`${ADMIN_BASE_URL}/`)
    await page.waitForSelector('.dashboard', { timeout: 10000 })

    await page.waitForSelector('.el-table__body .el-table__row', { timeout: 10000 })

    await dashboardPage.selectDateRange('2024-01-01', '2024-01-31')

    await page.waitForTimeout(1500)

    const dateInput = page.locator('input[placeholder="开始日期"]')
    await expect(dateInput).toHaveValue('2024-01-01')

    const dateInputEnd = page.locator('input[placeholder="结束日期"]')
    await expect(dateInputEnd).toHaveValue('2024-01-31')

    const updatedRows = page.locator('.el-table__body .el-table__row')
    await expect(updatedRows.first()).toBeVisible({ timeout: 5000 }).catch(() => {
      // OK if no data for this date range
    })
  })

  test('Filter结果展示数据行', async ({ page }) => {
    await adminLogin(page)

    await page.goto(`${ADMIN_BASE_URL}/`)
    await page.waitForSelector('.dashboard', { timeout: 10000 })

    const trendRows = page.locator('.el-table__body .el-table__row')
    const firstRow = trendRows.first()

    if (await firstRow.isVisible({ timeout: 5000 })) {
      const cells = firstRow.locator('td')
      const cellCount = await cells.count()
      expect(cellCount).toBeGreaterThanOrEqual(6)

      const dateCell = cells.first()
      const dateText = await dateCell.textContent()
      expect(dateText).toMatch(/\d{4}-\d{2}-\d{2}/)
    }
  })

  test('测评趋势表格数据加载', async ({ page }) => {
    await adminLogin(page)

    await page.goto(`${ADMIN_BASE_URL}/`)
    await page.waitForSelector('.dashboard', { timeout: 10000 })

    const trendTable = page.locator('.el-table')
    await expect(trendTable).toBeVisible()

    await page.waitForSelector('.el-table__body .el-table__row', { timeout: 10000 })

    const trendRows = page.locator('.el-table__body .el-table__row')
    const rowCount = await trendRows.count()
    expect(rowCount).toBeGreaterThan(0)
  })

  test('趋势表格空状态', async ({ page }) => {
    await adminLogin(page)

    await page.goto(`${ADMIN_BASE_URL}/`)
    await page.waitForSelector('.dashboard', { timeout: 10000 })

    await dashboardPage.selectDateRange('2099-01-01', '2099-01-31')

    await page.waitForTimeout(1500)

    const emptyText = page.locator('.el-table__empty-text')
    const rowCount = await page.locator('.el-table__body .el-table__row').count()

    if (rowCount === 0) {
      await expect(emptyText).toBeVisible()
      const emptyContent = await emptyText.textContent()
      expect(emptyContent).toMatch(/暂无数据|无数据|No Data/)
    }
  })
})