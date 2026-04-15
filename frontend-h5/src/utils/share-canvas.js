/**
 * Share Canvas - Magazine cover style shareable assessment result images
 *
 * Creates 750x1334 canvas (9:16 ratio for mobile)
 * Magazine cover layout: white/light background, bold typography, minimal design
 * Supports four themes: child (E), teen (T), parent (P), combo (C)
 */

import QRCode from 'qrcode'

const CANVAS_WIDTH = 750
const CANVAS_HEIGHT = 1334

const THEMES = {
  child: {
    primary: '#FF6B35',
    secondary: '#FFD93D',
    bg: '#FFFFFF',
    typeColor: '#FF6B35'
  },
  teen: {
    primary: '#3B82F6',
    secondary: '#06B6D4',
    bg: '#FFFFFF',
    typeColor: '#3B82F6'
  },
  parent: {
    primary: '#1E3A5F',
    secondary: '#0D9488',
    bg: '#F5F5F5',
    typeColor: '#1E3A5F'
  },
  combo: {
    primary: '#1E3A5F',
    secondary: '#FF6B35',
    bg: '#F5F5F5',
    typeColor: '#1E3A5F'
  }
}

/**
 * Main share image generator - magazine cover style
 * @param {string} version - Theme version: 'child' | 'teen' | 'parent' | 'combo'
 * @param {Object} result - Assessment result data
 * @param {string} result.typeName - Type name for display
 * @param {string} [result.portrait] - Portrait/cover text
 * @param {number} [result.score] - Score value
 * @param {string} reportUrl - URL for QR code
 * @param {Object} [options] - Additional options
 * @param {boolean} [options.isLocked=false] - Show skeleton/locked layout
 * @param {string} [options.lockMessage] - Message shown in locked state
 * @param {string} [options.comboSecondType] - Second type name for combo version
 * @param {string[]} [options.tags] - Trait tag labels
 * @param {string} [options.versionCode] - Version code: 'E'|'T'|'P'|'C'
 * @param {string} [options.versionName] - Version display name
 * @returns {Promise<string>} Data URL of generated image
 */
export async function generateShareImage(version, result, reportUrl, options = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_WIDTH
  canvas.height = CANVAS_HEIGHT
  const ctx = canvas.getContext('2d')
  const theme = THEMES[version] || THEMES.child

  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  if (options.isLocked) {
    drawSkeletonLayout(ctx, theme, options, reportUrl)
  } else {
    drawMagazineLayout(ctx, theme, result, reportUrl, version, options)
  }

  return canvas.toDataURL('image/png')
}

// ── Layout renderers ──────────────────────────────────────────────

/**
 * Draw the full magazine cover layout for unlocked reports
 */
async function drawMagazineLayout(ctx, theme, result, reportUrl, version, options) {
  const cx = CANVAS_WIDTH / 2

  // ── 200px: Brand text ──
  ctx.fillStyle = '#666666'
  ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('少年学习动力觉醒™', cx, 200)

  // ── 210px: Decorative line ──
  const lineWidth = CANVAS_WIDTH * 0.6
  const lineX = (CANVAS_WIDTH - lineWidth) / 2
  ctx.strokeStyle = '#E5E5E5'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(lineX, 210)
  ctx.lineTo(lineX + lineWidth, 210)
  ctx.stroke()

  // ── 230px: Main type name ──
  ctx.fillStyle = theme.typeColor || theme.primary
  ctx.font = 'bold 48px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(result.typeName || '学习动力测评', cx, 240)

  // ── 290px: Second type name (combo only) ──
  if (options.comboSecondType) {
    ctx.fillStyle = theme.secondary
    ctx.font = '32px -apple-system, BlinkMacSystemFont, sans-serif'
    ctx.fillText('× ' + options.comboSecondType, cx, 290)
  }

  // ── 360px: Cover text ──
  const portrait = result.portrait || ''
  if (portrait) {
    ctx.fillStyle = '#333333'
    ctx.font = '18px -apple-system, BlinkMacSystemFont, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const truncated = portrait.length > 50 ? portrait.slice(0, 50) + '…' : portrait
    const lines = wrapText(ctx, truncated, CANVAS_WIDTH - 120)
    lines.slice(0, 2).forEach((line, i) => {
      ctx.fillText(line, cx, 355 + i * 28)
    })
  }

  // ── 430px: Tags ──
  const tags = options.tags || []
  if (tags.length > 0) {
    drawTags(ctx, tags, theme, 430)
  }

  // ── 520px: Score bar (single versions only) ──
  if (version !== 'combo' && result.score != null) {
    drawScoreBar(ctx, result.score, theme, 520)
  }

  // ── 620px: QR code ──
  if (reportUrl) {
    await drawQRCode(ctx, reportUrl, cx, 620, 60)
  }

  // ── 700px: QR label ──
  ctx.fillStyle = '#999999'
  ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('扫码查看完整报告', cx, 700)

  // ── 1250px: Bottom version bar ──
  drawVersionBar(ctx, theme, options.versionCode || '', options.versionName || '', 1250)
}

