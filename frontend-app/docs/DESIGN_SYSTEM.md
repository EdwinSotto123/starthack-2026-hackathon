# Design System

ChainIQ Sourcing Agent — Frontend v2

---

## Brand Identity

ChainIQ is an enterprise procurement automation tool. The visual language communicates precision, control, and institutional trust. The aesthetic is clean and data-dense, prioritising legibility and information hierarchy over decoration. Brand personality: authoritative, efficient, and modern without being playful.

Key design decisions that reflect this identity:

- A minimal two-tone sidebar (white panel, chain-red active states)
- White glass panels on a light gray background — depth through shadow and border, not colour fills
- Red used exclusively for primary actions, active states, and critical alerts — never decoratively
- Status semantics are strict: every case status maps to exactly one colour

---

## Color Palette

All colours are registered as Tailwind CSS theme tokens in `src/index.css` under the `@theme` block. They are available as utility classes (`bg-chain-red`, `text-jade`, etc.) throughout the codebase.

### Brand Colors

| Token | Hex | Tailwind class prefix | Semantic use |
|---|---|---|---|
| `--color-chain-red` | `#E30613` | `chain-red` | Primary brand, CTAs, active nav, critical alerts, pipeline-node-active borders |
| `--color-chain-black` | `#1A1A1A` | `chain-black` | Body text, headings, `cannot_proceed` status |
| `--color-chain-white` | `#FFFFFF` | `chain-white` | Card backgrounds, sidebar background |
| `--color-chain-gray` | `#F5F5F5` | `chain-gray` | Application background (`body` default) |

### Semantic Status Colors

| Token | Hex | Tailwind class prefix | Status it represents |
|---|---|---|---|
| `--color-jade` | `#00A86B` | `jade` | `decision_ready` — everything is green, proceed |
| `--color-amber` | `#FFBF00` | `amber` | `awaiting_clarification` — hold, needs input |
| `chain-red` | `#E30613` | `chain-red` | `escalation_required` — requires human review |
| `chain-black` | `#1A1A1A` | `chain-black` | `cannot_proceed` — blocked, do not proceed |

Note: `--color-coral` is aliased to chain-red and `--color-cyan` is aliased to chain-black in the theme. Do not use these aliases in new code — use the canonical tokens.

### Supporting Palette (Tailwind defaults in use)

The design also uses Tailwind's built-in `slate` scale for neutral surfaces:

| Usage | Class |
|---|---|
| Card borders | `border-slate-200` |
| Dividers | `border-slate-100` |
| Secondary text | `text-slate-500`, `text-slate-400` |
| Scrollbar thumb | `bg-slate-300` (hover: `bg-slate-400`) |
| Hover backgrounds | `hover:bg-slate-50` |
| Pipeline node pending | `border-slate-200 bg-white opacity-50` |
| Pipeline connector | `bg-slate-200` (active: `bg-chain-red`) |

---

## Typography

Fonts are loaded from Google Fonts at the top of `src/index.css`:

```css
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700&family=IBM+Plex+Sans:wght@300;400;500;600&display=swap');
```

### Font Families

| Token | Family | Weights loaded | Tailwind utility | Use |
|---|---|---|---|---|
| `--font-display` | Space Grotesk | 300, 400, 500, 600, 700 | `font-display` | Headings, brand wordmark, KPI values, section titles |
| `--font-sans` | IBM Plex Sans | 300, 400, 500, 600 | `font-sans` | Body text, labels, table data, navigation items (default `body` font) |

### Type Scale in Practice

| Context | Classes | Notes |
|---|---|---|
| App name wordmark | `font-display font-bold text-lg tracking-tight` | "CHAIN" + "IQ" in chain-red |
| Section headings (page) | `font-display font-bold text-xl` or `text-2xl` | |
| Card headings | `font-display font-semibold text-base` | |
| KPI values | `font-display font-bold text-2xl` or `text-3xl` | |
| Sub-labels / captions | `text-xs text-slate-500` | |
| Navigation items | `font-semibold text-sm` | IBM Plex Sans |
| Table cells | `text-sm` | IBM Plex Sans |
| Status version label | `text-[10px] uppercase tracking-[0.2em] font-bold text-slate-400` | Sidebar version string |
| Badge text | `text-xs font-semibold` | |

