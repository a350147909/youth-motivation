/**
 * 测评元数据集中定义
 * 避免在 controller 中重复定义 typeNames / portraits / versionNames
 */

const versionCodeNames = {
  E: '儿童版',
  T: '青少年版',
  P: '家长版',
  C: '组合版'
}

const versionKeyNames = {
  child: '儿童版',
  teen: '青少年版',
  parent: '家长版'
}

const typeNames = {
  child: {
    task_driven: '任务驱动型探险家',
    interest_driven: '兴趣驱动型探险家',
    value_driven: '价值驱动型探险家'
  },
  teen: {
    task_driven: '任务驱动型闯关者',
    interest_driven: '兴趣驱动型闯关者',
    value_driven: '价值驱动型闯关者'
  },
  parent: {
    supervisor: '监工型家长',
    emotional: '悲情型家长',
    laissez_faire: '放任无力型家长',
    coach: '教练支持型家长',
    task_driven: '监工型家长',
    interest_driven: '悲情型家长',
    value_driven: '教练支持型家长'
  }
}

const childFlatTypeNames = {
  task_driven: '任务驱动型探险家',
  interest_driven: '兴趣驱动型探险家',
  value_driven: '价值驱动型探险家'
}

const teenFlatTypeNames = {
  task_driven: '任务驱动型闯关者',
  interest_driven: '兴趣驱动型闯关者',
  value_driven: '价值驱动型闯关者'
}

const parentFlatTypeNames = {
  supervisor: '监工型家长',
  emotional: '悲情型家长',
  laissez_faire: '放任无力型家长',
  coach: '教练支持型家长'
}

const flatTypeNames = {
  ...childFlatTypeNames,
  ...teenFlatTypeNames,
  ...parentFlatTypeNames
}

const portraits = {
  task_driven: '你是稳妥靠谱的路线执行者，是探险队里最能守住计划、保障安全的核心成员！',
  interest_driven: '你是充满好奇心的奇遇发现者，是探险队里总能找到新鲜事、带来惊喜的快乐源泉！',
  value_driven: '你是善于钻研的岛屿研究者，是探险队里能解开谜题、发现规律的智慧核心！',
  supervisor: '您是严于律己也严于要求孩子的监工型家长，关注结果和效率，善于设定规则和目标。',
  emotional: '您是对孩子充满期望和付出的悲情型家长，习惯用情感和牺牲来激励孩子。',
  coach: '您是善于引导和支持的教练支持型家长，关注孩子的内在动力，用引导代替控制。',
  laissez_faire: '您是给孩子充分自由的放任无力型家长，对孩子的学习和成长基本放任自流。'
}

const VERSION_MAP = { child: 'E', teen: 'T', parent: 'P' }

function getVersionName(version) {
  return versionCodeNames[version] || versionKeyNames[version] || version
}

function getTypeName(version, type) {
  if (version && typeNames[version]) {
    return typeNames[version][type] || type
  }
  return type
}

function getPortrait(type) {
  return portraits[type] || ''
}

function getFlatTypeName(type, version) {
  const versionFlatTypeNames = {
    child: childFlatTypeNames,
    teen: teenFlatTypeNames,
    parent: parentFlatTypeNames
  }
  const flatMap = versionFlatTypeNames[version]
  if (flatMap) {
    return flatMap[type] || type
  }
  // fallback to default flatTypeNames (child + parent combined)
  return flatTypeNames[type] || type
}

module.exports = {
  versionCodeNames,
  versionKeyNames,
  VERSION_MAP,
  typeNames,
  childFlatTypeNames,
  teenFlatTypeNames,
  parentFlatTypeNames,
  flatTypeNames,
  portraits,
  getVersionName,
  getTypeName,
  getPortrait,
  getFlatTypeName
}
