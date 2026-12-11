# Changelog

A persistent record of completed improvements, architectural enhancements, and notable milestones for Zygo CMS.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased]

### Transactional Email Sender (Cloudflare Email Service)
- **Shared Core Transport & Templates (`packages/core/src/email.rs`, `packages/core/src/db/backup.rs`)**: Added Cloudflare Email Service integration supporting Priority 1 native Cloudflare Workers `[[send_email]]` bindings (`worker` 0.9 `SendEmailBuilder` / `EmailAddress`) and Priority 2 Cloudflare Email Sending REST API (`POST /accounts/{account_id}/email/sending/send`) using D1 settings with `CF_ACCOUNT_ID` / `EMAIL_API_KEY` Worker env/secret fallbacks; added HTML/plain-text builders for user invitations, contact form submission alerts (`Reply-To` visitor), and test emails with header sanitization, HTML escaping, and backup secret stripping (`email_api_key`, `turnstile_secret_key`).
- **Admin & Public Worker Endpoints (`packages/admin-api-worker`, `packages/public-worker`)**: Added admin-only `GET /api/admin/email/status`, rate-limited `POST /api/admin/email/test`, and rate-limited `POST /api/admin/users/:id/resend-invite`; enhanced `POST /api/admin/users` with non-blocking automatic invite delivery (`send_invite` opt-out, returning flattened `User` + `invite_email`); masked `email_api_key` in `GET /api/settings` with overwrite protection in `POST /api/settings`; hooked non-blocking contact form submission email alerts into `public-worker`'s `POST /forms/submit`.
- **Admin UI (`packages/admin-ui`)**: Added `EmailSettingsCard` in Settings with status badges (`Binding Active`, `API Active`, `Ready (Disabled)`, `Unconfigured`), Cloudflare transport controls, contact form alert settings, and inline Send Test Email verification; updated Users page with one-click Resend Invite action and delivery status feedback in `UserInvitedDialog` (preserving the copyable template fallback).
- **Dual MCP Parity, Tests & Docs (`packages/admin-ui/src/lib/webmcp/`, `packages/zygo-mcp/`, `docs/official/`)**: Added strict-schema WebMCP and CLI MCP tools (`get_email_status` / `zygo_get_email_status`, `send_test_email` / `zygo_send_test_email`, `resend_user_invite` / `zygo_resend_user_invite`), updated `create_user` (`send_invite`) and `update_settings` (7 email keys), added Rust/Vitest/Storybook test coverage, and documented setup in `docs/official/deployment.md` and `docs/official/user-guide.md`.

### Editor Role & Dual MCP User Management Parity
- **Core & Backend Validation (`packages/core/src/models/user.rs`, `packages/admin-api-worker/src/handlers/users.rs`)**: Added canonical `VALID_USER_ROLES` (`admin`, `editor`, `author`), `validate_user_role`, and `is_editorial_role` helpers; enforced strict role validation and normalization in `create_user` (defaulting to `author`) and `update_user` (preserving existing role if omitted), returning `400 Bad Request` on invalid roles.
- **Editorial RBAC Enforcement (`packages/admin-api-worker/src/handlers/redirects.rs`, `src/handlers/api.rs`)**: Restricted redirect mutations (`create_redirect`, `update_redirect`, `delete_redirect`) to `admin` and `editor` roles via `can_manage_redirects`, and expanded entry/bulk-action RBAC tests across all six statuses and five bulk actions for the `editor` role.
- **Dual MCP User Management Parity (`packages/admin-ui/src/lib/webmcp/userTools.ts`, `packages/zygo-mcp/index.mjs`)**: Added strict-schema `list_users`, `create_user`, `update_user`, and `delete_user` tools (with `dry_run` preview) registered on the Users page (`useRegisterWebMCPTools`) alongside matching CLI MCP tools (`zygo_list_users`, `zygo_create_user`, `zygo_update_user`, `zygo_delete_user`) and documentation (`packages/zygo-mcp/AGENTS.md`).
- **Tests, Stories & Docs**: Added Vitest coverage (`WebMCPUsers.test.tsx`, `packages/zygo-mcp/__tests__/users.test.mjs`), expanded `Users.test.tsx` and `RoleGuard` tests/stories (`EditorAllowed`), and updated `docs/official/concepts.md`.

### Author & Editor User Guide (`docs/official/user-guide.md`)
- **Official Documentation (`docs/official/user-guide.md`)**:
  - Authored comprehensive, non-developer-friendly user guide covering all editorial capabilities in Zygo CMS:
    - **Roles & Permissions**: Full breakdown and permissions matrix across `author`, `editor`, and `admin` roles.
    - **Writing Posts & Docs**: Distinction between chronological `/post/` and hierarchical `/docs/` entries, TipTap rich text formatting toolbar, Markdown keyboard shortcuts, metadata configuration, SEO descriptions, and live Google / Slack / iMessage social preview unfurls.
    - **Visual Section Builder**: Stacking modular section blocks for `page` entries, comprehensive reference table of all 17 built-in presets (`hero`, `text`, `text-image`, `gallery`, `image-carousel`, `call-to-action`, `feature-grid`, `testimonial`, `faq`, `video-embed`, `pricing`, `stats`, `logo-cloud`, `team`, `steps`, `contact-form`, `newsletter`), reordering/deleting controls, and real-time client-side WebAssembly (Wasm) responsive preview.
    - **Editorial & Review Workflow**: The 6 entry lifecycle states (`draft`, `in_review`, `ready_for_publish`, `published`, `archived`, `scheduled`), step-by-step editorial transitions, role-aware action buttons (`Save Draft`, `Submit for Review`, `Mark Ready`, `Publish`, `Archive`), immutable revision history, and shareable cryptographic preview tokens (`/preview/<token>`).
    - **Automated Scheduling**: Setting `published_at` to future dates, automated edge cron evaluation and atomic status transitions, and instant cache invalidation across canonical URLs, `/`, `/posts`, `/rss.xml`, and `/sitemap.xml`.
    - **Media Library & Asset Management**: Navigating `/media` and in-editor Media Picker modal, drag & drop uploads, size thresholds (25 MB max, 10 MB video advisory), client-side HTML5 Canvas WebP conversion and responsive variants (`lg`, `md`, `thumb`), alt text editing for WCAG accessibility and SEO, one-click CDN URL copying, and asset deletion.
- **Documentation Seeder & Cross-References (`scripts/seed_official_docs.mjs`, `docs/`)**:
  - Registered `user-guide.md` in `scripts/seed_official_docs.mjs` pages registry (`slug: 'user-guide'`, `path: '/docs/user-guide'`).
  - Added `user-guide.md` to reference guide list in `docs/AGENTS.md`.
  - Added cross-references across `docs/official/introduction.md`, `docs/official/quickstart.md`, and `docs/official/concepts.md`.
- **Quality Gates & Integrity**:
  - Validated via `tests/docs-integrity.test.js`, `pnpm run test:all`, `tsc --noEmit`, `pnpm run build`, and `cargo test`.

### Self-Hosted Upgrade Guide & Official Documentation Integrity Suite
- **Official Documentation (`docs/official/upgrades.md`)**:
  - Authored comprehensive, production-grade guide covering release channels (zero-Rust `release` branch vs developer `main`), pre-upgrade point-in-time D1 SQLite backups, local configuration preservation (`database_id`, custom domain routes, Zero Trust IDs), D1 migrations (`pnpm run db:migrate`), smart build runner compilation, staged zero-downtime edge rollout (`deploy:api` -> `deploy:ui` -> `deploy:public`), cache invalidation, and emergency rollback procedures.
- **Documentation Seeder & Cross-References (`scripts/seed_official_docs.mjs`, `docs/`)**:
  - Registered `upgrades.md` (and `themes.md`) in `scripts/seed_official_docs.mjs` pages registry to populate the public SSR documentation hierarchy.
  - Added cross-references and CLI cheat-sheet entries across `docs/official/deployment.md`, `docs/official/cli-cheat-sheet.md`, `docs/official/wasm-distribution.md`, and `docs/AGENTS.md`.
- **Documentation Integrity Test Suite (`tests/docs-integrity.test.js`)**:
  - Implemented automated Vitest suite verifying synchronization between `docs/official/` and `seed_official_docs.mjs`, slug uniqueness and kebab-case formatting, valid path hierarchy, and internal `/docs/...` link resolution.
- **Admin UI Test Hermeticity (`packages/admin-ui/src/test/`)**:
  - Added hermetic `beforeEach` environment variable reset in `setup.ts` and explicit mock handlers for `http://localhost:8788/` and `http://127.0.0.1:8788/` in `handlers.ts`.

### Media Alt Text Support Across Full-Stack, Section Templates & Dual MCP Parity
- **Database Schema & Section Templates (`migrations/0019_media_alt_text.sql`)**:
  - Added nullable `alt_text TEXT` column to `media` table.
  - Updated seeded `hero` section template in `section_templates`: added `image_alt` field to `schema_json` and updated `template_html` to output `alt="{{ image_alt|default('') }}"` replacing the hardcoded `alt=""`.
- **Rust Core Models, D1 DB & Backups (`packages/core`)**:
  - Added `pub alt_text: Option<String>` to `MediaItem` and `BackupMediaItem`.
  - Updated `find_media_by_key` and `find_media_paginated` in `packages/core/src/db/media.rs` to select explicit columns (`id, key, filename, mime_type, size_bytes, alt_text, created_at`).
  - Updated `insert_media` to accept optional `alt_text` and handle conflict resolution with `COALESCE(excluded.alt_text, media.alt_text)`.
  - Added `update_media_alt_text` in `packages/core/src/db/media.rs`.
  - Preserved `alt_text` in backup export and import bundle operations in `packages/core/src/db/backup.rs`.
- **Admin REST API Endpoints (`packages/admin-api-worker`)**:
  - Registered `PUT /api/media/:key` and `PATCH /api/media/:key` with `auth_required!` enforcement and JSON body parsing `{ "alt_text": ... }`.
  - Updated `upload_media` to accept optional `alt_text` via multipart form or query param.
  - Updated `list_media` JSON responses to include `alt_text`.
- **Admin UI Media Library & Picker (`packages/admin-ui`)**:
  - Added `altText?: string | null` to `MediaItem` types.
  - Added `updateAltTextMutation` in `useMediaData` calling `PUT /api/media/:key`.
  - Updated `MediaCard`: added responsive alt text display with ellipsis tooltip, "No alt text" amber surface badge, in-place edit input with autoFocus and keyboard shortcuts (Enter to save, Escape to cancel), and accessible `aria-label` / `data-testid` attributes.
  - Updated `MediaPickerModal`: selection now passes `item.altText || item.name`.
  - Added test coverage in `Media.test.tsx`, `MediaPickerModal.test.tsx`, and updated Storybook stories in `Media.stories.tsx`.
- **MCP Parity (`packages/admin-ui/src/lib/webmcp/` & `packages/zygo-mcp/`)**:
  - Verified and aligned WebMCP tool `update_media_metadata` in `themeAndMediaTools.ts` with support for `id` and `key` parameter aliases and alt text in `list_media`.
  - Added `zygo_update_media_metadata` to CLI MCP bridge (`packages/zygo-mcp/index.mjs`) with strict input schema, `PUT /api/media/:key` delegation, and documentation in `packages/zygo-mcp/AGENTS.md`.
  - Added comprehensive Vitest tests in `packages/zygo-mcp/__tests__/navigation_media.test.mjs`.

### Setup Wizard Improvements, Node.js 24 LTS Standardization & Dependency Updates
- **Node.js 24 LTS Standardization (`scripts/setup.mjs`, `package.json`, `packages/create-zygo-app/package.json`, `.github/workflows/`, `docs/`)**:
  - Updated minimum Node.js requirement to Node.js 24 LTS (`>=24.0.0`) across `runPreflightChecks` in `scripts/setup.mjs`, root `package.json` and `packages/create-zygo-app/package.json` `engines`, GitHub Actions workflows (`deploy.yml` and `release.yml`), `README.md`, and official documentation (`quickstart.md`, `wasm-distribution.md`, `deployment.md`, `cli-cheat-sheet.md`).
- **Setup Wizard Enhancements (`scripts/setup.mjs`, `tests/setup-script.test.js`)**:
  - Updated `runPreflightChecks` so `Rust wasm32 target` and `worker-build` checks are non-critical (`critical: false`) when pre-compiled Wasm artifacts are present on disk, ensuring Zero-Rust users can run `pnpm run setup` without installing a Rust toolchain.
  - Updated `verifyDeployment` and the completion summary in `main()` to use `${publicSubdomain}.${domain}` instead of the apex domain when `apexHandling` is set to `'do_nothing'`.
  - Consolidated hardcoded `User-Agent` headers into a single `USER_AGENT` constant and removed legacy `PROPELAUTH_AUTH_URL` regex replacements and the inline Vitest `toThrow` monkey-patch.