---

## Component Patterns

### `.glass-panel`

The primary container primitive. Defined in `src/index.css`:

```css
.glass-panel {
  @apply bg-white border border-slate-200 rounded-lg shadow-sm;
}
```

Used for every card, panel, and section container in the application. Do not add additional background colours on top of `.glass-panel` — it is designed to sit on `bg-chain-gray` (the body background).

Typical usage pattern:

```tsx
<div className="glass-panel p-6">
  {/* card content */}
</div>
```

### `.pipeline-node`

Base class for pipeline stage nodes in FlowDetail:

```css
.pipeline-node {
  @apply relative flex flex-col items-center p-4 rounded-lg border-2 transition-all duration-300;
}
```

Always combined with one of three state modifiers:

| Modifier class | Appearance | Meaning |
|---|---|---|
| `.pipeline-node-active` | `border-chain-red bg-chain-red/5 shadow-md` | Currently selected stage |
| `.pipeline-node-pending` | `border-slate-200 bg-white opacity-50` | Not yet reached |
| `.pipeline-node-success` | `border-jade bg-jade/5` | Completed successfully |

### `.pipeline-connector`

Horizontal line connecting adjacent pipeline nodes:

```css
.pipeline-connector {
  @apply h-0.5 bg-slate-200 flex-1 mx-2 relative;
}
/* active: */
.pipeline-connector-active {
  @apply bg-chain-red;
}
```

### Buttons

There is no shared Button component. Buttons are composed inline using Tailwind utilities. Established patterns:

**Primary CTA (chain-red fill):**
```tsx
className="bg-chain-red text-white px-4 py-2 rounded font-semibold text-sm hover:bg-chain-red/90 transition-colors"
```

**Secondary / outline:**
```tsx
className="border border-slate-200 text-slate-600 px-4 py-2 rounded font-semibold text-sm hover:bg-slate-50 transition-colors"
```

**Ghost / icon button:**
```tsx
className="p-2 rounded hover:bg-slate-100 text-slate-400 hover:text-chain-black transition-colors"
```

**Sidebar nav button (active):**
```tsx
className="bg-chain-red text-white shadow-sm"
```

**Sidebar nav button (inactive):**
```tsx
className="text-slate-500 hover:bg-slate-50 hover:text-chain-black"
```

### Status Badges

Status badges are inline `<span>` elements. Pattern:

```tsx
<span className={cn("px-2 py-0.5 rounded-full text-xs font-semibold", statusClass)}>
  {label}
</span>
```

Status colour mapping (background / text):

| Status | Background | Text |
|---|---|---|
| `decision_ready` | `bg-jade/10` | `text-jade` |
| `awaiting_clarification` | `bg-amber/10` | `text-amber` |
| `escalation_required` | `bg-chain-red/10` | `text-chain-red` |
| `cannot_proceed` | `bg-chain-black/10` | `text-chain-black` |

### Status Dots (Pulsing)

Used in case tables to provide at-a-glance status indication alongside text:

```tsx
<span className={cn(
  "inline-block w-2 h-2 rounded-full",
  status === 'decision_ready' && "bg-jade animate-pulse",
  status === 'awaiting_clarification' && "bg-amber animate-pulse",
  status === 'escalation_required' && "bg-chain-red animate-pulse",
  status === 'cannot_proceed' && "bg-chain-black",
)} />
```

`animate-pulse` is applied to all statuses except `cannot_proceed`. A blocked case does not pulse — it is inert.

### Validation Severity Badges

Used in RequestIntelligence to flag issue severity:

