/**
 * Share Canvas - Generate shareable assessment result images
 * 
 * Creates 750x1334 canvas (PRD specified 750px wide, 9:16 ratio for mobile)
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
    accentColor: '#FFD93D'
  },
  teen: {
    primary: '#3B82F6',
    secondary: '#06B6D4',
    bgTop: '#3B82F6',
    bgBottom: '#06B6D4',
    textColor: '#FFFFFF',
    accentColor: '#06B6D4'
  },
  parent: {
    primary: '#1E3A5F',
    secondary: '#0D9488',
    bgTop: '#1E3A5F',
    bgBottom: '#0D9488',
    textColor: '#FFFFFF',
    accentColor: '#0D9488'
  }
}

/**
 * Generate a shareable image from assessment results
 * @param {string} version - Theme version: 'child' | 'teen' | 'parent'
 * @param {Object} result - Assessment result data
 * @param {string} result.typeName - The type name (e.g., "探索型学习者")
 * @param {number} result.score - The assessment score
 * @param {string} result.portrait - User portrait/description
 * @param {string} [reportUrl] - Optional URL for QR code (if provided, QR code will be generated)
 * @returns {Promise<string>} Base64 encoded PNG image
 */
export async function generateShareImage(version, result, reportUrl) {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_WIDTH
  canvas.height = CANVAS_HEIGHT
  const ctx = canvas.getContext('2d')
  const theme = THEMES[version] || THEMES.child

  // Draw background gradient
  const gradient = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT)
  gradient.addColorStop(0, theme.bgTop)
  gradient.addColorStop(1, theme.bgBottom)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  // Add subtle pattern overlay for texture
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)'
  for (let i = 0; i < CANVAS_HEIGHT; i += 40) {
    ctx.fillRect(0, i, CANVAS_WIDTH, 1)
  }

  // Draw logo star
  ctx.fillStyle = theme.accentColor
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)'
  ctx.shadowBlur = 20
  ctx.shadowOffsetY = 5
  ctx.beginPath()
  drawStar(ctx, CANVAS_WIDTH / 2, 140, 42)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0

  ctx.fillStyle = theme.textColor
  ctx.font = 'bold 48px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('少年学习动力觉醒', CANVAS_WIDTH / 2, 250)

  ctx.font = 'bold 38px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  ctx.fillStyle = theme.accentColor
  ctx.fillText(result.typeName || '学习动力测评', CANVAS_WIDTH / 2, 350)

  ctx.fillStyle = theme.textColor
  ctx.font = 'bold 96px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  ctx.fillText(`${result.score || 0}分`, CANVAS_WIDTH / 2, 470)

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(CANVAS_WIDTH / 2 - 110, 530)
  ctx.lineTo(CANVAS_WIDTH / 2 + 110, 530)
  ctx.stroke()

  ctx.fillStyle = theme.textColor
  ctx.font = '26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  const lines = wrapText(ctx, result.portrait || '通过测评了解你的学习动力类型', CANVAS_WIDTH - 120)
  const lineHeight = 44
  const startY = 580
  lines.forEach((line, i) => {
    ctx.fillText(line, CANVAS_WIDTH / 2, startY + i * lineHeight)
  })

  // QR Code section (generated locally)
  if (reportUrl) {
    const qrY = CANVAS_HEIGHT - 430
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)'
    ctx.beginPath()
    ctx.roundRect(CANVAS_WIDTH / 2 - 180, qrY - 14, 360, 360, 22)
    ctx.fill()

    try {
      // Generate QR code locally as canvas (336x336, double size)
      const qrCanvas = await QRCode.toCanvas(reportUrl, {
        width: 336,
        margin: 0,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      })
      ctx.drawImage(qrCanvas, CANVAS_WIDTH / 2 - 168, qrY + 14, 336, 336)
    } catch (error) {
      console.warn('Failed to generate QR code:', error)
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
    ctx.font = '22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    ctx.fillText('扫码查看完整报告', CANVAS_WIDTH / 2, qrY + 370)
  }

  const brandY = CANVAS_HEIGHT - 84
  ctx.fillStyle = 'rgba(0, 0, 0, 0.15)'
  ctx.beginPath()
  ctx.roundRect(56, brandY - 21, CANVAS_WIDTH - 112, 56, 28)
  ctx.fill()

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.font = '22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  ctx.fillText('少年学习动力觉醒测评系统', CANVAS_WIDTH / 2, brandY + 7)

  return canvas.toDataURL('image/png')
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
