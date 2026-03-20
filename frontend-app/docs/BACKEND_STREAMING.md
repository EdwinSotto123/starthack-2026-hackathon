# Backend Streaming — Step-by-Step Stage Updates

## Is It Feasible?

**Yes**, but requires backend changes. The current `POST /process` is a single synchronous call that runs all 4 stages internally and returns one big `SourcingDecision` JSON after 15–30 seconds. The frontend has no visibility into intermediate progress.

To show real-time stage progression (Intelligence → Policy → Supplier Arena → Decision), the backend must emit partial results **as each stage completes**.

---

## Two Options

### Option A — Server-Sent Events (SSE) ⭐ Recommended

Add a new endpoint `POST /process/stream` that streams `text/event-stream` events, one per completed stage.

**Pros:** Simple, works over HTTP/1.1, no extra infra, browser-native `EventSource`
**Cons:** One-directional; error handling requires care

### Option B — Job Queue (Poll)

`POST /process` returns `{ job_id }` immediately. Frontend polls `GET /jobs/{job_id}` every 2s. Each poll returns current stage + partial data.

**Pros:** Stateless, resumable
**Cons:** More complex infra (needs in-memory or Redis store), higher latency

---

## Option A Implementation (SSE)

### 1. `api.py` — New streaming endpoint

```python
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from typing import AsyncGenerator
import json

app = FastAPI()

@app.post("/process/stream")
async def process_stream(body: dict):
    """Streams 4 stage events + a final result event as SSE."""
    request_id = body.get("request_id")

    async def event_stream() -> AsyncGenerator[str, None]:
        try:
            async for stage_event in agent.run_streaming(request_id):
                # Each event: {"stage": "intelligence", "status": "complete", "data": {...}}
                yield f"data: {json.dumps(stage_event)}\n\n"
        except Exception as e:
            error_event = {"stage": "error", "message": str(e)}
            yield f"data: {json.dumps(error_event)}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",   # Important for Nginx proxies
        },
    )
```

---

### 2. `agent.py` — Yield events between stages

Refactor `run()` (or create `run_streaming()`) as an `async generator` that yields after each stage:

```python
from typing import AsyncGenerator, Any

async def run_streaming(request_id: str) -> AsyncGenerator[dict[str, Any], None]:
    """Runs the 4-stage sourcing pipeline, yielding progress after each stage."""

    # ── Stage 1: Intelligence ──────────────────────────────────────────────
    yield {"stage": "intelligence", "status": "active"}

    raw_request = await fetch_request_data(request_id)
    interpretation = await interpret_request(raw_request)      # Gemini call
    validation = await validate_request(interpretation)

    yield {
        "stage": "intelligence",
        "status": "complete",
        "data": {
            "request_interpretation": interpretation,
            "validation": validation,
        },
    }

    # ── Stage 2: Policy Governance ─────────────────────────────────────────
    yield {"stage": "governance", "status": "active"}

    policy_evaluation = await evaluate_policies(interpretation)

    policy_status = "complete"
    if any(p.get("outcome") == "BLOCKED" for p in policy_evaluation.get("policies_evaluated", [])):
        policy_status = "warning"

    yield {
        "stage": "governance",
        "status": policy_status,
        "data": {"policy_evaluation": policy_evaluation},
    }

    # Early exit if hard-blocked
    if policy_evaluation.get("overall_verdict") == "BLOCKED":
        yield {
            "stage": "decision",
            "status": "error",
            "data": {"recommendation": {"decision": "CANNOT_PROCEED", "reason": "Policy block"}},
        }
        return

    # ── Stage 3: Supplier Arena ────────────────────────────────────────────
    yield {"stage": "sourcing", "status": "active"}

    supplier_shortlist, suppliers_excluded = await rank_suppliers(interpretation)

    yield {
        "stage": "sourcing",
        "status": "complete",
        "data": {
            "supplier_shortlist": supplier_shortlist,
            "suppliers_excluded": suppliers_excluded,
        },
    }

    # ── Stage 4: Decision & Audit ──────────────────────────────────────────
    yield {"stage": "decision", "status": "active"}

    escalations = await check_escalations(interpretation, policy_evaluation, supplier_shortlist)
    recommendation = await generate_recommendation(
        interpretation, policy_evaluation, supplier_shortlist, escalations
    )
    audit_trail = build_audit_trail(request_id, interpretation, recommendation)

    yield {
        "stage": "decision",
        "status": "complete",
        "data": {
            "escalations": escalations,
            "recommendation": recommendation,
            "audit_trail": audit_trail,
        },
    }

    # ── Final: Full result (same schema as POST /process) ──────────────────
    yield {
        "stage": "final",
        "status": "complete",
        "data": {
            "request_id": request_id,
            "request_interpretation": interpretation,
            "validation": validation,
            "policy_evaluation": policy_evaluation,
            "supplier_shortlist": supplier_shortlist,
            "suppliers_excluded": suppliers_excluded,
            "escalations": escalations,
            "recommendation": recommendation,
            "audit_trail": audit_trail,
        },
    }
```

