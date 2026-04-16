export function formatDate(dateStr) {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export function formatDateOrDefault(dateStr, defaultValue = '-') {
  return dateStr ? formatDate(dateStr) : defaultValue
}

export function getAuthCodeStatusText(status) {
  return status === 'used' ? '已使用' : '未使用'
}

export function getAuthCodeUsedAtDisplay(usedAt, status) {
  if (usedAt) return formatDate(usedAt)
  return status === 'used' ? '未使用' : '-'
}

export function getAdminRoleText(isSuperAdmin) {
  return isSuperAdmin ? '超级管理员' : '普通管理员'
}

export function getAdminStatusText(isActive) {
  return isActive ? '启用' : '禁用'
}
