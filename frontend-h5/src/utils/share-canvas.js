/**
 * Share Canvas - Generate shareable assessment result images
 * 
 * Creates 750x1334 canvas (9:16 ratio for mobile)
 * Supports three themes: adventure (child), challenge (teen), professional (parent)
 */

import QRCode from 'qrcode'

const CANVAS_WIDTH = 750
const CANVAS_HEIGHT = 1334

const THEMES = {
  child: {
    primary: '#FF6B35',
    secondary: '#FFD93D',
    bgTop: '#FF6B35',
    bgBottom: '#FFD93D',
    textColor: '#FFFFFF',
    accentColor: '#FFD93D',
    cardBg: 'rgba(255, 255, 255, 0.15)'
  },
  teen: {
    primary: '#3B82F6',
    secondary: '#06B6D4',
    bgTop: '#3B82F6',
    bgBottom: '#06B6D4',
    textColor: '#FFFFFF',
    accentColor: '#06B6D4',
    cardBg: 'rgba(255, 255, 255, 0.15)'
  },
  parent: {
    primary: '#1E3A5F',
    secondary: '#0D9488',
    bgTop: '#1E3A5F',
    bgBottom: '#0D9488',
    textColor: '#FFFFFF',
    accentColor: '#0D9488',
    cardBg: 'rgba(255, 255, 255, 0.15)'
  }
}

export async function generateShareImage(version, result, reportUrl) {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_WIDTH
  canvas.height = CANVAS_HEIGHT
  const ctx = canvas.getContext('2d')
  const theme = THEMES[version] || THEMES.child

  // Background gradient
  const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT)
  gradient.addColorStop(0, theme.bgTop)
  gradient.addColorStop(1, theme.bgBottom)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  // Decorative circles for visual interest
  ctx.globalAlpha = 0.1
  ctx.fillStyle = 'white'
  ctx.beginPath()
  ctx.arc(600, 200, 180, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(150, 1000, 120, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1

  // Top badge
  ctx.fillStyle = theme.cardBg
  roundRect(ctx, CANVAS_WIDTH / 2 - 100, 60, 200, 44, 22)
  ctx.fill()
  ctx.fillStyle = theme.textColor
  ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('少年学习动力觉醒', CANVAS_WIDTH / 2, 82)

  // Star icon
  ctx.fillStyle = theme.accentColor
  ctx.shadowColor = 'rgba(0, 0, 0, 0.2)'
  ctx.shadowBlur = 15
  ctx.shadowOffsetY = 4
  ctx.beginPath()
  drawStar(ctx, CANVAS_WIDTH / 2, 220, 36)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0

  // Type name
  ctx.fillStyle = theme.accentColor
  ctx.font = 'bold 40px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText(result.typeName || '学习动力测评', CANVAS_WIDTH / 2, 320)

  // Score card
  ctx.fillStyle = theme.cardBg
  roundRect(ctx, CANVAS_WIDTH / 2 - 140, 370, 280, 140, 24)
  ctx.fill()
  
  ctx.fillStyle = theme.textColor
  ctx.font = 'bold 72px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText(`${result.score || 0}`, CANVAS_WIDTH / 2, 440)
  ctx.font = 'bold 28px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText('综合得分', CANVAS_WIDTH / 2, 490)

  // Portrait description
  ctx.fillStyle = theme.textColor
  ctx.font = '26px -apple-system, BlinkMacSystemFont, sans-serif'
  const portraitLines = wrapText(ctx, result.portrait || '通过测评了解你的学习动力类型', CANVAS_WIDTH - 160)
  const portraitStartY = 560
  portraitLines.slice(0, 4).forEach((line, i) => {
    ctx.globalAlpha = 0.9 - i * 0.15
    ctx.fillText(line, CANVAS_WIDTH / 2, portraitStartY + i * 42)
  })
  ctx.globalAlpha = 1

  // QR code
  if (reportUrl) {
    ctx.fillStyle = 'white'
    roundRect(ctx, CANVAS_WIDTH / 2 - 160, 820, 320, 320, 28)
    ctx.fill()

    try {
      const qrCanvas = await QRCode.toCanvas(reportUrl, {
        width: 280,
        margin: 2,
        color: {
          dark: '#1E3A5F',
          light: '#FFFFFF'
        }
      })
      ctx.drawImage(qrCanvas, CANVAS_WIDTH / 2 - 140, 840, 280, 280)
    } catch (error) {
      console.warn('Failed to generate QR code:', error)
    }

    ctx.fillStyle = '#666'
    ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, sans-serif'
    ctx.fillText('扫码查看完整报告', CANVAS_WIDTH / 2, 1160)
  }

  // Bottom brand bar
  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)'
  ctx.fillRect(0, CANVAS_HEIGHT - 70, CANVAS_WIDTH, 70)
  ctx.fillStyle = theme.textColor
  ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText('少年学习动力觉醒测评系统', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 30)

  return canvas.toDataURL('image/png')
}