- **Workspace Dependency Updates (`package.json`, `packages/admin-ui/package.json`, `pnpm-lock.yaml`, `Cargo.toml`, `Cargo.lock`, `.github/workflows/`, `.github/dependabot.yml`)**:
  - Updated workspace npm dependencies (`@tailwindcss/cli`, `@tailwindcss/vite`, `tailwindcss` to `^4.3.4`, `wrangler` to `^4.157.0`, `@tanstack/react-query` & `@tanstack/react-query-devtools` to `^5.105.3`, and `@tiptap/*` packages to `^3.32.2`). Retained Vite 6/7, Vitest 4, and TypeScript 5 across the workspace to preserve peer dependency compatibility with Storybook (`@storybook/react-vite`) and `@vitejs/plugin-react`.
  - Updated Rust and Cargo dependencies across workspace crates: `minijinja` (`3.0.5` with explicit `serde` feature, adapting `minijinja::value::Serde` and AST parser `minijinja::machinery::parse` / `Expr::Tuple` across `packages/core`, `packages/public-worker`, and `packages/template-wasm`), `thiserror` (`2.0.21`), `base64` (`0.23.1`), `worker` (`0.8.7`), `serde_json` (`1.0.154`), and `wasm-bindgen` (`0.2.130`).
  - Updated GitHub Actions CI/CD workflows and Dependabot configuration: bumped `actions/checkout` (`v7`), `actions/setup-node` (`v7`), `pnpm/action-setup` (`v5`), and `cloudflare/wrangler-action` (`v4`), and added a Dependabot ignore rule for `sha2 >= 0.11.0` (`rsa 0.9` compatibility).

## [0.2.1] - 2026-10-27

### Cloudflare Multi-Instance Support & Dynamic Resource Namespacing
- **Cloudflare Multi-Instance Provisioning (`scripts/setup.mjs`)**:
  - Added support for running multiple isolated Zygo CMS instances within a single Cloudflare account by deriving instance slugs from project name or domain (`deriveInstanceSlug`).
  - Namespaced worker names (`<slug>-public-worker`, `<slug>-admin-api-worker`, `<slug>-admin-ui-worker`), D1 database (`zygo-cms-db-<slug>`), and R2 media bucket (`zygo-cms-media-<slug>`).
  - Added CLI options `--instance-slug`, `--db-name`, and `--bucket-name` to `scripts/setup.mjs` for granular provisioning control.
  - Updated `package.json` migration scripts to dynamically target the active instance's D1 database.
- **Standalone Project Scaffolding (`packages/create-zygo-app/index.mjs`)**:
  - Updated project creation template to automatically sanitize and namespace worker names and resource bindings based on the target project name.
- **Automated Multi-Instance & Provisioning Test Suites (`tests/create-zygo-app.test.js`, `tests/setup-script.test.js`)**:
  - Added unit test suites verifying instance slug derivation, multi-instance configuration generation, and scaffolded project resource binding isolation.

## [0.2.0] - 2026-10-27

### Public Form Submission UX & Admin Submissions Inbox Fix
- **Admin API & Core Submission Stats/List Alignment (`packages/core` & `packages/admin-api-worker`)**:
  - Expanded `SubmissionStats` in `packages/core/src/models/form_submission.rs` and `db::form_submission::get_stats` in `packages/core/src/db/form_submission.rs` to return `read_count` and `archived_count` alongside `unread_count` and `total_count`.
  - Updated `GET /api/submissions` in `packages/admin-api-worker/src/handlers/submissions.rs` to include both `items` and `submissions` arrays along with `total_pages`.
- **Admin UI Submissions Inbox Fix (`packages/admin-ui`)**:
  - Updated `useSubmissions` in `packages/admin-ui/src/pages/Submissions/hooks/useSubmissions.ts` to read `data.submissions` or `data.items`, resolving the empty table state when `GET /api/submissions` returns `items`.
  - Normalized the `['submissions-stats']` React Query cache payload in `useLayoutData.ts` so `Layout` and `Submissions` share consistent count fields.
  - Added graceful fallback rendering in `SubmissionsTable.tsx` and `SubmissionDetailDialog.tsx` for submissions without a subject or message body (e.g., newsletter leads).
- **Public Site In-Page Form Submission UX (`packages/public-worker`, `public/style.css`, `migrations/`)**:
  - Added `FORM_SUBMIT_SCRIPT` and `inject_form_submit_script` in `packages/public-worker/src/views.rs` to intercept `<form action="/forms/submit" method="POST">` submissions via `fetch`, replacing form fields in-page with a styled `role="status"` confirmation message on success or rendering an in-page `role="alert"` error message on failure.
  - Added migration `migrations/0018_form_submission_ux.sql` and synchronized `color-mix()` status/error styles across `packages/public-worker/src/style.css` and `public/style.css`.

### Cloudflare Dual Analytics Rework (RUM + Edge HTTP)
- **Database Migration & Settings Parity**:
  - Added migration `migrations/0017_analytics_site_tag.sql` initializing the `analytics_site_tag` key in D1 `settings`.
  - Added `analytics_site_tag` configuration field in Admin UI (`AnalyticsSettingsCard.tsx`), with end-to-end parity in WebMCP (`get_settings`, `update_settings`) and CLI MCP (`zygo_get_settings`, `zygo_update_settings`).
- **Public SSR RUM Beacon Injection & Preview Suppression**:
  - Implemented conditional Cloudflare Web Analytics beacon injection (`beacon.min.js`) across all embedded fallback templates and D1 layout templates when `analytics_enabled == "true"` and `analytics_site_tag` is configured.
  - Implemented preview beacon suppression across `public-worker` and `template-wasm`, ensuring draft previews and Theme Editor frames do not emit tracking beacons or skew production analytics.
- **Admin API Worker Dual Analytics Telemetry (`packages/admin-api-worker/`)**:
  - Reworked `GET /api/analytics` in `packages/admin-api-worker/src/handlers/api.rs` with a rolling 7-day ISO-8601 time window (`format_iso8601_utc`).
  - Executed dual GraphQL queries against Cloudflare: `httpRequestsAdaptiveGroups` (under `zones`, keyed by `CF_ZONE_ID`) for edge request metrics and `rumPageloadEventsAdaptiveGroups` (under `accounts`, keyed by `CF_ACCOUNT_ID`) for real user monitoring.
  - Added comprehensive credential detection (`CF_API_TOKEN`, `CF_ZONE_ID`, `CF_ACCOUNT_ID`), HTTP 502 GraphQL upstream error propagation with detailed diagnostics, and fallback handling when credentials are missing or unconfigured.
- **Admin UI Analytics Dashboard Overhaul (`packages/admin-ui/`)**:
  - Redesigned the `/analytics` dashboard with tabbed `Visitor Traffic (RUM)` and `Edge Infrastructure` views, top paths table, top country distributions, and traffic summaries.
  - Added `AnalyticsMissingCredentialsCard` guiding operators when worker credentials are missing, and an inline amber setup prompt banner when RUM site tag is unconfigured.
  - Created Storybook component stories (`AnalyticsMetricsGrid.stories.tsx`) and unit tests for credential detection, tab switching, and error states.

### Color Mode Switcher Relocation to Footer Across All Template Types
- **Core Layout Defaults (`packages/core/src/models/layout_defaults.rs`)**:
  - Removed `theme_switcher_html` from `<header>` in `DEFAULT_POST_HTML`, `DEFAULT_PAGE_HTML`, and `DEFAULT_DOC_HTML`.
  - Wrapped footer navigation in `<div class="footer-nav-row">` and added `theme_switcher_html` inside `<footer>` across all core layout defaults.
- **Database Layout Templates Migration (`migrations/0016_layout_templates_theme_switcher_footer.sql`)**:
  - Created migration 0016 to migrate existing D1 `layout_templates` rows (`post`, `page`, `doc`), removing `theme_switcher_html` from `<header>` and placing it exclusively in `<footer>` within `<div class="footer-nav-row">`.
- **SSR Unit Test Coverage (`packages/public-worker/src/views.rs`)**:
  - Added `test_theme_switcher_footer_only_all_fallback_templates` verifying that `theme-switcher` is rendered strictly in the footer and never in the header across all fallback template types (`index`, `post`, `page`, `doc`, `search`).
  - Added `test_theme_switcher_footer_only_all_d1_layout_templates` verifying that `theme-switcher` is rendered strictly in the footer and never in the header when layout templates are loaded from D1 database rows.


### Public Site Automatic Favicon Injection & Fallback Route
- **Theme-Agnostic Favicon Injection (`public-worker`)**:
  - Implemented automatic HTML `<head>` injection via `inject_favicon` in `packages/public-worker/src/views.rs`, guaranteeing the browser tab favicon displays across all themes and custom database layout templates without needing theme-level template tags.
  - Normalizes relative favicon paths, handles case-insensitive `</head>` / `<body>` boundaries, and replaces existing `<link rel="icon">` tags to prevent duplicate or conflicting declarations.
  - Removed template-level favicon conditionals from built-in templates (`DEFAULT_INDEX`, `DEFAULT_POST`, `DEFAULT_PAGE`, `DEFAULT_SEARCH`, `DEFAULT_DOC`) and core layout defaults (`DEFAULT_POST_HTML`, `DEFAULT_PAGE_HTML`, `DEFAULT_DOC_HTML`).
- **Dedicated `/favicon.ico` Route Handler (`public-worker`)**:
  - Registered `GET /favicon.ico` route in `packages/public-worker/src/lib.rs` and implemented `handlers::public::serve_favicon` in `packages/public-worker/src/handlers/public.rs`.
  - Performs 302 redirect with 24-hour cache headers to the configured `site_favicon` (e.g. `/media/:key` or full external URL), preventing automated browser requests from triggering 404 page queries. Returns 404 with cache headers if unconfigured.
- **Unit Test Coverage**:
  - Added unit tests in `packages/public-worker/src/views.rs` testing clean `<head>` injection, path normalization, replacement of existing favicon links, missing `</head>` fallback, and verified injection into custom database layout templates lacking favicon markup.

### Public Site Theme Switcher Redesign
- **Relocated from Header to Footer**:
  - Moved theme switcher injection from site header to footer across all public templates (`DEFAULT_INDEX`, `DEFAULT_POST`, `DEFAULT_PAGE`, `DEFAULT_SEARCH`, and `DEFAULT_DOC`).
  - Wrapped footer navigation and theme switcher in `.footer-nav-row` with responsive flex alignment (`space-between` on desktop, centered when centered header is active).
- **Two-Button Segmented Toggle with Radix Icons**:
  - Replaced text-based 3-button group with a compact 2-button segmented control using Radix UI `SunIcon` and `MoonIcon` inline SVGs.
  - Implemented 3 states across two buttons: Light mode (Sun pressed), Dark mode (Moon pressed), and System preference (neither pressed).
  - Clicking an active mode button deselects it and reverts to system preference (`localStorage.removeItem('zygo_theme')`, removing `data-theme`).
- **Styling & Accessibility**:
  - Styled with CSS tokens, `color-mix()` hover feedback, `:focus-visible` outline rings (WCAG AA), and `aria-pressed` states.
  - Synchronized styles across `packages/public-worker/src/style.css` and `public/style.css`.
  - Updated dual-theme emission test suite in `packages/public-worker/src/views.rs`.

### Themes Architecture Overhaul & Dual-Mode Theming
- **Database Schema & Migration (`migrations/0014_themes_table.sql`)**:
  - Created first-class `themes` table (`id`, `name`, `description`, `tokens_json`, `is_locked`, `created_at`, `updated_at`).
  - Seeded built-in locked presets: `modern-editorial`, `bento-brutalism`, and `bento-brutalism-dark` (`is_locked = 1`).
  - Added safe setting seeds for `theme_primary_id` (`modern-editorial`) and `theme_dark_id` (`NULL`).
  - Migrated layout templates from `<picture class="site-logo-picture">` to strict responsive dual-mode classes (`.site-logo-light` and `.site-logo-dark`).
- **Core Models & Database Repository (`packages/core/`)**:
  - Added strongly-typed `Theme` and `ThemeRow` models in `packages/core/src/models/theme.rs` with lenient boolean SQLite deserialization.
  - Implemented D1 theme repository in `packages/core/src/db/theme.rs` with explicit column projection: `get_all`, `get_by_id`, `create`, `update`, `rename`, `delete` (strictly zero `SELECT *`).
  - Preserved backward compatibility for resolving presets and settings fallbacks via `ThemeTokens::resolve_from_settings`.
- **Admin API Worker REST Endpoints (`packages/admin-api-worker/`)**:
  - Implemented authenticated endpoints in `src/handlers/themes.rs`:
    - `GET /api/themes`: List all themes.
    - `GET /api/themes/:id`: Retrieve single theme.
    - `POST /api/themes`: Create new custom theme with auto-generated unique slug.
    - `PUT /api/themes/:id`: Update tokens/metadata (guards locked presets with 403 Forbidden).
    - `PUT /api/themes/:id/rename`: Rename theme (guards locked presets with 403 Forbidden).
    - `POST /api/themes/:id/duplicate`: Duplicate theme to sequential `<name> copy` with `is_locked = 0`.
    - `DELETE /api/themes/:id`: Delete custom theme (rejects locked presets with 403; rejects active primary/dark themes with 400).
    - `PUT /api/themes/activate`: Atomically set `theme_primary_id` or `theme_dark_id` (or clear dark variant).
  - Integrated automated cache invalidation and `styles_hash` recalculation via `recompute_and_purge` on all theme mutations.
