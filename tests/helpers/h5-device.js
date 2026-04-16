const H5_BASE_URL = 'http://localhost:3001'

async function setupH5Device(page) {
  await page.goto(H5_BASE_URL)
  await page.waitForTimeout(1000)

  const visitorToken = await page.evaluate(() => {
    return localStorage.getItem('visitorId')
  })

  return visitorToken
}

async function clearH5Device(page) {
  await page.evaluate(() => {
    localStorage.removeItem('visitorId')
  })
  await page.reload()
  await page.waitForTimeout(500)
}

module.exports = { setupH5Device, clearH5Device }