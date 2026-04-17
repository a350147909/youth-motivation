# Admin Dashboard 单元测试用例设计

## 1. 测试环境概览

| 配置项 | 值 |
|--------|-----|
| 测试框架 | Vitest 2.1.9 |
| Vue 测试工具 | @vue/test-utils 2.4.6 |
| 环境 | jsdom |
| 覆盖率阈值 | 70% (lines/functions/branches/statements) |
| 测试文件位置 | `src/__tests__/*.test.js` |

## 2. Mock 策略

### 2.1 API Mock（所有测试文件共用）
```javascript
vi.mock('@/api', () => ({
  default: {
    getUsers: vi.fn(),
    getUser: vi.fn(),
    getAssessments: vi.fn(),
    getAssessment: vi.fn(),
    deleteAssessment: vi.fn(),
    exportAssessments: vi.fn(),
    exportUserData: vi.fn(),
    getAdmins: vi.fn(),
    createAdmin: vi.fn(),
    deleteAdmin: vi.fn(),
    changeAdminPassword: vi.fn(),
    changeOwnPassword: vi.fn(),
    logout: vi.fn()
  }
}))
```

### 2.2 Element Plus Mock（所有测试文件共用）
```javascript
vi.mock('element-plus', () => ({
  ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
  ElMessageBox: { confirm: vi.fn() }
}))
```

### 2.3 Vue Router Mock
```javascript
vi.mock('vue-router', () => ({
  useRoute: vi.fn(() => ({ name: 'Dashboard' })),
  useRouter: vi.fn(() => ({ push: mockPush })),
  createRouter: vi.fn(),
  createWebHistory: vi.fn()
}))
```

### 2.4 Pinia Store Mock
```javascript
vi.mock('@/stores/admin', () => ({
  useAdminStore: vi.fn(() => ({
    token: 'test-token',
    userInfo: { username: 'admin', isSuperAdmin: true },
    isAuthenticated: true,
    setAuth: vi.fn(),
    logout: vi.fn()
  }))
}))
```

---

## 3. 视图组件测试用例

### 3.1 Layout.vue (`Layout.test.js`)

**测试分组：渲染**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| LAYOUT-001 | 应渲染布局容器 | mock store 已认证 | mount 组件 | `.layout-container` 存在，包含 sidebar 和 main-container |
| LAYOUT-002 | 应渲染所有导航链接 | mock store 已认证 | mount 组件 | 导航包含：仪表盘、授权码、用户、评测、管理员 |
| LAYOUT-003 | 应显示当前管理员用户名 | mock store userInfo.username = 'admin' | mount 组件 | `.admin-name` 文本为 'admin ▼' |
| LAYOUT-004 | 管理员链接仅在超级管理员时显示 | mock isSuperAdmin = true | mount 组件 | 管理员导航链接存在 |
| LAYOUT-005 | 管理员链接在普通管理员时隐藏 | mock isSuperAdmin = false | mount 组件 | 管理员导航链接不存在 |
| LAYOUT-006 | 应正确显示页面标题 | mock route.name = 'Users' | mount 组件 | `.page-title` 文本为 '用户管理' |
| LAYOUT-007 | 应支持所有路由对应的标题 | 分别 mock route.name 为 Dashboard/AuthCodes/Assessments/Admins | mount 组件 | 标题分别对应：仪表盘/授权码管理/评测管理/管理员管理 |
| LAYOUT-008 | 未知路由名时标题为空 | mock route.name = 'Unknown' | mount 组件 | `.page-title` 文本为空 |

**测试分组：下拉菜单操作**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| LAYOUT-009 | 点击修改密码打开对话框 | mock store 已认证 | 触发 dropdown command = 'changePassword' | `passwordDialogVisible` 为 true，表单字段清空 |
| LAYOUT-010 | 点击退出登录执行登出 | mock store 已认证，ElMessageBox.confirm resolved | 触发 dropdown command = 'logout' | 调用 api.logout()，调用 adminStore.logout()，router.push('/login') |
| LAYOUT-011 | 取消退出登录不执行登出 | mock store 已认证，ElMessageBox.confirm rejected | 触发 dropdown command = 'logout' | 不调用 logout 相关方法 |
| LAYOUT-012 | 退出登录时 API 报错仍继续登出 | mock store 已认证，api.logout rejected | 触发 dropdown command = 'logout' | 仍调用 adminStore.logout() 和 router.push('/login') |

