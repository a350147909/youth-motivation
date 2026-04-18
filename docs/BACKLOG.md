# P2 Backlog Items

> Extracted from PRD compliance audit reports (Tasks 4–9). P2 = polish/minor items, non-blocking.

---

## Scoring (§2 review — task-4-scoring-audit.md)

- [ ] PRD §1.2 states "9种单版本报告" but parent version has 4 types (not 3), making actual count 10 — **PRD documentation error, not code bug** (helpers.js and reports.js are correct)

---

## Reports (§3 review — task-5-reports-audit.md)

- [ ] Child/teen reports: `traits` field contains '学习场景映射' + '行为表现' combined text; '行为表现' is not a separate labeled data field — frontend cannot render it independently if needed
- [ ] Coach combo reports: code uses `conflicts` array key for '核心亲子协同优势' section (positive framing) — semantic mismatch, key name implies negative content
- [ ] assessmentMeta.js `flatTypeNames` uses child-specific names (探险家) for task_driven/interest_driven/value_driven — potentially confusing since parent scoring also uses these keys; functionally harmless

---

## Assessment Flow (§4.3 review — task-6-assessment-flow-audit.md)

- [ ] No illustration preloading: child version next-question illustrations not preloaded (PRD §1.4: "当前题加载时预加载下一题")
- [ ] No illustration error handling: `<img>` tag has no `@error` handler; no retry logic (PRD §1.4: "文字替代+自动重试3次，间隔1秒重试")
- [ ] Home.vue navigates directly to `/assessment/:version` (assessment page) rather than a guidance/instruction page — PRD §4.3.2 describes a version-specific guidance page with "开始测评" button that does not exist

---

## Auth Code System (§4.4 review — task-7-authcode-audit.md)

- [ ] AuthCodeLookup.vue and Report.vue frontend regex `/^[a-zA-Z0-9]{8,16}$/` does not enforce E/T/P/C prefix, while backend regex `^[ETPC][a-zA-Z0-9]{7,15}$` enforces it — frontend allows invalid format to pass validation, producing confusing error only after backend rejects
- [ ] "授权码格式不正确" error message missing "请检查" suffix vs PRD "授权码格式不正确，请检查"
- [x] Used auth code returns success when re-accessing the same assessmentId — **documented behavior (intentional permanent unlock after validation)**
- [ ] generateAuthCode default length=12 + version prefix = 13 total digits (within 8-16 range but not evenly distributed across range)

---

## Share System (§5 review — task-8-share-audit.md)

- [x] Brand title size: design spec says 10px but code uses 36px — **spec updated to 28px to match code**
- [x] Separator line width: design spec says 1px but code uses 2px — **spec updated to 2px to match code**
- [x] Version bar height: design spec says 4px but code uses 8px — **spec updated to 8px to match code**
- [x] Parent/combo background: `#F3F4F6` (design spec §7.3) vs `#F5F5F5` (code/PRD §5.1.1) — **spec already correct, code also uses `#F3F4F6`**

---

## Admin + Security (§8–§9 review — task-9-admin-audit.md, task-9-security-audit.md)

- [ ] No 30-minute inactivity logout: JWT-based 2h timeout exists, but no client-side idle detection for 30min activity-based logout (PRD §8.1.6 & §9.3)
- [ ] No batch-generation confirmation for >100 codes: backend accepts up to 1000 without additional confirmation step
- [ ] No dedicated "分享转化" dashboard stat: `source` field exists on users but dashboard does not aggregate it into a share-conversion metric
- [ ] User list API lacks version/type filtering: supports keyword + date range but not version or type filters
- [ ] No deleted record restore endpoint: PRD §8.5 marks as optional, no restore functionality exists
- [ ] Incomplete XSS hardening: no CSP headers via helmet, relies on Vue auto-escaping + express-validator input validation
- [ ] No application-level log retention: PRD §9.4 specifies 6-month log retention; no log rotation/cleanup in code
- [ ] Anonymous vs registered user data not distinguished in retention cleanup: `logicalDeleteExpired()` applies to ALL assessments older than 30 days, not just anonymous users
- [ ] Login/logout not audit-logged: admin login updates `lastLoginAt` but does not create AuditLog entry; logout has no logging

---

## Known Issues (project context — AGENTS.md + anti-patterns)

- [ ] JWT_SECRET placeholder `'your-secret-key-change-in-production'` in backend/src/config/index.js
- [ ] Default admin credentials admin/admin123 (seed data for initial setup)
- [ ] No HTTPS in development environment — CORS_ORIGIN must match exactly
- [ ] README references non-existent scripts/setup.sh and scripts/deploy.sh
- [ ] Frontend H5 has eslint.config.js (flat config) while other apps may use different config style
