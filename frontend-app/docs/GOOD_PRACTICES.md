# Good Practices

ChainIQ Sourcing Agent — Frontend v2

These guidelines describe the conventions and patterns to follow when writing or modifying code in this repository. They are derived from the existing codebase and should be treated as the baseline for all future contributions.

---

## Component Structure

Every component file follows this top-to-bottom ordering:

```tsx
// 1. Imports — React first, then third-party, then local relative
import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { Case, RequestFlowBundle } from '../types';

// 2. Props interface — one per component, named [ComponentName]Props
interface MyComponentProps {
  activeCase: Case;
  onBack: () => void;
}

// 3. Local sub-components — small, single-use components scoped to this file
//    Defined before the main export so they are in scope
function StatusBadge({ status }: { status: string }) {
  return <span className="...">{status}</span>;
}

// 4. Helper functions / constants — pure functions, lookup maps, config arrays
const STATUS_LABELS: Record<string, string> = {
  decision_ready: 'Decision Ready',
};

// 5. Main export — always a default export
export default function MyComponent({ activeCase, onBack }: MyComponentProps) {
  // state, derived values, handlers, JSX
}
```

Never mix business logic into JSX expression slots. Extract anything beyond a ternary into a named variable or helper function before the `return`.

---

## TypeScript Conventions

### Props Interfaces

Always define an explicit `interface` for component props. Do not use inline object types in function parameters.

```tsx
// Correct
interface CaseBannerProps {
  requestId: string;
  status: Case['status'];
}
export default function CaseBanner({ requestId, status }: CaseBannerProps) {}

// Wrong — hard to discover, hard to extend
export default function CaseBanner({ requestId, status }: { requestId: string; status: string }) {}
```

### Union Types, Not Enums

Use TypeScript union types for finite string sets. Do not use TypeScript `enum`.

```ts
// Correct
type CaseStatus = 'decision_ready' | 'escalation_required' | 'awaiting_clarification' | 'cannot_proceed';

// Wrong
enum CaseStatus { DecisionReady, EscalationRequired }
```

This keeps values identical at runtime to what appears in JSON and API responses, and avoids the footguns of numeric enums.

### `import type`

Use `import type` for types and interfaces that are not needed at runtime. This improves build performance and makes the import intent clear.

```ts
import type { Case, RequestFlowBundle } from '../types';
import { getMockFlowForRequest } from '../types'; // function — not `import type`
```

### Prefer `Case['status']` Over Redeclaring Types

When a prop type is a subset of an existing interface field, reference it directly rather than redeclaring:

```ts
// Correct
interface Props {
  scenario: Case['scenario'];
}

// Wrong — redundant declaration, drifts from source of truth
type ScenarioType = 'standard' | 'threshold' | 'contradictory' | 'missing_info' | 'restricted';
```

### Non-Null Assertions

Avoid `!` non-null assertions. Prefer explicit null checks, optional chaining, and nullish coalescing:

```ts
// Correct
const text = record.request_text ?? 'No text provided.';
const first = arr[0]?.supplier_id;

// Wrong
const text = record.request_text!;
```

---

## State and Props

### Lift State to the Minimum Level Necessary

State lives in the highest component that needs to read or update it — and no higher. At present, the only component with lifted state is `App.tsx`. Sub-components manage their own local UI state (open/closed toggles, selected tab, etc.) independently.

### No Prop Drilling Deeper Than Two Levels

If a piece of data needs to reach a component more than two levels below where it is defined, consider either:

- Passing it as a direct prop at the level that renders the deep component (flattening the tree), or
- Extracting a dedicated data-fetching call at the consumer level.

Do not add Context unless three or more distinct subtrees need the same data.

### Immutable State Updates

Never mutate state directly. Always produce new values:

```ts
// Correct
setCases((prev) => [newCase, ...prev]);
setCustomFlowsByRequest((prev) => ({ ...prev, [id]: bundle }));

// Wrong
cases.unshift(newCase);
setCases(cases);
```

### Handler Naming

- Handlers defined locally in a component that react to DOM events: `handle` prefix.
- Props that accept a callback from a parent: `on` prefix.