**测试分组：修改密码对话框**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| LAYOUT-013 | 应渲染密码修改表单 | passwordDialogVisible = true | mount 组件 | 表单包含原密码、新密码、确认密码三个字段 |
| LAYOUT-014 | 密码校验规则存在 | - | mount 组件 | passwordRules 定义了 oldPassword/newPassword/confirmPassword 规则 |
| LAYOUT-015 | 确认密码不一致时校验失败 | newPassword = '123456', confirmPassword = '654321' | 执行 validateConfirmPassword | callback 被调用并传入 Error('两次输入的密码不一致') |
| LAYOUT-016 | 确认密码一致时校验通过 | newPassword = '123456', confirmPassword = '123456' | 执行 validateConfirmPassword | callback 被调用无参数 |
| LAYOUT-017 | 表单校验失败不调用 API | passwordDialogVisible = true, form.validate rejected | 调用 handleChangePassword | api.changeOwnPassword 未被调用 |
| LAYOUT-018 | 成功修改密码后关闭对话框并提示 | passwordDialogVisible = true, form.validate resolved, api.changeOwnPassword resolved | 调用 handleChangePassword | ElMessage.success('密码修改成功')，passwordDialogVisible 为 false |
| LAYOUT-019 | 修改密码时显示 loading | api.changeOwnPassword 返回 pending Promise | 调用 handleChangePassword | `passwordLoading` 为 true |
| LAYOUT-020 | 修改密码完成后重置 loading | api.changeOwnPassword resolved | 调用 handleChangePassword | `passwordLoading` 为 false |
| LAYOUT-021 | 修改密码 API 报错后仍重置 loading | api.changeOwnPassword rejected | 调用 handleChangePassword | `passwordLoading` 为 false |

---

### 3.2 Users.vue (`Users.test.js`)

**Mock 数据**
```javascript
const mockUsers = [
  {
    id: 1, visitorId: 'VIS001', ip: '192.168.1.1',
    source: 'wechat', assessmentCount: 3,
    createdAt: '2024-01-15 10:30:00',
    lastActiveAt: '2024-01-20 14:20:00'
  },
  {
    id: 2, visitorId: 'VIS002', ip: '192.168.1.2',
    source: 'direct', assessmentCount: 0,
    createdAt: '2024-01-14 09:00:00',
    lastActiveAt: null
  }
]

const mockUserDetail = {
  id: 1, visitorId: 'VIS001', ip: '192.168.1.1',
  source: 'wechat', assessmentCount: 3,
  createdAt: '2024-01-15 10:30:00',
  lastActiveAt: '2024-01-20 14:20:00',
  assessments: [
    { id: 101, version: 'E', score: 85, typeResult: 'task_driven', createdAt: '2024-01-15 10:35:00' }
  ]
}
```

**测试分组：渲染**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| USERS-001 | 应渲染用户管理页面 | api.getUsers resolved with mock data | mount + flushPromises | `.users` 存在，`.card-header` 文本为 '用户管理' |
| USERS-002 | 应渲染筛选表单 | - | mount + flushPromises | 包含关键词输入框、日期范围选择器、搜索/重置按钮 |
| USERS-003 | 应渲染用户表格 | api.getUsers resolved | mount + flushPromises | 表格显示用户数据，行数与 mockUsers 一致 |
| USERS-004 | 应渲染分页组件 | api.getUsers resolved with total = 2 | mount + flushPromises | `.el-pagination` 存在，total = 2 |
| USERS-005 | 空数据时表格无行 | api.getUsers resolved with empty array | mount + flushPromises | 表格无数据行 |

