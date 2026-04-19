const { getReport } = require('../data/reports')

function generateReport(version, result) {
  return getReport(version, result.type, result.score)
}

module.exports = {
  generateReport
}