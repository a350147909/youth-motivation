# Backend API - /backend/src/

## OVERVIEW
Express.js REST API (CommonJS) with Sequelize ORM to MySQL. Entry: `app.js`.

## STRUCTURE
```
backend/src/
├── app.js              # Entry: middleware, routes, DB sync, cron
├── config/             # Environment config (dotenv)
├── controllers/        # Route handlers (admin, assessment)
├── data/               # Report text content (reports.js)
├── middleware/         # auth.js (JWT), rateLimit.js
├── models/             # Sequelize models + associations (index.js)
├── routes/             # Express routers (admin.js, assessment.js)
├── services/           # dataRetention.js (scheduled cleanup)
├── utils/              # helpers.js (scoring, JWT, hashing, UUID)
└── __tests__/          # Jest unit tests (8 files)
```

## KEY FILES
| File | Purpose |
|------|---------|
| `app.js` | Express setup, middleware chain, route mounting, DB sync, cron jobs |
| `config/index.js` | Env vars: JWT_SECRET, DB creds, CORS_ORIGIN, PORT |
| `controllers/adminController.js` | Admin CRUD: stats, auth-code mgmt, user/assessment lists |
| `controllers/assessmentController.js` | Public: verify code, get questions, submit answers, auth code lookup |
| `routes/admin.js` | Protected `/api/v1/admin/*` routes |
| `routes/assessment.js` | Public `/api/v1/assessment/*` routes |
| `utils/helpers.js` | Scoring functions, JWT, password hashing, UUID, formatResponse |
| `models/index.js` | Sequelize setup + model associations (User, AuthCode, Assessment) |
| `data/reports.js` | 9 report type text content |
| `services/dataRetention.js` | Scheduled data cleanup |

## API ROUTES
### Public (`/api/v1/assessment/`)
- `POST /auth/device` — Device fingerprint auth
- `GET /questions/:version` — Get questions (child/teen/parent)
- `POST /assessments` — Submit answers + get report
- `GET /assessments/history` — Get assessment history
- `GET /assessments/:id` — Get assessment result
- `GET /assessments/:id/sibling` — Get sibling assessment
- `GET /assessments/:id/can-unlock-combo` — Check combo unlock eligibility
- `GET /assessments/:id/combo-report` — Get combo report
- `POST /assessments/:id/share-image` — Generate share image
- `POST /auth-codes/validate` — Validate auth code
- `GET /assessments/by-auth-code/:code` — Lookup assessment by auth code (for reclaimed reports)

### Protected (`/api/v1/admin/`, JWT required)
- `POST /login` — Admin auth
- `GET /dashboard/stats` — Overview statistics
- `POST /auth-codes/generate` — Generate codes
- `GET /auth-codes` — List auth codes
- `GET /users` — List users
- `GET /assessments` — List assessments

## SCORING (in helpers.js)
- `calculateChildResult(answers)` — 15 questions, special rules for Q4/Q5
- `calculateTeenResult(answers)` — 10 questions, A=1/B=2/C=3 scoring
- `calculateParentResult(answers)` — 8 scoring questions, type classification

## CONVENTIONS
- CommonJS `require()`/`module.exports` — NOT ESM
- Response format: `{ code: 0, message, data }` via `formatResponse()`
- Error handling: try/catch → `formatResponse(500, '服务器内部错误')`
- Controllers use `exports.methodName = async (req, res) => {}`
- Routes use `module.exports = router`
- Sequelize operators: `{ [Op.gte]: value }` syntax — always import `Op` from `sequelize`

## TESTING
- Framework: Jest + Supertest
- Runner: `npm test` (from `backend/`)
- 8 test files in `__tests__/` (~1700 lines total)
- Coverage: 90% threshold on branches, functions, lines, statements
- Mock pattern: `jest.mock()` with factory, `jest.requireActual()` for spies
- Describe blocks use Chinese labels (e.g., `'计分逻辑测试'`)
- Mock helpers: `mockReq(overrides)`, `mockRes()` with chained `status().json()`

## ANTI-PATTERNS
- NO `as any` / `@ts-ignore` type suppression
- NO empty catch blocks
- Sequelize operators use `Op.xxx` syntax (e.g. `[Op.gte]`, `[Op.like]`, `[Op.between]`), NOT legacy `$xxx` aliases