**测试分组：API 集成**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| USERS-006 | 挂载时获取用户列表 | - | mount + flushPromises | api.getUsers 被调用一次，参数为 { page: 1, pageSize: 10, keyword: undefined } |
| USERS-007 | 带关键词筛选获取用户 | filters.keyword = 'VIS001' | 调用 handleFilterChange + flushPromises | api.getUsers 参数包含 keyword: 'VIS001'，page 重置为 1 |
| USERS-008 | 带日期范围筛选获取用户 | filters.dateRange = [Date1, Date2] | 调用 handleFilterChange + flushPromises | api.getUsers 参数包含 startDate 和 endDate (ISO 格式) |
| USERS-009 | 分页参数变化获取用户 | pagination.page = 2 | 调用 fetchUsers + flushPromises | api.getUsers 参数包含 page: 2 |
| USERS-010 | 分页大小变化获取用户 | pagination.pageSize = 20 | 触发 size-change + flushPromises | api.getUsers 参数包含 pageSize: 20 |

**测试分组：筛选功能**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| USERS-011 | 筛选时重置到第一页 | pagination.page = 5 | 调用 handleFilterChange | pagination.page 变为 1 |
| USERS-012 | 重置筛选清空所有条件 | filters.keyword = 'test', filters.dateRange = [Date1, Date2] | 调用 handleResetFilters + flushPromises | filters.keyword = '', filters.dateRange = null，page = 1，重新获取数据 |
| USERS-013 | 关键词回车触发筛选 | - | 触发 input keyup.enter | 调用 handleFilterChange |
| USERS-014 | 清空关键词触发筛选 | - | 触发 input clear | 调用 handleFilterChange |

**测试分组：查看用户详情**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| USERS-015 | 点击查看打开详情对话框 | api.getUser resolved with mockUserDetail | 调用 handleView(mockUsers[0]) + flushPromises | dialogVisible = true，currentUser = mockUserDetail |
| USERS-016 | 详情对话框显示用户信息 | currentUser = mockUserDetail, dialogVisible = true | - | 显示用户ID、访客ID、IP地址、来源、测评次数等 |
| USERS-017 | 详情对话框显示测评记录 | currentUser 有 assessments | - | 测评记录表格存在，显示测评ID、版本、分数、类型 |
| USERS-018 | 无测评记录时不显示测评区域 | currentUser.assessments = [] | - | `.assessments-section` 不存在 |
| USERS-019 | API 获取详情失败回退到行数据 | api.getUser rejected | 调用 handleView(mockUsers[0]) + flushPromises | currentUser = mockUsers[0]，dialogVisible = true |

**测试分组：导出功能**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| USERS-020 | 导出用户数据成功 | api.exportUserData resolved with blob | 调用 handleExport(mockUsers[0]) + flushPromises | 创建 Blob 和下载链接，ElMessage.success('导出成功') |
| USERS-021 | 导出用户数据失败 | api.exportUserData rejected | 调用 handleExport(mockUsers[0]) + flushPromises | 不显示成功消息 |

**测试分组：Loading 状态**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| USERS-022 | 加载时显示 loading | api.getUsers 返回 pending Promise | mount | `loading` = true |
| USERS-023 | 加载完成后隐藏 loading | api.getUsers resolved | mount + flushPromises | `loading` = false |
| USERS-024 | API 报错后隐藏 loading | api.getUsers rejected | mount + flushPromises | `loading` = false |

---

### 3.3 Assessments.vue (`Assessments.test.js`)

**Mock 数据**
```javascript
const mockAssessments = [
  {
    id: 1, userId: 1, visitorId: 'VIS001',
    versionName: '儿童版', typeName: '任务驱动型',
    score: 85, authCode: 'E12345678',
    createdAt: '2024-01-15 10:30:00',
    reportContent: JSON.stringify({
      portrait: '该学生表现出较强的任务执行力',
      traits: '认真负责，目标导向',
      advantages: ['执行力强', '时间观念好'],
      weaknesses: ['缺乏创新', '过于保守']
    }),
    answers: { q1: 'A', q2: 'B' }
  },
  {
    id: 2, userId: 2, visitorId: 'VIS002',
    versionName: '青少年版', typeName: '兴趣驱动型',
    score: 92, authCode: null,
    createdAt: '2024-01-14 09:00:00',
    reportContent: null,
    answers: null
  }
]

const mockAssessmentDetail = { /* ...同上，含完整 reportContent ... */ }
```

