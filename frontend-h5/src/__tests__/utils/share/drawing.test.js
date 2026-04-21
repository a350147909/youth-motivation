import { describe, it, expect, vi } from 'vitest'
import { roundRect, wrapText, drawVersionBar, drawTags, drawScoreBar } from '@/utils/share/drawing'

function createMockCtx() {
  return {
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    fillRect: vi.fn(),
    fill: vi.fn(),
    fillText: vi.fn(),
    measureText: vi.fn(() => ({ width: 50 })),
    drawImage: vi.fn(),
    createLinearGradient: vi.fn(() => ({
      addColorStop: vi.fn()
    })),
    fillStyle: '',
    font: '',
    textAlign: '',
    textBaseline: ''
  }
}

describe('drawing.js', () => {
  describe('roundRect', () => {
    it('should draw rounded rectangle path', () => {
      const ctx = createMockCtx()
      roundRect(ctx, 10, 20, 100, 200, 5)

      expect(ctx.beginPath).toHaveBeenCalled()
      expect(ctx.moveTo).toHaveBeenCalledWith(15, 20)
      expect(ctx.lineTo).toHaveBeenCalledTimes(4)
      expect(ctx.quadraticCurveTo).toHaveBeenCalledTimes(4)
      expect(ctx.closePath).toHaveBeenCalled()
    })
  })

  describe('wrapText', () => {
    it('should return empty array for empty text', () => {
      const ctx = createMockCtx()
      const result = wrapText(ctx, '', 100)
      expect(result).toEqual([''])
    })

    it('should wrap text at max width', () => {
      const ctx = createMockCtx()
      ctx.measureText = vi.fn((text) => ({
        width: text.length * 10
      }))

      const result = wrapText(ctx, 'Hello World Test', 50)
      expect(result.length).toBeGreaterThan(1)
    })

    it('should truncate text with ellipsis if exceeds 6 lines', () => {
      const ctx = createMockCtx()
      ctx.measureText = vi.fn((text) => ({
        width: text.length * 10
      }))

      const longText = 'A'.repeat(100)
      const result = wrapText(ctx, longText, 20)
      expect(result.length).toBeLessThanOrEqual(5)
    })
  })

  describe('drawVersionBar', () => {
    it('should draw version bar with label', () => {
      const ctx = createMockCtx()
      const theme = { primary: '#FF6B35' }

      drawVersionBar(ctx, theme, 'E', '儿童版', 100, 300)

      expect(ctx.fillRect).toHaveBeenCalledWith(0, 100, 300, 8)
      expect(ctx.fillText).toHaveBeenCalledWith(
        'E码 · 儿童版',
        150,
        118
      )
    })

    it('should handle missing version info', () => {
      const ctx = createMockCtx()
      const theme = { primary: '#FF6B35' }

      drawVersionBar(ctx, theme, '', '', 100, 300)

      expect(ctx.fillRect).toHaveBeenCalledWith(0, 100, 300, 8)
      expect(ctx.fillText).not.toHaveBeenCalled()
    })

    it('should throw for invalid canvasWidth', () => {
      const ctx = createMockCtx()
      const theme = { primary: '#FF6B35' }

      expect(() => drawVersionBar(ctx, theme, 'E', '儿童版', 100, undefined))
        .toThrow('drawVersionBar: canvasWidth must be a positive number')
      expect(() => drawVersionBar(ctx, theme, 'E', '儿童版', 100, 0))
        .toThrow('drawVersionBar: canvasWidth must be a positive number')
      expect(() => drawVersionBar(ctx, theme, 'E', '儿童版', 100, -100))
        .toThrow('drawVersionBar: canvasWidth must be a positive number')
      expect(() => drawVersionBar(ctx, theme, 'E', '儿童版', 100, NaN))
        .toThrow('drawVersionBar: canvasWidth must be a positive number')
      expect(() => drawVersionBar(ctx, theme, 'E', '儿童版', 100, Infinity))
        .toThrow('drawVersionBar: canvasWidth must be a positive number')
    })
  })

  describe('drawTags', () => {
    it('should not draw if no tags', () => {
      const ctx = createMockCtx()
      const theme = { primary: '#FF6B35' }

      drawTags(ctx, [], theme, 100, 300)

      expect(ctx.fill).not.toHaveBeenCalled()
    })

    it('should draw pill-shaped tags', () => {
      const ctx = createMockCtx()
      const theme = { primary: '#FF6B35' }
      const tags = ['tag1', 'tag2']

      drawTags(ctx, tags, theme, 100, 300)

      expect(ctx.fill).toHaveBeenCalled()
      expect(ctx.fillText).toHaveBeenCalledTimes(2)
    })

    it('should throw for invalid canvasWidth', () => {
      const ctx = createMockCtx()
      const theme = { primary: '#FF6B35' }
      const tags = ['tag1']

      expect(() => drawTags(ctx, tags, theme, 100, undefined))
        .toThrow('drawTags: canvasWidth must be a positive number')
      expect(() => drawTags(ctx, tags, theme, 100, 0))
        .toThrow('drawTags: canvasWidth must be a positive number')
      expect(() => drawTags(ctx, tags, theme, 100, -100))
        .toThrow('drawTags: canvasWidth must be a positive number')
      expect(() => drawTags(ctx, tags, theme, 100, NaN))
        .toThrow('drawTags: canvasWidth must be a positive number')
      expect(() => drawTags(ctx, tags, theme, 100, Infinity))
        .toThrow('drawTags: canvasWidth must be a positive number')
    })
  })

  describe('drawScoreBar', () => {
    it('should draw score bar with gradient', () => {
      const ctx = createMockCtx()
      const theme = { primary: '#FF6B35', secondary: '#FF8C5A' }

      drawScoreBar(ctx, 85, 100, theme, 100, 300)

      expect(ctx.fill).toHaveBeenCalled()
      expect(ctx.createLinearGradient).toHaveBeenCalled()
      expect(ctx.fillText).toHaveBeenCalledWith(
        expect.stringContaining('85'),
        150,
        expect.any(Number)
      )
    })

    it('should throw for invalid canvasWidth', () => {
      const ctx = createMockCtx()
      const theme = { primary: '#FF6B35', secondary: '#FF8C5A' }

      expect(() => drawScoreBar(ctx, 85, 100, theme, 100, undefined))
        .toThrow('drawScoreBar: canvasWidth must be a positive number')
      expect(() => drawScoreBar(ctx, 85, 100, theme, 100, 0))
        .toThrow('drawScoreBar: canvasWidth must be a positive number')
      expect(() => drawScoreBar(ctx, 85, 100, theme, 100, -100))
        .toThrow('drawScoreBar: canvasWidth must be a positive number')
      expect(() => drawScoreBar(ctx, 85, 100, theme, 100, NaN))
        .toThrow('drawScoreBar: canvasWidth must be a positive number')
      expect(() => drawScoreBar(ctx, 85, 100, theme, 100, Infinity))
        .toThrow('drawScoreBar: canvasWidth must be a positive number')
    })
  })
})
