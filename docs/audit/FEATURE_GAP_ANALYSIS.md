# Kanbanify V2 — Feature Gap Analysis

**Audit Date:** 2026-12-25

Status legend:
- **Implemented (Verified):** Frontend, backend, persistence, and expected behavior confirmed.
- **Partial / Needs Hardening:** Exists, but missing persistence, authorization, real data, or edge-case handling.
- **Missing:** Not implemented in `apps/api`, `packages/contracts`, or `apps/web`.

---

## 1. Security, Auth & Collaboration

| Feature | Status | Gap Summary |
|---|---|---|
| Registration & Login | **Partial** | Works in memory/DB, but demo users bypass password checks and bearer tokens accept substring aliases (`alex`, `admin`). |
| RBAC (Admin/Editor/Viewer) | **Partial** | Role guards exist on some routes, but unauthenticated requests default to `ADMIN` and `X-Kanbanify-Role` header spoofing overrides roles. |
| Workspace & Board Membership | **Missing** | No workspace membership table; routes do not verify user membership on target workspace/board. |
| WebSocket Auth & Room Isolation | **Missing** | `/ws/boards/:boardId` accepts unauthenticated connections and trusts query-param identity. |
| Rate Limiting & SSRF Guard | **Missing** | No rate limiter plugin; outbound webhooks have no private IP/host validation. |

---

## 2. Core Product Functionality (Phase 3 Targets)

### High Priority

| Feature | Status | Gap Summary |
|---|---|---|
| Actual File Upload & Secure Attachment Storage | **Missing** | `Attachment` schema exists in contracts/DB JSONB, but `apps/api` has **no** multipart upload/download/delete endpoints or storage backend. |
| Notification Center | **Missing** | No notification table, API endpoints, unread state, or UI bell/panel. |
| User Mentions (`@user`) | **Missing** | Comments are plain text; no mention parsing, autocomplete, or notification dispatch. |
| Per-User Card/List/Board Subscriptions | **Partial** | `cards.is_watching` is a single boolean on the card rather than per-user subscription records. |
| Due Date Reminders | **Missing** | No background scheduler or reminder dispatch for upcoming/overdue cards. |
| Checklist Item Assignees & Due Dates | **Missing** | `ChecklistItem` lacks `assignee_ids` / `due_date` in contracts and UI. |
| Move & Copy Cards Across Boards | **Partial** | `copyCard` / `moveCard` operate within the same board; cross-board move/copy UI & API verification needed. |
| Scheduled & Due-Date Automation | **Missing** | `automation-engine.ts` only handles event triggers (`WHEN_CARD_MOVED_TO_COLUMN`, `WHEN_CHECKLIST_COMPLETED`, etc.); no cron/interval scheduler or due-date trigger runner. |
| Automation Execution History & Error Handling | **Missing** | Rules only track `execution_count` and `last_executed_at`; no execution log table or failure telemetry. |
| Complete Trello JSON Import | **Partial** | Basic lists/cards/checklists import exists, but comments, attachments, metadata, and custom fields need full mapping & verification. |

### Medium Priority

| Feature | Status | Gap Summary |
|---|---|---|
| Card Mirroring (Synchronized Data) | **Missing** | No mirror link model or sync propagation across boards. |
| Timeline / Gantt View | **Missing** | Only Board, Table, Calendar, Analytics, Dependency Graph, and Retro views exist. |
| Personal Inbox & Task Planner | **Missing** | No user-scoped inbox or cross-board personal planner view. |
| Calendar Integration (iCal / ICS) | **Missing** | No `.ics` feed export or external calendar sync. |
| Saved Searches & Saved Filters | **Missing** | Filters are ephemeral local state; no persistence per user/board. |
| Recurring Tasks | **Missing** | No recurrence rule or auto-recreation scheduler. |
| Bulk Card Operations | **Missing** | No multi-select card toolbar for bulk move, label, assign, or archive. |
| Workspace-Level Reporting | **Missing** | Analytics are board-scoped only; no cross-board workspace rollup. |
| Card & Board Permissions | **Partial** | Board visibility enum exists (`PRIVATE`, `WORKSPACE`, `PUBLIC_READ`), but enforcement and card-level permissions are missing. |

---

## 3. Unique Differentiating Features (Phase 4 Targets)

| Feature | Status | Gap Summary |
|---|---|---|
| AI Task Decomposition | **Implemented (Needs Hardening)** | Works with fallback; needs explicit LLM vs heuristic source indicator & auth enforcement. |
| AI Smart Card Enrichment | **Implemented (Needs Hardening)** | Works with fallback; needs source indicator & auth enforcement. |
| Natural Language Automation | **Implemented (Needs Hardening)** | Bilingual compiler + LLM; needs execution history & scheduled/due-date support. |
| AI Sprint Health Analyzer | **Partial** | Works, but consumes synthetic burndown series from `analytics-service.ts`. |
| Dependency Graph & Critical Path | **Implemented (Needs UI Polish)** | DAG + cycle prevention + AI critical path work; graph canvas clips at `1114px`. |
| AI Permission Auditor | **Partial** | Implemented, but 1 unit test fails due to hardcoded `2026-11-20` expiry date. |
| AI ChatOps Digest | **Implemented (Needs Hardening)** | Works for Slack/Discord; needs SSRF protection on webhook delivery. |
| Theme Studio | **Implemented (Needs UI Polish)** | Persists presets; `Escape` key doesn't close drawer; inconsistent with design tokens. |
| Time Tracking & Pomodoro | **Implemented (Verified)** | Stopwatch, manual entries, and Pomodoro count work end-to-end. |
| Sprint Retrospective & AI Synthesizer | **Implemented (Needs UI Polish)** | CRUD, voting, convert-to-card, AI synthesis work; delete button hidden until hover; header occludes on scroll. |
| Real-Time Presence & Typing | **Partial** | Works via WS/REST, but WS endpoint lacks authentication & room authorization. |
| Historical Analytics (Burndown, Velocity, Cycle/Lead Time, CFD) | **Missing / Synthetic** | Burndown uses hardcoded weights; velocity, cycle time, lead time, throughput, estimation accuracy, and CFD are missing. |
