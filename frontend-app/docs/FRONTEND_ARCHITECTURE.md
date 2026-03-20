# Frontend Architecture

ChainIQ Sourcing Agent — Frontend v2

---

## Overview

The ChainIQ Sourcing Agent frontend is a single-page application (SPA) that provides procurement professionals with an AI-augmented decision control tower for managing sourcing requests end-to-end. The application renders in a fixed full-screen shell (sidebar + header + content area) and uses a string-keyed module router implemented entirely in React state — there is no URL-based router.

Key capabilities surfaced in the UI:

- Live pipeline of sourcing cases with status and confidence indicators
- Per-case decision flow (Request Intelligence → Policy Governance → Governed Analytics → Supplier Arena → Negotiation → Escalation → Audit)
- Real-time streaming progress via Gemini 2.5 Flash agent (SSE)
- Supplier ranking with scoring dimensions (quality, risk, ESG, composite) — live from PostgreSQL
- Policy compliance timeline and escalation rule evaluation — live from backend
- RFQ dispatch, negotiation tracking, and counter-offer management
- Audit ledger per case
- Global browsers for suppliers, policies, and application configuration

---

## Tech Stack

| Layer | Technology | Version / Notes |
|---|---|---|
| UI framework | React | 19 |
| Language | TypeScript | Strict mode |
| Build tool | Vite | Latest |
| CSS framework | Tailwind CSS | v4 (via `@import "tailwindcss"`) |
| CSS utilities | clsx + tailwind-merge | `cn()` helper in `src/lib/utils.ts` |
| Animations | motion/react (Framer Motion) | `AnimatePresence` + `motion.div` |
| Icons | Lucide React | Throughout all components |
| Fonts | Space Grotesk, IBM Plex Sans | Loaded from Google Fonts |

---

## Folder Structure

```
start-global-2026-frontend-v2/
├── data/                        # Static fallback data (used in Demo Mode)
│   ├── requests.json            # Sourcing request records (loaded via ?raw import)
│   ├── suppliers.csv            # Fallback supplier data (not used when API online)
│   ├── categories.csv
│   ├── policies.json            # Preferred/restricted suppliers + category/geo rules
│   ├── pricing.csv
│   └── historical_awards.csv    # Historical award data (no API endpoint yet)
├── docs/                        # Project documentation
├── examples/                    # Example input/output JSON for the backend API
├── public/                      # Static public assets
└── src/
    ├── main.tsx                 # ReactDOM.createRoot entry point
    ├── App.tsx                  # Root component — state management and module router
    ├── index.css                # Global styles, Tailwind theme tokens, utility classes
    ├── vite-env.d.ts            # Vite client types + ?raw module declaration
    ├── types.ts                 # All TypeScript interfaces, mock data, and data-building helpers
    ├── lib/
    │   ├── utils.ts             # cn() utility (clsx + tailwind-merge)
    │   └── api.ts               # Backend API client — all HTTP + SSE logic
    └── components/
        ├── Sidebar.tsx
        ├── Header.tsx
        ├── CommandCenter.tsx
        ├── PipelineView.tsx
        ├── FlowDetail.tsx          # Orchestrates all sub-views for a single case
        ├── RequestIntelligence.tsx
        ├── SupplierArena.tsx
        ├── PolicyBrain.tsx
        ├── EscalationDesk.tsx
        ├── AuditLedger.tsx
        ├── AnalyticsWorkbench.tsx
        ├── NegotiationAgent.tsx
        ├── PolicyHub.tsx
        ├── SupplierHub.tsx
        └── SettingsHub.tsx
```

---

## Component Breakdown

### Shell Components

| Component | File | Purpose |
|---|---|---|
| App | `App.tsx` | Root. Owns all top-level state. Renders the sidebar/header shell and the active module via `renderModule()`. Wraps module transitions in `AnimatePresence`. |
| Sidebar | `Sidebar.tsx` | Fixed left navigation (w-64). Maps module IDs to nav items and applies chain-red active state. Exposes Settings shortcut and Sign Out at the bottom. |
| Header | `Header.tsx` | Top bar. Displays backend connectivity status (`apiOnline`): spinner while connecting, green WiFi when online, amber WiFi when in Demo Mode. |

