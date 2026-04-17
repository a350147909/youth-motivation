# 少年学习动力觉醒测评系统 - 知识库

**Generated:** 2026-04-12
**Type:** Multi-app monorepo (3 independent apps, no workspace tool)

## OVERVIEW
Youth Learning Motivation Assessment System. 3 independent apps sharing no code, communicating via HTTP to Express backend. Stack: Vue3+Vite+Pinia (frontends), Express+Sequelize+MySQL (backend).

## STRUCTURE
```
youth-motivation/
├── admin-dashboard/     # Vue3 admin (Element Plus) → :3002
├── backend/            # Express API (CommonJS) → :3000
├── database/           # MySQL schema.sql + migrations/ + seeds/
├── docker/             # docker-compose.yml + nginx.conf
├── docs/               # API spec, deployment manual, requirements
├── frontend-h5/        # Vue3 H5 mobile (Pinia) → :3001
└── tests/              # Playwright E2E tests
```

## WHERE TO LOOK
| Task | Location | Notes |
|------|----------|-------|
| Add API endpoint | backend/src/routes/ | + backend/src/controllers/ |
| Fix admin UI | admin-dashboard/src/views/ | |
| Fix H5 UI | frontend-h5/src/views/ | |
| Change scoring | backend/src/utils/helpers.js | calculateChild/Teen/ParentResult |
| Add question | database/seeds/seed.sql | + seed.js |
| Change report text | backend/src/data/reports.js | 10 report types |
| Modify auth/JWT | backend/src/middleware/auth.js | validateAdminToken |
| Config env vars | backend/src/config/index.js | JWT_SECRET, DB creds, CORS |
| Data retention | backend/src/services/dataRetention.js | Scheduled cleanup |
| Add E2E test | tests/specs/ | Admin/H5 specs in respective folders |
| Fix page object | tests/page-objects/ | admin/ and h5/ subfolders |
| Update test data | tests/fixtures/ | test-data.js |
| Cleanup test data | backend/scripts/cleanup-test-data.js | DB-level cleanup for TEST_ data |

## CODE MAP
| Component | Location | Role |
|-----------|----------|------|
| Express app | backend/src/app.js | Entry, middleware, routes, DB sync, cron |
| Admin routes | backend/src/routes/admin.js | JWT-protected `/api/v1/admin/*` |
| Assessment routes | backend/src/routes/assessment.js | Public `/api/v1/assessment/*` |
| Scoring logic | backend/src/utils/helpers.js | 3 version-specific functions |
| Report content | backend/src/data/reports.js | 10 report types |
| Sequelize models | backend/src/models/index.js | Model definitions + associations |
| Rate limiter | backend/src/middleware/rateLimit.js | 60 req/min on /api/ (dev: 600) |
| E2E test specs | tests/specs/ | Playwright E2E for admin & h5 |
| Test page objects | tests/page-objects/ | POM for admin & h5 pages |
| Test fixtures | tests/fixtures/test-data.js | Test data generators |
| Test utils | tests/utils/ | cleanup.js, admin-login.js, device-setup.js |
| Test cleanup script | backend/scripts/cleanup-test-data.js | DB-level TEST_ data cleanup |
| Global teardown | tests/utils/global-teardown.js | Auto-cleanup after test suite |

## CONVENTIONS (THIS PROJECT)
- Backend: CommonJS (`require`/`module.exports`), frontends: ESM (`import`/`export`)
- API response: `{ code, message, data }` via `formatResponse()` — code 0 = success
- Route auth: `validateAdminToken` middleware on `/admin/*`
- Frontend alias: `@` → `src/`
- Naming: camelCase JS files, PascalCase .vue files, kebab-case route paths
- No monorepo tool (no pnpm workspaces, lerna, etc.) — apps fully independent
- No shared packages between apps — duplicated deps (vue, pinia, axios) per app
- **文档同步规范**：凡是涉及功能调整（UI/UX变更、业务逻辑变更、新增功能），必须同步更新 PRD 文档（`docs/PRD_需求规格说明书.md`）及相关设计文档（`docs/superpowers/specs/` 或 `docs/superpowers/plans/`）

### ⚠️ Sequelize 字段映射规范（统一标准）

全局配置 `underscored: true`（在 `models/index.js` 的 Sequelize 构造函数中）。所有模型**不需要** `field`、`createdAt`、`updatedAt` 选项。

**规则：JS 属性一律使用 camelCase，Sequelize 自动映射到 snake_case 数据库列。**
```javascript
// ✅ 正确 — 所有属性访问用 camelCase
instance.createdAt       // → DB 列 created_at
instance.updatedAt       // → DB 列 updated_at
instance.visitorId       // → DB 列 visitor_id
instance.typeResult      // → DB 列 type_result

// where 子句也用 camelCase（Sequelize 自动转换）
where: { createdAt: { [Op.lt]: cutoff } }
where: { isDeleted: false }

// ❌ 错误
instance.created_at      // undefined！
where: { created_at: ... }

// ⚠️ 例外：col() 和 attributes 中的列名用实际 DB 列名（snake_case）
order: [[col('created_at'), 'DESC']]          // col() 用 DB 列名
attributes: [['created_at', 'createdAt']]     // 第一个参数是 DB 列名
indexes: [{ fields: ['created_at'] }]         // 索引用 DB 列名
```