- **Public SSR Worker & Dual-Mode Edge Rendering (`packages/public-worker/`)**:
  - Dynamically emits primary tokens on `:root, :root[data-theme="light"]` and dark tokens on `:root[data-theme="dark"]` + `@media (prefers-color-scheme: dark)`.
  - Injects zero-FOUC inline script restoring `localStorage.getItem('zygo_theme')` into `<head>` when a dark theme is configured.
  - Injects accessible 3-way visitor theme switcher (`Auto`, `Light`, `Dark`) with dynamic `aria-pressed` states into header navigation when a dark theme is active; cleanly omits when dark variant is unset.
  - Enforced strict logo synchronization via CSS: light logo displays in light mode, dark logo displays in dark mode, and dark logo is never shown if no dark theme is active.
- **Admin UI Themes Experience (`packages/admin-ui/`)**:
  - Created modular Themes List page at `/theme` (`packages/admin-ui/src/pages/ThemesList/`) with:
    - Side-by-side active cards for Primary Theme and Dark Mode Variant (with `[Remove]` button).
    - `[Create Theme]` dialog with Base Preset picker.
    - Themes table with 4-color palette swatches, type badges, status tags, and action dialogs (`Activate`, `Rename`, `Duplicate`, `Edit`, `Delete`).
  - Refactored dedicated theme editor at `/theme/editor/:id` (`packages/admin-ui/src/pages/ThemeEditor/`):
    - Dedicated single-theme editing with breadcrumbs back to `/theme`.
    - Read-only protection banner and `[Duplicate to Edit]` workflow for built-in presets.
    - Live split-screen preview and `UnsavedChangesDialog` integration.
- **Dual MCP Parity (`packages/admin-ui/src/lib/webmcp/`, `packages/zygo-mcp/`)**:
  - Added in-browser WebMCP tools: `theme_list`, `theme_get`, `theme_create`, `theme_activate`, `theme_duplicate`, `theme_rename`, `theme_delete`.
  - Added matching CLI MCP bridge tools: `zygo_list_themes`, `zygo_get_theme`, `zygo_create_theme`, `zygo_activate_theme`, `zygo_duplicate_theme`, `zygo_rename_theme`, `zygo_delete_theme`.
  - Comprehensive unit test suites covering WebMCP and CLI MCP tools in `packages/admin-ui/src/__tests__/WebMCPThemes.test.tsx` and `packages/zygo-mcp/__tests__/themes.test.mjs`.

### Bento-Brutalism Dark Mode Theme Preset
- **Theme Architecture & Core Models (`packages/core/`)**:
  - Implemented `ThemeTokens::bento_brutalism_dark()` preset with high-contrast industrial neo-brutalist styling: deep slate midnight canvas (`#0b0f19`), elevated surface containers (`#151d2f`), crisp white typography (`#f8fafc`, WCAG AAA compliant), muted slate metadata (`#94a3b8`), vibrant sky cyan accents (`#38bdf8`), deep slate perimeter borders (`#334155`), and hard geometric offset drop shadows (`4px 6px 0 #000000`).
  - Updated `ThemeTokens::get_preset(name)` to recognize `"Bento-Brutalism (Dark)"` and alias `"Bento-Brutalism Dark"`.
  - Added unit test coverage for preset tokens and settings resolution in `packages/core/src/models/theme.rs`.
- **Public Edge SSR Rendering (`packages/public-worker/`)**:
  - Validated edge template rendering across all 15 built-in section templates under `Bento-Brutalism (Dark)`.
  - Tested dynamic CSS token injection (`views::generate_theme_root_css`), ensuring sharp 2px border radiuses, split header layouts, and WCAG AA color-mix contrast.
- **Admin UI ThemeEditor Integration (`packages/admin-ui/`)**:
  - Exported `BENTO_BRUTALISM_DARK_PRESET` and registered `"Bento-Brutalism (Dark)"` in `BUILT_IN_THEMES`.
  - Added Storybook preview stories (`BentoBrutalismDark` and `BentoBrutalismDarkDocsPreview`) in `ThemeEditor.stories.tsx`.
  - Added automated test in `ThemeEditor.test.tsx` verifying theme selection, live preview token updates, and persistence via `POST /api/settings`.
- **WebMCP Parity (`packages/admin-ui/src/lib/webmcp/`)**:
  - Updated `theme_select_preset` schema description to list `"Bento-Brutalism (Dark)"`.
  - Expanded WebMCP theme tools test suite in `packages/admin-ui/src/__tests__/WebMCPThemeMedia.test.tsx`.

### Custom Workflow Statuses with RBAC
- **State Machine & Database Layer (`packages/core/`)**:
  - Expanded entry statuses: `draft`, `in_review`, `ready_for_publish`, `published`, `archived`, and `scheduled`.
  - Added strict validation `VALID_ENTRY_STATUSES` rejecting unrecognized status values in `CreateEntryRequest` and `UpdateEntryRequest`.
  - Updated `update_entry` SQL `published_at` case logic to trigger publication timestamps only upon transitioning to `published`, preserve existing publication dates on review changes, and maintain nulls for preliminary review states.
  - Replaced `RETURNING *` in `publish_scheduled_entries` with explicit column projection `RETURNING {ALL_COLUMNS}` enforcing zero `SELECT *` across all D1 queries.
- **Admin API Worker & RBAC Security (`packages/admin-api-worker/`)**:
  - Implemented role-based status transition restrictions: `author` role is strictly restricted to `draft` $\leftrightarrow$ `in_review` transitions for their own entries (`author_id == user.id`).
  - Enforced HTTP 403 Forbidden when an author attempts to set status to `published`, `ready_for_publish`, `archived`, or `scheduled`, or attempts to bulk-publish.
  - Admin and Editor roles retain full authority to transition between any status, approve reviews, publish, or archive.
  - Live public SSR queries remain strictly isolated to `status = 'published' AND deleted_at IS NULL`.
- **Admin UI Workflow Experience (`packages/admin-ui/`)**:
  - **`StatusField`**: Accessible Radix UI `Select` component displaying workflow statuses with color badges. Integrates `/api/me` role checking; authors have restricted statuses disabled with explanatory helper text.
  - **`EditorHeader`**: Role-adaptive action buttons. Authors see "Save Draft" and "Submit for Review". Editors and Admins see "Save Draft", "Mark Ready" (when in review), "Publish", and "Archive".
  - **`EntryBadges`**: Formatted status labels with standardized Radix Themes color tokens (gray, amber, blue, green, red, purple).
  - **Status Filtering Tabs**: Added accessible status filter tabs (`all`, `published`, `in_review`, `ready_for_publish`, `draft`, `archived`) synchronized with URL parameters across `PostsList`, `PagesList`, and `DocsList`.
  - **Dashboard**: Updated `RecentEntriesTable` status badges and formatting.
- **Dual MCP Parity (`packages/admin-ui/src/lib/webmcp/`, `packages/zygo-mcp/`)**:
  - Updated in-browser WebMCP tool schemas (`list_entries`, `create_entry`, `editor_set_metadata`) to enumerate all 6 workflow statuses.
  - Updated CLI MCP bridge schemas (`zygo_list_entries`, `zygo_create_entry`, `zygo_update_entry`) in `packages/zygo-mcp/index.mjs`.
  - Added unit test suites verifying tool execution and status filtering in `packages/admin-ui/src/__tests__/WebMCPEntryTools.test.tsx` and `packages/zygo-mcp/__tests__/entries.test.mjs`.
- **Quality Gates & Tests**:
  - Rust unit tests passing (60 in `admin-api-worker`, 77 in `zygo-core`, 32 in `public-worker`).
  - Vitest test suites passing (93 test files, 918 tests passed).
  - TypeScript diagnostics: 0 errors (`pnpm --filter admin-ui exec tsc --noEmit`).
  - Production build: clean production bundle compilation.
  - 1+2+4 Protocol verified: Storybook stories for `StatusField`, `EditorHeader`, `EntryBadges`, `PostsList`, `PagesList`, and `DocsList`.

### 1-Click Site Backup, Export & Import
- **Backend Core & Database Logic (`packages/core/`)**:
  - Defined versioned JSON schema `ZygoBackupPayload` in `packages/core/src/models/backup.rs` supporting settings, menus, section templates, layout templates, entries, redirects, and media manifests.
  - Implemented `export_site_backup` and `import_site_backup` in `packages/core/src/db/backup.rs` strictly using explicit SQL columns (zero `SELECT *`).
  - Added portable hierarchy preservation (`parent_slug`) with two-pass upsert relinking.
  - Added template validation before database commits using `validate_template` and MiniJinja syntax checks.
- **Admin API Worker (`packages/admin-api-worker/`)**:
  - Added `GET /api/admin/export` downloading `zygo-backup-YYYY-MM-DD.json` with admin role enforcement.
  - Added `POST /api/admin/import` with `dry_run` preview support, template validation, and edge cache purging.
- **Admin UI Settings Integration (`packages/admin-ui/`)**:
  - Implemented `BackupPortabilityCard` in `Settings.tsx` with export file download, JSON upload, dry-run confirmation modal, and import execution.
  - Created Storybook stories covering default, dry-run preview, warning, and dark mode states.
- **MCP Parity (`packages/admin-ui/src/lib/webmcp/`, `packages/zygo-mcp/`)**:
  - Added in-browser WebMCP tools `export_site_backup` and `import_site_backup`.
  - Added CLI MCP bridge tools `zygo_export_site_backup` and `zygo_import_site_backup` in `packages/zygo-mcp/index.mjs`.
- **Quality Gates & Tests**:
  - Rust unit tests in `zygo-core` and `admin-api-worker` passing (75/75 tests).
  - Vitest component tests (`BackupPortabilityCard.test.tsx`) and WebMCP integration tests (`WebMCPBackupTools.test.tsx`) passing.
  - 1+2+4 Protocol verified across viewports and accessibility.


### Backend CLI MCP Server (`zygo-mcp`) Parity & Upgrade (`packages/zygo-mcp/`)
- **Route Normalization & Authentication (`packages/zygo-mcp/index.mjs`)**:
  - Normalized all endpoint paths through `getApiUrl(path)` ensuring all REST requests target `/api/*` (`/api/entries`, `/api/posts`, `/api/settings`, etc.).
  - Fixed legacy broken route endpoints (`${url}/posts` and `${url}/entries`).
  - Preserved Cloudflare Access Service Token authentication headers (`CF-Access-Client-Id` and `CF-Access-Client-Secret`).
- **Entry Content Model Parity**:
  - Implemented automatic payload normalization in `zygo_create_entry` and `zygo_update_entry`:
    - For `page` entries: serializes the `sections` array into `body_json` and leaves `body_html` blank.
    - For `post` and `doc` entries: populates `body_html` and defaults `body_json` to empty object string `'{}'`.
  - Updated `zygo_get_entry` to automatically parse `body_json` into a structured `sections` array when querying pages.
- **Full WebMCP Tool Parity (37 Tools Total)**:
  - **Entries**: Added `zygo_list_entries`, `zygo_get_entry`, `zygo_create_entry`, `zygo_update_entry`, `zygo_delete_entry` (soft-delete to Trash), `zygo_restore_entry`, and `zygo_bulk_entries` (batch publish, unpublish, trash, tag additions/removals).
  - **Section & Layout Templates**: Added `zygo_list_section_templates`, `zygo_get_section_template`, `zygo_upsert_section_template`, `zygo_delete_section_template`, `zygo_list_layout_templates`, `zygo_get_layout_template`, and `zygo_update_layout_template`.
  - **Navigation Menus**: Added `zygo_get_menu` and `zygo_update_menu`.
  - **Media & Themes**: Added `zygo_list_media`, `zygo_delete_media`, `zygo_get_theme_settings`, `zygo_update_theme_settings`, and `zygo_reset_theme_to_defaults`.
  - Retained and verified all existing redirect, settings, AI crawl control, cache, and form submission tools.
- **Comprehensive Vitest Test Suite (`packages/zygo-mcp/__tests__/`)**:
  - Created `entries.test.mjs` (30 tests), `templates.test.mjs` (15 tests), and `navigation_media.test.mjs` (18 tests), bringing total `zygo-mcp` test coverage to 73 unit/integration tests with 100% pass rate.
- **Documentation (`packages/zygo-mcp/AGENTS.md`)**:
  - Documented CLI MCP architectural standards, naming conventions (`zygo_*`), structured return contracts (`{ toolResult, content }`), and the full catalog of registered tools.


## [0.1.0] - 2026-10-21

### Pre-Built Wasm Distribution & CI-Managed `release` Branch
- **Smart Build Runner (`scripts/build.mjs`, `package.json`)**:
  - Implemented `scripts/build.mjs` to auto-detect pre-compiled Wasm artifacts (`packages/public-worker/build/index.js`, `packages/admin-api-worker/build/index.js`, `packages/template-wasm/pkg/template_wasm.js`).
  - Defaults to using pre-built Wasm for non-developers and content creators, bypassing Rust compiler invocations and building the Admin UI directly.
  - Added `--force-rust` and `--skip-rust` CLI options and separate `"build:rust"` / `"build:wasm"` scripts for backend Rust contributors.
  - Added comprehensive toolchain check for `cargo`, `worker-build`, and `wasm-pack`.