/**
 * Draw the skeleton/locked layout
 */
async function drawSkeletonLayout(ctx, theme, options, reportUrl) {
  const cx = CANVAS_WIDTH / 2

  // ── Brand text ──
  ctx.fillStyle = '#666666'
  ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('少年学习动力觉醒™', cx, 200)

  // ── Decorative line ──
  const lineWidth = CANVAS_WIDTH * 0.6
  const lineX = (CANVAS_WIDTH - lineWidth) / 2
  ctx.strokeStyle = '#E5E5E5'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(lineX, 210)
  ctx.lineTo(lineX + lineWidth, 210)
  ctx.stroke()

  // ── Version icon placeholder (40x40 gray rounded rect) ──
  ctx.fillStyle = '#E5E5E5'
  roundRect(ctx, cx - 20, 230, 40, 40, 4)
  ctx.fill()

  // ── Type name placeholder(s) ──
  ctx.fillStyle = '#E5E5E5'
  if (options.comboSecondType != null) {
    roundRect(ctx, cx - 160, 285, 140, 28, 4)
    ctx.fill()
    ctx.fillStyle = '#CCCCCC'
    ctx.font = '18px -apple-system, BlinkMacSystemFont, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('×', cx, 299)
    ctx.fillStyle = '#E5E5E5'
    roundRect(ctx, cx + 20, 285, 140, 28, 4)
    ctx.fill()
  } else {
    roundRect(ctx, cx - 120, 290, 240, 32, 4)
    ctx.fill()
  }

  // ── Lock / guide message ──
  const lockMsg = options.lockMessage || '完成测评后解锁完整报告'
  ctx.fillStyle = '#666666'
  ctx.font = '16px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const msgLines = wrapText(ctx, lockMsg, CANVAS_WIDTH - 120)
  msgLines.slice(0, 2).forEach((line, i) => {
    ctx.fillText(line, cx, 370 + i * 26)
  })

  // ── QR code (always visible) ──
  if (reportUrl) {
    await drawQRCode(ctx, reportUrl, cx, 460, 60)
  }

  // ── QR label ──
  ctx.fillStyle = '#999999'
  ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('扫码查看完整报告', cx, 540)

  // ── Bottom version bar ──
  drawVersionBar(ctx, theme, options.versionCode || '', options.versionName || '', 1250)

  // ── Bottom gray fill ──
  ctx.fillStyle = '#F5F5F5'
  ctx.fillRect(0, 1270, CANVAS_WIDTH, CANVAS_HEIGHT - 1270)
}

// ── Component helpers ─────────────────────────────────────────────

/**
 * Draw the bottom version identifier bar
 */
