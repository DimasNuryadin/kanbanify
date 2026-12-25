# Kanbanify V2 — UI/UX & Accessibility Audit

**Audit Date:** 2026-12-25
**Inspection Method:** Static code review (`apps/web/src/`) + Live Playwright Browser Audit at `http://localhost:3005` (Dark & Light modes, Desktop `1114x772` / `1440px` and Mobile `375x812`).

---

## 1. Design System & Anti-Slop Compliance

- **High — Missing Design Tokens (`apps/web/src/app/globals.css`):** `globals.css` is only 15 lines with no CSS custom properties for surfaces, text tiers, borders, shadows, radii, motion durations, or z-index layers.
- **High —Gratuitous Gradients & Slop Patterns:** `apps/web/src/components/auth-guard.tsx` (line 43) uses `bg-gradient-to-tr from-indigo-600 via-indigo-500 to-violet-600` and references an undefined `animate-indeterminate` class.
- **High — Duplicate Icons (Lucide SVG + Emoji) Across UI:** Search inputs, `"⭐ Starred"`, `Import / Export`, `Share`, `Analytics`, `Graph`, `Retro`, `AI Smart Enrich`, `Generate AI Sprint Insights`, `AI Rule Builder`, `Theme Studio`, and Command Palette entries render both a Lucide SVG icon and an emoji side-by-side, creating visual clutter.
- **Medium — Legacy "Trello" Branding Copy:** Command Palette (`"Open Trello Butler Automation Center"`) and Analytics (`"Across all active Trello checklists"`) still reference Trello instead of Kanbanify.

---

## 2. Layout, Navigation & Responsive Issues

- **Critical (Mobile) / High (Desktop) — Oversized Sticky Header:**
  - At `1114x772`, the `<banner>` wraps into 5 rows (~370px tall), consuming nearly half the vertical viewport.
  - At `375x812` mobile, the sticky header expands to **484.5px (~60% of viewport height)**, leaving ~327px for the board and occluding columns underneath.
- **High — Mobile Horizontal Overflow & Clipped View Switcher (`375x812`):**
  - Horizontal scrollbar appears at the bottom of the mobile viewport.
  - In the view switcher, `Analytics` wraps its icon above the label, `Graph` is clipped mid-icon on the right edge, and `Retro` is completely offscreen with no scroll cue.
  - `Automation (2)`, `Webhooks (2)`, and `Fields (3)` collapse to bare numbers (`2`, `2`, `3`) without accessible labels or tooltips.
  - Theme button (`🎨`) and `Board Menu` (palette icon) sit adjacent with ambiguous/identical iconography.
- **High — Scroll Position Persistence Occluding Graph & Retro Toolbars:**
  - Switching to **Dependency Graph** or **Retro** after scrolling another view retains the scroll offset, causing the Graph toolbar (`Connected Only`, `Link Dependency`, `AI Critical Path`) and Retro header to render hidden behind the sticky banner.
- **Medium — Workspace Sidebar Clipping at `810px–984px`:**
  - With the sidebar open on narrower desktop/tablet widths, the second Kanban column is clipped. The collapse button initially has accessible name `"["` instead of `"Collapse sidebar ([)"`.
- **Medium — Header `⌘K` Button Visual Overlap:**
  - The Command Palette trigger button renders overlapping icon/keycap visuals.
- **Medium — Auth Pages (`/login`, `/register`) Footer Clipping:**
  - At `1114x772`, the bottom footer sits right at/below the fold with low-contrast muted text.

---

## 3. Views, Modals & Accessibility (WCAG) Findings

- **High — Card Detail Modal Accessibility & Clutter:**
  - Lacks `role="dialog"` and `aria-modal="true"`; close (`X`) button lacks `aria-label`.
  - Double vertical scrollbars appear on the right edge when open.
  - Exposes raw internal fractional-index token (`pos: a0`) to end users.
  - Inline controls duplicate controls in the modal's right sidebar.
- **High — Modals Ignore `Escape` Key & Missing `aria-label`s:**
  - Pressing `Escape` closes Command Palette, but does **not** close `Theme Studio` or `Butler Automation Center`.
  - Automation Center close (`X`) button and rule enable/disable toggles lack `aria-label`s.
- **Medium — Table View Horizontal Overflow (`984px`):**
  - 11 columns overflow horizontally with the sidebar open (`Blocker Radar` clipped mid-word; 4 rightmost columns offscreen); `List` dropdown wraps awkwardly.
- **Medium — Calendar View Missing Button Labels:**
  - Previous/next month navigation buttons lack `aria-label`s.
- **Medium — Dependency Graph Width Constraint (`1114px`):**
  - Only 2 of 4 DAG nodes fit horizontally beside the AI Critical Path panel.
- **Low — Retro View Delete Button Visibility:**
  - `Delete retro note` buttons are invisible until hover, reducing discoverability and touch usability.
