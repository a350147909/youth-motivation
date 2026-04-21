# 测试策略

**版本**: 1.0  
**最后更新**: 2026-04-18  
**适用范围**: 少年学习动力觉醒测评系统（backend / frontend-h5 / admin-dashboard / E2E）

---

## 1. 目标

- 防止回归：每次提交自动运行单元测试，推送前运行全量测试
- 覆盖核心业务：计分逻辑、授权码流程、组合报告、管理端 CRUD
- 数据隔离：测试数据用 `TEST_` 前缀，自动清理无残留
- 质量门禁：lint → 单元测试 → E2E 测试，任一环节失败即阻断

---

## 2. 测试分层

```
┌─────────────────────────────┐
│     E2E (Playwright)        │  端到端业务流程 — 21 spec / ~130 tests
├─────────────────────────────┤
│  Unit — Frontend (Vitest)   │  Vue 组件 + Store + API service — 20 files / 355 tests
├─────────────────────────────┤
│  Unit — Backend  (Jest)     │  Controller + Middleware + Utils — 11 files / 513 tests
└─────────────────────────────┘
```

### 2.1 单元测试（Unit Tests）

#### Backend — Jest + Supertest

| 项目 | 值 |
|------|-----|
| 框架 | Jest 30 + Supertest 7 |
| 环境 | `testEnvironment: 'node'` |
| 目录 | `backend/src/__tests__/` |
| 运行 | `cd backend && npm test` |
| 覆盖率阈值 | branches/functions/lines/statements ≥ 90% |
| 覆盖范围 | controllers、middleware、utils、services、data |

**测试文件清单**：

| 文件 | 内容 |
|------|------|
| `adminController.test.js` | 管理员 CRUD + 权限 |
| `api.integration.test.js` | API 集成测试（完整请求链路） |
| `assessmentController.test.js` | 测评提交、查询、报告生成 |
| `assessmentMeta.test.js` | 测评元数据（版本、类型映射） |
| `auth.test.js` | JWT 签发、验证、中间件 |
| `dataRetention.test.js` | 定时清理、数据保留策略 |
| `helpers.test.js` | calculateChild/Teen/ParentResult 计分 |
| `logger.test.js` | 日志工具 |
| `rateLimit.test.js` | 限流中间件 |
| `reports.test.js` | 11 种报告模板生成（10 单版本 + 1 组合） |
| `scoring.test.js` | 评分边界、特殊规则（Q4/Q5） |

#### Frontend H5 — Vitest + Vue Test Utils

| 项目 | 值 |
|------|-----|
| 框架 | Vitest 3 + @vue/test-utils |
| 环境 | jsdom |
| 目录 | `frontend-h5/src/__tests__/` |
| 运行 | `cd frontend-h5 && npm run test` |
| 覆盖率阈值 | branches/functions/lines/statements ≥ 70% |

**测试文件清单**：

| 文件 | 内容 |
|------|------|
| `Assessment.test.js` | 测评组件渲染、选项交互、进度 |
| `AuthCode.test.js` | 授权码输入、验证、错误处理 |
| `History.test.js` | 历史列表、版本图标、日期格式 |
| `Home.test.js` | 首页版本选择、主题色 |
| `Report.test.js` | 报告展示、授权门控、分享 |
| `api.service.test.js` | axios 封装、拦截器、错误映射 |
| `assessmentStore.test.js` | Pinia store 状态管理 |
| `device.test.js` | 设备指纹 |
| `index.test.js` | 工具函数 |

#### Admin Dashboard — Vitest + Vue Test Utils

| 项目 | 值 |
|------|-----|
| 框架 | Vitest 3 + @vue/test-utils |
| 环境 | jsdom |
| 目录 | `admin-dashboard/src/__tests__/` |
| 运行 | `cd admin-dashboard && npm run test` |
| 覆盖率阈值 | branches/functions/lines/statements ≥ 70% |

**测试文件清单**：

| 文件 | 内容 |
|------|------|
| `Admins.test.js` | 管理员管理页面 |
| `admin.test.js` | Admin store |
| `Assessments.test.js` | 测评列表、过滤、导出、删除 |
| `AuthCodes.test.js` | 授权码管理 |
| `Dashboard.test.js` | 统计卡片、趋势图 |
| `formatters.test.js` | 格式化工具函数 |
| `Layout.test.js` | 侧边栏、导航 |
| `Login.test.js` | 登录表单、JWT 存储 |
| `router.test.js` | 路由守卫、权限 |
| `storage.test.js` | localStorage 封装 |
| `Users.test.js` | 用户管理 |

### 2.2 端到端测试（E2E — Playwright）

| 项目 | 值 |
|------|-----|
| 框架 | Playwright |
| 目录 | `tests/` |
| 运行 | `cd tests && npx playwright test` |
| workers | 1（串行，避免数据竞争） |
| timeout | 120s/测试 |
| retries | 2 |
| 报告 | HTML + list |