function drawVersionBar(ctx, theme, versionCode, versionName, y) {
  const cx = CANVAS_WIDTH / 2

  ctx.fillStyle = theme.primary
  ctx.fillRect(0, y, CANVAS_WIDTH, 4)

  if (versionCode || versionName) {
    const label = [versionCode ? versionCode + '码' : '', versionName].filter(Boolean).join(' · ')
    if (label) {
      ctx.fillStyle = theme.primary
      ctx.font = '12px -apple-system, BlinkMacSystemFont, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillText(label, cx, y + 12)
    }
  }
}

/**
 * Draw tags as pill/capsule shapes
 * @param {CanvasRenderingContext2D} ctx
 * @param {string[]} tags - Tag labels (without #)
 * @param {Object} theme
 * @param {number} y - Vertical position
 */
function drawTags(ctx, tags, theme, y) {
  if (!tags || tags.length === 0) return

  ctx.font = '12px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textBaseline = 'middle'

  const pillHeight = 24
  const pillPaddingX = 12
  const pillGap = 10
  const pillRadius = pillHeight / 2

  const pillWidths = tags.map(tag => {
    const text = '#' + tag
    return ctx.measureText(text).width + pillPaddingX * 2
  })
  const totalWidth = pillWidths.reduce((sum, w) => sum + w, 0) + pillGap * (tags.length - 1)
  let x = (CANVAS_WIDTH - totalWidth) / 2

  tags.forEach((tag, i) => {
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
 * @param {Object} theme
 * @param {number} y - Vertical position of the bar center
 */
function drawScoreBar(ctx, score, theme, y) {
  const barWidth = CANVAS_WIDTH * 0.6
  const barX = (CANVAS_WIDTH - barWidth) / 2
  const barHeight = 8
  const barRadius = barHeight / 2
  const topY = y - barHeight / 2

  ctx.fillStyle = '#E5E5E5'
  roundRect(ctx, barX, topY, barWidth, barHeight, barRadius)
  ctx.fill()

  const ratio = Math.min(Math.max(score, 0), 100) / 100
  const fillWidth = Math.max(barWidth * ratio, barHeight)
  const gradient = ctx.createLinearGradient(barX, 0, barX + fillWidth, 0)
  gradient.addColorStop(0, theme.primary)
  gradient.addColorStop(1, theme.secondary)
  ctx.fillStyle = gradient
  roundRect(ctx, barX, topY, fillWidth, barHeight, barRadius)
  ctx.fill()

  ctx.fillStyle = '#666666'
  ctx.font = '12px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillText('综合得分 ' + score, CANVAS_WIDTH / 2, topY + barHeight + 8)
}

/**
 * Draw QR code at given position
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} url - URL to encode
 * @param {number} cx - Center X
 * @param {number} cy - Center Y
 * @param {number} size - QR code size (width = height)
 */
async function drawQRCode(ctx, url, cx, cy, size) {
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
    console.warn('Failed to generate QR code:', error)
  }
}

// ── Drawing primitives ────────────────────────────────────────────

/**
 * Draw a rounded rectangle path
 */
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
 * Draw a star shape on canvas (kept for backward compat, not used in magazine layout)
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
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @returns {string[]}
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

// ── Public utility functions (unchanged API) ──────────────────────

/**
 * Download generated image to device
 * @param {string} dataUrl - Base64 image data URL
 * @param {string} [filename='share.png'] - Download filename
 */
export function downloadImage(dataUrl, filename = 'share.png') {
  const link = document.createElement('a')
  link.download = filename
  link.href = dataUrl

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

  if (navigator.share && navigator.canShare) {
    try {
      const response = await fetch(dataUrl)
      const blob = await response.blob()

      const file = new File([blob], filename, { type: 'image/png' })
      const shareData = {
        files: [file],
        title,
        text
      }

      if (navigator.canShare(shareData)) {
        await navigator.share(shareData)
        return
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        return
      }
      console.warn('Web Share API failed, falling back to download:', error)
    }
  }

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
