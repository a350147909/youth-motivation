# Frontend H5 - /frontend-h5/src/

## OVERVIEW
Vue 3 + Vite + Pinia SPA for mobile/WeChat browsers. ESM throughout.

## STRUCTURE
```
frontend-h5/src/
├── main.js             # App bootstrap (Vue, Pinia, router, device auth)
├── App.vue             # Root component
├── views/              # Page components (10 files)
├── components/base/    # BaseButton, BaseCard, BaseModal, LoadingSpinner, ProgressBar
├── services/           # api.service.js (axios + interceptors)
├── stores/             # Pinia stores (useAssessmentStore, useAuthStore)
├── router/             # Vue Router (5 routes)
├── utils/              # device.js (fingerprint), storage.js, share-canvas.js
└── styles/             # SCSS
```

## KEY FILES
| File | Purpose |
|------|---------|
| `views/Home.vue` | Landing page |
| `views/Assessment.vue` | Quiz interface (3 themes) |
| `views/Report.vue` | Results display |
| `views/AuthCode.vue` | Code verification |
| `views/AuthCodeLookup.vue` | Auth code lookup for reclaimed reports |
| `views/History.vue` | Past assessments (with inline unlock) |
| `services/api.service.js` | Axios client with interceptors, auto token refresh |
| `stores/index.js` | Exports `useAssessmentStore` + `useAuthStore` |
| `utils/storage.js` | localStorage persistence wrapper |
| `utils/device.js` | FingerprintJS visitor ID generation + caching |
| `utils/share-canvas.js` | Canvas image generation for sharing |

## ROUTES
- `/` — Home
- `/assessment/:version` — Quiz (child/teen/parent)
- `/report/:id` — Results
- `/auth-code` — Code verification
- `/auth-lookup` — Auth code lookup (for reclaimed reports)
- `/history` — Past assessments (with inline unlock)

## CONVENTIONS
- ESM `import`/`export` — NOT CommonJS
- `@` alias → `src/`
- Pinia store per feature (assessment, auth)
- Test files co-located: `*.test.js` in same dir
- **提交前必须通过 ESLint 检查（`npx eslint src/`）**

## THEMES
- Child: 活力橙 `#FF8C42` (adventure theme)
- Teen: 电光蓝 `#4A90D9` (challenge theme)
- Parent: 深海蓝 `#2C3E50` (professional theme)

## TESTING
- Framework: Vitest + Vue Test Utils + axios-mock-adapter
- Runner: `npm run test` (from `frontend-h5/`)
- 6 test files (~600 lines)
- Mock pattern: `vi.mock()` for services, `MockAdapter` for HTTP, `mount()` for components
- Browser APIs (FingerprintJS) mocked with `vi.mock()`

## API INTEGRATION
- Base URL: `/api/v1`
- Token in Authorization header (device auth)
- Auto token refresh on 401

## SHARE IMAGE BEHAVIOR (Report.vue)
- QR code URL must always include `siblingVersion` when `siblingId` is present
- Combo share image is generated when `isComboMode === true` OR when combo modal is open (`showComboModal && comboData`)
- Combo title order is strictly **parent type × child type** (design spec 6.1)
- `share-canvas.js` uses `frontend-h5/src/utils/logger.js` for QR code generation failures
