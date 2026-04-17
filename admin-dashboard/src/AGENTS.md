# Admin Dashboard - /admin-dashboard/src/

## OVERVIEW
Vue 3 + Element Plus admin panel for managing assessments, auth codes, and users.

## STRUCTURE
```
admin-dashboard/src/
├── main.js             # App bootstrap (Vue, Pinia, Router, ElementPlus)
├── App.vue             # Root component
├── views/              # Page components (6 files)
│   ├── Login.vue       # Admin login
│   ├── Layout.vue      # Sidebar + content shell
│   ├── Dashboard.vue   # Stats overview (charts)
│   ├── AuthCodes.vue   # Auth code management
│   ├── Users.vue       # User list
│   └── Assessments.vue # Assessment records
├── api/                # API client (index.js — axios instance)
├── stores/             # Pinia stores (admin.js — auth state)
├── router/             # Vue Router (protected routes)
└── styles/             # SCSS
```

## KEY FILES
| File | Purpose |
|------|---------|
| `views/Login.vue` | Admin login form |
| `views/Dashboard.vue` | Stats overview with charts |
| `views/AuthCodes.vue` | Auth code CRUD (generate, export, list) |
| `views/Users.vue` | User list with search |
| `views/Assessments.vue` | Assessment record browser |
| `views/Layout.vue` | Sidebar navigation + content area |
| `api/index.js` | Axios instance with JWT interceptor + 401 redirect |
| `stores/admin.js` | Auth state (JWT token, login/logout) |

## ROUTES
- `/login` — Public
- `/` → Dashboard — Protected (JWT required)
- `/auth-codes` — Protected
- `/users` — Protected
- `/assessments` — Protected

## CONVENTIONS
- ESM `import`/`export`
- `@` alias → `src/`
- Element Plus components (ElTable, ElForm, ElMessage, etc.)
- Pinia for state management
- JWT stored in localStorage
- All routes except `/login` require authentication
- **提交前必须通过 ESLint 检查（`npm run lint` 或 `npx eslint src/`）**

## API INTEGRATION
- Base URL: `/api/v1/admin`
- Bearer token in Authorization header
- Auto-redirect to `/login` on 401
- Error notifications via `ElMessage.error()`

## BUILD
```bash
npm run build  # Outputs to dist/
VITE_API_BASE=/api/v1 npm run build
```

## TESTING
| Type | Framework | Runner | Files | Notes |
|------|-----------|--------|-------|-------|
| Unit | Vitest + Vue Test Utils | `npm run test` / `npx vitest run` | 10 files (~1900 lines) | `__tests__/*.test.js`, `stores/*.test.js`, `utils/*.test.js`, `router/*.test.js` |
| E2E | Playwright | `cd tests && npx playwright test` | 17 spec files | See root `/tests/` directory |

### Test Structure
```
src/
├── __tests__/           # Component tests
│   ├── Login.test.js
│   ├── Dashboard.test.js
│   ├── AuthCodes.test.js
│   ├── Users.test.js        # NEW
│   ├── Assessments.test.js  # NEW
│   ├── Admins.test.js       # NEW
│   └── Layout.test.js       # NEW
├── stores/
│   └── admin.test.js        # NEW
├── utils/
│   ├── storage.test.js      # NEW
│   └── formatters.test.js   # NEW
└── router/
    └── index.test.js        # NEW
```

### Running Tests
```bash
npm run test              # Run all tests once
npx vitest run            # Same as above
npx vitest run --reporter=verbose  # Detailed output
npx vitest run src/__tests__/Users.test.js  # Single file
```

### Test Patterns
- Vitest with `globals: true` (no need to import describe/it/expect)
- `vi.mock()` for API, router, stores, Element Plus
- Element Plus components stubbed in `mount()` global stubs
- `flushPromises()` for async operations
- `createPinia()` + `setActivePinia()` in beforeEach for store-dependent components