- **Scaffolder Dual-Branch Alignment (`packages/create-zygo-app/index.mjs`)**:
  - Updated `DEFAULT_BRANCH` to `'release'` so `npx create-zygo-app` clones pre-compiled Wasm bundles by default.
  - Updated `copyTemplateDirectory` filtering to safely preserve `packages/public-worker/build`, `packages/admin-api-worker/build`, and `packages/template-wasm/pkg` during local template copying while ignoring transient files.
  - Updated `runBootstrapSteps` to execute `pnpm run build` directly via `scripts/build.mjs`.
  - Standardized output messaging and Admin UI local port on `http://localhost:5173/`.
- **GitHub Actions Release Automation & PR Path Filtering (`.github/workflows/release.yml`, `.github/workflows/deploy.yml`)**:
  - Authored `.github/workflows/release.yml` triggered on semantic version tags (`v*.*.*`) and manual `workflow_dispatch`. Runs quality gates, compiles release Wasm bundles, clears inner `.gitignore` files, and force-pushes pre-built artifacts to `origin/release` with `[skip ci]`.
  - Hardened workflow against script injection by passing step inputs via environment variables.
  - Added path filtering to `.github/workflows/deploy.yml` on pull requests to avoid unnecessary worker compilation when only docs or markdown are modified.
- **Unit Test Coverage (`tests/build-script.test.js`, `tests/create-zygo-app.test.js`)**:
  - Added 20 new Vitest unit tests in `tests/build-script.test.js` covering argument parsing, artifact detection, toolchain validation (`cargo`, `worker-build`, `wasm-pack`), execution scenarios, and error states.
  - Updated 15 unit tests in `tests/create-zygo-app.test.js` covering the `'release'` branch, bootstrap commands, and pre-built Wasm directory preservation.
- **Documentation & User Guide (`docs/official/wasm-distribution.md`, `README.md`, `docs/official/quickstart.md`, `docs/official/cli-cheat-sheet.md`)**:
  - Authored Guide (`docs/official/wasm-distribution.md`) explaining how to run and operate the system across End User (Zero-Rust), Contributor (Rust compilation), and Maintainer (release cutting & verification) personas.
  - Clarified prerequisites across `README.md` and `quickstart.md`.

### Setup Wizard DNS Pre-Flight Conflict Check (`scripts/setup.mjs`, `tests/setup-script.test.js`, `docs/domain-and-dns-setup.md`)
- **Automated DNS Conflict Detection & Remediation (`scripts/setup.mjs`)**:
  - Implemented `getTargetHostnames()` to determine all target custom domain hostnames (`public`, `admin`, `api`, and conditional apex) based on user configuration and `apexHandling`.
  - Implemented `findConflictingDnsRecords()` to query Cloudflare DNS records and identify colliding `A`, `AAAA`, and `CNAME` records that would block Worker Custom Domain binding.
  - Safely filters out Cloudflare Worker Custom Domain synthetic records (`proxiable: false`) and strictly ignores non-conflicting DNS records (`MX`, `TXT`, `CAA`, `SRV`).
  - Added interactive prompt via `@clack/prompts` `confirm()` with non-interactive `--yes` / `-y` automation and detailed terminal formatting.
  - Implemented `deleteDnsRecords()` to clean up conflicting records via Cloudflare REST API with error handling and fallback guidance.
  - Added step 8 to dry-run execution plan (`--dry-run`).
- **Comprehensive Unit Testing (`tests/setup-script.test.js`)**:
  - Added 12 new Vitest unit tests covering hostname resolution across apex modes, record type filtering, proxiable checking, network failure resilience, and deletion tallying.
- **Documentation (`docs/domain-and-dns-setup.md`)**:
  - Updated Section 4 to document the automated conflict check in `pnpm run setup` while retaining manual dashboard cleanup instructions as fallback.

### Documentation Sync & Architecture Alignment
- **Templating Engine Realignment (`README.md`, `AGENTS.md`, `docs/ARCHITECTURE.md`, `packages/public-worker/AGENTS.md`, `docs/official/advanced.md`, `packages/core/src/models/menu.rs`)**:
  - Replaced obsolete references to compile-time Askama templates and on-disk `templates/` directories with dynamic database-backed **MiniJinja** templates and embedded Rust fallbacks (`views.rs`).
  - Documented client-side live previewing in the React Admin UI powered by the **`template-wasm`** Rust Wasm crate.
  - Added `template-wasm` to package trees in `README.md` and `AGENTS.md`.
  - Replaced legacy public-worker rule with embedded MiniJinja testing instructions.
  - Updated model comment in `menu.rs` to reference MiniJinja.
- **Dual Content Storage Clarity (`README.md`, `docs/official/concepts.md`)**:
  - Clarified `body_json` format differences: Page Sections JSON array (`[{"template_slug": "hero", "data": {...}}, ...]`) for Pages, and TipTap/ProseMirror AST for Posts and Docs.
  - Clarified `body_html` as pre-rendered, server-sanitized HTML compiled from `body_json` at save time for zero-parsing edge SSR delivery.
- **Port Consistency & Quickstart Fixes (`docs/official/quickstart.md`)**:
  - Standardized all local development ports: Admin UI `:5173`, Admin API `:8787`, and Public Website Worker `:8788`.
  - Clarified passwordless local authentication via `ENVIRONMENT=dev` in `.dev.vars` (mocking `admin@localhost`).
  - Fixed broken Wrangler CLI URL to `https://developers.cloudflare.com/workers/wrangler/install-and-update/`.

### Documentation & Educational Content Alignment (P1 Remediation)
- **Canonical Quickstart & README Overhaul (`README.md`, `docs/official/quickstart.md`, `package.json`)**:
  - Removed mythical password signup instructions across all documentation and clarified that Zygo CMS is 100% passwordless.
  - Documented local development authentication on `http://localhost:5173` via `ENVIRONMENT=dev` (auto-authenticating as `admin@localhost`).
  - Standardized local database migration commands on `pnpm run db:migrate:local` (passing `--persist-to=./.wrangler/state`).
  - Added `"wizard": "node scripts/setup.mjs"` alias to `package.json` to prevent command collisions with `pnpm setup`.
  - Reconciled architecture descriptions and diagrams to the Three-Worker system (`public-worker` :8788, `admin-api-worker` :8787, `admin-ui` :5173) and replaced compile-time Askama with dynamic Minijinja.
- **Data Model & Recipes Alignment (`docs/official/concepts.md`, `docs/official/examples.md`)**:
  - Replaced fabricated taxonomy diagrams with the true 11-table D1 schema (`users`, `entries`, `entry_revisions`, `section_templates`, `layout_templates`, `media`, `menus`, `settings`, `redirects`, `trackable_links`, `form_submissions`).
  - Documented the Dual Content Model: pre-rendered `body_html` for edge SSR vs `body_json` (TipTap ProseMirror AST for posts/docs; serialized section block JSON for pages).
  - Replaced fictional Settings Schema Builder with the Section Templates block system.
  - Updated Recipe 2 and Recipe 3 to explain UI theme and template management (`/theme` and `/templates`) rather than editing Rust strings in `src/views.rs`.
  - Updated Recipe 4 with Cloudflare Access Service Token authentication (`CF-Access-Client-Id` and `CF-Access-Client-Secret`) and accurate JSON payloads.
- **Cross-Platform OS Guides & Troubleshooting FAQ (`docs/official/troubleshooting.md`, `docs/official/cli-cheat-sheet.md`, `scripts/seed_official_docs.mjs`)**:
  - Authored Guide 4 (`troubleshooting.md`): troubleshooting SQLite migration state mismatches, orphaned process cleanup across OS platforms, Access redirect loops/AUD tag configuration, and WSL2 Ubuntu recommendations.
  - Authored Guide 5 (`cli-cheat-sheet.md`): cross-platform command matrix across macOS, Linux, and Windows (WSL2 / PowerShell), secret management commands, and direct Wrangler operations.
  - Registered both new guides in `scripts/seed_official_docs.mjs` and ensured local seeding explicitly passes `-c packages/admin-api-worker/wrangler.toml --persist-to=./.wrangler/state`.

### Setup Experience: Preflight Doctor, Non-Interactive Automation & Rollback (`scripts/setup.mjs`)
- **Preflight Diagnostic Engine & `--doctor` CLI Flag (`scripts/setup.mjs`)**:
  - Implemented `runPreflightChecks()` and `printPreflightReport()` to validate Node.js LTS (>= 22), pnpm (>= 11), Rust `wasm32-unknown-unknown` target, `worker-build`, Cloudflare Account ID detection, and Cloudflare Zone presence before modifying files.
  - Added standalone `node scripts/setup.mjs --doctor` command that runs diagnostics, outputs a formatted terminal report with remediation commands, and exits with code 0 (or 1 on critical missing tools).
- **Non-Interactive Automation & CLI Flags (`scripts/setup.mjs`)**:
  - Implemented `parseCliArgs()` using `node:util.parseArgs` supporting `--doctor`, `--yes` (`-y`), `--dry-run`, `--no-deploy`, `--domain`, `--email`, `--account-id`, `--token`, `--public-subdomain`, `--admin-ui-subdomain`, `--admin-api-subdomain`, `--apex-handling`, `--team-name`, `--bot-fight-mode`, `--security-level`, and `--skip-access`.
  - Added non-interactive flag validation: requires `--domain` and `--email` when `--yes` is specified, exiting cleanly with helpful error messages.
  - Implemented `--dry-run` displaying a comprehensive 10-step execution plan without mutating files or provisioning remote resources.
  - Added `--no-deploy` option to provision and configure resources without triggering build and deploy.
- **Progressive Disclosure Wizard (`scripts/setup.mjs`)**:
  - Replaced 6 granular Edge and WAF prompts with production defaults (Bot Fight on, AI blocked, Medium WAF, HTTP/3, Tiered Cache, IPv6, Brotli, Early Hints) and a single opt-in prompt for advanced customization.
- **In-Memory Configuration Snapshots & Atomic Rollback (`scripts/setup.mjs`)**:
  - Implemented `backupConfigs()` and `rollbackConfigs()` snapshotting `wrangler.toml` files and `.env.production` in memory prior to provisioning.
  - Automatically restores pre-run configuration files and deletes newly created `.env.production` if an unhandled error occurs during provisioning.
- **Post-Deployment Edge Verification & Health Check (`scripts/setup.mjs`)**:
  - Implemented `verifyDeployment()` issuing manual-redirect `HEAD` requests to the Public Site (200/301/302), Admin UI (200/302), and Admin API `/api/me` (200/302/401) with status reporting.
- **Dead Code Cleanup & Exports (`scripts/setup.mjs`)**:
  - Removed obsolete readline functions `promptInput` and `promptYesNo`.
  - Exported all new helper functions for unit testability.
- **Comprehensive Vitest Suite (`tests/setup-script.test.js`)**:
  - Added 19 unit test cases covering argument parsing, toolchain preflight checks, doctor report printing, backup/rollback filesystem operations, and deployment health check responses (total 91 tests passing).

### Setup Experience & Security Hardening (P0 Remediation)
- **Zero Trust Fail-Closed Authentication (`packages/admin-api-worker/src/auth.rs`)**:
  - Enforced strict fail-closed authentication: requests in non-dev and non-test environments immediately fail with `HTTP 401 Unauthorized` if either `CF_ACCESS_AUD` or `CF_ACCESS_TEAM_DOMAIN` is empty or unconfigured.
  - Implemented deterministic `check_access_config_validity()` eliminating runtime `std::env::var` dependencies in WebAssembly Cloudflare Worker isolates.
- **D1 Migration Target & Root Configuration Sanitization (`wrangler.toml`, `package.json`, `scripts/setup.mjs`)**:
  - Purged maintainer's hardcoded D1 UUID (`488417e7-...`) and author domains from root `wrangler.toml`, setting `database_id = ""` with guidance comments.
  - Updated `scripts/setup.mjs` `applyRemoteMigrations()` and `package.json` `db:migrate` / `db:migrate:local` to explicitly pass `-c packages/admin-api-worker/wrangler.toml`.
- **Windows 11 Path Handling & Cross-Platform Utilities (`scripts/setup.mjs`, `scripts/wait.mjs`, `package.json`)**:
  - Switched `scripts/setup.mjs` path math to `fileURLToPath(import.meta.url)`, fixing Windows drive letter path resolution bugs (`/C:/`).
  - Added cross-platform wait utility `scripts/wait.mjs` and replaced POSIX `sleep 3 &&` in `package.json` (`dev:public`).
- **Terminal Ergonomics, Secret Masking & Credential Propagation (`scripts/setup.mjs`)**:
  - Masked Cloudflare API tokens and Google client secrets using `@clack/prompts` `password()`.
  - Injected `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` into all Wrangler subprocess calls (`childEnv`).
  - Propagated non-zero exit codes on build/deploy failures to prevent false-positive completion reports.
- **Cache Purge & Subdomain Wiring (`scripts/setup.mjs`, `packages/admin-api-worker/src/lib.rs`)**:
  - Updated `updateAdminApiZoneVar()` to write `CF_ZONE_ID` to both `admin-api-worker/wrangler.toml` and `public-worker/wrangler.toml`.
  - Updated `updatePublicWrangler()` to support and persist custom `ADMIN_SUBDOMAIN`.
  - Generalized CORS origin checking in `packages/admin-api-worker/src/lib.rs` to support custom API/Admin subdomains with strict dot-boundary validation preventing suffix spoofing.
  - Handled Cloudflare redirect ruleset API errors gracefully with user-facing token scope guidance.

