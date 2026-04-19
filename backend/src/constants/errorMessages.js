// Error Messages
const ERROR_MESSAGES = {
  // Auth errors
  TOKEN_NOT_PROVIDED: '未提供认证Token',
  INVALID_TOKEN: '无效的Token',
  TOKEN_EXPIRED_OR_INVALID: 'Token已过期或无效',
  ADMIN_ACCOUNT_INVALID: '管理员账号无效',
  UNAUTHORIZED: '未授权访问',

  // Admin permission errors
  PERMISSION_DENIED_SUPERADMIN_ONLY: '权限不足，仅超级管理员可执行此操作',

  // Server errors
  INTERNAL_SERVER_ERROR: '服务器内部错误',

  // Request validation errors
  REQUEST_PARAM_ERROR: '请求参数错误',
  INVALID_VERSION: '无效的版本',

  // Auth code errors
  AUTH_CODE_INVALID: '授权码格式不正确',
  AUTH_CODE_NOT_FOUND: '授权码无效，请检查输入',
  AUTH_CODE_USED: '该授权码已被使用，请重新输入',
  AUTH_CODE_VERSION_MISMATCH: '该授权码不适用于当前测评版本',
  INVALID_ASSESSMENT_VERSION: '无效的测评版本',
  C_CODE_SAME_VERSION: '该C码已用于同版本测评，无法重复使用',
  SIBLING_NOT_COMPLETED: '请先完成另一版本的测评',
  ASSESSMENT_NOT_COMPLETED: '请先完成当前测评',
  AUTH_CODE_INVALID_STATUS: '授权码状态异常',
  AUTH_CODE_NOT_USED: '该授权码尚未使用',
  AUTH_CODE_ASSESSMENT_NOT_FOUND: '授权码绑定的测评记录不存在',
  AUTH_CODE_NOT_EXIST: '授权码不存在',
  AUTH_CODE_ASSESSMENT_BINDING_NOT_EXIST: '绑定的测评记录不存在',

  // Assessment errors
  ASSESSMENT_NOT_EXIST: '测评记录不存在',
  ASSESSMENT_INCOMPLETE: '测评尚未完成，无法绑定授权码',
  C_CODE_REQUIRED: '请先使用C码解锁组合报告',
  SIBLING_NOT_FOUND: '请先解锁另一版本的测评报告',
  UNABLE_TO_GENERATE_COMBO_REPORT: '生成组合报告失败',

  // Admin account errors
  USERNAME_OR_PASSWORD_ERROR: '用户名或密码错误',
  ACCOUNT_LOCKED: '账户已锁定，请稍后再试',
  PASSWORD_REQUIRED: '请输入管理员密码',
  PASSWORD_VERIFICATION_FAILED: '密码验证失败',
  USERNAME_ALREADY_EXISTS: '用户名已存在',
  CANNOT_DELETE_SELF: '不能删除自己',
  CANNOT_DELETE_SUPERADMIN: '不能删除超级管理员',
  ORIGINAL_PASSWORD_ERROR: '原密码错误',
  ADMIN_NOT_EXIST: '管理员不存在',

  // User errors
  USER_NOT_EXIST: '用户不存在',

  // Export errors
  EXPORT_FAILED: '导出失败',

  // Auth code management errors
  AUTH_CODE_ALREADY_USED: '已使用的授权码无法删除',

  // Assessment access errors
  NO_PERMISSION_TO_ACCESS_ASSESSMENT: '无权访问该测评记录',

  // Record errors
  RECORD_NOT_EXIST_OR_NOT_DELETED: '记录不存在或未被删除'
}

module.exports = ERROR_MESSAGES