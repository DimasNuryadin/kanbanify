# Kanbanify V2 — Repository Audit Report

**Audit Date:** 2026-12-25
**Repository:** `https://github.com/DimasNuryadin/kanbanify`
**Scope:** Monorepo (`apps/web`, `apps/api`, `services/ai-engine`, `packages/contracts`, `infrastructure/docker`)

---

## 1. Executive Summary & Baseline Verification

Kanbanify has a feature-rich monorepo foundation with Next.js 16 / React 19 (`apps/web`), Fastify 5 + Drizzle ORM (`apps/api`), FastAPI + Pydantic v2 (`services/ai-engine`), and shared contracts (`packages/contracts`). However, **the platform is not currently production-safe**: critical authentication/authorization bypasses, silent in-memory database fallbacks, SSRF exposure, missing rate limiting, and synthetic analytics prevent safe deployment.

### Baseline Build, Lint & Test Results

| Check | Command | Result | Notes |
|---|---|---|---|
| **API Typecheck** | `npm --prefix apps/api run typecheck` | **PASS** (exit 0) | `tsc --noEmit` clean |
| **API Self-Test** | `npm --prefix apps/api run test` | **PASS** (exit 0) | 27 test groups passed, **but ran against In-Memory Fallback** (Postgres & Redis were offline) |
| **Web Typecheck** | `npm --prefix apps/web run typecheck` | **PASS** (exit 0) | `tsc --noEmit` clean |
| **Web Lint** | `npm --prefix apps/web run lint` | **FAIL** (exit 1) | `next lint` fails in Next.js 16 (`Invalid project directory provided: .../apps/web/lint`) |
| **Web Production Build** | `npm --prefix apps/web run build` | **PASS** (exit 0) | Compiled 6 routes; warns on multiple lockfiles (`package-lock.json` at root + `apps/web/package-lock.json`) |
| **AI Engine Tests** | `uv --directory services/ai-engine run --extra dev pytest` | **FAIL** (exit 1) | **69 passed, 1 failed** (`test_audit_permissions_public_read_with_sensitive_invite_links` failed due to hardcoded past date `2026-11-20T00:00:00.000Z` vs `2026-12-25`) |

---

## 2. Security Findings

### Critical

1. **Unrestricted Default `ADMIN` Access on Unauthenticated Requests**
   - **Location:** `apps/api/src/services/rbac-guard.ts` (lines 73–76), `apps/api/src/app.ts` (lines 351–354).
   - **Root Cause:** `resolveActorAndRole()` falls back to `authService.getDefaultAdminUser()` with role `"ADMIN"` whenever `Authorization` and role override headers are omitted. `GET /api/v1/auth/me` also returns the default `ADMIN` user when unauthenticated.
   - **Impact:** Any anonymous caller can execute `ADMIN` mutations across the API.

2. **Client-Controlled Role Assignment & User Impersonation via Request Headers**
   - **Location:** `apps/api/src/services/rbac-guard.ts` (lines 16–63), `apps/web/src/lib/api-client.ts` (lines 132–134).
   - **Root Cause:** `resolveActorAndRole()` reads `X-Kanbanify-Role` / `X-Kanbanify-Role` headers and assigns `ADMIN`, `EDITOR`, or `VIEWER` directly—even overriding a valid `Bearer` token's role or impersonating demo users without authentication.
   - **Impact:** Complete privilege escalation to `ADMIN` by any client sending `X-Kanbanify-Role: ADMIN`.

3. **Substring Bearer Token Forgery & Passwordless Demo Login**
   - **Location:** `apps/api/src/services/auth-service.ts` (lines 212–219, 245–258).
   - **Root Cause:** `resolveUserFromToken()` checks `token.includes("alex") || token.includes("admin")` (and `"maya"`/`"editor"`, `"elena"`/`"viewer"`) before verifying JWT signatures. Additionally, `login()` skips password verification whenever `user.password_hash === null`.
   - **Impact:** Sending `Authorization: Bearer admin` authenticates as `alex@kanbanify.dev` (`ADMIN`).

4. **Missing Authentication on Core Workspace, Board & WebSocket Endpoints**
   - **Location:** `apps/api/src/app.ts` (lines 359–445, 845, 2595–2626).
   - **Root Cause:** `GET/POST /api/v1/workspaces`, `GET/POST/PATCH /api/v1/boards`, `POST /api/v1/boards/import`, and `WS /ws/boards/:boardId` have no `requireRole` or JWT verification. WebSocket trusts client-supplied `user_id` / `user_name` query parameters.
   - **Impact:** Unauthenticated read/write access to workspaces, boards, imports, and real-time WebSocket rooms.

