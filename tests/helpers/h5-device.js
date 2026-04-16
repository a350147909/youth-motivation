const H5_BASE_URL = 'http://localhost:3001'

async function setupH5Device(page) {
  await page.goto(H5_BASE_URL)
  await page.waitForTimeout(1000)

  await page.evaluate(() => {
    let visitorId = localStorage.getItem('visitorId')
    if (!visitorId) {
      visitorId = `TEST_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      localStorage.setItem('visitorId', visitorId)
    }
  })

  return page
}

async function clearH5Device(page) {
  await page.evaluate(() => {
    localStorage.removeItem('visitorId')
  })
  await page.reload()
  await page.waitForTimeout(500)
}

module.exports = { setupH5Device, clearH5Device }