**测试分组：渲染**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ASSESS-001 | 应渲染测评管理页面 | api.getAssessments resolved | mount + flushPromises | `.assessments` 存在 |
| ASSESS-002 | 应渲染筛选表单 | - | mount + flushPromises | 包含版本选择、类型选择、日期范围、关键词输入、导出按钮 |
| ASSESS-003 | 应渲染测评表格 | api.getAssessments resolved | mount + flushPromises | 表格显示测评数据 |
| ASSESS-004 | 版本选择器选项正确 | - | mount + flushPromises | 选项：儿童版/青少年版/家长版 |
| ASSESS-005 | 类型选择器选项正确 | - | mount + flushPromises | 选项：7种类型 |

**测试分组：API 集成**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ASSESS-006 | 挂载时获取测评列表 | - | mount + flushPromises | api.getAssessments 被调用，参数含 page/pageSize |
| ASSESS-007 | 版本筛选获取测评 | filters.version = 'child' | 调用 handleFilterChange + flushPromises | 参数包含 version: 'child' |
| ASSESS-008 | 类型筛选获取测评 | filters.type = 'task_driven' | 调用 handleFilterChange + flushPromises | 参数包含 type: 'task_driven' |
| ASSESS-009 | 多条件组合筛选 | 设置 version + type + keyword + dateRange | 调用 handleFilterChange + flushPromises | 参数包含所有非空条件 |
| ASSESS-010 | 空字符串条件不传参 | filters.version = '' | 调用 handleFilterChange + flushPromises | 参数不包含 version 字段 |

**测试分组：查看详情**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ASSESS-011 | 点击查看打开详情 | api.getAssessment resolved | 调用 handleView(mockAssessments[0]) + flushPromises | dialogVisible = true |
| ASSESS-012 | 详情显示基本信息 | currentAssessment = mockAssessmentDetail | - | 显示测评ID、用户ID、版本、类型、得分等 |
| ASSESS-013 | 详情显示报告内容 | reportContent 为 JSON 字符串 | computed reportContent | 解析并显示画像描述、核心特质、优势、待改进 |
| ASSESS-014 | 无报告内容时不显示报告区域 | reportContent = null | - | `.report-section` 不存在 |
| ASSESS-015 | 报告内容解析失败时返回 null | reportContent = 'invalid json' | computed reportContent | 返回 null，不显示报告区域 |
| ASSESS-016 | 详情显示答题详情 | currentAssessment.answers 存在 | - | `.answers-section` 存在，显示格式化 JSON |
| ASSESS-017 | 无答题详情时不显示答题区域 | answers = null | - | `.answers-section` 不存在 |
| ASSESS-018 | 未使用授权码显示 '未使用' | authCode = null | - | 授权码字段显示 '未使用' |

**测试分组：删除功能**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ASSESS-019 | 点击删除打开确认对话框 | - | 调用 handleDelete(mockAssessments[0]) | deleteDialogVisible = true，currentDeleteId 被设置 |
| ASSESS-020 | 未输入密码确认删除时提示错误 | deleteDialogVisible = true, deleteForm.password = '' | 调用 confirmDelete | ElMessage.error('请输入管理员密码')，不调用 API |
| ASSESS-021 | 输入密码后确认删除 | deleteForm.password = 'admin123', api.deleteAssessment resolved | 调用 confirmDelete + flushPromises | api.deleteAssessment 被调用，ElMessage.success('删除成功')，重新获取列表 |
| ASSESS-022 | 删除时显示 loading | api.deleteAssessment 返回 pending | 调用 confirmDelete | `deleteLoading` = true |
| ASSESS-023 | 删除完成后重置 loading | api.deleteAssessment resolved | 调用 confirmDelete + flushPromises | `deleteLoading` = false |
| ASSESS-024 | 删除失败重置 loading | api.deleteAssessment rejected | 调用 confirmDelete + flushPromises | `deleteLoading` = false，对话框保持打开 |