**项目配置**：

| Project | 设备 | viewport | baseURL |
|---------|------|----------|---------|
| h5-mobile | iPhone 14 (Chromium) | 390×844 | :3001 |
| admin-desktop | Desktop Chrome | 1280×720 | :3002 |

**Spec 文件清单（21 个）**：

| 目录 | 文件 | 覆盖范围 |
|------|------|---------|
| `admin/auth/` | `login.spec.js` | 登录、登出、JWT 保护 |
| `admin/settings/` | `password.spec.js` | 密码修改、校验 |
| `admin/dashboard/` | `dashboard.spec.js` | 统计数据、趋势 |
| `admin/users/` | `users.spec.js` | 用户列表、导出 |
| `admin/assessments/` | `assessments.spec.js` | 测评管理、过滤 |
| `admin/auth-codes/` | `auth-codes.spec.js` | 授权码管理 |
| `admin/admins/` | `admins.spec.js` | 管理员 CRUD |
| `admin/permissions/` | `regular-admin.spec.js` | 权限隔离 |
| `h5/home/` | `version-select.spec.js` | 版本选择、主题 |
| `h5/assessment/` | `child.spec.js` | 儿童版测评流程 |
| `h5/assessment/` | `teen.spec.js` | 青少年版测评流程 |
| `h5/assessment/` | `parent.spec.js` | 家长版测评流程 |
| `h5/auth-code/` | `etp.spec.js` | E/T/P 单版本授权码 |
| `h5/auth-code/` | `c-single.spec.js` | C 码单版本流程 |
| `h5/auth-code/` | `c-combo.spec.js` | C 码组合报告 |
| `h5/auth-code/` | `combo-conditions.spec.js` | 组合按钮条件渲染 |
| `h5/auth-code/` | `lookup.spec.js` | 授权码查询 |
| `h5/history/` | `list.spec.js` | 历史记录列表 |
| `h5/report/` | `share.spec.js` | 分享图生成 |
| `h5/report/` | `unlock.spec.js` | 报告解锁 |
| `h5/edge-cases/` | `validation.spec.js` | 输入校验、Token 异常 |

---

## 3. 测试基础设施

### 3.1 目录结构

```
tests/
├── playwright.config.js          # Playwright 配置
├── specs/                        # E2E 测试用例
│   ├── admin/                    # 管理端 (8 spec)
│   └── h5/                       # H5 移动端 (13 spec)
├── page-objects/                 # Page Object Model
│   ├── admin/
│   └── h5/
├── fixtures/
│   └── test-data.js              # 测试数据生成器
└── utils/
    ├── global-teardown.js        # 自动清理
    ├── admin-login.js            # 管理员登录辅助
    ├── cleanup.js                # 数据清理辅助
    └── device-setup.js           # 设备模拟
```

### 3.2 Page Object Model (POM)

每个页面一个 POM 类，封装元素定位和操作方法。测试用例通过 POM 与页面交互，不直接操作 DOM 选择器。

**定位优先级**：
1. `data-testid` 属性（首选）
2. ARIA role / label
3. CSS 选择器（需注释说明原因）

### 3.3 测试数据管理

**命名约定**：所有测试创建的数据使用 `TEST_` 前缀（用户名、管理员名等）。

**数据生命周期**：
1. 测试开始 → 通过 API 创建测试数据
2. 测试执行 → 验证业务行为
3. 测试结束 → `global-teardown.js` 自动清理所有 `TEST_` 前缀数据

**清理脚本**：`backend/scripts/cleanup-test-data.js` 处理：
- TEST_ 用户及关联测评
- TEST_ 授权码
- TEST_ 管理员（含超级管理员）

**手动清理**：
```bash
cd backend && node scripts/cleanup-test-data.js
```

---

## 4. 质量门禁

### 4.1 Git Hooks

| Hook | 触发时机 | 执行内容 |
|------|---------|---------|
| pre-commit | `git commit` | 变更 app 的 ESLint + 单元测试（按目录选择性运行） |
| pre-push | `git push` | backend 单元测试 (513 tests) |
| pre-push | `git push` | frontend-h5 单元测试 (150 tests) |
| pre-push | `git push` | admin-dashboard 单元测试 (205 tests) |

**pre-commit 智能跳过**：仅文档/配置/测试文件变更时跳过 lint 和单元测试。源码变更时仅运行对应 app 的检查。

### 4.2 覆盖率要求

| 应用 | 最低覆盖率 | 范围 |
|------|-----------|------|
| backend | 90% | controllers, middleware, utils, services, data |
| frontend-h5 | 70% | src/ |
| admin-dashboard | 70% | src/ |

### 4.3 ESLint

