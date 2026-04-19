// Assessment-related Constants

// Auth code patterns
const AUTH_CODE_PATTERN = /^[ETPC][a-zA-Z0-9]{7,15}$/
const AUTH_CODE_LENGTH = 12
const AUTH_CODE_MIN_LENGTH = 8
const AUTH_CODE_MAX_LENGTH = 15

// Question counts
const CHILD_QUESTION_COUNT = 15
const TEEN_QUESTION_COUNT = 10
const PARENT_QUESTION_COUNT = 11
const PARENT_SCORING_START = 4
const PARENT_SCORING_END = 11
const PARENT_SCORING_QUESTION_COUNT = 8

// Coach type threshold (if coach score >= this, classify as coach type)
const COACH_TYPE_THRESHOLD = 5

// bcrypt salt rounds
const BCRYPT_SALT_ROUNDS = 10

// Valid assessment versions
const VALID_VERSIONS = ['child', 'teen', 'parent']

// Score thresholds for child version
const CHILD_SCORE_THRESHOLDS = {
  taskDrivenMax: 25,
  interestDrivenMax: 35
}

// Score thresholds for teen version
const TEEN_SCORE_THRESHOLDS = {
  taskDrivenMax: 16,
  interestDrivenMax: 23
}

// Score values for child version special questions (Q4, Q5)
const CHILD_SPECIAL_QUESTION_SCORES = {
  // Q4: A=3, B=2, C=1
  4: { A: 3, B: 2, C: 1 },
  // Q5: A=1, B=3, C=2
  5: { A: 1, B: 3, C: 2 }
}

// Default score values for child version (non-special questions)
const CHILD_DEFAULT_SCORES = { A: 1, B: 2, C: 3 }

// Score values for teen version
const TEEN_SCORES = { A: 1, B: 2, C: 3 }

// Version to code mapping
const VERSION_CODE_MAP = {
  child: 'E',
  teen: 'T',
  parent: 'P',
  combo: 'C'
}

// Type names for child version
const CHILD_TYPE_NAMES = {
  task_driven: '任务驱动型探险家',
  interest_driven: '兴趣驱动型探险家',
  value_driven: '价值驱动型探险家'
}

// Type names for teen version
const TEEN_TYPE_NAMES = {
  task_driven: '任务驱动型闯关者',
  interest_driven: '兴趣驱动型闯关者',
  value_driven: '价值驱动型闯关者'
}

// Type names for parent version
const PARENT_TYPE_NAMES = {
  supervisor: '监工型家长',
  emotional: '悲情型家长',
  coach: '教练支持型家长',
  laissez_faire: '放任无力型家长'
}

// Type priority for parent version (for tie-breaking)
const PARENT_TYPE_PRIORITY = ['supervisor', 'emotional', 'laissez_faire', 'coach']

// Parent version question type mapping (Q4-Q11)
const PARENT_QUESTION_TYPE_MAP = {
  4: { A: 'supervisor', B: 'emotional', C: 'coach', D: 'supervisor' },
  5: { A: 'supervisor', B: 'coach', C: 'laissez_faire', D: 'coach' },
  6: { A: 'laissez_faire', B: 'supervisor', C: 'coach', D: 'laissez_faire' },
  7: { A: 'supervisor', B: 'emotional', C: 'laissez_faire', D: 'coach' },
  8: { A: 'supervisor', B: 'laissez_faire', C: 'coach', D: 'supervisor' },
  9: { A: 'emotional', B: 'emotional', C: 'coach', D: 'laissez_faire' },
  10: { A: 'supervisor', B: 'supervisor', C: 'coach', D: 'laissez_faire' },
  11: { A: 'supervisor', B: 'emotional', C: 'supervisor', D: 'emotional' }
}

module.exports = {
  AUTH_CODE_PATTERN,
  AUTH_CODE_LENGTH,
  AUTH_CODE_MIN_LENGTH,
  AUTH_CODE_MAX_LENGTH,
  CHILD_QUESTION_COUNT,
  TEEN_QUESTION_COUNT,
  PARENT_QUESTION_COUNT,
  PARENT_SCORING_START,
  PARENT_SCORING_END,
  PARENT_SCORING_QUESTION_COUNT,
  COACH_TYPE_THRESHOLD,
  BCRYPT_SALT_ROUNDS,
  VALID_VERSIONS,
  CHILD_SCORE_THRESHOLDS,
  TEEN_SCORE_THRESHOLDS,
  CHILD_SPECIAL_QUESTION_SCORES,
  CHILD_DEFAULT_SCORES,
  TEEN_SCORES,
  VERSION_CODE_MAP,
  CHILD_TYPE_NAMES,
  TEEN_TYPE_NAMES,
  PARENT_TYPE_NAMES,
  PARENT_TYPE_PRIORITY,
  PARENT_QUESTION_TYPE_MAP
}