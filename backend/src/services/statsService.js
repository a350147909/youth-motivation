const { Assessment, User, AuthCode } = require('../models')
const { col, fn, literal, Op } = require('sequelize')
const dayjs = require('dayjs')

async function getStats() {
  const totalAssessments = await Assessment.count({ where: { isDeleted: false } })
  const totalUsers = await User.count()

  const today = dayjs().startOf('day').toDate()
  const todayAssessments = await Assessment.count({
    where: { createdAt: { [Op.gte]: today }, isDeleted: false }
  })

  const versionDistribution = await Assessment.findAll({
    where: { isDeleted: false },
    attributes: ['version', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
    group: ['version']
  })

  const typeDistribution = await Assessment.findAll({
    where: { isDeleted: false },
    attributes: ['typeResult', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
    group: ['typeResult']
  })

  const authCodeStats = await AuthCode.findAll({
    attributes: ['status', [AuthCode.sequelize.fn('COUNT', '*'), 'count']],
    group: ['status']
  })

  const shareUsers = await User.count({
    where: { source: { [Op.ne]: 'direct' } }
  })
  const directUsers = totalUsers - shareUsers
  const shareConversionRate = totalUsers > 0
    ? Math.round((shareUsers / totalUsers) * 1000) / 10
    : 0

  return {
    totalAssessments,
    totalUsers,
    todayAssessments,
    shareConversionRate,
    shareUsers,
    directUsers,
    versionDistribution: versionDistribution.reduce((acc, item) => {
      acc[item.version] = parseInt(item.get('count'))
      return acc
    }, {}),
    typeDistribution: typeDistribution.reduce((acc, item) => {
      acc[item.typeResult] = parseInt(item.get('count'))
      return acc
    }, {}),
    authCodeStats: {
      total: authCodeStats.reduce((sum, item) => sum + parseInt(item.get('count')), 0),
      used: parseInt(authCodeStats.find(i => i.status === 'used')?.get('count') || 0),
      unused: parseInt(authCodeStats.find(i => i.status === 'unused')?.get('count') || 0)
    }
  }
}

async function getTrends(query) {
  const { startDate, endDate, version } = query

  const start = dayjs(startDate || dayjs().subtract(30, 'day')).startOf('day')
  const end = dayjs(endDate || dayjs()).endOf('day')

  const where = {
    createdAt: { [Op.between]: [start.toDate(), end.toDate()] },
    isDeleted: false
  }
  if (version) where.version = version

  const assessments = await Assessment.findAll({
    where,
    attributes: [
      [fn('DATE', col('Assessment.created_at')), 'date'],
      [fn('COUNT', col('Assessment.id')), 'count'],
      [fn('SUM', literal("CASE WHEN `authCode`.`version` = 'E' THEN 1 ELSE 0 END")), 'eCount'],
      [fn('SUM', literal("CASE WHEN `authCode`.`version` = 'T' THEN 1 ELSE 0 END")), 'tCount'],
      [fn('SUM', literal("CASE WHEN `authCode`.`version` = 'P' THEN 1 ELSE 0 END")), 'pCount'],
      [fn('SUM', literal("CASE WHEN `authCode`.`version` = 'C' THEN 1 ELSE 0 END")), 'cCount']
    ],
    include: [{ model: AuthCode, as: 'authCode', attributes: [], required: false }],
    group: [fn('DATE', col('Assessment.created_at'))],
    order: [[fn('DATE', col('Assessment.created_at')), 'ASC']],
    raw: true
  })

  const comboCounts = await Assessment.findAll({
    where: {
      ...where,
      hasComboReport: { [Op.or]: [true, 1] }
    },
    attributes: [
      [fn('DATE', col('Assessment.created_at')), 'date'],
      [fn('COUNT', col('Assessment.id')), 'comboCount']
    ],
    group: [fn('DATE', col('Assessment.created_at'))],
    raw: true
  })

  const comboByDate = {}
  for (const row of comboCounts) {
    comboByDate[row.date] = parseInt(row.comboCount)
  }

  const dateMap = {}
  for (const row of assessments) {
    dateMap[row.date] = {
      count: parseInt(row.count),
      E: parseInt(row.eCount),
      T: parseInt(row.tCount),
      P: parseInt(row.pCount),
      C: parseInt(row.cCount),
      comboReport: comboByDate[row.date] || 0
    }
  }

  const dates = []
  const counts = []
  const versionBreakdown = { E: [], T: [], P: [], C: [], comboReport: [] }

  let currentDate = start
  while (currentDate.isBefore(end) || currentDate.isSame(end, 'day')) {
    const dateStr = currentDate.format('YYYY-MM-DD')
    dates.push(dateStr)

    const dayData = dateMap[dateStr] || { count: 0, E: 0, T: 0, P: 0, C: 0, comboReport: 0 }
    counts.push(dayData.count)
    versionBreakdown.E.push(dayData.E)
    versionBreakdown.T.push(dayData.T)
    versionBreakdown.P.push(dayData.P)
    versionBreakdown.C.push(dayData.C)
    versionBreakdown.comboReport.push(dayData.comboReport)

    currentDate = currentDate.add(1, 'day')
  }

  dates.reverse()
  counts.reverse()
  versionBreakdown.E.reverse()
  versionBreakdown.T.reverse()
  versionBreakdown.P.reverse()
  versionBreakdown.C.reverse()
  versionBreakdown.comboReport.reverse()

  return { dates, counts, versionBreakdown }
}

async function getDistribution() {
  const versionDistribution = await Assessment.findAll({
    where: { isDeleted: false },
    attributes: ['version', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
    group: ['version']
  })

  const typeDistribution = await Assessment.findAll({
    where: { isDeleted: false },
    attributes: ['version', 'typeResult', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
    group: ['version', 'typeResult']
  })

  const scoreDistribution = await Assessment.findAll({
    where: { isDeleted: false },
    attributes: [
      'version',
      [Assessment.sequelize.fn('MIN', Assessment.sequelize.col('score')), 'minScore'],
      [Assessment.sequelize.fn('MAX', Assessment.sequelize.col('score')), 'maxScore'],
      [Assessment.sequelize.fn('AVG', Assessment.sequelize.col('score')), 'avgScore']
    ],
    group: ['version']
  })

  return {
    versionDistribution: versionDistribution.reduce((acc, item) => {
      acc[item.version] = parseInt(item.get('count'))
      return acc
    }, {}),
    typeDistribution: typeDistribution.reduce((acc, item) => {
      if (!acc[item.version]) acc[item.version] = {}
      acc[item.version][item.typeResult] = parseInt(item.get('count'))
      return acc
    }, {}),
    scoreDistribution: scoreDistribution.reduce((acc, item) => {
      acc[item.version] = {
        min: parseInt(item.get('minScore')),
        max: parseInt(item.get('maxScore')),
        avg: parseFloat(parseFloat(item.get('avgScore')).toFixed(1))
      }
      return acc
    }, {})
  }
}

module.exports = {
  getStats,
  getTrends,
  getDistribution
}