### Top-Level Modules (rendered by `renderModule()`)

| Component | Module key | Purpose |
|---|---|---|
| CommandCenter | `command` | Dashboard landing page. KPI summary cards, case table with status badges and confidence bars, recent activity feed. Entry point for opening a case or quick-creating a request. |
| PipelineView | `pipeline` | Full list of all sourcing cases in the pipeline. Supports selecting a case, creating a new request (via a form with scenario selection), and drilling into FlowDetail. Receives `flowOverrides` to display custom data for newly created cases. |
| FlowDetail | `flow-detail` | Decision control tower for a single case. Contains CaseBanner, KPI strip, ProgressBar, ActionBar, PipelineVisualization, and an AgentWorkspace that renders one of the seven sub-views below based on the selected pipeline node. Receives `liveStageStatuses` to animate Control Tower nodes in real-time during SSE streaming. |
| SupplierHub | `suppliers` | Global supplier database browser. Loads live data from `GET /suppliers`. Search, filter, and detail view. Falls back to CSV data in Demo Mode. |
| PolicyHub | `policies` | Policy and escalation rules browser. Thresholds and escalation rules loaded live from `GET /policies/thresholds` + `GET /policies/escalation-rules`. Preferred/restricted suppliers and category/geo rules from local `policies.json`. |
| SettingsHub | `settings` | Application configuration page. API endpoint override, notification preferences, display settings. |

### FlowDetail Sub-Components (AgentWorkspace)

These components are mounted inside FlowDetail's AgentWorkspace area. They receive a `RequestFlowBundle` as their data source.

| Component | Pipeline stage | Purpose |
|---|---|---|
| RequestIntelligence | Intelligence | Displays NLP-extracted interpretation of the raw request text (category, quantity, budget, dates, countries, preferred supplier). Shows real `request_text` fetched from `GET /request/{id}` when backend is online. Shows validation issues with severity badges. |
| PolicyBrain | Governance | Policy compliance timeline. Shows which policy rules were evaluated, their outcomes, and the overall compliance summary for the case. |
| AnalyticsWorkbench | Governed Analytics | Document analytics, internal policy checks, and configuration baseline analysis. Surfaced as three sub-tabs within the analytics stage. |
| SupplierArena | Supplier Evaluation | Ranked supplier shortlist with score columns (quality, risk, ESG, composite). Shows excluded suppliers and their exclusion reasons. |
| NegotiationAgent | Negotiation | RFQ dispatch timeline, supplier response tracking, counter-offer management, and per-supplier negotiation status summary. |
| EscalationDesk | Escalation | Active escalation rules with triggers, target roles, and blocking flags. SLA timer display. |
| AuditLedger | Audit | Immutable audit trail of all agent actions taken for this case, with timestamps and agent identifiers. |

---

## Module Routing

The application uses a single string state variable `activeModule` in `App.tsx` as its router. There are no URL changes. Module transitions are animated with `AnimatePresence` (opacity 0→1 + x slide 10→0, duration 200 ms, easeOut).

| `activeModule` value | Component rendered | Navigation trigger |
|---|---|---|
| `'command'` | `CommandCenter` | Sidebar "Dashboard" item; default; `onBack` from FlowDetail |
| `'pipeline'` | `PipelineView` | Sidebar "Request Intelligence" item; `handleSelectCase`; after `handleCreateRequest` |
| `'flow-detail'` | `FlowDetail` | `handleOpenFlow` (from CommandCenter or PipelineView row action) |
| `'suppliers'` | `SupplierHub` | Sidebar "Suppliers" item |
| `'policies'` | `PolicyHub` | Sidebar "Policies & Rules" item |
| `'settings'` | `SettingsHub` | Sidebar "Configuration" item; Settings footer button |

Any unrecognised value falls through to `CommandCenter` via the `default` switch case.

---

## State Management

