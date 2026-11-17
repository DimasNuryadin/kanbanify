# Kanbanify Workspace Guidelines, UI Craft & Pragmatic Engineering Rules

This project enforces strict software engineering standards, high-craft UI aesthetics, zero-slop minimalism, and physical contract synchronization across the monorepo.

---

## 1. UI Craftsmanship, Delight & Anti-Slop Policy (`apps/web`)

When building or editing UI in `apps/web`:
- **Design Philosophy:** Linear / Raycast / Vercel style. Clean, high information density, neutral-first palette (`zinc-50` to `zinc-950`).
- **No AI Slop:** Do NOT apply generic neon violet/purple gradients, huge rounded corners (`rounded-3xl` on small components), excessive card nesting, or low-contrast gray text.
- **Sensory & Tactile Micro-Interactions:** Add subtle click compression (`active:scale-[0.98] transition-transform duration-100`) and living status indicators (pulsing sync dots, smooth badge highlights).
- **Micro-Borders over Heavy Shadows:** Use hairline borders (`border border-zinc-200/80` in light mode, `border-zinc-800/80` in dark mode). Keep shadows tight (`shadow-xs` / `shadow-2xs`).
- **Data Alignment:** Use `font-mono` and `tabular-nums` for identifiers, story points, timestamps, metrics, and live tickers so numbers never jump during changes.
- **True Dark Mode:** Never use `#000000` flat black. Use layered Zinc elevations: Canvas (`zinc-950`) → Panels (`zinc-900/40`) → Cards (`zinc-900`) → Overlays (`zinc-850`).

---

## 2. Ponytail Principle (The Pragmatic Senior Dev)

- **The 7-Rung Ladder:**
  1. *Does this need to exist?* Skip speculative abstractions (YAGNI).
  2. *Already in this codebase?* Look before writing; reuse existing helpers, stores, and patterns.
  3. *Stdlib / Native does it?* Use native platform and framework features.
  4. *Existing dependency solves it?* Never add a new npm/pip package when a few lines of existing code suffice.
  5. *Can it be one line?* Write one line.
- **Root-Cause Bug Fixing:** Grep all callers before editing a function. One guard at the source beats patches scattered in five callers.
- **Boundaries:** Never skip security, auth validation, data persistence, accessibility, or SSR hydration safety.

---

## 3. Next.js 16 & React 19 SSR Hydration Safety (Zero-Tolerance)

- **No Nested Interactive Tags:** In HTML, `<button>` cannot be a descendant of `<button>`. If a card is clickable and has internal action buttons, the outer wrapper must be a `<div role="button" tabIndex={0} onKeyDown={...}>`, and inner buttons must call `e.stopPropagation()`.
- **Deterministic Initial State:** Never use `Date.now()`, `Math.random()`, or browser globals to initialize state in SSR components. Initialize with a static default (`0`, `null`, `""`) and hydrate/tick inside `useEffect`.
- **Date Formatting:** Always include `timeZone: "UTC"` in `toLocaleDateString` when rendering on both server and client.
- **Dnd-Kit IDs:** Always assign explicit `id` props to `<DndContext id="explicit-id">` to prevent `aria-describedby` counter drift during SSR.

---

## 4. High-Performance Real-Time UX

- **Optimistic State Updates:** Board moves, column reordering, and card updates must immediately update the local store (Zustand) in 0ms with background persistence.
- **Fractional Indexing:** Reordering cards or columns must strictly compute lexicographical midpoint strings via `generatePositionBetween(prev, next)` in $O(1)$ time without re-indexing other items.
- **WebSocket Broadcasts:** All mutations on the backend must fan out via the WebSocket hub (`apps/api/src/ws/hub.ts`) to keep all connected clients synchronized.

---

## 5. Polyglot Contracts & Monorepo Isolation

- The single source of truth for schemas lives in `packages/contracts/`.
- Any schema addition must be reflected 1:1 in both TypeScript (`packages/contracts/src/`) and Python Pydantic (`packages/contracts/schemas.py`).
- Ports are strictly locked: Web on `3000`, API on `8000`, AI Engine on `8001`.