| Severity | Colour classes |
|---|---|
| `critical` | `bg-chain-red/10 text-chain-red` |
| `high` | `bg-orange-100 text-orange-700` |
| `medium` | `bg-amber/10 text-amber` |
| `low` | `bg-slate-100 text-slate-600` |

---

## Spacing and Layout Conventions

### Page-Level Layout

- Outer application shell: `flex h-screen overflow-hidden bg-chain-gray`
- Sidebar: fixed width `w-64`, full height, `bg-white border-r border-slate-200`
- Content area: `flex-1 flex flex-col min-w-0 overflow-hidden`
- Scrollable content region: `flex-1 overflow-y-auto custom-scrollbar`

### Page Padding

All module pages use `p-8` as the outer page padding. This translates to 32 px on all sides.

### Card Grid Gaps

- Between KPI cards or summary tiles: `gap-6` (24 px)
- Between sections within a page: `space-y-6` or `gap-6`
- Between closely related items (e.g., label + value): `gap-2` or `gap-3`

### Card Internal Padding

- Standard glass-panel cards: `p-6` (24 px)
- Compact list rows: `px-4 py-3`
- Dense table cells: `px-3 py-2`

### Sidebar Internal Spacing

- Logo area: `p-6` with `border-b border-slate-100`
- Nav items: `px-4 py-3` per button, `space-y-1` between buttons
- Bottom section: `p-4 border-t border-slate-100 space-y-1`

---

## Icon Sizes by Context

All icons are from Lucide React. Consistent sizing by context:

| Context | Size class | Pixel equivalent |
|---|---|---|
| Sidebar nav icons | `w-5 h-5` | 20 px |
| Sidebar footer icons | `w-4 h-4` | 16 px |
| Logo / brand icon | `w-5 h-5` inside `w-8 h-8` container | 20 px in 32 px box |
| Card section headers | `w-5 h-5` | 20 px |
| Inline text icons (badges, labels) | `w-3 h-3` or `w-4 h-4` | 12–16 px |
| Pipeline stage icons | `w-6 h-6` | 24 px |
| Agent node icons | `w-5 h-5` | 20 px |
| Empty state / large illustration icons | `w-10 h-10` or `w-12 h-12` | 40–48 px |

---

## Animation Patterns

### Module Transitions (`motion/react`)

Every module swap uses `AnimatePresence` with `mode="wait"` so the exiting module finishes before the entering module appears:

```tsx
<AnimatePresence mode="wait">
  <motion.div
    key={activeModule}
    initial={{ opacity: 0, x: 10 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -10 }}
    transition={{ duration: 0.2, ease: "easeOut" }}
  >
    {renderModule()}
  </motion.div>
</AnimatePresence>
```

Duration is 200 ms. The x-offset (10 px) gives a subtle directional slide without being distracting.

### Tailwind Animations

| Utility | Use |
|---|---|
| `animate-pulse` | Status dots on active/pending cases; loading skeleton placeholders |
| `transition-all duration-300` | Pipeline node state changes (border/background colour when stage is selected) |
| `transition-colors` | Button hover colour changes, sidebar nav transitions |
| `transition-all duration-200` | Sidebar nav buttons |

### CSS `animate-in` / Tailwind v4 Entrance

Where individual panels appear on first render (e.g., detail panels that mount conditionally), use Tailwind's built-in animation utilities if available, or a `motion.div` with `initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}` for a fast fade-up.

---

## Scrollbar Utility

The application uses a custom scrollbar class applied to all scrollable containers:

```css
.custom-scrollbar::-webkit-scrollbar        { width: 6px; }
.custom-scrollbar::-webkit-scrollbar-track  { background: transparent; }
.custom-scrollbar::-webkit-scrollbar-thumb  { @apply bg-slate-300 rounded-full; }
.custom-scrollbar::-webkit-scrollbar-thumb:hover { @apply bg-slate-400; }
```

Applied to: the main content scrollable area in `App.tsx`, and any component-level overflow-y-auto containers where the default browser scrollbar would be jarring against the white background.

Apply it as: `className="overflow-y-auto custom-scrollbar"`.