---

### 3. Event Schema (per stage)

Each SSE event is a JSON object with this shape:

```ts
type StageEvent =
  | { stage: 'intelligence' | 'governance' | 'sourcing' | 'decision'; status: 'active' }
  | { stage: 'intelligence'; status: 'complete'; data: { request_interpretation: ...; validation: ... } }
  | { stage: 'governance';   status: 'complete' | 'warning'; data: { policy_evaluation: ... } }
  | { stage: 'sourcing';     status: 'complete'; data: { supplier_shortlist: ...; suppliers_excluded: ... } }
  | { stage: 'decision';     status: 'complete' | 'error'; data: { escalations: ...; recommendation: ...; audit_trail: ... } }
  | { stage: 'final';        status: 'complete'; data: SourcingDecision }
  | { stage: 'error';        message: string }
```

---

## Frontend Changes (how to consume)

Replace the `processRequest()` call in `src/lib/api.ts` and `src/App.tsx` with an `EventSource`-based function:

```ts
// src/lib/api.ts
export function streamRequest(
  requestId: string,
  onStageEvent: (event: StageEvent) => void,
  onComplete: (decision: SourcingDecision) => void,
  onError: (msg: string) => void,
): () => void {
  const url = `${API_BASE}/process/stream`;

  // EventSource doesn't support POST — use fetch with ReadableStream
  const controller = new AbortController();

  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ request_id: requestId }),
    signal: controller.signal,
  }).then(async (res) => {
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const payload: StageEvent = JSON.parse(line.slice(6));

        if (payload.stage === 'final') {
          onComplete(payload.data as SourcingDecision);
        } else if (payload.stage === 'error') {
          onError(payload.message);
        } else {
          onStageEvent(payload);
        }
      }
    }
  }).catch((err) => {
    if (err.name !== 'AbortError') onError(String(err));
  });

  // Return cleanup function
  return () => controller.abort();
}
```

In `App.tsx`, replace `processRequest()` with `streamRequest()`. As each `onStageEvent` fires, update a `stageStatuses` state map that `FlowDetail` reads to animate each stage node in real time.

---

## CORS

Ensure the FastAPI CORS middleware allows `text/event-stream`:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],          # Tighten in production
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Type"],
)
```

---

## Azure App Service Notes

Azure App Service buffers responses by default. To disable buffering for SSE:

1. Add app setting: `WEBSITE_DYNAMIC_CACHE=0`
2. Add the `X-Accel-Buffering: no` response header (already included above)
3. If using Application Gateway or Front Door, set response buffering to disabled on the backend pool

---

## Summary of Files to Change

| File | Change |
|------|--------|
| `api.py` | Add `POST /process/stream` endpoint using `StreamingResponse` |
| `agent.py` | Refactor `run()` → `run_streaming()` async generator with `yield` between stages |
| `api.py` (CORS) | Ensure `expose_headers` includes SSE headers |
| Azure Portal | Set `WEBSITE_DYNAMIC_CACHE=0` app setting |

No database, no Redis, no extra services required — pure FastAPI async generators are sufficient.