**测试分组：导出功能**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ASSESS-025 | 导出全部测评记录 | api.exportAssessments resolved with blob, 无筛选条件 | 调用 handleExport + flushPromises | api.exportAssessments 参数为空对象，创建下载链接，ElMessage.success |
| ASSESS-026 | 带筛选条件导出 | filters.version = 'child', filters.type = 'task_driven' | 调用 handleExport + flushPromises | api.exportAssessments 参数包含 version 和 type |
| ASSESS-027 | 导出失败处理 | api.exportAssessments rejected | 调用 handleExport + flushPromises | 不显示成功消息 |

**测试分组：筛选与重置**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ASSESS-028 | 筛选时重置到第一页 | pagination.page = 3 | 调用 handleFilterChange | page 重置为 1 |
| ASSESS-029 | 重置清空所有条件 | 设置所有筛选条件 | 调用 handleResetFilters + flushPromises | 所有 filters 清空，page = 1，重新获取数据 |

---

### 3.4 Admins.vue (`Admins.test.js`)

**Mock 数据**
```javascript
const mockAdmins = [
  {
    id: 1, username: 'superadmin',
    isSuperAdmin: true, isActive: true,
    lastLoginAt: '2024-01-15 10:30:00',
    createdAt: '2024-01-01 09:00:00'
  },
  {
    id: 2, username: 'admin01',
    isSuperAdmin: false, isActive: true,
    lastLoginAt: null,
    createdAt: '2024-01-10 14:00:00'
  },
  {
    id: 3, username: 'admin02',
    isSuperAdmin: false, isActive: false,
    lastLoginAt: '2024-01-05 16:00:00',
    createdAt: '2024-01-08 11:00:00'
  }
]
```

**测试分组：渲染（超级管理员视角）**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ADMIN-001 | 应渲染管理员管理页面 | mock isSuperAdmin = true, api.getAdmins resolved | mount + flushPromises | `.admins` 存在，`.card-header` 文本为 '管理员管理' |
| ADMIN-002 | 超级管理员显示新增按钮 | mock isSuperAdmin = true | mount + flushPromises | '新增管理员' 按钮存在 |
| ADMIN-003 | 超级管理员显示操作列 | mock isSuperAdmin = true | mount + flushPromises | 操作列存在，包含重置密码/删除按钮 |
| ADMIN-004 | 表格显示角色标签 | - | mount + flushPromises | 超级管理员行显示红色 '超级管理员' 标签，普通管理员显示 '普通管理员' |
| ADMIN-005 | 表格显示状态标签 | - | mount + flushPromises | 启用状态显示绿色 '启用'，禁用显示 '禁用' |
| ADMIN-006 | 从未登录显示 '从未登录' | lastLoginAt = null | mount + flushPromises | 最后登录列显示 '从未登录' |
| ADMIN-007 | 超级管理员行不显示操作按钮 | mockAdmins[0] (isSuperAdmin = true) | mount + flushPromises | 超级管理员行无重置密码/删除按钮 |
| ADMIN-008 | 普通管理员行显示操作按钮 | mockAdmins[1] (isSuperAdmin = false) | mount + flushPromises | 普通管理员行有重置密码/删除按钮 |

**测试分组：渲染（普通管理员视角）**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ADMIN-009 | 普通管理员不显示新增按钮 | mock isSuperAdmin = false | mount + flushPromises | '新增管理员' 按钮不存在 |
| ADMIN-010 | 普通管理员显示提示信息 | mock isSuperAdmin = false | mount + flushPromises | ElAlert 存在，提示仅超级管理员可创建 |
| ADMIN-011 | 普通管理员不显示操作列 | mock isSuperAdmin = false | mount + flushPromises | 操作列不存在 |
| ADMIN-012 | 普通管理员获取空列表 | mock isSuperAdmin = false | mount + flushPromises | admins 为空数组，不调用 api.getAdmins |

**测试分组：API 集成**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ADMIN-013 | 超级管理员挂载时获取列表 | mock isSuperAdmin = true | mount + flushPromises | api.getAdmins 被调用一次 |
| ADMIN-014 | 列表数据正确渲染 | api.getAdmins resolved with mockAdmins | mount + flushPromises | admins 数组长度 = 3，与 mock 数据一致 |
| ADMIN-015 | API 报错时显示空列表 | api.getAdmins rejected | mount + flushPromises | admins = []，loading = false |

