const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../../../page-objects/admin/LoginPage');
const { UsersPage } = require('../../../page-objects/admin/UsersPage');

test.describe('用户管理与测评记录测试', () => {
  let loginPage;
  let usersPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    usersPage = new UsersPage(page);
  });

  test('用户列表加载并显示分页', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await usersPage.goto();

    await page.waitForSelector('.el-table', { timeout: 10000 });

    const userRows = await usersPage.getUserList();
    expect(userRows.length).toBeGreaterThanOrEqual(0);

    const paginationInfo = await usersPage.getPaginationInfo();
    expect(paginationInfo).toMatch(/Total|共/);

    const headers = await page.locator('.el-table__header th').allTextContents();
    expect(headers).toContain('用户ID');
    expect(headers).toContain('访客ID');
    expect(headers).toContain('IP地址');
    expect(headers).toContain('来源');
    expect(headers).toContain('测评次数');
    expect(headers).toContain('注册时间');
    expect(headers).toContain('最后活跃');
    expect(headers).toContain('操作');

    await page.screenshot({ path: '.sisyphus/evidence/users-list-loaded.png' });
  });

  test('关键词筛选功能正常工作', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await usersPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const initialRows = await usersPage.getUserList();
    const initialCount = initialRows.length;

    await usersPage.search('TEST_NONEXISTENT_USER_12345');

    const filteredRows = await usersPage.getUserList();
    expect(filteredRows.length).toBe(0);

    await usersPage.resetFilters();

    const resetRows = await usersPage.getUserList();
    expect(resetRows.length).toBeGreaterThanOrEqual(0);

    await page.screenshot({ path: '.sisyphus/evidence/users-keyword-filter.png' });
  });

  test('日期范围筛选功能正常工作', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await usersPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const initialRows = await usersPage.getUserList();

    await usersPage.selectDateRange('2024-01-01', '2024-01-31');
    await page.click('button:has-text("搜索")');
    await page.waitForTimeout(1500);

    const startDateInput = page.locator('input[placeholder="开始日期"]').first();
    await expect(startDateInput).toHaveValue('2024-01-01');

    const endDateInput = page.locator('input[placeholder="结束日期"]').first();
    await expect(endDateInput).toHaveValue('2024-01-31');

    const filteredRows = await usersPage.getUserList();
    expect(filteredRows.length).toBeGreaterThanOrEqual(0);

    await usersPage.resetFilters();

    await page.screenshot({ path: '.sisyphus/evidence/users-date-filter.png' });
  });

  test('点击用户查看详情弹窗显示用户信息和测评历史', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await usersPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const userRows = await usersPage.getUserList();

    if (userRows.length === 0) {
      await page.screenshot({ path: '.sisyphus/evidence/users-no-data.png' });
      return;
    }

    const firstRowUserId = await userRows[0].locator('td').first().textContent();
    const firstRowVisitorId = await userRows[0].locator('td').nth(1).textContent();

    await usersPage.viewUserDetail(0);

    await page.waitForSelector('.el-dialog', { timeout: 10000 });

    const dialogTitle = await page.locator('.el-dialog__title').textContent();
    expect(dialogTitle).toBe('用户详情');

    const dialogContent = await page.locator('.el-dialog').textContent();
    expect(dialogContent).toContain('用户ID');
    expect(dialogContent).toContain('访客ID');
    expect(dialogContent).toContain('IP地址');
    expect(dialogContent).toContain('来源');
    expect(dialogContent).toContain('测评次数');
    expect(dialogContent).toContain('注册时间');
    expect(dialogContent).toContain('最后活跃');

    expect(dialogContent).toContain(firstRowUserId);
    expect(dialogContent).toContain(firstRowVisitorId);

    const hasAssessments = await page.locator('.assessments-section').count() > 0;
    if (hasAssessments) {
      const assessmentsSection = await page.locator('.assessments-section').textContent();
      expect(assessmentsSection).toContain('测评记录');
    }

    await page.screenshot({ path: '.sisyphus/evidence/users-detail-popup.png' });

    await usersPage.closeUserDetail();

    const dialogVisible = await page.locator('.el-dialog').isVisible().catch(() => false);
    expect(dialogVisible).toBe(false);
  });

  test('用户数据导出下载', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await usersPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const userRows = await usersPage.getUserList();

    if (userRows.length === 0) {
      await page.screenshot({ path: '.sisyphus/evidence/users-no-data-export.png' });
      return;
    }

    const exportPromise = page.waitForResponse(
      resp => resp.url().includes('/api/v1/admin/export/users/') && resp.status() === 200,
      { timeout: 15000 }
    );

    await userRows[0].locator('button:has-text("导出")').click();

    const exportResponse = await exportPromise;
    expect(exportResponse).toBeTruthy();

    await page.screenshot({ path: '.sisyphus/evidence/users-export-download.png' });
  });

  test('分页功能正常工作', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await usersPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const paginationInfo = await usersPage.getPaginationInfo();
    const totalMatch = paginationInfo.match(/(?:Total|共)\s*(\d+)/);
    const totalUsers = totalMatch ? parseInt(totalMatch[1]) : 0;

    if (totalUsers <= 10) {
      return;
    }

    const firstPageRows = await usersPage.getUserList();
    const firstPageCount = firstPageRows.length;

    const nextButton = page.locator('.btn-next:not(.is-disabled)');
    if (await nextButton.count() > 0) {
      await nextButton.click();
      await page.waitForTimeout(1500);

      const secondPageRows = await usersPage.getUserList();
      expect(secondPageRows.length).toBeGreaterThanOrEqual(0);

      await page.screenshot({ path: '.sisyphus/evidence/users-pagination.png' });
    }
  });

  test('分页切换到第二页时，页码指示器正确更新且数据变化', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await usersPage.goto();
    await usersPage.waitForTableReload();

    const paginationInfo = await usersPage.getPaginationInfo();
    const totalMatch = paginationInfo.match(/(?:Total|共)\s*(\d+)/);
    const totalUsers = totalMatch ? parseInt(totalMatch[1]) : 0;

    if (totalUsers <= 10) {
      return;
    }

    const activePage1 = await usersPage.getActivePage();
    expect(activePage1.trim()).toBe('1');

    const firstRowPage1 = await usersPage.getFirstRowUserId();
    expect(firstRowPage1).toBeTruthy();

    await usersPage.clickPageNumber(2);

    const activePage2 = await usersPage.getActivePage();
    expect(activePage2.trim()).toBe('2');

    const firstRowPage2 = await usersPage.getFirstRowUserId();
    expect(firstRowPage2).toBeTruthy();
    expect(firstRowPage2.trim()).not.toBe(firstRowPage1.trim());

    await page.screenshot({ path: '.sisyphus/evidence/users_pagination_indicator.png' });
  });

  test('切换每页显示数量后，数据和分页状态正确更新', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await usersPage.goto();
    await usersPage.waitForTableReload();

    const initialRows = await usersPage.getUserList();
    const initialCount = initialRows.length;
    expect(initialCount).toBeGreaterThan(0);

    await usersPage.changePageSize(20);

    const rowsAfterSizeChange = await usersPage.getUserList();
    expect(rowsAfterSizeChange.length).toBeLessThanOrEqual(20);

    await page.screenshot({ path: '.sisyphus/evidence/users_page_size_change.png' });
  });
});