### Tiptap Editor Medium Image Sizing & Responsive Width Attributes
- **Medium Image Resolution & Responsive Attributes (`packages/admin-ui/src/components/RichTextEditor/`)**:
  - Implemented `toMediumImageUrl` in `useRichTextEditor.ts` to automatically route Media Picker image selections to the medium tier (`?size=md` or `&size=md`).
  - Extended `ZygoImage` schema with `width` and `style` attributes in `addAttributes()` ensuring ProseMirror parses, preserves, and serializes these attributes in `getHTML()`.
  - Updated node view to set and update `width="1024"` and `style="max-width: 100%"` on the DOM `<img>` element.
  - Added Storybook story `WithMediumImage` in `RichTextEditor.stories.tsx`.
  - Added unit test suites verifying medium URL resolution, HTML attribute serialization, and editor DOM sync in `RichTextEditor.test.tsx` and `Editor.test.tsx`.

### Fix Tiptap Media Preview URLs & Worker Media MIME Types
- **Tiptap Image Preview Origin Resolution (`packages/admin-ui/src/components/RichTextEditor/hooks/useRichTextEditor.ts`)**:
  - Implemented `ZygoImage` node view extending `@tiptap/extension-image` to resolve relative `/media/...` URLs to the public site origin (`getPublicSiteUrl`) in the editor DOM while keeping `node.attrs` and `renderHTML` relative (`/media/...`) for portable database storage.
  - Resolved image URLs in `CoverImageField`, `IMessagePreview`, and `SlackPreview` using `getPublicSiteUrl`.
  - Updated `getPublicSiteUrl` (`packages/admin-ui/src/utils/api.ts`) to preserve absolute URLs (`http://`, `https://`, `data:`).
- **Public & Admin API Worker Media Content-Type Fallbacks (`packages/public-worker/src/media.rs`, `packages/admin-api-worker/src/media.rs`)**:
  - Added fallback to `guess_mime_type(key)` on `get_media` when R2 metadata is missing or generic `application/octet-stream`, ensuring SVGs always return `Content-Type: image/svg+xml`.
- **Public Site Prose Image Styling (`packages/public-worker/src/style.css`, `public/style.css`)**:
  - Added `.text-image-prose img` responsive rules (`max-width: 100%`, `height: auto`, `margin: 1.5rem 0`, `border-radius: var(--border-radius, 6px)`).

### Native Contact & Newsletter Forms, Rate Limiting & D1 Submissions Inbox
- **Zero-Write Pre-D1 Gating Pipeline (`packages/public-worker/src/handlers/public.rs`, `packages/public-worker/src/lib.rs`)**:
  - Implemented `POST /forms/submit` handling `application/json` and `application/x-www-form-urlencoded` payloads.
  - Enforced a strict 64 KB `Content-Length` cap (returning HTTP 413 Payload Too Large for oversized bodies).
  - Built Cloudflare Cache API rate limiting (`caches.default`) with a 600-second TTL and bounded memory fallback (max 5 submissions per 10 minutes per IP), rejecting abusive traffic with HTTP 429 Too Many Requests before invoking D1.
  - Decoy honeypot bot defense (`website` / `_gotcha`) that silently returns HTTP 200 without executing database writes.
  - Fail-closed Cloudflare Turnstile token verification (`cf-turnstile-response`) with a strict 5-second async race timeout.
- **D1 Schema & Preset Section Templates (`migrations/0013_form_submissions.sql`, `packages/core/src/models/form_submission.rs`, `packages/core/src/db/form_submission.rs`)**:
  - Created `form_submissions` table with indexes on `status`, `created_at`, and `form_name`.
  - Seeded built-in, theme-adaptive `contact-form` (Contact Form) and `newsletter` (Newsletter Signup) preset section templates with honeypot fields and accessible markup.
  - Added `FormSubmission`, `CreateFormSubmission`, `UpdateFormSubmissionStatus`, and `SubmissionStats` models with strict validation boundaries and explicit-column queries (no `SELECT *`).
- **Admin REST API & RBAC Security (`packages/admin-api-worker/src/handlers/submissions.rs`, `packages/admin-api-worker/src/handlers/api.rs`)**:
  - Implemented `GET /api/submissions`, `GET /api/submissions/stats`, `GET /api/submissions/:id`, `PUT /api/submissions/:id`, and `DELETE /api/submissions/:id`.
  - Enforced strict RBAC (`user.role == "admin"`, returning HTTP 403 Forbidden for non-admins).
  - Masked `turnstile_secret_key` with `"••••••••"` in settings endpoints to prevent secret key leakage.
- **Admin UI Submissions Inbox (`packages/admin-ui/src/pages/Submissions/`, `packages/admin-ui/src/App.tsx`, `packages/admin-ui/src/components/Layout/`)**:
  - Built modular Submissions Inbox page with search, status tabs (all, unread, read, archived), pagination, read/unread toggles, delete action, and detail modal.
  - Defended against CSV Formula Injection (DDE) in `csvExport.ts` by prefixing dangerous formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'`.
  - Used safe React JSX text rendering with CSS `whiteSpace: 'pre-wrap'` (zero `dangerouslySetInnerHTML`) and sanitized `mailto:` links with `encodeURIComponent`.
  - Added a dynamic unread count badge on the "Submissions" sidebar navigation link.
- **WebMCP & CLI MCP Parity (`packages/admin-ui/src/lib/webmcp/submissionTools.ts`, `packages/zygo-mcp/index.mjs`)**:
  - Added 4 parity tools across both in-browser WebMCP and CLI MCP (`zygo-mcp`): `list_form_submissions`, `get_form_submission`, `update_form_submission_status`, and `delete_form_submission`.
  - Added Vitest and Storybook integration tests validating full end-to-end functionality.

### Cloudflare Zero Trust Organization Provisioning & Team Domain Detection
- **Automated Zero Trust Org Setup (`scripts/setup.mjs`)**:
  - Added `deriveDefaultTeamSlug` and `ensureZeroTrustOrganization` to inspect `GET /accounts/{account_id}/access/organizations` during `pnpm run setup`, prompt for a Zero Trust team subdomain (`<team>.cloudflareaccess.com`) when none exists, and provision the organization via `POST /accounts/{account_id}/access/organizations`.
  - Updated `updateAdminApiAccessVars` to warn when `CF_ACCESS_TEAM_DOMAIN` changes from a previous non-empty value so administrators know to clear browser cookies for the old team domain.
- **Test Isolation & Unit Coverage (`tests/setup-script.test.js`, `tests/admin-api-worker.test.js`)**:
  - Added unit tests for `deriveDefaultTeamSlug`, `ensureZeroTrustOrganization`, `updateAdminApiAccessVars` mismatch warnings, and `configureCloudflareAccess` team name handling.
  - Updated `tests/admin-api-worker.test.js` `unstable_dev` config to explicitly reset `CF_ACCESS_AUD` and `CF_ACCESS_TEAM_DOMAIN` in test mode so local `wrangler.toml` overrides do not break integration tests.
- **Documentation (`README.md`, `docs/domain-and-dns-setup.md`)**:
  - Documented automated Zero Trust organization detection/provisioning and added `Account > Access: Organizations, Identity Providers, and Groups -> Edit` to the API token requirements table.

### Preset Section Templates & Theme Preview Relocation
- **Preset Section Templates (`migrations/0012_new_preset_section_templates.sql`)**:
  - Seeded 5 new locked built-in section templates: `pricing` (Pricing Table), `stats` (Stats Bar), `logo-cloud` (Logo Cloud), `team` (Team Grid), and `steps` (Process Steps).
  - Authored theme-adaptive MiniJinja templates using design tokens (`--color-surface`, `--color-accent`, `--color-border`, `--color-text`, `--color-text-muted`, `--border-radius`, `--box-shadow`, `color-mix`) with zero `SELECT *` migrations.
- **Theme Preview Page Showcase (`migrations/0012_new_preset_section_templates.sql`, `scripts/seed_theme_preview.mjs`)**:
  - Updated `/theme-preview` entry's `body_json` with realistic seed data showcasing all 15 preset section templates.
  - Updated `search_text` indexing to include all 15 template keywords.
  - Updated `scripts/seed_theme_preview.mjs` to target migration 0012 and seed all 15 preset templates.
- **Navigation & Header Relocation (`packages/admin-ui/src/pages/TemplatesList/components/TemplatesHeader.tsx`, `migrations/0012_new_preset_section_templates.sql`)**:
  - Relocated the "Preview" link from the public site footer navigation into the Admin UI `TemplatesHeader` as an inline link (`Templates <Link href="/theme-preview" target="_blank" rel="noopener noreferrer">Preview</Link>`).
  - Removed `/theme-preview` from `menus` where `name = 'footer'`.
- **Quality Gates & Test Coverage**:
  - Expanded Rust SSR tests in `packages/public-worker/src/views.rs` to assert all 15 section templates render under both `Modern Editorial` and `Bento-Brutalism` themes.
  - Added assertions in `tests/public-worker.test.js` verifying that all 15 templates render under `/theme-preview` and that the footer navigation no longer contains the preview link.
  - Added unit and Storybook assertions in `TemplatesList.test.tsx` and `TemplatesList.stories.tsx`.

### Public SSR Navigation, Section Template Guards & RichText Link Polish
- **Active Navigation State (`packages/public-worker/src/views.rs`, `packages/core/src/models/layout_defaults.rs`, `migrations/0011_template_and_nav_fixes.sql`)**:
  - Injected `current_path` across all public SSR rendering contexts (`render_index_internal`, `render_post_internal`, `render_page_internal`, `render_doc`, `render_search_html`).
  - Updated header and footer navigation loops across all default and D1 layout templates (`index`, `post`, `page`, `doc`, `search`) to emit `aria-current="page"` when `item.url == current_path`.
- **Blog Archive Page Title (`packages/public-worker/src/views.rs`)**:
  - Updated `page_title()` so `/posts` and `/post` render `Blog — {site_title}` instead of `Home — {site_title}` when no custom heading is set.
- **Section Template Guards & Brutalist Button Borders (`migrations/0011_template_and_nav_fixes.sql`)**:
  - Guarded optional `title`, `image`, and `image_position` (defaulting to `right`) in the `text-image` section template to prevent empty `<h2></h2>` tags, broken `image-` class names, and empty `<img src="">` frames when fields are left blank.
  - Added `border: 1px solid var(--color-border, ...)` and `box-shadow` token support to `.hero-btn` and `.cta-button` in the `hero` and `call-to-action` section templates.
- **Internal vs. External Links (`packages/admin-ui/src/components/RichTextEditor/hooks/useRichTextEditor.ts`, `RichTextEditor.test.tsx`)**:
  - Configured TipTap `Link` extension with `HTMLAttributes: { target: null, rel: null }` so relative/internal links stay in the same tab without `nofollow`, while external `http(s)://` links open in a new tab with `rel="noopener noreferrer"`.

### Full-Width Carousel Section Extension
- **Section & Track Dimensions (`migrations/0001_initial_schema.sql`, `migrations/0005_theme_preview_seed.sql`, `migrations/0010_carousel_full_width.sql`)**:
  - Updated `.section-carousel` container to remove left/right padding (`padding: 5rem 0;` desktop, `padding: 3rem 0;` mobile), enabling wall-to-wall section background extension across all viewports.
  - Removed `max-width: 1200px` and centering margins from `.carousel-track`. Configured track with `width: 100%`, `box-sizing: border-box`, and `5rem` horizontal padding (`padding: 0 5rem 1.5rem;` desktop, `padding: 0 1.25rem 1.5rem;` mobile) so slides span the entire screen width with edge-aligned padding.
  - Created D1 migration `0010_carousel_full_width.sql` and updated baseline seed templates (`0001`, `0005`).
- **Integration Testing (`tests/public-worker.test.js`)**:
  - Added assertions in public worker integration tests verifying `.section-carousel` and `.carousel-track` full-width styles.


### Edge Cache Purge Reliability & Clear Cache Button
- Purges now cover both `www` and apex hosts, and log the Cloudflare API response (status and body) to `wrangler tail` instead of failing silently.
- Theme and layout changes purge the entire host so every cached page picks up the new stylesheet.
- Scheduled publishing purges now use absolute URLs built from the canonical origin (they were relative and never reached Cloudflare).
- New admin-only `POST /api/cache/clear`, a "Clear Cache" card on the Settings page, and matching WebMCP (`clear_cache`) and `zygo-mcp` (`zygo_clear_cache`) tools. It rotates `cache_bust_nonce` so `styles_hash` changes (covering style-only code deploys) and purges all cached content.

### Header Improvements: Optional Site Tagline & Dark Mode Logo
- **Optional Header Site Tagline (`packages/core`, `packages/public-worker`, `packages/admin-ui`)**:
  - Removed hardcoded default taglines from built-in theme presets (`modern_editorial`, `bento_brutalism`) in `zygo-core` and Admin UI ThemeEditor constants, making tagline default to nothing (`""`).
  - Removed fallback `.unwrap_or("An Editorial Review & Journal")` from `inject_theme_context` in `packages/public-worker/src/views.rs`, ensuring `<div class="site-tagline">` is completely omitted from public SSR HTML when empty or unconfigured.
  - Updated ThemeEditor's tagline input placeholder to `"Optional site tagline"`.
