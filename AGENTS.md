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

## CODE MAP
| What | Where | Notes |
|------|-------|-------|
| API endpoint | backend/src/routes/ + controllers/ | |
| Admin UI | admin-dashboard/src/views/ | |
| H5 UI | frontend-h5/src/views/ | |
| Scoring logic | backend/src/utils/helpers.js | calculateChild/Teen/ParentResult |
| Questions | database/seeds/seed.sql + seed.js | |
| Report content | backend/src/data/reports.js | 10 single + 1 combo = 11 report types |
| Auth/JWT | backend/src/middleware/auth.js | validateAdminToken |
| Config | backend/src/config/index.js | JWT_SECRET, DB creds, CORS |
| Data retention | backend/src/services/dataRetention.js | Scheduled cleanup |
| Express app | backend/src/app.js | Entry, middleware, routes, DB sync, cron |
| Admin routes | backend/src/routes/admin.js | JWT-protected `/api/v1/admin/*` |
| Assessment routes | backend/src/routes/assessment.js | Public `/api/v1/assessment/*` |
| Sequelize models | backend/src/models/index.js | Model definitions + associations |
| Rate limiter | backend/src/middleware/rateLimit.js | 60 req/min on /api/ (dev: 600) |
| E2E test specs | tests/specs/ | Playwright E2E for admin & h5 |
| Test page objects | tests/page-objects/ | POM for admin/ and h5/ subfolders |
| Test fixtures | tests/fixtures/test-data.js | Test data generators |
| Test utils | tests/utils/ | cleanup.js, admin-login.js, device-setup.js |
| Test cleanup | backend/scripts/cleanup-test-data.js | DB-level TEST_ data cleanup |
| Global teardown | tests/utils/global-teardown.js | Auto-cleanup after test suite |

## CONVENTIONS
- Backend: CommonJS (`require`/`module.exports`), frontends: ESM (`import`/`export`)
- API response: `{ code, message, data }` via `formatResponse()` — code 0 = success
- Route auth: `validateAdminToken` middleware on `/admin/*`
- Frontend alias: `@` → `src/`
- Naming: camelCase JS files, PascalCase .vue files, kebab-case route paths
- No monorepo tool — apps fully independent, no shared packages
- **文档同步**：功能调整必须同步更新 `docs/PRD_需求规格说明书.md` 及 `docs/superpowers/`

### ⚠️ Sequelize 字段映射
全局 `underscored: true`，JS 属性用 camelCase，自动映射 DB snake_case。`col()` / `attributes` / `indexes` 中用 DB 实际列名。

### 项目特定编码规范
- 调试输出：后端用 `src/utils/logger.js`，前端用 `src/utils/logger.js`（`@/utils/logger`），禁止直接 `console.log`
- 测试要求：功能/接口变更必须同步新增单元测试 + Playwright 用例
- 测试门禁：提交前通过全部测试；仅文档/配置变更可豁免
- **代码规范门禁：提交前必须通过 ESLint 检查（`npm run lint` 或 `npx eslint`）**
- **强制机制**：已配置 git hooks（`scripts/git-hooks/`），提交前自动运行 lint + 单元测试，推送前自动运行全部测试（含 Playwright）
- 重大变更提醒：核心逻辑/DB/接口/权限变更时，提醒全量回归 Playwright 套件
- 后端控制器：`try-catch` 包裹，成功 `formatResponse()`，错误 `next(error)`
- 后端环境变量：统一从 `src/config/index.js` 读取，禁止业务代码直接 `process.env`
- 前端 API 调用：走封装 axios 实例，禁止组件中裸调
- 前端本地存储：封装工具函数 + `try-catch`

## ANTI-PATTERNS
- frontend-h5 has `eslint.config.js` (flat config with @eslint/js + eslint-plugin-vue)
- No CI/CD — manual deployment only (`docker-compose up -d --build`)
- JWT_SECRET defaults to placeholder `'your-secret-key-change-in-production'`
- Admin default creds: admin/admin123
- No HTTPS in dev (CORS_ORIGIN must match exactly)
- README references scripts/setup.sh and scripts/deploy.sh that don't exist on disk

## TESTING
| App | Framework | Runner | Files | Tests | Coverage |
|-----|-----------|--------|-------|-------|----------|
| backend | Jest + Supertest | `npm test` | 25 files | 513 | 90% threshold |
| frontend-h5 | Vitest + Vue Test Utils | `npm run test` | 10 files | 150 | None |
| admin-dashboard | Vitest + Vue Test Utils | `npm run test` | 14 files | 205 | None |
| E2E (Playwright) | Playwright | `cd tests && npx playwright test` | 21 spec files | ~200 | — |

**测试目录结构**：所有单元测试统一存放在 `src/__tests__/` 目录下（backend / frontend-h5 / admin-dashboard 一致）

- Auth codes: E(child), T(teen), P(parent), C(combo)
- Scoring: Q4/Q5 special rules in child version; teen A=1/B=2/C=3; parent 8 scoring questions
- Rate limit: 60 req/min on /api/ (dev: 600 req/min) — backend `.env` MUST be `NODE_ENV=development` for Playwright tests
- Test describe blocks use Chinese labels (e.g., `'计分逻辑测试'`)
- 3 assessment themes: child=#FF6B35 (活力橙), teen=#3B82F6 (电光蓝), parent=#1E3A5F (深海蓝)
- E2E: 102 tests / 17 spec files, global teardown auto-cleans TEST_ data, 1 worker, 120s timeout, 2 retries
- Cleanup: `backend/scripts/cleanup-test-data.js` handles TEST_ users, assessments, auth codes, admins (incl. superadmins)

## COMMANDS
```bash
# Development
cd backend && npm run dev        # API on :3000
cd frontend-h5 && npm run dev    # H5 on :3001
cd admin-dashboard && npm run dev # Admin on :3002

# Unit Tests
cd backend && npm test           # Jest
cd frontend-h5 && npm run test   # Vitest run
cd admin-dashboard && npm run test  # Vitest run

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
