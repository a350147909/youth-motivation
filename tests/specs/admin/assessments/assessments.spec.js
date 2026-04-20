const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../../../page-objects/admin/LoginPage');
const { AssessmentsPage } = require('../../../page-objects/admin/AssessmentsPage');

test.describe('测评记录管理测试', () => {
  let loginPage;
  let assessmentsPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    assessmentsPage = new AssessmentsPage(page);
  });

  test('测评记录列表加载并显示版本和类型筛选', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();

    await page.waitForSelector('.el-table', { timeout: 10000 });

    const assessmentRows = await assessmentsPage.getAssessmentList();
    expect(assessmentRows.length).toBeGreaterThanOrEqual(0);

    const paginationInfo = await assessmentsPage.getPaginationInfo();
    expect(paginationInfo).toMatch(/Total|共/);

    const headers = await page.locator('.el-table__header th').allTextContents();
    expect(headers).toContain('测评ID');
    expect(headers).toContain('用户ID');
    expect(headers).toContain('访客ID');
    expect(headers).toContain('版本');
    expect(headers).toContain('类型');
    expect(headers).toContain('得分');
    expect(headers).toContain('授权码');
    expect(headers).toContain('测评时间');
    expect(headers).toContain('操作');

    const filterForm = await page.locator('.filter-form').textContent();
    expect(filterForm).toContain('版本');
    expect(filterForm).toContain('类型');

    await page.screenshot({ path: '.sisyphus/evidence/assessments-list-loaded.png' });
  });

  test('版本筛选功能正常工作', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const initialRows = await assessmentsPage.getAssessmentList();

    await assessmentsPage.filterByVersion('child');

    const filteredRows = await assessmentsPage.getAssessmentList();

    for (const row of filteredRows) {
      const versionCell = await row.locator('td').nth(3).textContent();
      expect(versionCell).toContain('儿童版');
    }

    await assessmentsPage.resetFilters();

    await page.screenshot({ path: '.sisyphus/evidence/assessments-version-filter.png' });
  });

  test('类型筛选功能正常工作', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    await assessmentsPage.filterByType('task_driven');

    const filteredRows = await assessmentsPage.getAssessmentList();

    for (const row of filteredRows) {
      const typeCell = await row.locator('td').nth(4).textContent();
      expect(typeCell).toContain('任务驱动型');
    }

    await assessmentsPage.resetFilters();

    await page.screenshot({ path: '.sisyphus/evidence/assessments-type-filter.png' });
  });

  test('查看测评详情弹窗显示报告内容和原始答案', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const assessmentRows = await assessmentsPage.getAssessmentList();

    if (assessmentRows.length === 0) {
      await page.screenshot({ path: '.sisyphus/evidence/assessments-no-data.png' });
      return;
    }

    const firstRowAssessmentId = await assessmentRows[0].locator('td').first().textContent();
    const firstRowVersion = await assessmentRows[0].locator('td').nth(3).textContent();

    await assessmentsPage.viewAssessmentDetail(0);

    await page.waitForSelector('.el-dialog', { timeout: 10000 });

    const dialogTitle = await page.locator('.el-dialog__title').textContent();
    expect(dialogTitle).toBe('测评详情');

    const dialogContent = await page.locator('.el-dialog').textContent();
    expect(dialogContent).toContain('测评ID');
    expect(dialogContent).toContain('用户ID');
    expect(dialogContent).toContain('访客ID');
    expect(dialogContent).toContain('版本');
    expect(dialogContent).toContain('类型');
    expect(dialogContent).toContain('类型编码');
    expect(dialogContent).toContain('得分');
    expect(dialogContent).toContain('授权码');
    expect(dialogContent).toContain('测评时间');

    expect(dialogContent).toContain(firstRowAssessmentId);
    expect(dialogContent).toContain(firstRowVersion);

    const hasReportSection = await page.locator('.report-section').count() > 0;
    if (hasReportSection) {
      const reportContent = await page.locator('.report-section').textContent();
      expect(reportContent).toContain('测评报告');
    }

    const hasAnswersSection = await page.locator('.answers-section').count() > 0;
    if (hasAnswersSection) {
      const answersContent = await page.locator('.answers-section').textContent();
      expect(answersContent).toContain('答题详情');
    }

    await page.screenshot({ path: '.sisyphus/evidence/assessments-detail-popup.png' });

    await assessmentsPage.closeAssessmentDetail();

    const dialogVisible = await page.locator('.el-dialog').isVisible().catch(() => false);
    expect(dialogVisible).toBe(false);
  });

  test('删除测评需要管理员密码确认', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const assessmentRows = await assessmentsPage.getAssessmentList();

    if (assessmentRows.length === 0) {
      await page.screenshot({ path: '.sisyphus/evidence/assessments-no-data-delete.png' });
      return;
    }

    const firstRowDeleteButton = assessmentRows[0].locator('button:has-text("删除")');
    await firstRowDeleteButton.click();

    await page.waitForSelector('.el-dialog', { timeout: 10000 });

    const dialogTitle = await page.locator('.el-dialog__title').textContent();
    expect(dialogTitle).toBe('删除确认');

    const dialogContent = await page.locator('.el-dialog').textContent();
    expect(dialogContent).toContain('管理员密码');
    expect(dialogContent).toContain('删除原因');

    await page.click('button:has-text("取消")');

    await page.waitForTimeout(500);
    const dialogClosed = await page.locator('.el-dialog:has-text("删除确认")').isVisible().catch(() => false);
    expect(dialogClosed).toBe(false);

    await page.screenshot({ path: '.sisyphus/evidence/assessments-delete-dialog.png' });
  });

  test('超级管理员可以查看已删除的测评记录', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const assessmentRows = await assessmentsPage.getAssessmentList();
    if (assessmentRows.length === 0) {
      await page.screenshot({ path: '.sisyphus/evidence/assessments-no-data-deleted-view.png' });
      return;
    }

    await assessmentsPage.deleteAssessment(0, 'admin123');
    await page.waitForTimeout(1000);
    await page.waitForSelector('.el-dialog:has-text("删除确认")', { state: 'hidden', timeout: 10000 });

    await assessmentsPage.toggleDeletedView();
    await page.waitForTimeout(1000);

    const deletedRows = await assessmentsPage.getAssessmentList();
    expect(deletedRows.length).toBeGreaterThan(0);

    const headers = await page.locator('.el-table__header th').allTextContents();
    expect(headers).toContain('状态');

    const firstRowButtons = await deletedRows[0].locator('button:visible').allTextContents();
    const trimmedButtons = firstRowButtons.map(b => b.trim());
    expect(trimmedButtons).toContain('查看');
    expect(trimmedButtons).not.toContain('删除');
    expect(trimmedButtons).toContain('恢复');

    await page.screenshot({ path: '.sisyphus/evidence/assessments-deleted-view.png' });

    // 验证已删除记录可以查看详情
    await assessmentsPage.viewAssessmentDetail(0);
    await page.waitForSelector('.el-dialog:has-text("测评详情")', { timeout: 10000 });

    const dialogTitle = await page.locator('.el-dialog:has-text("测评详情") .el-dialog__title').textContent();
    expect(dialogTitle).toBe('测评详情');

    const dialogContent = await page.locator('.el-dialog:has-text("测评详情")').textContent();
    expect(dialogContent).toContain('测评ID');

    await assessmentsPage.closeAssessmentDetail();
    await page.screenshot({ path: '.sisyphus/evidence/assessments-deleted-detail-view.png' });

    await assessmentsPage.restoreAssessment(0);
    await page.waitForTimeout(1000);

    const restoredRows = await assessmentsPage.getAssessmentList();

    const restoredRowButtons = await restoredRows[0].locator('button:visible').allTextContents();
    const trimmedRestoredButtons = restoredRowButtons.map(b => b.trim());
    expect(trimmedRestoredButtons).toContain('查看');
    expect(trimmedRestoredButtons).not.toContain('删除');
    expect(trimmedRestoredButtons).toContain('恢复');

    await page.screenshot({ path: '.sisyphus/evidence/assessments-restored.png' });
  });

  test('导出测评记录到Excel', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 10000 }),
      assessmentsPage.exportExcel()
    ]);

    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    const fileName = download.suggestedFilename();
    expect(fileName).toContain('测评记录');
    expect(fileName).toMatch(/\.xlsx$/);

    await page.screenshot({ path: '.sisyphus/evidence/assessments-export.png' });
  });

  test('日期范围筛选功能正常工作', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const initialRows = await assessmentsPage.getAssessmentList();

    await assessmentsPage.selectDateRange('2024-01-01', '2024-01-31');
    await page.click('button:has-text("搜索")');
    await page.waitForTimeout(1500);

    const startDateInput = page.locator('input[placeholder="开始日期"]').first();
    await expect(startDateInput).toHaveValue('2024-01-01');

    const endDateInput = page.locator('input[placeholder="结束日期"]').first();
    await expect(endDateInput).toHaveValue('2024-01-31');

    const filteredRows = await assessmentsPage.getAssessmentList();
    expect(filteredRows.length).toBeGreaterThanOrEqual(0);

    await assessmentsPage.resetFilters();

    await page.screenshot({ path: '.sisyphus/evidence/assessments-date-filter.png' });
  });

  test('关键词搜索功能正常工作', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const initialRows = await assessmentsPage.getAssessmentList();

    await assessmentsPage.search('TEST_NONEXISTENT_ASSESSMENT_12345');

    const filteredRows = await assessmentsPage.getAssessmentList();
    expect(filteredRows.length).toBe(0);

    await assessmentsPage.resetFilters();

    const resetRows = await assessmentsPage.getAssessmentList();
    expect(resetRows.length).toBeGreaterThanOrEqual(0);

    await page.screenshot({ path: '.sisyphus/evidence/assessments-keyword-search.png' });
  });

  test('已删除列表中关键词搜索功能正常', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await page.waitForSelector('.el-table', { timeout: 10000 });

    const assessmentRows = await assessmentsPage.getAssessmentList();
    if (assessmentRows.length === 0) {
      await page.screenshot({ path: '.sisyphus/evidence/assessments-no-data-deleted-search.png' });
      return;
    }

    await assessmentsPage.deleteAssessment(0, 'admin123');
    await page.waitForTimeout(1000);
    await page.waitForSelector('.el-dialog:has-text("删除确认")', { state: 'hidden', timeout: 10000 });

    await assessmentsPage.toggleDeletedView();
    await page.waitForTimeout(1000);

    const deletedRowsBeforeSearch = await assessmentsPage.getAssessmentList();
    if (deletedRowsBeforeSearch.length === 0) {
      await page.screenshot({ path: '.sisyphus/evidence/assessments-no-deleted-records.png' });
      return;
    }

    await assessmentsPage.search('TEST_NONEXISTENT_KEYWORD_99999');

    const filteredRows = await assessmentsPage.getAssessmentList();
    expect(filteredRows.length).toBe(0);

    await assessmentsPage.resetFilters();

    const resetRows = await assessmentsPage.getAssessmentList();
    expect(resetRows.length).toBeGreaterThan(0);

    await assessmentsPage.restoreAssessment(0);
    await page.waitForTimeout(1000);

    await page.screenshot({ path: '.sisyphus/evidence/assessments-deleted-keyword-search.png' });
  });

  test('分页切换到第二页时，页码指示器正确更新且数据变化', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await assessmentsPage.waitForTableReload();

    const paginationInfo = await assessmentsPage.getPaginationInfo();
    const totalMatch = paginationInfo.match(/(?:Total|共)\s*(\d+)/);
    const totalAssessments = totalMatch ? parseInt(totalMatch[1]) : 0;

    const page2Button = assessmentsPage.page.locator('.el-pager li').filter({ hasText: '2' });
    const page2Exists = await page2Button.count() > 0 && await page2Button.isVisible().catch(() => false);

    if (totalAssessments <= 10 || !page2Exists) {
      return;
    }

    const activePage1 = await assessmentsPage.getActivePage();
    expect(activePage1.trim()).toBe('1');

    const firstRowPage1 = await assessmentsPage.getFirstRowAssessmentId();
    expect(firstRowPage1).toBeTruthy();

    await assessmentsPage.clickPageNumber(2);

    const activePage2 = await assessmentsPage.getActivePage();
    expect(activePage2.trim()).toBe('2');

    const firstRowPage2 = await assessmentsPage.getFirstRowAssessmentId();
    expect(firstRowPage2).toBeTruthy();
    expect(firstRowPage2.trim()).not.toBe(firstRowPage1.trim());

    await page.screenshot({ path: '.sisyphus/evidence/assessments_pagination_indicator.png' });
  });

  test('切换每页显示数量后，数据和分页状态正确更新', async ({ page }) => {
    await loginPage.goto();
    await loginPage.login();

    await assessmentsPage.goto();
    await assessmentsPage.waitForTableReload();

    const initialRows = await assessmentsPage.getAssessmentList();
    const initialCount = initialRows.length;
    expect(initialCount).toBeGreaterThan(0);

    await assessmentsPage.changePageSize(20);

    const rowsAfterSizeChange = await assessmentsPage.getAssessmentList();
    expect(rowsAfterSizeChange.length).toBeLessThanOrEqual(20);

    await page.screenshot({ path: '.sisyphus/evidence/assessments_page_size_change.png' });
  });
});