**测试分组：创建管理员**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ADMIN-016 | 点击新增打开对话框 | mock isSuperAdmin = true | 调用 handleCreate | dialogVisible = true，表单字段重置 |
| ADMIN-017 | 普通管理员点击新增提示警告 | mock isSuperAdmin = false | 调用 handleCreate | ElMessage.warning('只有超级管理员才能创建新管理员')，对话框不打开 |
| ADMIN-018 | 表单校验规则正确 | - | mount | rules 包含 username/password/confirmPassword，含长度和必填校验 |
| ADMIN-019 | 确认密码不一致校验失败 | password = '123456', confirmPassword = '654321' | 执行 validateConfirmPassword | callback 传入 Error |
| ADMIN-020 | 表单校验通过创建管理员 | form 填写有效数据, form.validate resolved, api.createAdmin resolved | 调用 handleSubmit + flushPromises | api.createAdmin 参数正确，ElMessage.success('创建成功')，对话框关闭，刷新列表 |
| ADMIN-021 | 创建时显示 loading | api.createAdmin 返回 pending | 调用 handleSubmit | `submitting` = true |
| ADMIN-022 | 创建完成后重置 loading | api.createAdmin resolved | 调用 handleSubmit + flushPromises | `submitting` = false |

**测试分组：重置密码**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ADMIN-023 | 点击重置密码打开对话框 | - | 调用 handleResetPassword(mockAdmins[1]) | resetPasswordDialogVisible = true，selectedAdmin = mockAdmins[1] |
| ADMIN-024 | 重置密码表单校验 | - | mount | resetPasswordRules 包含 newPassword/confirmPassword |
| ADMIN-025 | 确认密码不一致校验失败 | newPassword = '123456', confirmPassword = 'different' | 执行 validateResetConfirmPassword | callback 传入 Error |
| ADMIN-026 | 成功重置密码 | form 填写有效数据, form.validate resolved, api.changeAdminPassword resolved | 调用 handleResetPasswordSubmit + flushPromises | api.changeAdminPassword 被调用，ElMessage.success('密码重置成功')，对话框关闭 |
| ADMIN-027 | 重置密码 loading 状态 | api.changeAdminPassword pending | 调用 handleResetPasswordSubmit | `resetPasswordLoading` = true |

**测试分组：删除管理员**
| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ADMIN-028 | 点击删除显示确认对话框 | ElMessageBox.confirm resolved | 调用 handleDelete(mockAdmins[1]) + flushPromises | ElMessageBox.confirm 被调用，包含管理员用户名 |
| ADMIN-029 | 确认删除后调用 API | ElMessageBox.confirm resolved, api.deleteAdmin resolved | 调用 handleDelete + flushPromises | api.deleteAdmin 被调用，ElMessage.success('删除成功')，刷新列表 |
| ADMIN-030 | 取消删除不调用 API | ElMessageBox.confirm rejected | 调用 handleDelete + flushPromises | api.deleteAdmin 未被调用 |
| ADMIN-031 | 删除 API 报错不显示成功 | ElMessageBox.confirm resolved, api.deleteAdmin rejected | 调用 handleDelete + flushPromises | ElMessage.success 未被调用 |

---

## 4. Store 测试用例

### 4.1 stores/admin.js (`stores/admin.test.js`)

**Mock 策略**
```javascript
vi.mock('@/utils/storage', () => ({
  storageGet: vi.fn(),
  storageSet: vi.fn(),
  storageRemove: vi.fn()
}))
```

| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| STORE-001 | 初始 token 从 storage 读取 | storageGet('admin_token') returns 'stored-token' | create store | token.value = 'stored-token' |
| STORE-002 | 初始 userInfo 从 storage 解析 | storageGet('admin_user') returns '{"username":"admin"}' | create store | userInfo.value = { username: 'admin' } |
| STORE-003 | storage 无数据时初始化为空 | storageGet returns null | create store | token.value = '', userInfo.value = null |
| STORE-004 | 非法 JSON userInfo 解析为 null | storageGet('admin_user') returns 'invalid-json' | create store | userInfo.value = null |
| STORE-005 | isAuthenticated 在 token 存在时为 true | token.value = 'valid-token' | 读取 isAuthenticated | computed 返回 true |
| STORE-006 | isAuthenticated 在 token 为空时为 false | token.value = '' | 读取 isAuthenticated | computed 返回 false |
| STORE-007 | setAuth 更新 token 和 userInfo | - | 调用 setAuth('new-token', { username: 'new' }) | token.value = 'new-token', userInfo.value = { username: 'new' } |
| STORE-008 | setAuth 持久化到 storage | - | 调用 setAuth('new-token', { username: 'new' }) | storageSet('admin_token', 'new-token')，storageSet('admin_user', JSON.stringify({ username: 'new' })) |
| STORE-009 | logout 清空 token 和 userInfo | token = 'token', userInfo = { username: 'admin' } | 调用 logout() | token.value = '', userInfo.value = null |
| STORE-010 | logout 清除 storage | - | 调用 logout() | storageRemove('admin_token')，storageRemove('admin_user') |

---

## 5. 工具函数测试用例

### 5.1 utils/storage.js (`utils/storage.test.js`)

| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| STOR-001 | storageGet 正常读取 | localStorage.setItem('key', 'value') | storageGet('key') | 返回 'value' |
| STOR-002 | storageGet 读取不存在的 key | - | storageGet('nonexistent') | 返回 null |
| STOR-003 | storageGet 异常时返回 null | localStorage 抛异常 (mock) | storageGet('key') | 返回 null，不抛异常 |
| STOR-004 | storageSet 正常写入 | - | storageSet('key', 'value') | localStorage.getItem('key') === 'value' |
| STOR-005 | storageSet 异常时静默处理 | localStorage 抛异常 (mock) | storageSet('key', 'value') | 不抛异常 |
| STOR-006 | storageRemove 正常删除 | localStorage.setItem('key', 'value') | storageRemove('key') | localStorage.getItem('key') === null |
| STOR-007 | storageRemove 异常时静默处理 | localStorage 抛异常 (mock) | storageRemove('key') | 不抛异常 |

### 5.2 utils/formatters.js (`utils/formatters.test.js`)

| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| FMT-001 | formatDate 格式化正常日期 | dateStr = '2024-01-15 10:30:00' | formatDate(dateStr) | 返回 '2024/01/15 10:30:00' (zh-CN 格式) |
| FMT-002 | formatDate 处理空值 | dateStr = null | formatDate(dateStr) | 返回 '-' |
| FMT-003 | formatDate 处理 undefined | dateStr = undefined | formatDate(dateStr) | 返回 '-' |
| FMT-004 | formatDate 处理空字符串 | dateStr = '' | formatDate(dateStr) | 返回 '-' |
| FMT-005 | formatDateOrDefault 使用默认值 | dateStr = null, defaultValue = '从未登录' | formatDateOrDefault(dateStr, '从未登录') | 返回 '从未登录' |
| FMT-006 | formatDateOrDefault 格式化日期 | dateStr = '2024-01-15 10:30:00' | formatDateOrDefault(dateStr) | 返回格式化后的日期字符串 |
| FMT-007 | getAuthCodeStatusText 已使用 | status = 'used' | getAuthCodeStatusText(status) | 返回 '已使用' |
| FMT-008 | getAuthCodeStatusText 未使用 | status = 'unused' | getAuthCodeStatusText(status) | 返回 '未使用' |
| FMT-009 | getAuthCodeUsedAtDisplay 有使用时间 | usedAt = '2024-01-15 10:30:00', status = 'used' | getAuthCodeUsedAtDisplay(usedAt, status) | 返回格式化日期 |
| FMT-010 | getAuthCodeUsedAtDisplay 无使用时间但已使用 | usedAt = null, status = 'used' | getAuthCodeUsedAtDisplay(usedAt, status) | 返回 '未使用' |
| FMT-011 | getAuthCodeUsedAtDisplay 未使用 | usedAt = null, status = 'unused' | getAuthCodeUsedAtDisplay(usedAt, status) | 返回 '-' |
| FMT-012 | getAdminRoleText 超级管理员 | isSuperAdmin = true | getAdminRoleText(isSuperAdmin) | 返回 '超级管理员' |
| FMT-013 | getAdminRoleText 普通管理员 | isSuperAdmin = false | getAdminRoleText(isSuperAdmin) | 返回 '普通管理员' |
| FMT-014 | getAdminStatusText 启用 | isActive = true | getAdminStatusText(isActive) | 返回 '启用' |
| FMT-015 | getAdminStatusText 禁用 | isActive = false | getAdminStatusText(isActive) | 返回 '禁用' |