```tsx
// In parent (App.tsx)
const handleOpenFlow = (c: Case) => { ... };

// Passed as prop
<CommandCenter onOpenFlow={handleOpenFlow} />

// In child (CommandCenter.tsx)
// The prop is named onOpenFlow, not handleOpenFlow
interface CommandCenterProps {
  onOpenFlow: (c: Case) => void;
}

// Local DOM handler inside CommandCenter
const handleRowClick = () => {
  props.onOpenFlow(row);
};
```

---

## API and Async

### Always use try/catch/finally

Any async data-fetching must handle errors and guarantee that loading state is cleared:

```ts
const [loading, setLoading] = useState(false);
const [error, setError] = useState<string | null>(null);
const [data, setData] = useState<T | null>(null);

useEffect(() => {
  let cancelled = false;
  setLoading(true);
  setError(null);

  fetchSomething()
    .then((result) => {
      if (!cancelled) setData(result);
    })
    .catch((err) => {
      if (!cancelled) setError(err.message ?? 'Unexpected error');
    })
    .finally(() => {
      if (!cancelled) setLoading(false);
    });

  return () => { cancelled = true; };
}, [dependency]);
```

### Never Leave Loading States Hanging

Every fetch that sets `loading = true` must have a code path that sets it back to `false` — both on success and on error. The `finally` block in the pattern above guarantees this.

### Graceful Degradation

When an API call fails, the UI must remain usable. Show an inline error message; do not crash the component or leave it in a blank state. Fall back to cached/mock data where it makes sense, and always show the user what happened.

```tsx
if (error) {
  return (
    <div className="glass-panel p-6 text-sm text-chain-red">
      Failed to load data: {error}
    </div>
  );
}
```

### No Fire-and-Forget

Do not call async functions without awaiting or handling their result. Every `Promise` must be chained with `.catch()` or wrapped in `try/catch`.

```ts
// Wrong
fetch('/api/something');

// Correct
fetch('/api/something').catch(console.error); // minimum
```

---

## CSS

### Use `cn()` for Conditional Classes

All conditional or merged Tailwind classes must go through the `cn()` helper (`src/lib/utils.ts`). This ensures conflicting utilities are resolved correctly via `tailwind-merge` and the code reads cleanly.

```tsx
import { cn } from '../lib/utils';

// Correct
<div className={cn(
  "px-4 py-2 rounded text-sm font-semibold",
  isActive ? "bg-chain-red text-white" : "bg-white text-slate-600 border border-slate-200",
  isDisabled && "opacity-50 cursor-not-allowed",
)} />

// Wrong — manual string concatenation breaks tailwind-merge
<div className={`px-4 py-2 ${isActive ? 'bg-chain-red' : 'bg-white'}`} />
```

### No Inline Styles for Static Values

Static visual values belong in Tailwind utility classes, not inline `style` props. Use inline styles only for truly dynamic values that cannot be expressed as Tailwind classes (e.g., a width derived from a percentage calculated at runtime).

```tsx
// Correct — dynamic value
<div style={{ width: `${confidencePercent}%` }} className="h-1.5 bg-jade rounded-full" />

// Wrong — static value as inline style
<div style={{ padding: '24px', backgroundColor: '#ffffff' }} />
```

### Class Ordering Convention

Within a `className` string, order utilities as follows:

1. Layout (`flex`, `grid`, `block`, `relative`, `absolute`, `z-*`)
2. Sizing (`w-*`, `h-*`, `min-w-*`, `max-w-*`)
3. Spacing (`p-*`, `px-*`, `py-*`, `m-*`, `gap-*`, `space-*`)
4. Typography (`font-*`, `text-*`, `tracking-*`, `leading-*`, `truncate`)
5. Colors (`bg-*`, `text-*`, `border-*`)
6. States (`hover:*`, `focus:*`, `active:*`, `disabled:*`, `group-hover:*`)
7. Animations and transitions (`transition-*`, `duration-*`, `ease-*`, `animate-*`)

This order is not enforced by a linter but should be followed manually for consistency.

### Avoid Tailwind Opacity Shorthands for Brand Colors in New Code

Prefer the explicit opacity modifier syntax for better clarity:

```tsx
// Preferred
className="bg-chain-red/10 text-chain-red"

// Avoid
className="bg-red-100 text-red-600"  // Do not reach for Tailwind's built-in red scale
```

---

## Performance

### `useMemo` for Expensive Filters and Derivations

Use `useMemo` when a derived value involves iterating over a list, sorting, or filtering — especially when the component receives the list as a prop:

```ts
const filteredCases = useMemo(
  () => cases.filter((c) => c.status === selectedStatus),
  [cases, selectedStatus],
);
```

Do not reach for `useMemo` for trivial string operations or boolean checks — the memoisation overhead is not worth it.

### `useCallback` for Handlers Passed to Multiple Children

If a handler function is passed as a prop to more than one child component or to a component that renders a long list, wrap it in `useCallback` to maintain a stable reference across renders:

```ts
const handleOpenFlow = useCallback((c: Case) => {
  setActiveCase(c);
  setActiveModule('flow-detail');
}, []);
```

### Stable List Keys

Always use a unique, stable identifier as the React `key` in lists. Never use array indices as keys for data that can be reordered, added to, or removed from:

```tsx
// Correct
{cases.map((c) => <CaseRow key={c.request_id} case={c} />)}

// Wrong
{cases.map((c, i) => <CaseRow key={i} case={c} />)}
```

For static, never-reordered lists (e.g., a fixed tab menu), index keys are acceptable.

---

## Naming Conventions

| Category | Convention | Example |
|---|---|---|
| Components | PascalCase | `FlowDetail`, `SupplierArena` |
| Component files | PascalCase `.tsx` | `FlowDetail.tsx` |
| Variables and functions | camelCase | `activeCase`, `handleOpenFlow` |
| Constants (module-level, never reassigned) | SCREAMING_SNAKE_CASE | `MOCK_CASES`, `DATASET_CASES`, `STAGE_BLUEPRINT` |
| TypeScript interfaces | PascalCase | `Case`, `RequestFlowBundle` |
| TypeScript type aliases | PascalCase | `NodeStatus`, `CaseStatus` |
| Local DOM event handlers | `handle` prefix | `handleRowClick`, `handleSubmit` |
| Props that accept callbacks | `on` prefix | `onOpenFlow`, `onSelectCase`, `onBack` |
| Boolean props and state | `is` / `has` / `can` prefix | `isActive`, `hasError`, `canProceed` |
| Ref variables | `Ref` suffix | `scrollContainerRef` |
| Async data-fetch functions | verb + noun | `getRequests`, `processRequest` |

---

## Anti-Patterns to Avoid

### Hardcoding Status Colours in Multiple Places

There should be one authoritative mapping from status string to colour classes. If a status-to-colour mapping is repeated in more than one component, extract it to a shared helper or constant in `types.ts` or `lib/utils.ts`.

### Inline `fetch` calls Outside a Dedicated Layer

Do not call `fetch` or any HTTP API directly from component bodies. All network calls belong in `src/lib/api.ts`. Components call functions from that module; they do not construct URLs or parse responses themselves.

### Using Tailwind's Built-in Red/Green/Yellow Instead of Brand Tokens

Do not use `bg-red-500`, `bg-green-500`, or `bg-yellow-400` in this codebase. Always use the brand tokens (`chain-red`, `jade`, `amber`). This ensures that a brand colour update in `index.css` propagates everywhere automatically.

### Defining New Data in Component Files

Do not define mock data, constant datasets, or data-building functions inside component files. All data definitions belong in `src/types.ts` or a dedicated data module. Components are for rendering.

### `any` Types

Never use `as any` or `: any` annotations to silence type errors. Fix the underlying type issue. If a third-party library lacks types, use `unknown` and narrow with a type guard.

### Empty `catch` Blocks

Never swallow errors silently:

```ts
// Wrong
try {
  await doSomething();
} catch {
  // nothing — the error disappears
}

// Correct
try {
  await doSomething();
} catch (err) {
  setError(err instanceof Error ? err.message : 'Unexpected error');
}
```

### Modifying `activeModule` From Deep Components

Only `App.tsx` should call `setActiveModule`. Sub-components navigate by invoking a callback prop (`onBack`, `onOpenFlow`, `onSelectCase`) that is ultimately defined in `App.tsx`. This keeps all routing logic in one place.

### Large Components Without Sub-Component Extraction

If a component's JSX exceeds ~150 lines, it is a signal that it should be split. Extract coherent visual sections into named sub-components defined above the main export in the same file (if file-private) or into their own files (if reusable).

### Spreading Unknown Objects Onto DOM Elements

```tsx
// Wrong — unknown keys may end up as invalid DOM attributes
<div {...someUnknownObject} />

// Correct — only spread known, typed props
<div className={someObject.className} />
```
