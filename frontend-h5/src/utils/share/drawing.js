/**
 * 公共绘制函数
 * 提取自 share-canvas.js，供 magazine/skeleton 布局复用
 */

/**
 * Validate canvas width parameter
 * @param {number} width - Canvas width in pixels
 * @param {string} functionName - Name of the calling function for error messages
 * @throws {Error} If width is not a positive finite number
 */
function validateCanvasWidth(width, functionName) {
  if (typeof width !== 'number' || !Number.isFinite(width) || width <= 0) {
    throw new Error(`${functionName}: canvasWidth must be a positive number`)
  }
}

/**
 * Draw a rounded rectangle path
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x
 * @param {number} y
 * @param {number} width
 * @param {number} height
 * @param {number} radius
 */
export function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + width - radius, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius)
  ctx.lineTo(x + width, y + height - radius)
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  ctx.lineTo(x + radius, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

/**
 * Wrap text to fit within max width
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @returns {string[]}
 */
export function wrapText(ctx, text, maxWidth) {
  if (!text) return ['']

  const chars = text.split('')
  const lines = []
  let currentLine = ''

  for (const char of chars) {
    const testLine = currentLine + char
    const metrics = ctx.measureText(testLine)

    if (metrics.width > maxWidth && currentLine.length > 0) {
      lines.push(currentLine)
      currentLine = char
    } else {
      currentLine = testLine
    }
  }

  if (currentLine.length > 0) {
    lines.push(currentLine)
  }

  if (lines.length > 6) {
    const truncated = lines.slice(0, 5)
    const lastLine = truncated[4]
    if (lastLine.length > 3) {
      truncated[4] = lastLine.slice(0, -3) + '...'
    }
    return truncated
  }

  return lines
}

/**
 * Draw the bottom version identifier bar
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} theme
 * @param {string} versionCode
 * @param {string} versionName
 * @param {number} y
 * @param {number} canvasWidth
 * @throws {Error} If canvasWidth is not a positive number
 */
export function drawVersionBar(ctx, theme, versionCode, versionName, y, canvasWidth) {
  validateCanvasWidth(canvasWidth, 'drawVersionBar')
  const cx = canvasWidth / 2

  ctx.fillStyle = theme.primary
  ctx.fillRect(0, y, canvasWidth, 8)

  if (versionCode || versionName) {
    const label = [versionCode ? versionCode + '码' : '', versionName].filter(Boolean).join(' · ')
    if (label) {
      ctx.fillStyle = theme.primary
      ctx.font = '28px -apple-system, BlinkMacSystemFont, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillText(label, cx, y + 18)
    }
  }
}

/**
 * Draw tags as pill/capsule shapes
 * @param {CanvasRenderingContext2D} ctx
 * @param {string[]} tags - Tag labels (without #)
 * @param {Object} theme
 * @param {number} y - Vertical position
 * @param {number} canvasWidth
 * @throws {Error} If canvasWidth is not a positive number
 */
export function drawTags(ctx, tags, theme, y, canvasWidth) {
  validateCanvasWidth(canvasWidth, 'drawTags')
  if (!tags || tags.length === 0) return

  const pillHeight = 44
  const pillPaddingX = 20
  const pillGap = 14
  const pillRadius = pillHeight / 2
  const maxTagWidth = 220

  const processedTags = tags.map(tag => {
    let t = String(tag).trim()
    if (t.length > 6) t = t.slice(0, 6) + '…'
    return t
  })

  ctx.font = '24px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textBaseline = 'middle'

  const pillWidths = processedTags.map(tag => {
    const text = '#' + tag
    return Math.min(ctx.measureText(text).width + pillPaddingX * 2, maxTagWidth)
  })
  const totalWidth = pillWidths.reduce((sum, w) => sum + w, 0) + pillGap * (tags.length - 1)
  let x = (canvasWidth - totalWidth) / 2

  processedTags.forEach((tag, i) => {
    const text = '#' + tag
    const w = pillWidths[i]

    ctx.fillStyle = theme.primary
    roundRect(ctx, x, y - pillHeight / 2, w, pillHeight, pillRadius)
    ctx.fill()

    ctx.fillStyle = '#FFFFFF'
    ctx.textAlign = 'center'
    ctx.fillText(text, x + w / 2, y)

    x += w + pillGap
  })
}

/**
 * Draw horizontal score bar with gradient fill
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} score - Score value (0-100)
 * @param {number} maxScore
 * @param {Object} theme
 * @param {number} y - Vertical position of the bar center
 * @param {number} canvasWidth
 * @throws {Error} If canvasWidth is not a positive number
 */
export function drawScoreBar(ctx, score, maxScore, theme, y, canvasWidth) {
  validateCanvasWidth(canvasWidth, 'drawScoreBar')
  const barWidth = canvasWidth * 0.6
  const barX = (canvasWidth - barWidth) / 2
  const barHeight = 16
  const barRadius = barHeight / 2
  const topY = y - barHeight / 2

  ctx.fillStyle = '#E5E5E5'
  roundRect(ctx, barX, topY, barWidth, barHeight, barRadius)
  ctx.fill()

  const resolvedMax = maxScore > 0 ? maxScore : 100
  const ratio = Math.min(Math.max(score, 0), resolvedMax) / resolvedMax
  const fillWidth = Math.max(barWidth * ratio, barHeight)
  const gradient = ctx.createLinearGradient(barX, 0, barX + fillWidth, 0)
  gradient.addColorStop(0, theme.primary)
  gradient.addColorStop(1, theme.secondary)
  ctx.fillStyle = gradient
  roundRect(ctx, barX, topY, fillWidth, barHeight, barRadius)
  ctx.fill()

  ctx.fillStyle = '#666666'
  ctx.font = '28px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const scoreText = resolvedMax !== 100 ? `${score}/${resolvedMax} 分` : `综合得分 ${score}`
  ctx.fillText(scoreText, canvasWidth / 2, topY + barHeight + 14)
}

/**
 * Draw QR code at given position
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} url - URL to encode
 * @param {number} cx - Center X
 * @param {number} cy - Center Y
 * @param {number} size - QR code size (width = height)
 */
export async function drawQRCode(ctx, url, cx, cy, size) {
  const QRCode = (await import('qrcode')).default
  const { logger } = await import('../logger')

  try {
    const qrCanvas = await QRCode.toCanvas(url, {
      width: size,
      margin: 1,
      color: {
        dark: '#1E3A5F',
        light: '#FFFFFF'
      }
    })
    ctx.drawImage(qrCanvas, cx - size / 2, cy - size / 2, size, size)
  } catch (error) {
    logger.warn('QRCode generation failed', { url, error: error?.message || error })
  }
}