## CODING STANDARDS (新增功能 / 重构标准)

以下规范适用于所有新增代码和重构代码，涵盖 JavaScript（后端、前端）与 SQL。

### JavaScript 通用规范
- **缩进**：2 个空格，禁止使用 Tab
- **引号**：字符串使用单引号 `'`；需要转义时使用模板字符串 `` ` ``
- **分号**：语句末尾**不加分号**（ASI 风格），除非同一行有多条语句
- **行宽**：单行不超过 120 个字符
- **变量声明**：一律使用 `const` / `let`，禁止 `var`
- **严格比较**：使用 `===` 和 `!==`，禁止 `==` / `!=`
- **函数风格**：优先箭头函数；对象方法、类成员、生命周期钩子可用常规函数
- **异步**：优先 `async/await`，避免深层 Promise 链；禁止裸奔的 `.then()` 未返回错误处理
- **错误处理**：禁止空 `catch` 块；必须记录或转发错误
- **调试输出**：禁止直接使用 `console.log` / `console.debug` / `console.error`
  - 后端统一使用 `src/utils/logger.js`（`logger.info` / `logger.warn` / `logger.error`）
  - 前端统一使用 `src/utils/logger.js`（`import { logger } from '@/utils/logger'`）
  - `logger.js` 是唯一允许底层调用 `console` 的模块
- **魔法值**：禁止裸数字/字符串，优先使用命名常量或配置项
- **提交门禁**：所有代码提交前必须通过 `npm run lint`（即 ESLint 零错误），禁止在存在 lint error 的状态下提交代码
- **测试要求**：功能、接口等任何逻辑变更，必须同步新增/修改对应的单元测试（unit test）及 Playwright 端到端测试用例
- **测试门禁**：提交代码前必须通过全部单元测试与 Playwright 测试套件；若仅涉及文档或配置，可豁免并备注说明
- **重大变更提醒**：涉及核心业务逻辑、数据库结构、接口契约、权限流程等重大调整时，必须提醒用户确认是否需要全量回归 Playwright 测试套件

### 后端 (Node.js / Express) 规范
- **模块系统**：严格使用 CommonJS（`require` / `module.exports`）
- **控制器结构**：每个路由处理器必须包裹在 `try-catch` 中，成功返回 `formatResponse()`，错误调用 `next(error)`
- **路由命名**：URL path 使用 kebab-case，如 `/auth-codes`、`/data-retention`
- **环境变量**：统一从 `src/config/index.js` 读取，禁止在业务代码中直接访问 `process.env`
- **Sequelize 操作符**：使用 `Op.xxx` 对象（如 `Op.like`、`Op.between`），禁止使用遗留的 `$like` 字符串形式
- **敏感信息**：密码、JWT Secret、密钥禁止硬编码，必须走配置或环境变量
- **API 响应格式**：统一使用 `{ code: 0, message: '...', data: ... }`，`code === 0` 表示成功
- **中间件顺序**：在 `app.js` 中保持合理的中间件加载顺序（日志 → CORS → 解析 → 限流 → 路由 → 错误处理）

### 前端 (Vue3) 规范
- **模块系统**：严格使用 ESM（`import` / `export`）
- **组件命名**：PascalCase，如 `AssessmentCard.vue`
- **脚本风格**：优先使用 `<script setup>` + Composition API
- **API 调用**：统一走封装好的 axios 实例（如 `src/api/index.js`），禁止在组件中裸调 `axios`
- **状态管理**：按业务模块拆分 Pinia store，store 命名使用 camelCase 并以 `useXxxStore` 结尾
- **路由路径**：kebab-case，如 `/assessment-result`
- **模板**：避免复杂内联表达式，优先使用 `computed` 或方法
- **本地存储**：操作 `localStorage` 必须封装成工具函数，并加 `try-catch`

### SQL / 数据库规范
- **命名**：表名、列名统一使用 snake_case；表名使用复数形式
  - ✅ `auth_codes`、`created_at`、`is_deleted`
  - ❌ `AuthCode`、`createdAt`、`deleted`
- **关键字**：SQL 关键字大写（`SELECT`、`INSERT`、`WHERE`、`CREATE TABLE`）
- **时间戳字段**：统一使用 `created_at` 和 `updated_at`（DATETIME 或 TIMESTAMP）
- **布尔字段**：以 `is_` 前缀命名，如 `is_deleted`、`is_active`
- **外键字段**：以 `_id` 后缀命名，如 `visitor_id`、`assessment_id`
- **索引命名**：
  - 普通索引：`idx_表名_列名`
  - 唯一索引：`uk_表名_列名`
- **迁移脚本**：必须幂等，使用 `IF EXISTS` / `IF NOT EXISTS` 判断
- **查询规范**：
  - 禁止 `SELECT *`，必须显式列出列名
  - 禁止在查询中使用裸魔法值，优先使用参数化查询或注释说明
  - 复杂查询超过 3 个 JOIN 时添加注释说明表关系

### 测试规范
- **文件命名**：`*.test.js` 或 `*.spec.js`
- **覆盖率**：backend 保持 95%+；frontend 保持 70%+
- **描述语言**：`describe` / `it` 块可用中文，便于团队理解
- **Mock 原则**：只 mock 外部依赖（数据库、HTTP、第三方服务），不 mock 被测单元内部逻辑
- **断言风格**：使用框架原生断言（Jest `expect` / Vitest `expect`），避免引入额外断言库

## ANTI-PATTERNS (THIS PROJECT)
- NO eslint/prettier — not configured anywhere
- Backend Dockerfile: single-stage (frontends use multi-stage)
- No CI/CD — manual deployment only (`docker-compose up -d --build`)
- JWT_SECRET defaults to placeholder `'your-secret-key-change-in-production'`
- Admin default creds: admin/admin123
- No HTTPS in dev (CORS_ORIGIN must match exactly)
- README references scripts/setup.sh and scripts/deploy.sh that don't exist on disk

## TESTING
| App | Framework | Runner | Files | Coverage |
|-----|-----------|--------|-------|----------|
| backend | Jest + Supertest | `npm test` | 8 files (~1700 lines) | 95% threshold |
| frontend-h5 | Vitest + Vue Test Utils + axios-mock-adapter | `npm run test` | 6 files (~600 lines) | None |
| admin-dashboard | **NONE** | — | 0 | — |
| E2E (Playwright) | Playwright | `cd tests && npx playwright test` | 17 spec files (~200 tests) | — |

## COMMANDS
```bash
# Development
cd backend && npm run dev        # API on :3000
cd frontend-h5 && npm run dev    # H5 on :3001
cd admin-dashboard && npm run dev # Admin on :3002