All application state lives in `App.tsx` using React `useState`. State is lifted to the minimum level needed and passed down as props. There is no global state library (no Redux, no Zustand, no Context API).

### State Variables

```ts
// The list of all sourcing cases.
// Live Mode: populated from GET /requests (up to 20 real IDs) on mount.
// Demo Mode: initialised from DATASET_CASES (parsed from data/requests.json) or MOCK_CASES.
const [cases, setCases] = useState<Case[]>(initialCases);

// The currently selected case used by FlowDetail and PipelineView.
const [activeCase, setActiveCase] = useState<Case>(initialCases[0]);

// The active module key. Controls which top-level component is rendered.
const [activeModule, setActiveModule] = useState('command');

// Per-request overrides for RequestFlowBundle.
// Populated by handleCreateRequest (local build) and by handleProcessRequest
// (converted from real SourcingDecision via sourcingDecisionToFlow).
const [customFlowsByRequest, setCustomFlowsByRequest] =
  useState<Record<string, RequestFlowBundle>>({});

// Backend connectivity. null = connecting, true = online, false = Demo Mode.
const [apiOnline, setApiOnline] = useState<boolean | null>(null);

// Cache of processed SourcingDecision results by request_id.
// Used to skip re-processing a case that was already streamed.
const [backendDecisions, setBackendDecisions] =
  useState<Record<string, SourcingDecision>>({});

// Real-time stage statuses during SSE streaming.
// Non-null while a stream is in flight; null otherwise.
// Passed to FlowDetail which uses it to animate Control Tower nodes.
const [liveStageStatuses, setLiveStageStatuses] =
  useState<Record<StageId, StageStatus> | null>(null);

// Toast notification. Auto-dismissed after 3 seconds.
const [toast, setToast] = useState<Toast | null>(null);
```

### Refs

```ts
// Cleanup function returned by streamRequest(). Called before starting a new
// stream to abort any in-flight SSE connection.
const streamCleanupRef = useRef<(() => void) | null>(null);

// setTimeout handle for toast auto-dismiss.
const toastTimer = useRef<number | null>(null);
```

### Key Handlers

| Handler | Behaviour |
|---|---|
| `handleSelectCase(c)` | Sets `activeCase` to `c` and navigates to `'pipeline'`. |
| `handleOpenFlow(c)` | Calls `handleProcessRequest(c)`. |
| `handleProcessRequest(c)` | If already processed (result in `backendDecisions`), navigates immediately to `'flow-detail'`. If offline, navigates to `'flow-detail'` with mock data. If online and not yet processed: aborts any previous stream, navigates immediately to `'flow-detail'`, seeds `liveStageStatuses` with `intelligence: active`, opens SSE stream via `streamRequest()`. On final event, converts `SourcingDecision → RequestFlowBundle` via `sourcingDecisionToFlow()` and stores in `customFlowsByRequest`. |
| `handleCreateRequest(draft?)` | Generates a new `Case` (auto-incremented ID), builds a full `RequestFlowBundle` via `buildFlowFromDraft`, prepends the case to `cases`, stores the bundle in `customFlowsByRequest`, sets `activeCase`, navigates to `'pipeline'`. Fire-and-forgets `createRequest()` to persist to PostgreSQL when backend is online. |

### Prop Drilling Pattern

```
App
├── Sidebar          ← activeModule, setActiveModule
├── Header           ← apiOnline
└── [active module]
    ├── CommandCenter  ← cases, onSelectCase, onOpenFlow, onQuickCreate, flowOverrides
    ├── PipelineView   ← cases, activeCase, onSelectCase, onCreateRequest, onOpenFlow, flowOverrides
    └── FlowDetail     ← activeCase, flowOverrides, liveStageStatuses, onBack
        └── [sub-view] ← receives RequestFlowBundle slice
```

State is never mutated in place. All updates use immutable patterns (`[newCase, ...prev]`, spread objects).

---

## API Integration (`src/lib/api.ts`)

### Environment Variable

```
VITE_API_URL=https://chainiq-api-afeaebfyc9b9e2eu.canadacentral-01.azurewebsites.net
```

