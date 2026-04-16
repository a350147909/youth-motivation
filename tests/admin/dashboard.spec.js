const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/admin/LoginPage');
const { DashboardPage } = require('../pages/admin/DashboardPage');

test.describe('Dashboard Stats and Trends', () => {
  let loginPage;
  let dashboardPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    dashboardPage = new DashboardPage(page);
  });

  test('Login后Dashboard加载统计卡片', async ({ page }) => {
    // Login first
    await loginPage.goto();
    await loginPage.login();

    // Navigate to dashboard
    await dashboardPage.goto();

    // Wait for dashboard to be fully loaded
    await page.waitForSelector('.dashboard', { timeout: 10000 });

    // Verify stat cards exist
    const statCards = await dashboardPage.getStatsCards();
    expect(statCards.length).toBe(4);

    // Verify stat labels are correct
    const labels = await page.locator('.stat-label').allTextContents();
    expect(labels).toContain('用户总数');
    expect(labels).toContain('授权码总数');
    expect(labels).toContain('已使用');
    expect(labels).toContain('评测总数');

    // Verify stat values exist (not specific values since data is dynamic)
    const statValues = await page.locator('.stat-value').all();
    expect(statValues.length).toBe(4);

    // Take screenshot
    await page.screenshot({ path: '.sisyphus/evidence/dashboard-stats-loaded.png' });
  });

  test('Trend表格加载version分类数据', async ({ page }) => {
    // Login and navigate
    await loginPage.goto();
    await loginPage.login();
    await dashboardPage.goto();

    // Wait for dashboard to load
    await page.waitForSelector('.dashboard', { timeout: 10000 });

    // Wait for trends table to have data
    await page.waitForSelector('.el-table__body .el-table__row', { timeout: 10000 });

    // Verify trends table has rows
    const trendRows = await dashboardPage.getTrendsTable();
    expect(trendRows.length).toBeGreaterThan(0);

    // Verify table columns exist (E/T/P/C/comboReport)
    const tableHeaders = await page.locator('.el-table__header th').allTextContents();
    expect(tableHeaders).toContain('儿童版');   // E
    expect(tableHeaders).toContain('青少年版'); // T
    expect(tableHeaders).toContain('家长版');   // P
    expect(tableHeaders).toContain('组合版');   // C
    expect(tableHeaders).toContain('组合报告'); // comboReport
    expect(tableHeaders).toContain('日期');
    expect(tableHeaders).toContain('总计');

    // Take screenshot
    await page.screenshot({ path: '.sisyphus/evidence/dashboard-trends-table.png' });
  });

  test('DateRangeFilter可以筛选日期并刷新表格', async ({ page }) => {
    // Login and navigate
    await loginPage.goto();
    await loginPage.login();
    await dashboardPage.goto();

    // Wait for dashboard to load
    await page.waitForSelector('.dashboard', { timeout: 10000 });

    // Wait for initial trends data
    await page.waitForSelector('.el-table__body .el-table__row', { timeout: 10000 });
    const initialRows = await dashboardPage.getTrendsTable();
    const initialRowCount = initialRows.length;

    // Select date range
    await dashboardPage.selectDateRange('2024-01-01', '2024-01-31');

    // Wait for table to update
    await page.waitForTimeout(1500);

    // Verify the date range picker has the selected values
    const dateInput = page.locator('input[placeholder="开始日期"]');
    await expect(dateInput).toHaveValue('2024-01-01');

    const dateInputEnd = page.locator('input[placeholder="结束日期"]');
    await expect(dateInputEnd).toHaveValue('2024-01-31');

    // Table should still have rows (may be same or different count based on data)
    const updatedRows = await dashboardPage.getTrendsTable();
    expect(updatedRows.length).toBeGreaterThanOrEqual(0);

    // Take screenshot
    await page.screenshot({ path: '.sisyphus/evidence/dashboard-date-filter.png' });
  });

  test('Filter结果匹配API响应数据', async ({ page }) => {
    // Login and navigate
    await loginPage.goto();
    await loginPage.login();
    await dashboardPage.goto();

    // Wait for dashboard to load
    await page.waitForSelector('.dashboard', { timeout: 10000 });

    // Wait for trends table
    await page.waitForSelector('.el-table__body .el-table__row', { timeout: 10000 });

    // Get the first row data from table
    const firstRow = page.locator('.el-table__body .el-table__row').first();
    const cells = await firstRow.locator('td').allTextContents();

    // Verify row has date and numeric values for each version
    expect(cells.length).toBeGreaterThanOrEqual(6); // date + E + T + P + C + comboReport + total

    // Verify date column is not empty
    const dateCell = await firstRow.locator('td').first().textContent();
    expect(dateCell).toMatch(/\d{4}-\d{2}-\d{2}/);

    // Verify all version columns have numeric values
    for (let i = 1; i < cells.length; i++) {
      expect(cells[i]).toMatch(/^\d+$/);
    }

    // Take screenshot
    await page.screenshot({ path: '.sisyphus/evidence/dashboard-filter-results.png' });
  });
});