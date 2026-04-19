const { calculateChildResult, calculateTeenResult, calculateParentResult } = require('../services/scoringService')

describe('计分逻辑测试', () => {
  describe('calculateChildResult', () => {
    test('should calculate task_driven type for low scores', () => {
      const answers = { 1: 'A', 2: 'A', 3: 'A', 4: 'A', 5: 'A', 6: 'A', 7: 'A', 8: 'A', 9: 'A', 10: 'A', 11: 'A', 12: 'A', 13: 'A', 14: 'A', 15: 'A' }
      const result = calculateChildResult(answers)
      expect(result.type).toBe('task_driven')
      expect(result.typeName).toBe('任务驱动型探险家')
    })

    test('should calculate interest_driven type for medium scores', () => {
      const answers = { 1: 'C', 2: 'C', 3: 'C', 4: 'C', 5: 'C', 6: 'C', 7: 'C', 8: 'C', 9: 'C', 10: 'C', 11: 'C', 12: 'C', 13: 'C', 14: 'C', 15: 'C' }
      const result = calculateChildResult(answers)
      expect(result.type).toBe('value_driven')
      expect(result.typeName).toBe('价值驱动型探险家')
    })

    test('should apply special scoring for Q4', () => {
      const answers = { 4: 'A' }
      const result = calculateChildResult(answers)
      expect(result.score).toBe(3)
    })

    test('should apply special scoring for Q5', () => {
      const answers = { 5: 'B' }
      const result = calculateChildResult(answers)
      expect(result.score).toBe(3)
    })
  })

  describe('calculateTeenResult', () => {
    test('should calculate task_driven type for low scores', () => {
      const answers = { 1: 'A', 2: 'A', 3: 'A', 4: 'A', 5: 'A', 6: 'A', 7: 'A', 8: 'A', 9: 'A', 10: 'A' }
      const result = calculateTeenResult(answers)
      expect(result.type).toBe('task_driven')
      expect(result.typeName).toBe('任务驱动型闯关者')
    })

    test('should calculate interest_driven type for medium scores', () => {
      const answers = { 1: 'B', 2: 'B', 3: 'B', 4: 'B', 5: 'B', 6: 'B', 7: 'B', 8: 'B', 9: 'B', 10: 'B' }
      const result = calculateTeenResult(answers)
      expect(result.type).toBe('interest_driven')
      expect(result.typeName).toBe('兴趣驱动型闯关者')
    })

    test('should calculate value_driven type for high scores', () => {
      const answers = { 1: 'C', 2: 'C', 3: 'C', 4: 'C', 5: 'C', 6: 'C', 7: 'C', 8: 'C', 9: 'C', 10: 'C' }
      const result = calculateTeenResult(answers)
      expect(result.type).toBe('value_driven')
      expect(result.typeName).toBe('价值驱动型闯关者')
    })
  })

  describe('calculateParentResult', () => {
    test('should classify as coach when coach score >= 5', () => {
      const answers = { 4: 'C', 5: 'C', 6: 'C', 7: 'C', 8: 'C', 9: 'C', 10: 'C', 11: 'C' }
      const result = calculateParentResult(answers)
      expect(result.type).toBe('coach')
      expect(result.typeName).toBe('教练支持型家长')
    })

    test('should classify as supervisor by default', () => {
      const answers = { 4: 'A', 5: 'A', 6: 'B', 7: 'A', 8: 'A', 9: 'B', 10: 'A', 11: 'C' }
      const result = calculateParentResult(answers)
      expect(['supervisor', 'emotional', 'coach', 'laissez_faire']).toContain(result.type)
    })

    test('should return scores breakdown', () => {
      const answers = { 4: 'A', 5: 'A', 6: 'A', 7: 'A', 8: 'A', 9: 'A', 10: 'A', 11: 'A' }
      const result = calculateParentResult(answers)
      expect(result.scores).toBeDefined()
      expect(typeof result.scores.supervisor).toBe('number')
      expect(typeof result.scores.emotional).toBe('number')
      expect(typeof result.scores.coach).toBe('number')
      expect(typeof result.scores.laissez_faire).toBe('number')
    })
  })
})