Falls back to the Azure URL if the env var is not set.

### Implemented Endpoints

| Function | Method | Path | Used by |
|---|---|---|---|
| `checkHealth()` | GET | `/health` | App.tsx on mount |
| `getRequestIds()` | GET | `/requests` | App.tsx on mount — loads real case IDs |
| `getRawRequest(id)` | GET | `/request/{id}` | FlowDetail — fetches real `request_text` |
| `getCategories()` | GET | `/categories` | Available for dropdowns |
| `getSuppliers(params?)` | GET | `/suppliers` | SupplierHub |
| `getPoliciesThresholds()` | GET | `/policies/thresholds` | PolicyHub |
| `getPoliciesEscalationRules()` | GET | `/policies/escalation-rules` | PolicyHub |
| `createRequest(body)` | POST | `/requests` | App.tsx handleCreateRequest (fire-and-forget) |
| `processRequest(params)` | POST | `/process` | Available for one-shot processing |
| `streamRequest(params, onStage, onComplete, onError)` | POST | `/process/stream` | App.tsx handleProcessRequest (primary path) |

### SSE Streaming Architecture

`streamRequest()` uses `fetch + ReadableStream` (not `EventSource`, which doesn't support POST). It returns a cleanup function wrapping `AbortController.abort()`.

**Event sequence emitted by the backend:**

```
1. { stage: "intelligence", status: "active" }          ← Phase 1 starts (~0s)
2. { stage: "intelligence", status: "complete" }         ← Phase 1 done (~15–25s)
3. { stage: "governance",   status: "active" }           ← Phase 2 starts (parallel)
4. { stage: "sourcing",     status: "active" }
5. { stage: "decision",     status: "active" }
6. { stage: "governance",   status: "complete|warning" } ← Phase 2 done (~5s)
7. { stage: "sourcing",     status: "complete" }
8. { stage: "decision",     status: "complete|error" }
9. { stage: "final",        status: "complete", data: SourcingDecision }
```

App.tsx maps each event to `liveStageStatuses`, which FlowDetail reads to colour the Control Tower nodes in real-time.

### `sourcingDecisionToFlow(decision)`

Converts a backend `SourcingDecision` into a frontend `RequestFlowBundle`. Key mappings:

- `request_interpretation` → `RequestInterpretation.interpretation`
- `validation.issues_detected` → `RequestInterpretation.validation.issues`
- `supplier_shortlist` → `SupplierComparison.supplier_shortlist` with `composite_score = quality×0.45 + (100-risk)×0.35 + esg×0.20`
- `escalations[].rule` → `EscalationData.escalations[].rule_id`
- `escalations[].escalate_to` → `EscalationData.escalations[].target`
- `recommendation.status` → `EscalationData.final_status`
- `generateNegotiationData()` called with shortlist to produce negotiation mock data

---

## Data Flow

### Live Mode (Backend Online)

```
App.tsx (on mount)
  ├── checkHealth()              → apiOnline = true
  └── getRequestIds()            → setCases(liveCases built from real IDs)

handleOpenFlow(case)
  └── streamRequest()
      ├── SSE events → setLiveStageStatuses → FlowDetail animates nodes
      └── final event → sourcingDecisionToFlow() → setCustomFlowsByRequest
                     → FlowDetail shows real agent data

handleCreateRequest(draft)
  ├── buildFlowFromDraft()       → setCustomFlowsByRequest (immediate local flow)
  └── createRequest()            → POST /requests (fire-and-forget, persists to PostgreSQL)

FlowDetail (on activeCase change)
  └── getRawRequest(id)          → liveRequestText displayed in RequestIntelligence

SupplierHub (on mount)
  └── getSuppliers()             → live supplier rows from PostgreSQL

PolicyHub (on mount)
  ├── getPoliciesThresholds()    → live approval thresholds
  └── getPoliciesEscalationRules() → live escalation rules
```

### Demo Mode (Backend Offline)

```
data/requests.json (raw import via ?raw)
  └── parseDatasetRequests()     → DATASET_CASES → cases state

FlowDetail
  └── getMockFlowForRequest(id)  → MOCK_FLOW_BY_REQUEST or buildDatasetFlow()

SupplierHub
  └── historical_awards.csv      → profiles built from CSV (apiLoading never resolves)

PolicyHub
  └── LOCAL_POLICIES (policies.json) → static thresholds + escalation rules
```

The transition between modes is automatic — `App.tsx` calls `checkHealth()` on mount and sets `apiOnline`. Components that call the API do so inside `try/catch` and keep local fallback data unchanged on failure.

---

## FlowDetail: Stage Status Derivation

`FlowDetail` derives stage colours for the Control Tower nodes from one of two sources:

```ts
// During streaming: use live SSE statuses
// After streaming: derive from case.status (static map)
const stageStatuses = liveStageStatuses ?? STAGE_STATUS_MAP[activeCase.status];
```

`STAGE_STATUS_MAP` is a static table keyed by `Case['status']`:

| Case status | intelligence | governance | sourcing | decision |
|---|---|---|---|---|
| `decision_ready` | success | success | success | success |
| `escalation_required` | success | warning | success | warning |
| `awaiting_clarification` | warning | pending | pending | pending |
| `cannot_proceed` | success | error | pending | error |

The `isStreaming` boolean (`liveStageStatuses !== null`) drives the amber "Processing — Gemini agent running…" subtitle in CaseBanner.

---

## SupplierHub: Live Data Loading

```ts
// On mount: fetch from API
useEffect(() => {
  getSuppliers()
    .then(({ suppliers }) => setApiRows(suppliers))
    .finally(() => setApiLoading(false));
}, []);

// selectedId auto-syncs when profiles first populate
useEffect(() => {
  if (!selectedId && profiles.length > 0) setSelectedId(profiles[0].supplier_id);
}, [profiles]);
```

Awards data (historical win rates, contract counts) is still derived from `historical_awards.csv` as no backend endpoint exists for this data.

---

## PolicyHub: Live Data Loading

```ts
// On mount: fetch thresholds + escalation rules in parallel
useEffect(() => {
  Promise.all([getPoliciesThresholds(), getPoliciesEscalationRules()])
    .then(([{ approval_thresholds }, { escalation_rules }]) => {
      setPolicies(prev => ({ ...prev, approval_thresholds, escalation_rules }));
    })
    .catch(() => { /* keep LOCAL_POLICIES */ });
}, []);
```

`preferred_suppliers`, `restricted_suppliers`, `category_rules`, and `geography_rules` come from `data/policies.json` (no backend endpoint for these).

---

## Type Definitions (`src/types.ts` + `src/lib/api.ts`)

### Frontend Types (`types.ts`)

| Type | Description |
|---|---|
| `Case` | A single sourcing request as shown in the pipeline. Contains `request_id`, `scenario`, `status`, `confidence`, `category_l2`, `country`, `budget_amount`, `currency`. |
| `RequestFlowBundle` | All data needed to render FlowDetail. Contains `interpretation`, `suppliers`, `escalations`, `negotiation`. |
| `NewRequestDraft` | Form data for creating a new request. |
| `StageId` | `'intelligence' \| 'governance' \| 'sourcing' \| 'decision'` — re-exported from `api.ts` |
| `StageStatus` | `'success' \| 'active' \| 'warning' \| 'error' \| 'pending'` — re-exported from `api.ts` |

### Backend Types (`api.ts`)

| Type | Description |
|---|---|
| `SourcingDecision` | Full backend response from `/process` or `/process/stream` final event. |
| `BackendRequestInterpretation` | NLP extraction result. |
| `BackendPolicyEvaluation` | Threshold + supplier + rules evaluation. |
| `BackendSupplierInShortlist` | One ranked supplier with all scoring fields. |
| `BackendEscalation` | One active escalation rule instance. |
| `BackendRecommendation` | Final proceed/cannot_proceed decision with rationale. |
| `StageEvent` | Union of all SSE event shapes emitted during streaming. |