# Unit Tests
cd backend && npm test           # Jest
cd frontend-h5 && npm run test   # Vitest run

# E2E Tests (Playwright) — MUST run from tests/ directory
cd tests && npx playwright test                    # Run all E2E tests
cd tests && npx playwright test specs/h5/home/     # Run specific module
cd tests && npx playwright test --reporter=html    # Generate HTML report

# Test Data Cleanup
cd backend && node scripts/cleanup-test-data.js    # DB-level TEST_ data cleanup
cd tests && node scripts/cleanup-test-data.js      # Wrapper script

# Build
cd frontend-h5 && npm run build
cd admin-dashboard && npm run build

# Docker
cd docker && docker-compose up -d --build
```

## NOTES
- Auth codes: E(child), T(teen), P(parent), C(combo)
- Scoring: Q4/Q5 special rules in child version; teen A=1/B=2/C=3; parent 8 scoring questions
- Rate limit: 60 req/min on /api/ (dev: 600 req/min) — backend `.env` MUST be `NODE_ENV=development` for Playwright tests
- Test describe blocks use Chinese labels (e.g., `'计分逻辑测试'`)
- 3 assessment themes: child=#FF6B35 (活力橙), teen=#3B82F6 (电光蓝), parent=#1E3A5F (深海蓝)
- E2E tests: 102 tests across 17 spec files, global teardown auto-cleans TEST_ data after each run
- Playwright config: 1 worker, 120s test timeout, 30s action timeout, 2 retries (all in `tests/playwright.config.js`)
- Test cleanup: `backend/scripts/cleanup-test-data.js` handles TEST_ users, assessments, auth codes, and admin accounts (including superadmins)

## RECENT COMMITS (2026-04-17)
- `13fbcbf` — docs(readme): add Playwright E2E testing and development standards
- `0f1b412` — chore(tests): remove root-level playwright.config.js
- `4166725` — docs(standards): add testing requirements to coding standards
- `f7096a4` — fix(cleanup): allow deletion of TEST_ superadmin accounts
- `2d7c297` — feat(cleanup): add backend DB cleanup script for comprehensive test data removal
- `4d0dfd0` — feat(tests): add standalone cleanup script for test data
- `4369fc1` — feat(tests): add global teardown to auto-clean residual test data
- `044a7fd` — refactor(tests): restructure Playwright test directory for clarity
- `5cc8f7b` — test(e2e): stabilize full playwright test suite with bug fixes and config updates

## DATABASE ISSUES (Resolved)
- MySQL "Too many keys specified; max 64 keys allowed" — caused by 180+ duplicate indexes on users, auth_codes, admins tables
- Migration script: `database/migrations/001_cleanup_duplicate_indexes.sql`
- Sequelize unique constraints removed from visitorId, code, username fields
