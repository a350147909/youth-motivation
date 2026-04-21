/**
 * Share Canvas - Magazine cover style shareable assessment result images
 *
 * Creates 750x1334 canvas (9:16 ratio for mobile)
 * Magazine cover layout: white/light background, bold typography, minimal design
 * Supports four themes: child (E), teen (T), parent (P), combo (C)
 */

import { THEMES } from '@/constants/themes'
import {
  roundRect,
  wrapText,
  drawVersionBar,
  drawTags,
  drawScoreBar,
  drawQRCode
} from './share/drawing'

const CANVAS_WIDTH = 750
const CANVAS_HEIGHT = 1334

const SHARE_THEMES = {
  child: {
    primary: THEMES.adventure.primary,
    secondary: THEMES.adventure.secondary,
    bg: THEMES.adventure.bg,
    typeColor: THEMES.adventure.primary
  },
  teen: {
    primary: THEMES.challenge.primary,
    secondary: THEMES.challenge.secondary,
    bg: THEMES.challenge.bg,
    typeColor: THEMES.challenge.primary
  },
  parent: {
    primary: THEMES.professional.primary,
    secondary: THEMES.professional.secondary,
    bg: THEMES.professional.bg,
    typeColor: THEMES.professional.primary
  },
  combo: {
    primary: THEMES.professional.primary,
    secondary: THEMES.adventure.primary,
    bg: THEMES.professional.bg,
    typeColor: THEMES.professional.primary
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
  const theme = SHARE_THEMES[version] || SHARE_THEMES.child

  ctx.fillStyle = theme.bg
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)

  if (options.isLocked) {
    await drawSkeletonLayout(ctx, theme, options, reportUrl)
  } else {
    await drawMagazineLayout(ctx, theme, result, reportUrl, version, options)
  }

  return canvas.toDataURL('image/png')
}

// ── Layout renderers ──────────────────────────────────────────────

/**
 * Draw the full magazine cover layout for unlocked reports
 */
async function drawMagazineLayout(ctx, theme, result, reportUrl, version, options) {
  const cx = CANVAS_WIDTH / 2

  ctx.fillStyle = '#666666'
  ctx.font = '36px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('少年学习动力觉醒™', cx, 180)

  const lineWidth = CANVAS_WIDTH * 0.6
  const lineX = (CANVAS_WIDTH - lineWidth) / 2
  ctx.strokeStyle = '#E5E5E5'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(lineX, 205)
  ctx.lineTo(lineX + lineWidth, 205)
  ctx.stroke()

  ctx.fillStyle = theme.typeColor || theme.primary
  ctx.font = 'bold 56px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(result.typeName || '学习动力测评', cx, 255)

  if (options.comboSecondType) {
    ctx.fillStyle = theme.secondary
    ctx.font = '40px -apple-system, BlinkMacSystemFont, sans-serif'
    ctx.fillText('× ' + options.comboSecondType, cx, 325)
  }

  const portrait = result.portrait || ''
  if (portrait) {
    ctx.fillStyle = '#333333'
    ctx.font = '30px -apple-system, BlinkMacSystemFont, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const truncated = portrait.length > 50 ? portrait.slice(0, 50) + '…' : portrait
    const lines = wrapText(ctx, truncated, CANVAS_WIDTH - 120)
    lines.slice(0, 2).forEach((line, i) => {
      ctx.fillText(line, cx, 395 + i * 40)
    })
  }

  const tags = options.tags || []
  if (tags.length > 0) {
    drawTags(ctx, tags, theme, 490, CANVAS_WIDTH)
  }

  if (version !== 'combo' && result.score !== null) {
    drawScoreBar(ctx, result.score, options.maxScore, theme, 590, CANVAS_WIDTH)
  }

  if (reportUrl) {
    await drawQRCode(ctx, reportUrl, cx, 740, 160)
  }

  ctx.fillStyle = '#999999'
  ctx.font = '32px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('扫码查看完整报告', cx, 930)

  drawVersionBar(ctx, theme, options.versionCode || '', options.versionName || '', 1160, CANVAS_WIDTH)
}

/**
 * Draw the skeleton/locked layout
 */
async function drawSkeletonLayout(ctx, theme, options, reportUrl) {
  const cx = CANVAS_WIDTH / 2

  ctx.fillStyle = '#666666'
  ctx.font = '36px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('少年学习动力觉醒™', cx, 180)

  const lineWidth = CANVAS_WIDTH * 0.6
  const lineX = (CANVAS_WIDTH - lineWidth) / 2
  ctx.strokeStyle = '#E5E5E5'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(lineX, 205)
  ctx.lineTo(lineX + lineWidth, 205)
  ctx.stroke()

  ctx.fillStyle = '#E5E5E5'
  roundRect(ctx, cx - 28, 235, 56, 56, 8)
  ctx.fill()

  ctx.fillStyle = '#E5E5E5'
  if (options.comboSecondType !== null) {
    roundRect(ctx, cx - 180, 310, 160, 44, 8)
    ctx.fill()
    ctx.fillStyle = '#CCCCCC'
    ctx.font = '28px -apple-system, BlinkMacSystemFont, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('×', cx, 332)
    ctx.fillStyle = '#E5E5E5'
    roundRect(ctx, cx + 20, 310, 160, 44, 8)
    ctx.fill()
  } else {
    roundRect(ctx, cx - 140, 315, 280, 48, 8)
    ctx.fill()
  }

  const lockMsg = options.lockMessage || '完成测评后解锁完整报告'
  ctx.fillStyle = '#666666'
  ctx.font = '30px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const msgLines = wrapText(ctx, lockMsg, CANVAS_WIDTH - 120)
  msgLines.slice(0, 2).forEach((line, i) => {
    ctx.fillText(line, cx, 405 + i * 42)
  })

  if (reportUrl) {
    await drawQRCode(ctx, reportUrl, cx, 600, 160)
  }

  ctx.fillStyle = '#999999'
  ctx.font = '32px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('扫码查看完整报告', cx, 790)

  ctx.fillStyle = '#F5F5F5'
  ctx.fillRect(0, 1180, CANVAS_WIDTH, CANVAS_HEIGHT - 1180)

  drawVersionBar(ctx, theme, options.versionCode || '', options.versionName || '', 1200, CANVAS_WIDTH)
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
      // Allowed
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
