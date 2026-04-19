const DEFAULT_PAGE = 1
const DEFAULT_PAGE_SIZE = 50

function parsePagination(query) {
  const page = parseInt(query.page) || DEFAULT_PAGE
  const pageSize = parseInt(query.pageSize) || DEFAULT_PAGE_SIZE
  return { page, pageSize, offset: (page - 1) * pageSize, limit: pageSize }
}

function formatPaginatedResponse(count, rows, page, pageSize) {
  return { total: count, list: rows, page, pageSize }
}

module.exports = { parsePagination, formatPaginatedResponse, DEFAULT_PAGE, DEFAULT_PAGE_SIZE }