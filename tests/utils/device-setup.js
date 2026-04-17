const H5_BASE_URL = 'http://localhost:3001'

async function setupH5Device(page) {
  page.on('dialog', dialog => dialog.accept())

  await page.goto(H5_BASE_URL)
  await page.waitForTimeout(1000)

  const uniqueVisitorId = `TEST_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  await page.evaluate((vid) => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('visitorId', vid)
    localStorage.removeItem('assessment_progress')
  }, uniqueVisitorId)

  await page.reload()
  await page.waitForTimeout(1500)

  return page
}

async function clearH5Device(page) {
  await page.evaluate(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  await page.reload()
  await page.waitForTimeout(500)
}

module.exports = { setupH5Device, clearH5Device }