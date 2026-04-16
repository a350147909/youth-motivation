const { test, expect } = require('@playwright/test');
const { HomePage } = require('../pages/h5/HomePage');

const H5_BASE_URL = 'http://localhost:3001';

const THEME_COLORS = {
  child: '#FF6B35',
  teen: '#3B82F6',
  parent: '#1E3A5F'
};

test.describe('H5 Home Page - 版本选择测试', () => {
  let homePage;

  test.beforeEach(async ({ page }) => {
    homePage = new HomePage(page);
  });

  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== 'passed') {
      await page.screenshot({
        path: `.sisyphus/evidence/h5_home_${testInfo.title.replace(/\s+/g, '_')}_failure.png`
      });
    }
  });

  test('Home page loads with title and version cards', async ({ page }) => {
    await homePage.goto();

    await expect(page.locator('.title')).toContainText('少年学习动力觉醒');
    await expect(page.locator('.version-card')).toHaveCount(3);
    await expect(page.locator('.version-card.child:has-text("儿童版")')).toBeVisible();
    await expect(page.locator('.version-card.teen:has-text("青少年版")')).toBeVisible();
    await expect(page.locator('.version-card.parent:has-text("家长版")')).toBeVisible();
  });

  test('Child version card navigates to /assessment/child', async ({ page }) => {
    await homePage.goto();
    await homePage.selectVersion('child');
    await expect(page).toHaveURL(/\/assessment\/child/);
  });

  test('Teen version card navigates to /assessment/teen', async ({ page }) => {
    await homePage.goto();
    await homePage.selectVersion('teen');
    await expect(page).toHaveURL(/\/assessment\/teen/);
  });

  test('Parent version card navigates to /assessment/parent', async ({ page }) => {
    await homePage.goto();
    await homePage.selectVersion('parent');
    await expect(page).toHaveURL(/\/assessment\/parent/);
  });

  test('Child version has correct theme color (活力橙 #FF6B35)', async ({ page }) => {
    await homePage.goto();
    const borderColor = await homePage.getVersionCardBorderColor('child');
    const normalizedColor = normalizeColor(borderColor);
    expect(normalizedColor.toUpperCase()).toBe(THEME_COLORS.child.toUpperCase());
  });

  test('Teen version has correct theme color (电光蓝 #3B82F6)', async ({ page }) => {
    await homePage.goto();
    const borderColor = await homePage.getVersionCardBorderColor('teen');
    const normalizedColor = normalizeColor(borderColor);
    expect(normalizedColor.toUpperCase()).toBe(THEME_COLORS.teen.toUpperCase());
  });

  test('Parent version has correct theme color (深海蓝 #1E3A5F)', async ({ page }) => {
    await homePage.goto();
    const borderColor = await homePage.getVersionCardBorderColor('parent');
    const normalizedColor = normalizeColor(borderColor);
    expect(normalizedColor.toUpperCase()).toBe(THEME_COLORS.parent.toUpperCase());
  });

  test('"查看历史" button navigates to /history', async ({ page }) => {
    await homePage.goto();
    await page.evaluate(() => localStorage.clear());

    await homePage.gotoHistory();

    const currentUrl = page.url();
    if (!currentUrl.includes('/history')) {
      await page.evaluate(() => localStorage.setItem('visitorToken', 'test-token'));
      await page.goto(H5_BASE_URL);
      await page.waitForSelector('.home-page');
      await page.click('.history-entry');
    }
    await expect(page).toHaveURL(/\/history/);
  });

  test('"授权码查询" button navigates to /auth-lookup', async ({ page }) => {
    await homePage.goto();
    await homePage.gotoAuthLookup();
    await expect(page).toHaveURL(/\/auth-lookup/);
  });
});

function normalizeColor(color) {
  if (color.startsWith('#')) {
    return color;
  }

  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (match) {
    const r = parseInt(match[1], 10).toString(16).padStart(2, '0');
    const g = parseInt(match[2], 10).toString(16).padStart(2, '0');
    const b = parseInt(match[3], 10).toString(16).padStart(2, '0');
    return `#${r}${g}${b}`;
  }

  return color;
}