function roundRect(ctx, x, y, width, height, radius) {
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
 * Draw a star shape on canvas
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {number} cx - Center X coordinate
 * @param {number} cy - Center Y coordinate
 * @param {number} radius - Outer radius of star
 */
function drawStar(ctx, cx, cy, radius) {
  const spikes = 5
  const outerRadius = radius
  const innerRadius = radius / 2.5
  let rot = Math.PI / 2 * 3
  const step = Math.PI / spikes

  ctx.moveTo(cx, cy - outerRadius)
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(
      cx + Math.cos(rot) * outerRadius,
      cy + Math.sin(rot) * outerRadius
    )
    rot += step
    ctx.lineTo(
      cx + Math.cos(rot) * innerRadius,
      cy + Math.sin(rot) * innerRadius
    )
    rot += step
  }
  ctx.closePath()
}

/**
 * Wrap text to fit within max width
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {string} text - Text to wrap
 * @param {number} maxWidth - Maximum width in pixels
 * @returns {string[]} Array of wrapped lines
 */
function wrapText(ctx, text, maxWidth) {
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
  
  // Limit to 6 lines max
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
 * Load an image from URL
 * @param {string} src - Image URL
 * @returns {Promise<HTMLImageElement>} Loaded image element
 */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    
    img.onload = () => resolve(img)
    img.onerror = (err) => {
      console.error('Failed to load image:', src, err)
      reject(new Error(`Failed to load image: ${src}`))
    }
    
    // Handle data URLs and regular URLs
    if (src.startsWith('data:')) {
      img.src = src
    } else {
      img.src = src
    }
  })
}

/**
 * Download generated image to device
 * @param {string} dataUrl - Base64 image data URL
 * @param {string} [filename='share.png'] - Download filename
 */
export function downloadImage(dataUrl, filename = 'share.png') {
  const link = document.createElement('a')
  link.download = filename
  link.href = dataUrl
  
  // Trigger download
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

/**
 * Share image using Web Share API (mobile) or fallback to download
 * @param {string} dataUrl - Base64 image data URL
 * @param {Object} [options] - Share options
 * @param {string} [options.title='我的测评结果'] - Share title
 * @param {string} [options.text='快来看看我的学习动力类型！'] - Share text
 * @param {string} [options.filename='assessment-result.png'] - Download filename fallback
 * @returns {Promise<void>}
 */
export async function shareImage(dataUrl, options = {}) {
  const {
    title = '我的测评结果',
    text = '快来看看我的学习动力类型！',
    filename = 'assessment-result.png'
  } = options

  // Check if Web Share API with files is supported
  if (navigator.share && navigator.canShare) {
    try {
      // Convert data URL to Blob
      const response = await fetch(dataUrl)
      const blob = await response.blob()
      
      const file = new File([blob], filename, { type: 'image/png' })
      const shareData = {
        files: [file],
        title,
        text
      }

      // Check if sharing files is supported
      if (navigator.canShare(shareData)) {
        await navigator.share(shareData)
        return
      }
    } catch (error) {
      // If share was cancelled by user, don't treat as error
      if (error.name === 'AbortError') {
        return
      }
      console.warn('Web Share API failed, falling back to download:', error)
    }
  }

  // Fallback to download
  downloadImage(dataUrl, filename)
}

/**
 * Check if Web Share API is available
 * @returns {boolean}
 */
export function canShare() {
  return !!(navigator.share && navigator.canShare)
}

/**
 * Generate and share in one call
 * @param {string} version - Theme version
 * @param {Object} result - Assessment result data
 * @param {string} [qrCodeUrl] - Optional QR code URL
 * @param {Object} [shareOptions] - Share options
 * @returns {Promise<void>}
 */
export async function generateAndShare(version, result, qrCodeUrl, shareOptions = {}) {
  const dataUrl = await generateShareImage(version, result, qrCodeUrl)
  await shareImage(dataUrl, shareOptions)
}
