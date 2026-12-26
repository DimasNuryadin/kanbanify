# Kanbanify V2 — Phased Implementation Plan

**Audit Date:** 2026-12-25
**Constraint:** Execute strictly one phase at a time; verify contracts, tests, and browser behavior after each phase.

---

## Phase 1 — Security & Production Hardening (Immediate Priority)

1. **Authentication & Session Integrity (`apps/api`, `apps/web`)**
   - Remove `getDefaultAdminUser()` fallback in `rbac-guard.ts` and `/api/v1/auth/me`.
   - Remove `X-Kanbanify-Role` / `X-Kanbanify-Role` header override trust in `rbac-guard.ts` and stop sending it from `api-client.ts`.
   - Remove substring demo-token matching (`token.includes("alex")`, etc.) in `auth-service.ts`.
   - Require passwords for non-demo login; gate demo quick-login behind explicit `ENABLE_DEMO_AUTH=true` (disabled in production).
   - Fail startup in `NODE_ENV=production` if `JWT_SECRET`, `INTERNAL_SERVICE_TOKEN`, or `WEBHOOK_SIGNING_SECRET` are missing or use dev defaults.
2. **Authorization & Membership Isolation (`apps/api`)**
   - Enforce `authenticate` / `requireRole` on `/api/v1/workspaces*`, `/api/v1/boards*`, `/api/v1/boards/import`, and all card/column/automation/retro/webhook routes.
   - Add `workspace_members` table & board-level membership checks so users can only access/mutate workspaces and boards they belong to (respecting `PRIVATE`, `WORKSPACE`, `PUBLIC_READ`).
   - Authenticate `WS /ws/boards/:boardId` via token and verify board read access before joining room; derive `user_id` from verified JWT instead of query params.
3. **SSRF, Rate Limiting & CORS (`apps/api`)**
   - Add URL & DNS/IP validation in `WebhookDispatcher` blocking `http:` (unless explicitly allowed in dev), loopback, private RFC1918, link-local (`169.254.0.0/16`), and IPv6 ULA/loopback.
   - Register `@fastify/rate-limit` (stricter limits on `/api/v1/auth/*` and AI endpoints).
   - Require explicit `CORS_ORIGINS` in production instead of `origin: true`.
4. **Data Reliability (`apps/api`)**
   - Disable silent `useMemoryFallback` in production (`NODE_ENV=production` or when `FORCE_IN_MEMORY_DB !== "true"`), returning explicit `503 SERVICE_UNAVAILABLE` (`StandardErrorSchema`) on DB failure.
   - Wrap multi-step repository mutations in Drizzle transactions (`db.transaction`).
   - Add Redis reconnection backoff in `BoardRealtimeHub`.
5. **Security Regression Tests (`apps/api`)**
   - Automated tests covering unauthenticated rejection (`401`), header role spoofing rejection, substring token rejection, cross-board/workspace IDOR (`403`), WebSocket auth rejection, SSRF URL blocking, and DB failure `503`.

---

## Phase 2 — Comprehensive UI/UX Overhaul (`apps/web`)

1. **Design System & Tooling Hygiene**
   - Define design tokens in `apps/web/src/app/globals.css` (surfaces, text tiers, borders, radii, shadows, motion durations, z-index).
   - Fix `apps/web/package.json` lint script for Next.js 16 and resolve lockfile warning.
   - Remove duplicate Lucide + Emoji icons, gratuitous gradients (`auth-guard.tsx`), and legacy `"Trello"` copy.
2. **Header, Navigation & Responsive Layout**
   - Refactor sticky board header into a compact, single/two-tier Linear-style bar (`<= 96px` desktop, compact drawer/sheet on `375px` mobile).
   - Fix horizontal overflow at `375px`, `768px`, `1024px`, `1440px`, `1920px`; ensure view switcher scrolls/wraps cleanly with clear labels.
   - Reset scroll position on view switch so Graph & Retro toolbars are never occluded.
3. **Kanban Board, Card Detail & Accessibility**
   - Add `role="dialog"`, `aria-modal="true"`, `Escape` key handling, focus trapping, and `aria-label`s across Card Detail, Theme Studio, Automation Center, and Calendar nav.
   - Remove double scrollbars and internal `pos: a0` token from Card Detail; deduplicate sidebar vs inline controls.
   - Ensure retro delete actions are accessible on touch/keyboard without hover-only invisibility.

---

## Phase 3 — Complete Core Product Functionality (`packages/contracts`, `apps/api`, `apps/web`)

1. **High Priority:** Real file upload & secure attachment storage; Notification Center + `@mentions`; per-user subscriptions; due date reminders; checklist item assignees & due dates; cross-board move/copy; scheduled & due-date automation + execution history; complete Trello JSON import.
2. **Medium Priority:** Synchronized card mirroring; Timeline/Gantt view; Personal Inbox & planner; `.ics` calendar feed; saved searches/filters; recurring tasks; bulk card operations; workspace-level reporting; granular card/board permissions.

---

## Phase 4 — Refine Unique Features, Analytics Integrity & AI Reliability

1. **Genuine Historical Analytics (`apps/api`, `packages/contracts`, `apps/web`)**
   - Record timestamped card completion & column transition events in PostgreSQL.
   - Replace synthetic `buildBurndownSeries()` weights with real burndown, velocity, cycle time, lead time, throughput, WIP, estimation accuracy, and cumulative flow; label projections vs actuals.
2. **AI Reliability (`services/ai-engine`, `apps/api`)**
   - Add `generation_source: "llm" | "heuristic_fallback"` to AI responses and surface it in UI.
   - Fix `test_audit_permissions_public_read_with_sensitive_invite_links` to use dynamic future dates.
   - Enforce strict schema validation, timeouts, and RBAC checks on AI-triggered actions.

---

## Phase 5 — Testing & Quality Assurance

- Expand unit, integration, API, WebSocket, E2E, responsive (`375px`–`1920px`), accessibility, and visual regression tests across all themes and roles.