5. **No Workspace-Level or Board-Level Membership Enforcement**
   - **Location:** `apps/api/src/app.ts`, `apps/api/src/db/schema.ts`, `apps/api/src/services/rbac-guard.ts`.
   - **Root Cause:** Authorization checks only a global `user.default_role` rather than verifying whether the authenticated user is a member of the target workspace or board (and their board-specific role). `workspaces` has no membership table.
   - **Impact:** Any authenticated `EDITOR` or `ADMIN` can access or mutate any workspace/board in the database (IDOR / cross-tenant exposure).

### High

6. **Hardcoded Production-Fallback Secrets**
   - **Location:** `apps/api/src/services/auth-service.ts` (`super_secret_dev_key_change_in_prod`), `apps/api/src/services/webhook-dispatcher.ts` (`kanbanify-webhook-signing-secret`, `orca_internal_sync_token_2026`), `apps/api/src/services/analytics-service.ts`, `services/ai-engine/app/config.py`, `docker-compose.yml`.
   - **Impact:** Predictable JWT signing, webhook HMAC signatures, and internal service tokens if env vars are omitted in production.

7. **SSRF Exposure in Outbound Webhook Dispatcher**
   - **Location:** `apps/api/src/services/webhook-dispatcher.ts` (lines 251–256).
   - **Root Cause:** `fetch(webhook.url, ...)` performs no URL scheme validation or private/loopback/link-local IP blocking (`127.0.0.1`, `169.254.169.254`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `::1`).
   - **Impact:** Authenticated users with webhook access can probe internal network services or cloud metadata endpoints.

8. **Permissive CORS & Missing Rate Limiting**
   - **Location:** `apps/api/src/app.ts` (lines 185–208).
   - **Root Cause:** CORS defaults to `origin: true` with `credentials: true` when `CORS_ORIGINS` is unset; no `@fastify/rate-limit` is configured on `/auth/*`, `/api/*`, or `/ws/*`.

---

## 3. Data Reliability, Analytics & AI Engine Findings

### Critical

9. **Silent In-Memory Database Fallback Causing Data Loss**
   - **Location:** `apps/api/src/db/repository.ts` (lines 1805–1864 and 14+ `catch` blocks).
   - **Root Cause:** `StorageRepository` initializes `useMemoryFallback = true` and flips back to `useMemoryFallback = true` on any PostgreSQL pool error or query exception, silently serving pre-seeded in-memory demo data instead of failing loudly.
   - **Impact:** Transient DB errors cause silent data loss, split-brain state, and exposure of demo data.

### High

10. **Synthetic Deterministic Burndown Series**
    - **Location:** `apps/api/src/services/analytics-service.ts` (lines 264–295).
    - **Root Cause:** `buildBurndownSeries()` fabricates `"Day 1"`..`"Day 7"` history using hardcoded `progressWeights = [0, 0.1, 0.25, 0.45, 0.65, 0.85, 1.0]` instead of real timestamped completion events. Velocity, cycle time, lead time, throughput, estimation accuracy, and cumulative flow are missing.

11. **AI Engine Fallback & Reliability Gaps**
    - **Location:** `services/ai-engine/app/*.py`, `services/ai-engine/tests/test_ai_engine.py`.
    - **Findings:**
      - Responses do not distinguish real LLM-generated output from deterministic heuristic fallback (e.g., via an explicit `source: "llm" | "heuristic_fallback"` metadata field).
      - Time-sensitive test failure in `test_audit_permissions_public_read_with_sensitive_invite_links` (hardcoded `2026-11-20` expiry date).

### Medium

12. **PostgreSQL & Redis Resilience**
    - **Location:** `apps/api/src/ws/hub.ts`, `apps/api/src/db/repository.ts`.
    - **Findings:** Redis `retryStrategy: () => null` disables automatic reconnection after a transient Redis blip (`this.redisEnabled = false` permanently until restart). No DB transaction wrappers around multi-step mutations.

---

## 4. Technical Debt & Hygiene Findings

- **Dual Branding (`Kanbanify` vs `Kanbanify`):** Package names (`@kanbanify/api`, `@kanbanify/web`, `@kanbanify/contracts`), DB defaults (`kanbanify_db`), Redis prefix (`kanbanify:board:`), and UI copy (`"Open Trello Butler Automation Center"`, `"Across all active Trello checklists"`) mix legacy names.
- **Multiple Lockfiles:** Both root `package-lock.json` and `apps/web/package-lock.json` exist, triggering Next.js Turbopack workspace root warnings.
- **Broken Lint Script:** `apps/web/package.json` uses `"lint": "next lint"`, which is unsupported in Next.js 16.
