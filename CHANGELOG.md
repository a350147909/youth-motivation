# Changelog

All notable changes to the Youth Learning Motivation Assessment System (少年学习动力觉醒测评系统).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [2.10] - 2026-04-18

### Added
- 24 new Playwright E2E test cases covering auth-code lookup, report share, edge cases
- Admin dashboard unit tests (205 tests across 11 files)
- H5 frontend unit tests (150 tests across 9 files)
- Backend branch coverage tests (513 tests, 90% threshold)
- Git hooks for lint/test enforcement on commit and push
- Global teardown for automatic test data cleanup after E2E runs
- Backend DB cleanup script (`backend/scripts/cleanup-test-data.js`)

### Changed
- Moved all unit tests to `src/__tests__/` directory (all 3 apps)
- Share spec now matches PRD: locked reports generate invitation card (not hidden)
- Auth code `EZZZZNOTEXIST1` used in tests to pass both frontend/backend validation
- ESLint setup across all apps with standardized logging

### Fixed
- Sequelize sync crash on `auth_codes.updated_at` column
- Auth code format validation mismatch between frontend and backend regex
- Combo report generation unified to use `reports.js`
- H5: Storage usage encapsulated behind utility functions
- H5: Axios calls unified through `api.service` module
- Git hooks now run from repo root using subshells

### Docs
- PRD §11 scope clarified — interface list only, references `api-spec.md`
- Documentation synced with all recent changes

## [2.9] - 2026-04-17

### Added
- C-code combo guidance card with progress indicator in Report view
- Admin dashboard unit tests (171 tests)
- Auth code completion check on backend validation
- Optimization suggestions in single-version reports
- Playwright E2E test infrastructure (helpers, page objects, fixtures)
- Comprehensive admin E2E tests: login, dashboard, admins, users, assessments
- Comprehensive H5 E2E tests: assessment flows, auth codes, history, reports
- Share image QR code logic with combo modal support
- Global teardown for E2E test data auto-cleanup

### Changed
- Teen theme color updated to match PRD spec
- Playwright test directory restructured for clarity
- AGENTS.md streamlined from 228 to 117 lines
- Share image redesigned to magazine cover style
- PRD synced to v2.10 with share image design specification

### Fixed
- Admin selectors updated to use semantic HTML `aside` element
- Circular dependency and Express error handler signature
- ESLint errors fixed across all apps
- Coding standards enforced per AGENTS.md

### Docs
- Architecture design document added
- Documentation reorganized into categorized directories with index README
- Root README updated with docs structure and quick start
- Testing requirements added to coding standards
- PRD v2.10 synced with actual implementation

## [2.8] - 2026-04-16

### Added
- Question illustrations converted from PNG to WebP (69MB → 0.9MB)
- Auth code report viewing with Tab navigation for C-code
- C-code combo entries merged in assessment history with Tab navigation

### Changed
- Share image redesigned to magazine cover style layout
- PRD updated to v2.9 with C-code combo guidance card spec

### Fixed
- Mobile assessment button unclickable on Android Edge (compositor hit-test desync)
- Child illustration references updated from `.png` to `.webp`
- Combo report QR code URL now includes `combo=true`
- Assessment version filter and keyword search in admin panel
- Question illustration references updated from `.png` to `.webp`

## [2.7] - 2026-04-15

### Added
- Admin management functionality (CRUD for admin accounts)
- Admin dashboard trends table with E/T/P/C columns
- Dynamic report generation on read (instead of snapshot storage)
- Privacy policy and user agreement documents
- Share image design spec document
- Dashboard trend table headers with detailed Chinese labels
- Auth code version options with full Chinese labels

### Changed
- Backend dependencies upgraded: helmet 8, rate-limit 8, uuid 13, bcryptjs 3, jest 30
- Frontend-H5 dependencies upgraded: vue 3.5, pinia 3, vue-router 5, vitest 3
- Admin-dashboard dependencies upgraded: vue 3.5, pinia 3, element-plus 2.13, axios 1.9
- Sequelize operators unified to `Op.xxx` syntax
- PRD updated to reflect dynamic report rendering

### Security
- IDOR protection on share-image endpoint
- Visitor tokens signed with JWT to prevent forgery
- Environment variables required for secrets, weak defaults removed
- SuperAdmin check extracted to middleware

### Fixed
- Parent report returning empty portrait
- Combo report access requiring both assessments authorized
- Assessment controller hardened with transactions and rate limiting
- Frontend auth guards, error handling, duplicate prevention
- Token refresh interceptor and router guards
- Query params preserved during version navigation
- Store state reset when switching assessment versions
- Combo guidance display logic corrected
- Dashboard trends date order reversed

## [2.6] - 2026-04-14

### Added
- Auth code lookup feature for reclaimed reports
- Inline auth code input in history page for unlocking reports
- Authorization status display in history list
- Assessment search by auth code keyword
- Excel export and report content display in admin dashboard
- Admin dashboard enhancements and bug fixes

### Fixed
- API time field mapping for admin views
- Dashboard sidebar always highlighting dashboard
- Export Excel time fields and auth code export
- `usedAt` and `lastActiveAt` field mapping
- Redundant unique constraints on visitorId and Sequelize models
- Comprehensive migration script for duplicate indexes
- Report typeName badge always showing fallback

## [2.5] - 2026-04-13

### Added
- Locked content UI for unauthorized users
- Authorization status badge in report page
- Blur effect overlay for unauthorized report content
- Placeholder content with shimmer effect behind blur

### Changed
- QR code generation moved to local (no third-party API)
- QR code size doubled to 336px in share image

### Fixed
- Report page version title display error
- AuthCode route not passing assessmentId prop
- Dashboard statistics card field mapping
- Assessment page option click not responding
- Route ordering for `/assessments/history`
- History API response path extraction
- `createdAt` column mapping in trends query
- Raw ISO date strings formatted to human-readable
- Password validation for delete operations

## [2.0] - 2026-04-12

### Added
- Complete assessment flow for child, teen, and parent versions
- Auto-advance to next question after selecting option
- Report page with version-specific themes
- Share image generation with QR code
- Auth code input section on report page

### Fixed
- Multiple runtime issues across frontend and backend
- Admin login API response structure mismatch
- H5 report page version judgment logic
- API response format alignment across all endpoints

## [1.0] - 2026-04-11

### Added
- Initial project setup with Vue3 + Vite (frontend-h5, admin-dashboard) and Express + Sequelize (backend)
- MySQL database schema with seed data
- Docker deployment configuration (docker-compose + nginx)
- Assessment API endpoints (child/teen/parent versions)
- Admin dashboard with login, dashboard, user management
- H5 mobile frontend with assessment flow
- PRD requirements specification document
- API specification document
- Deployment manual
- Database design document
