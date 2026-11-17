---
name: ui-craft-and-delight
description: >-
  Elevates frontend UI to world-class craft standards (Linear, Raycast, Stripe, Vercel).
  Enforces tactile micro-interactions, precise typography hierarchies, true dark mode layering,
  delightful empty states, and fluid responsive physics.
---

# UI Craft, Aesthetics & Delight Skill

This skill turns functional UI into an exceptional, tactile, and sensory product experience. Where `anti-slop-ui` prevents bad design, `ui-craft-and-delight` introduces proactive polish and high-end feel.

---

## 1. Tactile Micro-Interactions & Living Feedback

Static UI feels like a dead mockup. Give every interactive element physical weight and sensory feedback:

### Interactive Press & Click Physics
- **Button / Card Active States:** Add micro-compression on click:
  `active:scale-[0.98] transition-transform duration-100 ease-out`
- **Subtle Magnetic Hover:** Interactive items should react immediately:
  `transition-all duration-150 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60`

### Living Status Indicators
- **WebSocket / Live Sync Dot:** Don't just use a green circle. Use a dual-ring living status:
  ```tsx
  <span className="relative flex h-2 w-2">
    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
  </span>
  ```
- **Stopwatch / Active Timer:** Pulsing ambient glow with clear tabular numerals so digits don't jitter during tick.

---

## 2. Data-Dense Typography & Metric Alignment

In productivity tools (Kanban, Tables, Analytics), 80% of aesthetics comes from typography precision:

1. **Tabular Numerals for All Quantities:**
   - Always apply `tabular-nums font-mono` to story points, percentages, timestamps, and counters.
   - Example: `<span className="font-mono tabular-nums text-xs">{points} pt</span>`
2. **Micro-Metadata Hierarchy:**
   - Category labels, keyboard hints, and column summaries use tracked uppercase metadata:
     `text-[10px] uppercase font-semibold tracking-wider text-zinc-500 dark:text-zinc-400`
3. **Three-Tier Contrast System:**
   - **Primary Text:** `text-zinc-900 dark:text-zinc-100` (High contrast, focal points)
   - **Secondary Text:** `text-zinc-600 dark:text-zinc-400` (Descriptions, values)
   - **Muted Metadata:** `text-zinc-400 dark:text-zinc-500` (Timestamps, shortcuts, secondary hints)

---

## 3. True Dark Mode Craftsmanship (Layered Surfaces)

Avoid `#000000` flat black. Use layered Zinc elevations to create spatial depth:

| Layer Level | Light Mode Surface | Dark Mode Surface | Hairline Border |
| :--- | :--- | :--- | :--- |
| **0. App Canvas** | `bg-zinc-50` | `bg-zinc-950` | None |
| **1. Columns / Panels**| `bg-zinc-100/70` | `bg-zinc-900/40 backdrop-blur-sm` | `border-zinc-200/80` / `border-zinc-800/80` |
| **2. Cards / Rows** | `bg-white shadow-xs` | `bg-zinc-900/90 shadow-2xs` | `border-zinc-200/80` / `border-zinc-800/80` |
| **3. Dropdowns / Drawers**| `bg-white shadow-lg` | `bg-zinc-900 shadow-2xl` | `border-zinc-200` / `border-zinc-700/80` |
| **4. Drag Overlays** | `bg-white shadow-2xl ring-2 ring-indigo-500/20` | `bg-zinc-900 shadow-2xl ring-2 ring-indigo-500/30` | `border-indigo-500/60` |

---

## 4. Delightful Empty States

Never display cold, empty text like "No items". Always deliver:
1. **Subtle Monochromatic Icon:** Enclosed in a soft rounded container (`rounded-xl border border-zinc-200 dark:border-zinc-800 p-3`).
2. **Contextual Primary Action:** A crisp button to immediately create or reset.
3. **Keyboard Shortcut Hint:** Displayed inline (e.g. `Press "C" to create a task`).

---

## 5. Minimalist Toast & Telemetry Notifications

- Prefer compact floating pill toasts positioned at `bottom-4 right-4` or `bottom-4 inset-x-0 mx-auto w-fit`.
- Use icons + 1-sentence explanations. Auto-dismiss in 3000ms with smooth fade-out.
