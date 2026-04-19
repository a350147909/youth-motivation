const { isTestCode } = require('../fixtures/test-data')
const { adminLogin } = require('./admin-login')

const ADMIN_BASE_URL = 'http://localhost:3002'

async function cleanupTestData(page, skipLogin = false, visitorId = null) {
  if (!skipLogin) {
    await adminLogin(page)
  }
  await cleanupTestAuthCodes(page)
  await page.waitForTimeout(1000)
  await cleanupTestAssessments(page, visitorId)
}

async function cleanupTestAuthCodes(page) {
  await page.goto(`${ADMIN_BASE_URL}/admin/auth-codes`)
  await page.waitForSelector('.el-table')
  await page.waitForTimeout(1000)

  await page.fill('input[placeholder="搜索授权码"]', 'TEST_')
  await page.click('button:has-text("搜索")')
  await page.waitForTimeout(1000)

  let maxIterations = 20
  while (maxIterations-- > 0) {
    const rows = await page.locator('.el-table__body .el-table__row').all()
    if (rows.length === 0) break

    let foundTestCode = false
    for (const row of rows) {
      const codeText = await row.locator('td').first().textContent()
      if (isTestCode(codeText)) {
        const deleteBtn = row.locator('button:has-text("删除")')
        if (await deleteBtn.isVisible()) {
          await deleteBtn.click({ force: true })
          await page.waitForSelector('.el-message-box', { timeout: 5000 })
          await page.click('.el-message-box__btns .el-button--primary')
          await page.waitForTimeout(1500)
          foundTestCode = true
          break
        }
      }
    }

    if (!foundTestCode) break
    await page.waitForTimeout(500)
  }

  await page.fill('input[placeholder="搜索授权码"]', '')
  await page.click('button:has-text("重置")')
}

async function cleanupTestAssessments(page, visitorId = null) {
  await page.goto(`${ADMIN_BASE_URL}/admin/assessments`)
  await page.waitForSelector('.el-table')
  await page.waitForTimeout(1000)

  const searchTerm = visitorId || 'TEST_'
  await page.fill('input[placeholder="搜索用户ID、访客ID或授权码"]', searchTerm)
  await page.click('button:has-text("搜索")')
  await page.waitForTimeout(1000)

  let maxIterations = 20
  while (maxIterations-- > 0) {
    const rows = await page.locator('.el-table__body .el-table__row').all()
    if (rows.length === 0) break

    const deleteBtn = rows[0].locator('button:has-text("删除")')
    if (await deleteBtn.isVisible()) {
      await deleteBtn.click({ force: true })
      await page.waitForSelector('.el-dialog', { timeout: 5000 })
      await page.fill('input[placeholder="请输入密码确认操作"]', 'admin123')
      await page.click('.el-dialog button:has-text("确认删除")', { force: true })
      await page.waitForTimeout(1500)
    } else {
      break
    }
  }

  await page.fill('input[placeholder="搜索用户ID、访客ID或授权码"]', '')
  await page.click('button:has-text("重置")')
}

module.exports = { cleanupTestData, cleanupTestAuthCodes, cleanupTestAssessments }