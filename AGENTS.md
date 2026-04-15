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
└── frontend-h5/        # Vue3 H5 mobile (Pinia) → :3001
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

## CODE MAP
| Component | Location | Role |
|-----------|----------|------|
| Express app | backend/src/app.js | Entry, middleware, routes, DB sync, cron |
| Admin routes | backend/src/routes/admin.js | JWT-protected `/api/v1/admin/*` |
| Assessment routes | backend/src/routes/assessment.js | Public `/api/v1/assessment/*` |
| Scoring logic | backend/src/utils/helpers.js | 3 version-specific functions |
| Report content | backend/src/data/reports.js | 10 report types |
| Sequelize models | backend/src/models/index.js | Model definitions + associations |
| Rate limiter | backend/src/middleware/rateLimit.js | 60 req/min on /api/ |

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

## COMMANDS
```bash
# Development
cd backend && npm run dev        # API on :3000
cd frontend-h5 && npm run dev    # H5 on :3001
cd admin-dashboard && npm run dev # Admin on :3002

# Tests
cd backend && npm test           # Jest
cd frontend-h5 && npm run test   # Vitest run

# Build
cd frontend-h5 && npm run build
cd admin-dashboard && npm run build

# Docker
cd docker && docker-compose up -d --build
```

## NOTES
- Auth codes: E(child), T(teen), P(parent), C(combo)
- Scoring: Q4/Q5 special rules in child version; teen A=1/B=2/C=3; parent 8 scoring questions
- Rate limit: 60 req/min on /api/
- Test describe blocks use Chinese labels (e.g., `'计分逻辑测试'`)
- 3 assessment themes: child=#FF6B35 (活力橙), teen=#3B82F6 (电光蓝), parent=#1E3A5F (深海蓝)

## RECENT COMMITS (2026-04-12)
- `fca28b7` — feat: auth code lookup for reclaimed reports
- `c87939c` — fix: scroll position reset on route change
- `8ca52eb` — fix: comprehensive migration script for duplicate indexes
- `934c8ec` — fix: remove redundant unique constraints from Sequelize models

## DATABASE ISSUES (Resolved)
- MySQL "Too many keys specified; max 64 keys allowed" — caused by 180+ duplicate indexes on users, auth_codes, admins tables
- Migration script: `database/migrations/001_cleanup_duplicate_indexes.sql`
- Sequelize unique constraints removed from visitorId, code, username fields