所有应用配置 ESLint，提交前必须通过：
```bash
cd backend && npm run lint
cd frontend-h5 && npm run lint
cd admin-dashboard && npm run lint
```

---

## 5. 测试编写规范

### 5.1 单元测试

- **目录**：统一放在各 app 的 `src/__tests__/` 下
- **命名**：`*.test.js`，describe 块使用中文标签（如 `'计分逻辑测试'`）
- **隔离**：每个测试独立，不依赖执行顺序
- **Mock**：外部依赖（API、Router）必须 mock；内部逻辑尽量不 mock
- **断言**：一个测试验证一个行为

### 5.2 E2E 测试

- **数据**：所有测试数据使用 `TEST_` 前缀
- **隔离**：每个测试独立创建和清理数据
- **等待**：使用 Playwright auto-waiting，避免硬编码 `waitForTimeout`
- **截图**：失败时自动截图和录制视频
- **POM**：通过 Page Object 操作页面，不在 spec 中直接写选择器
- **后端要求**：运行 E2E 前必须启动 backend（`NODE_ENV=development`）

### 5.3 测试描述语言

- describe 块：中文（如 `'授权码查询测试'`）
- test 块：英文（如 `'Unused auth code shows error message'`）

---

## 6. 关键业务测试覆盖

### 6.1 计分逻辑（backend/src/utils/helpers.js）

| 版本 | 规则 | 测试覆盖 |
|------|------|---------|
| 儿童版 (E) | Q4/Q5 特殊规则，12 题 | `helpers.test.js` + `scoring.test.js` |
| 青少年版 (T) | A=1/B=2/C=3 累加 | `helpers.test.js` + `scoring.test.js` |
| 家长版 (P) | 8 题计分，2 题不计分 | `helpers.test.js` + `scoring.test.js` |
| 组合版 (C) | 双版本结果合并 | `reports.test.js` |

### 6.2 授权码流程

| 流程 | 测试位置 |
|------|---------|
| E/T/P 码单版本验证 | `etp.spec.js` |
| C 码组合验证 | `c-single.spec.js` + `c-combo.spec.js` |
| 授权码查询 | `lookup.spec.js` |
| 格式校验（前端 + 后端） | `AuthCode.test.js` + `validation.spec.js` |
| 过期/已使用/不存在 | `AuthCode.test.js` + `lookup.spec.js` |

### 6.3 安全测试

| 场景 | 测试位置 |
|------|---------|
| JWT 伪造防护 | `auth.test.js` + `validation.spec.js` |
| IDOR 防护（分享图） | `api.integration.test.js` |
| 普通管理员权限隔离 | `regular-admin.spec.js` |
| 速率限制 | `rateLimit.test.js` |
| 访客 Token 校验 | `validation.spec.js` |

---

## 7. 运行指南

### 7.1 日常开发

```bash
# 单个 app 单元测试
cd backend && npm test
cd frontend-h5 && npm run test
cd admin-dashboard && npm run test

# 监听模式（仅前端）
cd frontend-h5 && npm run test:watch
```

### 7.2 E2E 测试

```bash
# 前置：启动 backend + frontend-h5 + admin-dashboard
cd backend && npm run dev         # :3000
cd frontend-h5 && npm run dev     # :3001
cd admin-dashboard && npm run dev # :3002

# 运行全部 E2E
cd tests && npx playwright test

# 运行指定模块
cd tests && npx playwright test specs/h5/home/
cd tests && npx playwright test specs/admin/auth/

# 生成 HTML 报告
cd tests && npx playwright test --reporter=html
```

### 7.3 全量验证

```bash
# Git hooks 自动执行，也可手动：
cd backend && npm test                    # 513 tests
cd frontend-h5 && npm run test            # 150 tests
cd admin-dashboard && npm run test        # 205 tests
cd tests && npx playwright test           # ~130 tests
```

---

## 8. 指标

| 指标 | 当前值 |
|------|--------|
| Backend 单元测试 | 11 files / 513 tests / ≥90% coverage |
| H5 单元测试 | 9 files / 150 tests / ≥70% coverage |
| Admin 单元测试 | 11 files / 205 tests / ≥70% coverage |
| E2E 测试 | 21 spec files / ~130 tests |
| **总计** | **51 files / ~998 tests** |
| E2E 执行时间 | ~28 分钟（1 worker, 2 retries） |

---

## 9. 持续改进

### 当前未覆盖区域

- 性能测试（并发测评提交）
- 可访问性测试（WCAG）
- 视觉回归测试（截图对比）
- 跨浏览器 E2E（当前仅 Chromium）

### 改进方向

1. 引入 CI/CD 后启用 Playwright 并行执行
2. 增加 API 契约测试（确保响应格式稳定）
3. 前端覆盖率提升至 80%+
4. 增加移动端真实设备测试（Android Edge / Safari）