- **Dark Mode Site Logo (`packages/core`, `packages/public-worker`, `packages/admin-ui`, `migrations/0009_dark_mode_site_logo.sql`)**:
  - Added `site_logo_dark` setting key with full support across settings form values and API schemas.
  - Implemented responsive `<picture class="site-logo-picture"><source srcset="{{ site_logo_dark|safe }}" media="(prefers-color-scheme: dark)"><img src="{{ site_logo|safe }}" alt="{{ site_title }}" class="site-logo"></picture>` in public SSR templates (`layout_defaults.rs` and `views.rs`), seamlessly falling back to `site_logo` when dark mode is inactive or unset.
  - Added `.site-logo-picture` CSS styling in `public/style.css` and `packages/public-worker/src/style.css`.
  - Created D1 migration `0009_dark_mode_site_logo.sql` upgrading existing stored layout templates in D1.
  - Added Site Logo (Dark Mode) upload control in `BrandingSettingsCard.tsx` with dedicated Media Picker flow, clear button, and high-contrast dark preview container (`var(--gray-12)`).
  - Updated ThemeEditor `PreviewHeader` and `ThemePreview` to render the responsive `<picture>` dark logo element in live preview.
- **Dual WebMCP & `zygo-mcp` Parity**:
  - Maintained full parity across in-browser WebMCP (`packages/admin-ui/src/lib/webmcp/themeAndMediaTools.ts`) and backend CLI MCP bridge (`packages/zygo-mcp/index.mjs`) for `site_logo_dark` and empty tagline defaults.
- **Quality Gates Verification**:
  - Passed 123 Rust unit tests (`cargo test`), 648 Vitest tests across 75 test files (`pnpm run test:all`), TypeScript check (`tsc --noEmit`), production build (`pnpm run build`), and Storybook build (`build-storybook`).

### Theming, Site Branding & Edge Cache-Busting Enhancements
- **Branding Image Previews & Fallbacks (`packages/admin-ui`)**: Fixed phantom checkbox artifact in "Site Branding & Social" settings caused by broken image fallback styling. Implemented `resolveMediaUrl` using `getPublicSiteUrl` to correctly resolve relative `/media/` paths to the public site and render clean placeholder messages (`Unable to load image preview`) on error.
- **Preset Header Logo & Footer Copyright Rendering (`migrations/0008_sync_branding_in_layout_templates.sql`, `packages/public-worker`, `packages/admin-ui`)**: Created D1 migration and updated baseline seed templates (`0004`, `0005`) to conditionally render `site_logo` in headers (falling back to `site_title`) and copyright footer text across all layouts (`post`, `page`, `doc`) for `Modern Editorial` and `Bento-Brutalism` presets. Updated ThemeEditor preview headers (`centered`, `split`, `stacked`) and added dynamic copyright year interpolation to ThemePreview footer.
- **Edge Cache-Busting & Cloudflare Purge Synchronization (`packages/core`, `packages/admin-api-worker`, `packages/public-worker`)**: Added `compute_theme_styles_hash` in `zygo-core` incorporating theme tokens into the layout template `styles_hash`. Automated `styles_hash` recomputation and cache purging on `POST /api/settings` for theme updates. Resolved `CF_API_TOKEN` from worker secrets and filtered purge payloads to valid absolute URLs (`http://`, `https://`) to eliminate Cloudflare API 1012 errors.


### Cloudflare AI Crawl Control (Setup, Edge API, Admin UI & MCP)
- **Interactive Setup CLI (`scripts/setup.mjs`)**: Added AI crawl protection configuration prompt to interactive setup wizard (`block_all`, `allow_search_only`, `custom`, `disabled`) with automated `CF_ZONE_ID` synchronization to `packages/admin-api-worker/wrangler.toml` and direct Cloudflare Bot Management API configuration via `applyAiCrawlSettings`.
- **Authenticated Cloudflare Edge Proxy (`packages/admin-api-worker`)**: Added authenticated `GET` and `PUT` `/api/cloudflare/ai-crawl` endpoints in `packages/admin-api-worker/src/handlers/cloudflare.rs` with `auth_required!`, supporting `ai_bots_protection`, `ai_search`, `ai_training`, and `ai_user` settings via Cloudflare's Bot Management API with graceful fallback when zone credentials are not configured.
- **Admin UI Settings Module (`packages/admin-ui`)**: Created `AiCrawlSettingsCard` under `packages/admin-ui/src/pages/Settings/components/` with master toggle, quick policy presets ("Block All", "Allow AI Search", "Allow All"), granular policy dropdowns, and unconfigured credential alerts. Integrated live values and form mutation directly into the overall Settings page save workflow.
- **Dual WebMCP & `zygo-mcp` Parity**: Added `get_ai_crawl_settings` and `update_ai_crawl_settings` across browser WebMCP (`packages/admin-ui/src/lib/webmcp/themeAndMediaTools.ts`) and backend CLI MCP bridge (`packages/zygo-mcp/index.mjs`).
- **Comprehensive Quality Gates & Testing**: Added unit tests in `tests/setup-script.test.js`, worker endpoint tests in `tests/admin-api-worker.test.js`, React component and page tests in `AiCrawlSettingsCard.test.tsx` and `Settings.test.tsx`, MCP tool coverage in `tests/zygo-mcp.test.js`, and Storybook stories (`AiCrawlSettingsCard.stories.tsx` and `WithAiCrawlConfigured`).


### Custom 301/302 Redirects & Marketing URLs Manager (with QR Code Generator)
- **D1 Schema & Edge Routing (`migrations/0007_redirects.sql` & `packages/public-worker`)**: Created `redirects` table (`id`, `source_path`, `target_url`, `status_code`, `notes`, `hit_count`, timestamps) with unique index on `source_path`. Integrated edge redirect resolution in `packages/public-worker/src/handlers/public.rs` before 404 fallbacks, supporting internal relative path resolution against canonical origin, asynchronous hit counting, and edge caching for 301 responses.
- **Shared Rust Models & Database Layer (`zygo-core`)**: Defined `Redirect`, `CreateRedirectReq`, and `UpdateRedirectReq` structs in `packages/core/src/models/redirect.rs` with `#[serde(default)]` and `#[serde(skip_unknown_fields)]`. Implemented `get_all`, `find_by_source_path`, `find_by_id`, `create`, `update`, `delete`, and `increment_hit_count` in `packages/core/src/db/redirect.rs` strictly using explicit column names and safe SQL `NULL` bindings.
- **Admin REST API & Cache Invalidation (`packages/admin-api-worker`)**: Added authenticated CRUD endpoints (`GET /api/redirects`, `POST /api/redirects`, `PUT /api/redirects/:id`, `DELETE /api/redirects/:id`) with `auth_required!`, validation against loop redirects and reserved system prefixes, and automated edge cache purging (`cache::purge_urls`) on changes.
- **Admin UI Module & QR Code Dialog (`packages/admin-ui`)**: Created modular `Redirects` page (`types.ts`, `useRedirects.ts`, `RedirectModal.tsx`, `Redirects.tsx`, `index.ts`) under `packages/admin-ui/src/pages/Redirects/` with search filtering, status badges, one-click path copying, and integrated `QRCodeDialog` triggers on every row. Added **Redirects** to the sidebar navigation under `Content` in `Layout.tsx` and configured route in `App.tsx`.
- **Dual WebMCP & `zygo-mcp` Parity**: Added `list_redirects`, `create_redirect`, `update_redirect`, and `delete_redirect` tools across in-browser WebMCP (`packages/admin-ui/src/lib/webmcp/redirectTools.ts`) and the standalone CLI MCP server (`packages/zygo-mcp/index.mjs`).
- **Comprehensive Quality Gates & Testing**: Added unit tests in `models::redirect`, MSW integration tests in `Redirects.test.tsx` (7 tests covering rendering, empty states, search filtering, QR code triggers, modal workflows, loop validation, and deletion), and Storybook stories in `Redirects.stories.tsx`. Passed 118 Rust unit tests, 627 Vitest tests across 74 test files, TypeScript check, and production build verification.


### Zero-Trust Auth Hardening (`workers_dev = false` & RS256 JWT Signature Verification)
- **`workers_dev = false` Enforcement**: Enforced `workers_dev = false` across `packages/admin-api-worker/wrangler.toml`, `packages/admin-ui/wrangler.toml`, and `packages/public-worker/wrangler.toml` to prevent public `.workers.dev` routing bypasses.
- **Scaffolding & Provisioning Automation (`scripts/setup.mjs` & `create-zygo-app`)**: Updated setup script to ensure `workers_dev = false` is maintained across all worker configs and automatically populate `CF_ACCESS_AUD` and `CF_ACCESS_TEAM_DOMAIN` in `packages/admin-api-worker/wrangler.toml` during Cloudflare Access app and policy creation. Preserved `workers_dev = false` during `create-zygo-app` project bootstrapping.
- **In-Memory JWKS Fetching & Caching (`packages/admin-api-worker/src/auth.rs`)**: Implemented dynamic fetching of Cloudflare Access public signing keys from `/cdn-cgi/access/certs` with a 1-hour in-memory cache and a 10-second DoS refetch throttling window.
- **Cryptographic RS256 JWT Verification**: Integrated `rsa` and `sha2` crates in Rust Wasm to parse JWK RSA keys and verify RSA PKCS#1 v1.5 SHA-256 signatures on incoming `Cf-Access-Jwt-Assertion` tokens alongside strict issuer (`iss`), audience (`aud`), expiration (`exp`), and not-before (`nbf`) claim validation.
- **SSRF Mitigation & Test Environment Decoupling**: Enforced strict domain checks on token issuers (`iss`), requiring trusted Cloudflare Access hostnames matching `https://<team>.cloudflareaccess.com`. Decoupled test environments (`ENVIRONMENT=test`) and local development (`ENVIRONMENT=dev`) for fast, offline unit and integration test execution.
- **Full Test Coverage**: Added comprehensive Rust unit tests covering valid/tampered signatures, unsupported algorithms, missing key ID, untrusted issuer, expired tokens, and audience mismatch, and updated CLI/integration tests (`tests/setup-script.test.js`, `tests/create-zygo-app.test.js`, `tests/admin-api-worker.test.js`).

### Client-Side Multi-Tier Image Optimization & Responsive `<img>` Pipeline
- **Browser-Side 3-Tier WebP Pipeline (`imageOptimization.ts`)**: Built client-side image processing utility generating `thumb` (400px, 80%), `md` (1024px, 82%), and `lg` (2048px, 85%) WebP blobs using `createImageBitmap` and `<canvas>`, with automatic bypass for non-raster assets (SVG, animated GIF, video) and dimension capping without upscaling.
- **Atomic Multi-Part Storage & Rollback (`admin-api-worker`)**: Enhanced `upload_media` in `packages/admin-api-worker/src/media.rs` to accept `multipart/form-data` payloads, uploading multi-tier variants under deterministic R2 keys (`*__thumb.webp`, `*__md.webp`) while maintaining a single D1 row, with cascading deletion on `delete_media` and automatic atomic rollback of all R2 objects on D1 insert failure.
- **Worker `?size=` Resolution & Resilient Fallback (`admin-api-worker` & `public-worker`)**: Updated media streaming handlers to resolve `?size=thumb|md` with automatic edge fallback to base assets when variants are missing (e.g. legacy assets or SVGs), serving with immutable 1-year cache headers. Updated `sync_r2_to_d1` across both workers with `is_media_variant_key` filter.
- **MiniJinja `media_srcset` Filter (`zygo-core`)**: Registered a shared MiniJinja filter in `packages/core/src/template_engine.rs` generating responsive `srcset` markup (`{url}?size=thumb 400w, {url}?size=md 1024w, {url} 2048w`) for local WebP images.
- **Built-in Template Responsive Image Markup & D1 Migration (`0006_responsive_media_templates.sql`)**: Updated built-in section templates (`hero` with `fetchpriority="high"`, `text-image`, `gallery`, `image-carousel` with `loading="lazy" decoding="async"`, and `feature-grid`, `testimonial` with `?size=thumb`), layout defaults (`DEFAULT_POST_HTML`, `DEFAULT_PAGE_HTML`), and seeded layout migrations with responsive image attributes.
- **Admin UI Thumbnails (`MediaCard` & `MediaPickerModal`)**: Updated `MediaThumbnail` component to support `size="thumb"` in `MediaCard` and `MediaPickerCard`, keeping canonical URLs clean for copying and editor insertion.
- **Comprehensive Test Coverage**: Added Vitest unit tests in `imageOptimization.test.ts`, updated `MediaThumbnail.test.tsx`, `Media.test.tsx`, `MediaPickerModal.test.tsx`, and Rust unit tests in `models::media` and `template_engine`.

