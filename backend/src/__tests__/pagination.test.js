const { parsePagination, formatPaginatedResponse, DEFAULT_PAGE, DEFAULT_PAGE_SIZE } = require('../utils/pagination')

describe('pagination', () => {
  // ============================================================
  // parsePagination
  // ============================================================
  describe('parsePagination', () => {
    test('提供完整的分页参数', () => {
      const result = parsePagination({ page: '2', pageSize: '20' })

      expect(result).toEqual({
        page: 2,
        pageSize: 20,
        offset: 20,
        limit: 20
      })
    })

    test('使用默认page值', () => {
      const result = parsePagination({ pageSize: '10' })

      expect(result.page).toBe(DEFAULT_PAGE)
      expect(result.pageSize).toBe(10)
      expect(result.offset).toBe(0)
      expect(result.limit).toBe(10)
    })

    test('使用默认pageSize值', () => {
      const result = parsePagination({ page: '3' })

      expect(result.page).toBe(3)
      expect(result.pageSize).toBe(DEFAULT_PAGE_SIZE)
      expect(result.offset).toBe(100)
      expect(result.limit).toBe(DEFAULT_PAGE_SIZE)
    })

    test('空查询对象 - 使用所有默认值', () => {
      const result = parsePagination({})

      expect(result.page).toBe(DEFAULT_PAGE)
      expect(result.pageSize).toBe(DEFAULT_PAGE_SIZE)
      expect(result.offset).toBe(0)
      expect(result.limit).toBe(DEFAULT_PAGE_SIZE)
    })

    test('非数字参数使用默认值', () => {
      const result = parsePagination({ page: 'abc', pageSize: 'xyz' })

      expect(result.page).toBe(DEFAULT_PAGE)
      expect(result.pageSize).toBe(DEFAULT_PAGE_SIZE)
    })

    test('第一页offset为0', () => {
      const result = parsePagination({ page: '1', pageSize: '25' })

      expect(result.offset).toBe(0)
      expect(result.limit).toBe(25)
    })

    test('第三页pageSize=10的offset为20', () => {
      const result = parsePagination({ page: '3', pageSize: '10' })

      expect(result.offset).toBe(20)
      expect(result.limit).toBe(10)
    })
  })

  // ============================================================
  // formatPaginatedResponse
  // ============================================================
  describe('formatPaginatedResponse', () => {
    test('正确格式化分页响应', () => {
      const rows = [{ id: 1 }, { id: 2 }]
      const result = formatPaginatedResponse(100, rows, 2, 10)

      expect(result).toEqual({
        total: 100,
        list: rows,
        page: 2,
        pageSize: 10
      })
    })

    test('空列表', () => {
      const result = formatPaginatedResponse(0, [], 1, 10)

      expect(result).toEqual({
        total: 0,
        list: [],
        page: 1,
        pageSize: 10
      })
    })
  })

  // ============================================================
  // 导出常量
  // ============================================================
  describe('导出常量', () => {
    test('DEFAULT_PAGE值为1', () => {
      expect(DEFAULT_PAGE).toBe(1)
    })

    test('DEFAULT_PAGE_SIZE值为50', () => {
      expect(DEFAULT_PAGE_SIZE).toBe(50)
    })
  })
})
