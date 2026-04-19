const { generateReport } = require('../services/reportService')

describe('Report Generation', () => {
  test('should generate child report for task_driven type', () => {
    const result = { type: 'task_driven', score: 20 }
    const report = generateReport('child', result)
    expect(report).toBeDefined()
    expect(report.version).toBe('儿童版')
  })

  test('should generate child report for interest_driven type', () => {
    const result = { type: 'interest_driven', score: 30 }
    const report = generateReport('child', result)
    expect(report).toBeDefined()
    expect(report.version).toBe('儿童版')
  })

  test('should generate child report for value_driven type', () => {
    const result = { type: 'value_driven', score: 40 }
    const report = generateReport('child', result)
    expect(report).toBeDefined()
    expect(report.version).toBe('儿童版')
  })

  test('should generate teen report for task_driven type', () => {
    const result = { type: 'task_driven', score: 12 }
    const report = generateReport('teen', result)
    expect(report).toBeDefined()
    expect(report.version).toBe('青少年版')
  })

  test('should generate teen report for value_driven type', () => {
    const result = { type: 'value_driven', score: 28 }
    const report = generateReport('teen', result)
    expect(report).toBeDefined()
    expect(report.version).toBe('青少年版')
  })

  test('should generate parent report for coach type', () => {
    const result = { type: 'coach', score: 6 }
    const report = generateReport('parent', result)
    expect(report).toBeDefined()
    expect(report.version).toBe('家长版')
  })

  test('should generate parent report for supervisor type', () => {
    const result = { type: 'supervisor', score: 5 }
    const report = generateReport('parent', result)
    expect(report).toBeDefined()
    expect(report.version).toBe('家长版')
  })

  test('should return null for invalid combination', () => {
    const result = { type: 'invalid_type', score: 0 }
    const report = generateReport('child', result)
    expect(report).toBeNull()
  })

  test('report should include score', () => {
    const result = { type: 'task_driven', score: 20 }
    const report = generateReport('child', result)
    expect(report.score).toBe(20)
  })
})