### Site Branding, Favicon, Default OG Image & Footer Settings
- **Public SSR Template & Layout Engine Injection (`public-worker` & `zygo-core`)**: Updated `inject_theme_context` in `packages/public-worker/src/views.rs` to expose `site_logo`, `site_favicon`, `default_og_image`, `footer_text`, and dynamically compute `og_image` (with origin resolution and cover image precedence). Synchronized all built-in layout templates (`DEFAULT_INDEX`, `DEFAULT_POST`, `DEFAULT_PAGE`, `DEFAULT_SEARCH`, `DEFAULT_DOC`) and core layout defaults (`DEFAULT_POST_HTML`, `DEFAULT_PAGE_HTML`, `DEFAULT_DOC_HTML` in `packages/core/src/models/layout_defaults.rs`).
- **Synchronized Public Stylesheets**: Added `.site-logo` (with responsive max-height and object-fit) and `.footer-text` (with centered layout adaptation) across both `packages/public-worker/src/style.css` and `public/style.css`.
- **Admin UI Branding Settings Card (`BrandingSettingsCard.tsx`)**: Created `BrandingSettingsCard` under `packages/admin-ui/src/pages/Settings/components/` with integrated `MediaPickerModal` browsing, URL input bindings, live thumbnail previews, and instant clear actions for site logo, favicon, and default social share image, alongside custom footer copyright text.
- **Form State & API Integration**: Extended `SettingsFormValues` and `SettingsApiResponse` in `types.ts` and `useSettingsForm.ts` to seamlessly populate, edit, dirty-track, and persist branding settings to the D1 `settings` table via batch `POST /api/settings`.
- **Dual WebMCP & `zygo-mcp` Tool Parity**: Added `get_settings` and `update_settings` tools to browser WebMCP (`themeAndMediaTools.ts`) and backend CLI MCP bridge (`packages/zygo-mcp/index.mjs`) ensuring human-agent parity for configuring branding, canonical origin, and CMS options.
- **Testing & Storybook Coverage**: Added Rust unit tests (`test_site_branding_and_og_rendering`), Admin UI Vitest tests (`Settings.test.tsx`), WebMCP tests (`WebMCPThemeMedia.test.tsx`), MCP stdio CLI tests (`tests/zygo-mcp.test.js`), and Storybook stories (`WithBrandingConfigured` in `Settings.stories.tsx`).

### Editor Module Follow-Ups & WebMCP Parity
- **Section Expansion Coordination & WebMCP `onExpandSection` Wiring**: Created `EditorUIStateContext` (`EditorUIStateProvider`, `useEditorUIState`) to coordinate section expansion state (`expandedByIndex`, `setSectionExpanded`, `toggleSectionExpanded`) and title editing state across editor subcomponents. Connected `useEditorWebMCP` to pass `onExpandSection`, ensuring newly inserted sections via `editor_add_section` automatically expand in `SectionList`.
- **Title Editing State Coordination**: Connected `TitleEditor` to `EditorUIStateContext` so programmatic title updates via WebMCP (`editor_set_metadata`) immediately exit inline editing mode and switch the UI to the prominent Heading view.
- **Performance Optimization (Eliminated Keystroke Re-renders)**: Enhanced `UseTipTapWebMCPOptions` with `getFormValues?: () => Record<string, any>` in `entryTools.ts` and refactored `useEditorWebMCP.ts` to drop whole-form `useWatch({ control })`. Handlers now resolve live values on demand at tool execution time, eliminating whole-form re-renders on every keystroke.
- **WebMCP Parity Integration Test Suite (`useEditorWebMCP.test.tsx`)**: Created comprehensive Vitest integration tests verifying that `useEditorWebMCP` properly registers tools, retrieves fresh RHF form values dynamically, mutates metadata and content, coordinates title edit mode, and executes section additions/updates/removals/reorders.
- **Subcomponent Storybook Coverage**: Authored dedicated Storybook stories for key editor subcomponents under `packages/admin-ui/src/pages/Editor/components/`: `TitleEditor.stories.tsx` (NewEntry, ExistingEntry, LongTitle), `EditorHeader.stories.tsx` (NewPostDraft, SavedPage, UnsavedDoc), and `LivePreviewPane.stories.tsx` (DefaultEmpty, RenderedPost, RenderedPageWithSections).

### Bulk Content Operations: Posts & Pages Lists
- **Unified Batch REST API (`/api/entries/bulk`)**: Implemented a consolidated `POST /api/entries/bulk` endpoint in `packages/admin-api-worker` supporting `publish`, `unpublish`, `trash`, `add_tags`, and `remove_tags` actions. Enforces RBAC permissions (authors can only modify their own entries), protects system pages (e.g. Home page and Docs Home page cannot be deleted), prevents orphan child pages, and invalidates affected canonical URLs, categories, tags, and edge caches in a single network round-trip.
- **Shared Core Database Models & Queries (`zygo-core`)**: Defined `BulkActionType`, `BulkEntriesRequest`, and `BulkEntriesResponse` structs with `#[serde(default)]` resilience. Added `bulk_update_status`, `bulk_delete_entries`, and `bulk_modify_tags` functions in `packages/core/src/db/entry.rs` with explicit column naming (`LIST_COLUMNS`) and cycle/orphan safety.
- **Admin UI Selection & Floating Actions Toolbar (`BulkActionBar`)**: Created the accessible `BulkActionBar` component with row-level checkboxes, select-all table header checkboxes with indeterminate state support, and dedicated confirmation dialogs (`BulkTrashDialog` and `BulkTagDialog`). Integrated across both `PostsList` and `PagesList`.
- **WebMCP Parity (`bulk_entries_operation`)**: Registered the `bulk_entries_operation` tool in `packages/admin-ui/src/lib/webmcp/entryTools.ts` enabling AI agents to query and execute batch publish, unpublish, trash, and tagging actions with `dry_run` simulation support.
- **Test & Storybook Coverage**: Added Vitest test suites for `BulkActionBar.test.tsx`, `PostsList.test.tsx`, `PagesList.test.tsx`, and `WebMCPEntries.test.tsx`, alongside Storybook stories in `BulkActionBar.stories.tsx`.

### WebMCP Editor Parity: Template, Theme & Navigation Editors
- **Template Editor WebMCP Parity (`templateTools.ts`)**: Closed the programmatic editing loop for section templates with `template_set_metadata` (slug `id`, `name`, `description`, `is_locked`), `template_save` (initiating syntax validation, Prettier formatting, and backend persistence with optional `force` bypass), and `template_discard_draft` (clearing `localStorage` draft buffer and restoring saved values), wired through `useTemplateAgentBridge` and `useTemplateEditorState`.
- **Theme Editor WebMCP Parity (`themeAndMediaTools.ts`)**: Added `theme_save_active` (persisting active in-memory tokens to settings and clearing the dirty navigation blocker), `theme_save_as_custom` (persisting current tokens under a user-defined custom theme name), and `theme_select_preset` (switching between theme presets or applying typography pairings by name) wired into `ThemeEditor.tsx` and `useThemeEditorState.ts`.
- **Site Navigation Editor WebMCP Parity (`navigationTools.ts`)**: Created the `useNavigationEditorWebMCP` hook mounted in `Navigation.tsx` exposing contextual tools `navigation_get_active_state`, `navigation_set_tab`, `navigation_add_item`, `navigation_delete_item`, `navigation_set_items`, and `navigation_save`. Updated the global `update_menu_items` tool to dispatch `zygo:menus-updated` CustomEvents to keep mounted navigation views and React Query caches in sync.
- **Automated Test Coverage**: Added comprehensive Vitest integration tests in `WebMCPTemplates.test.tsx` and `WebMCPThemeMedia.test.tsx` validating tool registration, argument schemas, state mutations, and unmount cleanup across all new WebMCP tools.

### Admin UI Form & Control Accessibility Remediation
- **Programmatic Label Association (`htmlFor` + `id`)**: Audited and wired all 54 `<Text as="label">` elements across `packages/admin-ui` to their corresponding Radix Themes controls (`TextField.Root`, `TextArea`, `Select.Trigger`, and `Switch`) in `LinksTab` (`CanonicalUrlCard`, `CreateLinkDialog`), `SectionFieldRenderer` (`useId()`-based dynamic bindings), `VisualFieldBuilder` (`FieldCard`, `SubfieldCard`), `ThemeEditor` (`ColorTokensPanel`, `TypographyPanel`, `LayoutDimensionsPanel`, `HeaderStylingPanel`, `SaveAsDialog`), `Settings` (`GeneralSettingsCard`, `AnalyticsSettingsCard`, `DocsSettingsCard`), `Navigation` (`AddMenuItemForm`, `PageSelectCombobox`), `TemplateMetadataCard`, and `Users` (`InviteUserDialog`, `EditUserDialog`).
- **Zero Orphan `<label>` Elements on Non-Labelable Controls**: Replaced orphan `<Text as="label">` headers above non-input groups (button toggles, media pickers, rich text editors, and card grids) with `<Text as="div" id="...">` paired with `role="group"` or `role="radiogroup"`, `aria-labelledby`, `aria-pressed`, and `aria-checked` across `HeaderStylingPanel`, `StatusField`, `CoverImageField`, `PostBodyField`, `SectionList`, and `SectionFieldRenderer`.
- **Error Alerts & Helper Descriptions (`aria-invalid` & `aria-describedby`)**: Connected validation alerts (`role="alert"`) and helper instructions to form controls via `aria-invalid` and `aria-describedby` in `SectionFieldRenderer`, `HierarchyFields`, `AddMenuItemForm`, `TypographyPanel`, `GeneralSettingsCard`, `AnalyticsSettingsCard`, `DocsSettingsCard`, `InviteUserDialog`, and `EditUserDialog`.
- **Accessible Names for Standalone Controls (`aria-label`)**: Added explicit `id` and `aria-label` attributes to all search bars (`DocsSearchBar`, `MediaSearchBar`, `PagesSearchBar`, `PostsSearchBar`, `TemplatesSearchBar`, `UsersTable`, `MediaPickerToolbar`), `AddSectionSelect`, and collapsed sidebar navigation controls (`QuickCreateMenu`, `NavItem`).

### `create-zygo-app` CLI Scaffolder
- **Standalone Project Bootstrapping (`packages/create-zygo-app`)**: Interactive `@clack/prompts` CLI (`npx create-zygo-app <project-dir>`) with non-interactive (`--yes`) and offline/local template (`--template-dir`) modes, fetching via shallow `git clone` with automatic GitHub tarball fallback.
- **Monorepo Sanitization (`sanitizeProject`)**: Automatically strips internal directories and scripts (`ROADMAP.md`, `CHANGELOG.md`, `docs/specs/`, `docs/audits/`, `docs/official/`, `docs/github-ruleset-setup.md`, `scripts/seed_official_docs.mjs`, `.github/`, `packages/create-zygo-app/`, `tests/create-zygo-app.test.js`, `HANDOFF_*.md`, and root scratch scripts) and updates `package.json`.
- **Clean `wrangler.toml` & Local Dev Defaults**: Strips hardcoded `zygodactylstudios.com` routes and replaces internal `database_id`s with `00000000-0000-0000-0000-000000000000` while remaining 100% compatible with `scripts/setup.mjs` for production provisioning; generates `.dev.vars` (`ENVIRONMENT=dev`) and `.env.development` out of the box.
- **Automated Local Initialization**: Runs `pnpm install`, compiles `template-wasm` and worker/UI bundles (`pnpm run build`), applies local D1 migrations (`pnpm run db:migrate:local`), and initializes a fresh Git repository (`git init`), with granular `--skip-*` flags.

### Editor Functional & Data Integrity
- **Form & Section Template Validation (`validateEntryForm.ts`)**: Native `react-hook-form` resolver enforcing slug format, reserved system slugs, duplicate slug detection, `canonicalUrl` HTTP/HTTPS validation, `schemaJson` object validation, `parentId` positive integer & non-self-reference validation, and `SectionTemplateField.required` enforcement across `text`, `richtext`, `boolean`, and `list` fields. Blocks Save/Publish while allowing preview saves, and auto-switches tabs / auto-expands sections when cross-tab or collapsed-section errors occur.
- **Entry Query Loading & Error States (`useEditorData.ts` & `EditorStatusView.tsx`)**: Added accessible loading (`role="status"`) and error (`role="alert"` with Retry and Back buttons) states when fetching existing entries.
- **Persistent Section Expansion State (`SectionList.tsx`)**: Replaced volatile RHF `field.id` expansion keying with index-keyed persistence (`expandedByIndex`) that shifts cleanly on move/remove and survives `reset(getValues(), { keepValues: true })` across saves.
- **Zero-Flash First Save Navigation (`useSaveEntry.ts` & `Editor.tsx`)**: Seeds `['editorEntry', id]` in React Query cache and preserves the `EditorForm` session key on `/editor/new` -> `/editor/:id` transitions so the form stays mounted without flashing empty values or losing the `"Saved to Edge"` badge.
- **Accessible Labels & Error Announcements**: Wired `htmlFor`/`id`, `aria-invalid`, `aria-describedby`, and `role="alert"` across `SlugField`, `MetadataTab`, `HierarchyFields`, and `SectionFieldRenderer`.