---

## 6. Router 测试用例

### 6.1 router/index.js (`router/index.test.js`)

**Mock 策略**
```javascript
vi.mock('@/stores/admin', () => ({
  useAdminStore: vi.fn()
}))

// 动态设置 mock store
const mockStore = { isAuthenticated: false }
useAdminStore.mockReturnValue(mockStore)
```

| 用例编号 | 用例名称 | 前置条件 | 操作步骤 | 预期结果 |
|---------|---------|---------|---------|---------|
| ROUTE-001 | 认证路由重定向到登录 | isAuthenticated = false, to = { meta: { requiresAuth: true }, path: '/' } | 执行 beforeEach | 返回 '/login' |
| ROUTE-002 | 已认证用户访问认证路由通过 | isAuthenticated = true, to = { meta: { requiresAuth: true }, path: '/' } | 执行 beforeEach | 不返回（继续导航） |
| ROUTE-003 | 已认证用户访问登录页重定向到首页 | isAuthenticated = true, to = { path: '/login' } | 执行 beforeEach | 返回 '/' |
| ROUTE-004 | 未认证用户访问登录页通过 | isAuthenticated = false, to = { path: '/login', meta: { requiresAuth: false } } | 执行 beforeEach | 不返回（继续导航） |
| ROUTE-005 | 路由配置包含所有预期路由 | - | 检查 routes 数组 | 包含 /login, /(Dashboard/AuthCodes/Users/Assessments/Admins) |
| ROUTE-006 | 子路由正确配置 | - | 检查 routes[1].children | 包含 5 个子路由，path 和 name 正确 |
| ROUTE-007 | 路由 history 模式为 WebHistory | - | 检查 router | history 为 createWebHistory('/admin') |

---

## 7. 测试文件清单

| 序号 | 测试文件 | 被测文件 | 预估用例数 | 优先级 |
|------|---------|---------|-----------|--------|
| 1 | `src/__tests__/Layout.test.js` | `src/views/Layout.vue` | 21 | HIGH |
| 2 | `src/__tests__/Users.test.js` | `src/views/Users.vue` | 24 | HIGH |
| 3 | `src/__tests__/Assessments.test.js` | `src/views/Assessments.vue` | 29 | HIGH |
| 4 | `src/__tests__/Admins.test.js` | `src/views/Admins.vue` | 31 | HIGH |
| 5 | `src/__tests__/stores/admin.test.js` | `src/stores/admin.js` | 10 | HIGH |
| 6 | `src/__tests__/utils/storage.test.js` | `src/utils/storage.js` | 7 | MEDIUM |
| 7 | `src/__tests__/utils/formatters.test.js` | `src/utils/formatters.js` | 15 | MEDIUM |
| 8 | `src/__tests__/router/index.test.js` | `src/router/index.js` | 7 | MEDIUM |
| **合计** | | | **144** | |

---

## 8. 执行计划建议

**第一阶段（核心功能，优先级 HIGH）**
1. `stores/admin.test.js` - 认证状态是其他测试的基础
2. `Users.test.js` - 用户管理核心功能
3. `Assessments.test.js` - 测评管理核心功能
4. `Admins.test.js` - 管理员管理核心功能
5. `Layout.test.js` - 布局框架核心功能

**第二阶段（工具函数，优先级 MEDIUM）**
6. `utils/formatters.test.js`
7. `utils/storage.test.js`
8. `router/index.test.js`

**运行命令**
```bash
cd admin-dashboard
npm test                    # 运行全部测试
npm test -- --coverage      # 运行并生成覆盖率报告
```