### Admin UI Full Page Modularization & State Modernization
- **100% Page Module Coverage**: Completely decomposed all remaining flat page files into colocated, modular packages under `packages/admin-ui/src/pages/` (`Analytics`, `Dashboard`, `DocsList`, `DocsTemplateEditor`, `Editor`, `Media`, `Navigation`, `NotFound`, `PagesList`, `PostsList`, `PostsTemplateEditor`, `Settings`, `TemplateEditor`, `TemplatesList`, `Theme`, `Users`).
- **File Length & Decomposition Hygiene**: Enforced `<200` line soft limit (`<300` hard limit) across every component file by extracting local subcomponents (`components/`) and isolating state/effects into custom hooks (`hooks/`).
- **URL-Driven State Modernization**: Migrated search and filter states across list views (`DocsList`, `TemplatesList`, `PagesList`, `PostsList`) from local `useState` to React Router `useSearchParams` (`?q=...`), providing bookmarkable URLs, browser back/forward history support, and reload resilience.
- **Form Modernization**: Applied `react-hook-form` patterns with `FormProvider` and context hooks across multi-field views.
- **Colocated Testing & Storybook (1+2+4 Protocol)**: Colocated Vitest unit/integration tests (`<Page>.test.tsx`) and Storybook stories (`<Page>.stories.tsx`) with memory data router configurations for every page module, exporting public APIs cleanly via `index.ts` barrel files to guarantee zero import regressions.

### Admin Editor `react-hook-form` Refactor & Modularization
- **Form State**: Replaced ~15 `useState`s, manual `resetForm`, and hand-built dirty snapshots in the 1,100-line `pages/Editor.tsx` with a single `react-hook-form` instance (`EntryFormValues`); `isDirty` now comes from the form.
- **Module Layout**: `pages/Editor/` with `EditorForm` -> `EditorLayout` -> `EditorHeader`, `EditorTabs` (`ContentTab`, `MetadataTab`, `SocialPreviews`), `LivePreviewPane`, plus hooks `useEditorData`, `useEntryType`, `useSaveEntry`, `useWasmPreview`, `useEditorWebMCP` and utils `slugify`, `buildEntryPayload`, `toFormValues`, `ENTRY_TYPE_CONFIG`.
- **Fixes**: Stable `useFieldArray` ids for page sections (no index keys), save baseline reset from live values, removed duplicate tab handlers and a dead preview-save branch, and cleanup of the "Saved" flash timer.

### WebMCP Browser Bridges & Page Section Tools
- **Global Browser Bridges (`window.webmcp` & `navigator.modelContext`)**: Synchronized `WebMCPRegistry` with W3C/Chrome `navigator.modelContext` (`registerTool`, `unregisterTool`, `provideContext`, `executeTool`) and exposed `window.webmcp` for direct in-browser RPC tool execution.
- **Page Editor Section & Metadata Parity**: Added `editor_get_section_templates`, `editor_add_section`, `editor_update_section`, `editor_remove_section`, `editor_move_section`, `editor_set_sections`, and full metadata coverage (`cover_image`, `canonical_url`, `schema_json`, `parent_id`, `sort_order`) in `entryTools.ts` and `Editor.tsx`.
- **Interactive Tool Runner & Batch RPC Console**: Added inline per-tool execution and a JSON batch `RPC Console` tab in `WebMCPAssistantDrawer.tsx`.

### Two-Worker Architecture
- **Separated Responsibilities**: Split Zygo CMS into two independent Cloudflare Workers (`public-worker` and `admin-api-worker`) and a shared `core` package.
- **Public Worker (Reader)**: Ultra-lean, minimal dependencies, read-only D1 queries, and aggressive edge caching.
- **Admin Worker (Writer)**: Handles authentication, media uploads, and heavy authoring libraries.

### Scheduled Publishing
- **Scheduled Cron Trigger**: Integrated a background cron event (`#[event(scheduled)]`) that automatically transitions posts to "published" status when their `published_at` time arrives, and purges the edge cache.

### Custom Content Types & Schema Builder
- **Schema Builder**: Interface at `/admin/content-types` to define custom entities (e.g., `Product`, `Event`) and construct dynamic JSON schemas with field types (text, number, boolean, date).
- **Editor Integration**: Dynamically renders custom form inputs in the editor sidebar based on the selected content type.
- **JSON Storage**: Safely persists structured data into the `custom_fields_json` D1 column.

### Analytics Dashboard
- **Admin Analytics View**: Integrated a lightweight, built-in privacy-first traffic insights dashboard in the admin UI without requiring a cookie banner.

### Full-Text Site Search
- **Server-Side Search**: Implemented a native server-side search route at `/search` using SQLite FTS5 queries across all published content.

### Testing Architecture
- **Two-Tier Test Suite**:
  - **Level 1 (DOM & Real Templates)**: Vitest + HappyDOM + `@testing-library/dom` loading `templates/editor.html` directly from disk with offline CDN stubs (`tests/mocks/esm.js`).
  - **Level 2 (Worker Integration)**: End-to-end integration tests (`tests/worker.test.js`) booting the compiled Rust Wasm worker via Wrangler `unstable_dev`.
  - **Unit Tests**: `cargo test --lib` covering models, excerpt generation, validation, and metadata logic.
- **CI/CD Pipeline**: GitHub Actions workflow (`.github/workflows/deploy.yml`) with automated caching, linting, tests, remote D1 migrations, and release deployment.

### Navigation & Menu Builder
- **Dynamic UI**: Implemented an intuitive, vanilla JS Navigation Builder at `/admin/navigation` allowing admins to visually build out infinitely-nesting JSON tree structures for header and footer menus.
- **Safe Recursive Templating**: Enforced strict 4-level deep recursion guards in pure Rust `render_menu_html` to prevent template parsing panics, stack overflows, and maliciously deep layouts.
- **Smart Cloudflare Cache Purging**: When a menu layout is saved, the backend automatically issues an API call to Cloudflare (`cache::purge_urls`), correctly chunking arrays up to 30 URLs per batch, ensuring navigation changes deploy globally instantly without 400 Bad Request API limits.
- **Robust SQL Updates**: Integrated SQLite `UPSERT` commands to elegantly handle updating menus whether they exist in D1 or not without silent failures.

### User Roles & Permissions (RBAC)
- **JIT Provisioning & Multi-Tenant Support**: First user authenticated via Cloudflare Access is granted `admin`, subsequent users become `author`. Local `users` table created (`0007_create_users_table.sql`) mapping external IDs to internal roles.
- **Granular Backend Guards**: Enforced strict ownership over drafts and content via SQLite queries (`WHERE author_id = ?1`), ensuring authors can only edit and manage their own work, while admins have global access.
- **Unified Auth Middleware**: Upgraded `auth_required!` macro to inject the fully-hydrated local `User` struct into the Request context on every protected route.

### Revisions, Version History & Preview System
- **Decoupled Draft Workflow**: Enables saving draft snapshots without prematurely publishing to public pages or purging edge cache.
- **D1 Revision Tracking**: Created `entry_revisions` table (`0005_create_revisions_table.sql`) snapshotting `title, description, cover_image, body_html, body_json, category, tags, preview_token, created_at` on every create or update.
- **Tokenized Preview Route**: Dedicated `GET /preview/:token` rendering revision snapshots with edge caching strictly bypassed (`Cache-Control: no-store`) and an interactive "Preview Mode" banner linking back to the editor.
- **Version History Drawer & One-Click Rollback**: Modal in `templates/editor.html` and `public/editor.js` fetching revision history via `GET /api/entries/:id/revisions`, allowing instant preview and restoring past content directly into TipTap and form inputs.
- **Cascading Deletion**: Automatic cleanup of all associated revisions when an entry is deleted.

### Editor Child Page Guard & Management
- **Backend Hierarchy Guards**: Enforced backend SQLite deletion guard preventing deletion of parent pages with active children (`entries WHERE parent_id = ?1`), and type-conversion guard blocking conversion of parent pages into posts when subpages exist.
- **Child Page Querying**: Added `db::find_all_children` in `src/db/entry.rs` to fetch all subpages (draft and published) for parent entries.
- **In-Editor Subpage Navigation**: Added "Subpages in this section" card in `templates/editor.html` showing direct edit links, paths, status badges, and "+ Add Subpage" button prepopulating `?parent_id=...`.
- **Guarded Deletion Button**: Delete button is conditionally disabled with tooltip warning (`⚠️ Deletion blocked: page has N subpage(s)`) when child pages exist, and confirms deletion for childless entries.
- **Frontend Type Guard**: Client-side validation in `public/editor.js` alerting and immediately reverting attempts to change page type to post when subpages exist.

### D1 Media Index, Gallery Modal & Sync
- **D1 Media Indexing**: Created `media` table tracking `id, key, filename, mime_type, size_bytes, created_at` with indexes on `filename` and `created_at`.
- **Atomic Upload Rollback**: Image uploads store in R2 and immediately index into D1; if D1 indexing fails, R2 storage automatically rolls back to prevent drift.
- **R2-to-D1 Reconciliation Engine**: Cursor-paginated bucket scanner (`media::sync_r2_to_d1`) diffing R2 objects against D1 keys and backfilling missing entries with inferred filenames and mime types.
- **Runtime & Cost Safety Guards**: Hard 25-second wall-clock timeout ceiling, max 10-page / 10,000-item batch cap, and cursor loop detection to prevent execution overages or runaway loops.
- **Automated Weekly Background Cron**: Configured `[triggers] crons = ["0 0 * * 0"]` in `wrangler.toml` hooked to native `#[event(scheduled)]` in `src/lib.rs` for automated zero-overhead maintenance.
- **Admin On-Demand Sync & Upgraded Modal**: Admin route `POST /api/media/sync`, "Sync Bucket" button, real-time debounced filename search, 6-way sorting, and paginated gallery controls in the editor.

### Post List Pagination
- **Server-Side Pagination**: Added `?page=N` query parameter handling across homepage (`/`), tag archives (`/tag/:tag`), and category archives (`/category/:category`).
- **D1 Limit/Offset Queries**: Implemented `LIMIT ? OFFSET ?` with `LIST_COLUMNS` in `src/db/entry.rs`, backed by count queries to accurately determine total page count.
- **Canonical & SEO Hygiene**: Strictly preserves canonical rules (homepage trailing slash `{origin}/?page=N`, clean page 1 root without query string, page title indicators `(Page N)`).
- **Configurable Page Size**: Defaults to 10 posts per page, overridable via `POSTS_PER_PAGE` environment variable.

### Template Reusability & Sub-Templates
- **Extracted Layout Partials**: Modularized `templates/includes/header.html`, `footer.html`, and `navigation.html` from `base.html`.
- **Reusable Post List & Pagination**: Extracted `templates/includes/post_list.html` and `templates/includes/pagination.html` from `templates/index.html`.

### Reliability, Security & Edge Performance
- **Server-Side HTML Sanitization**: Integrated the `ammonia` crate (backed by Mozilla's HTML5 parser `html5ever`) with custom tag and attribute whitelisting for TipTap content, stripping scripts, iframes, inline event handlers, and pseudo-protocols before persisting to D1.
- **D1 List Query Optimization**: Separated queries into `LIST_COLUMNS` and `ALL_COLUMNS` in `src/db/entry.rs`, omitting heavy `body_html` and `body_json` from dashboard, sitemap, and RSS listings to keep memory well under Cloudflare Worker limits.
- **Admin Dashboard Auth Gate**: Cloudflare Access verification at the edge with default-hidden content and loading state to prevent unauthorized viewing of draft titles.
- **Editor Unsaved Changes Guard**: Dirty state tracking and `beforeunload` event listener in `public/editor.js` to protect authors against accidental data loss.
- **Askama Template Rendering Hygiene**: Clean `render_tmpl` helper eliminating repetitive error mapping closures.

### SEO, Normalization & Metadata
- **Canonical URLs**: `utils::get_canonical_origin` auto-strips `www.` and normalizes domains against `CANONICAL_ORIGIN` / `SITE_URL`.
- **Trailing Slash Rules**: Homepage canonical strictly includes trailing slash (`{origin}/`); post and page canonicals strictly omit trailing slashes (`{origin}/post/:slug`).
- **Schema.org JSON-LD**: Auto-generated structured data for `BlogPosting` and `WebPage` with interactive validation, formatting, and template populator in the editor.
- **Auto Meta Descriptions**: HTML block-tag-aware excerpt generation up to 160 characters.
- **Syntax Highlighting & Code Snippets**: TipTap `</> Code Block` toolbar integration with native `<pre><code>` block generation and Highlight.js styling across editor and public post/page templates.
- **Post Taxonomy (Tags & Categories)**: D1 taxonomy migration (`0002_add_taxonomy.sql`), category and tag input controls in the editor, clickable badges on post cards and post view, and public filtered routes `/category/:category` and `/tag/:tag` with automatic cache purging.

### Edge Caching & Purging
- **Multi-Tier Caching**: Dynamic `EDGE_TTL_SECONDS` environment variable (defaulting to 24h / 86400s) with `Cache-Control` response headers.
- **Worker Cache API**: Programmatic `Cache::default()` integration for edge and local worker caching on all public GET routes (`/`, `/:slug`, `/post/:slug`, `/sitemap.xml`, `/rss.xml`).
- **Active Cache Purging**: Automated cache invalidation on `POST /entries`, `PUT /entries/:id`, and `DELETE /entries/:id` that purges the homepage, affected post/page, sitemap, and RSS feed.
