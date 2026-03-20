/**
 * Agent 1 — Request Intelligence
 *
 * Azure Function: POST /agent/intel
 *
 * Extracts structured data from a procurement request:
 *   - category classification (L1 / L2)
 *   - delivery countries, quantity, budget
 *   - urgency, language, preferred supplier
 *   - validation issues
 *
 * Tools: fetch_request · fetch_categories · fetch_historical_awards
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { z } from 'zod';
import { buildLLM } from '../agents/shared';
import { query } from '../db';

// ── Zod response schema ────────────────────────────────────────────────────
const IssueSchema = z.object({
  issue_id: z.string(),
  severity: z.enum(['critical', 'high', 'medium', 'low']),
  type: z.string(),
  description: z.string(),
  action_required: z.string(),
});

export const RequestIntelSchema = z.object({
  request_interpretation: z.object({
    request_id: z.string(),
    requester: z.string().optional(),
    category_l1: z.string(),
    category_l2: z.string(),
    description: z.string(),
    quantity: z.number().nullable(),
    unit_of_measure: z.string().optional(),
    budget_amount: z.number().nullable(),
    currency: z.string(),
    delivery_countries: z.array(z.string()),
    days_until_required: z.number().nullable(),
    urgency_level: z.enum(['critical', 'high', 'medium', 'low']),
    preferred_supplier_stated: z.string().nullable(),
    incumbent_supplier: z.string().nullable(),
    original_language: z.string(),
    translated_summary: z.string().nullable(),
  }),
  validation: z.object({
    completeness: z.enum(['pass', 'fail']),
    issues_detected: z.array(IssueSchema),
  }),
});

export type RequestIntelResult = z.infer<typeof RequestIntelSchema>;

// ── Gather-then-Synthesize (no agent loop) ────────────────────────────────
const TODAY = '2026-03-19';

const SYSTEM = `You are the Request Intelligence Agent for ChainIQ. TODAY = ${TODAY}.

Extract and validate all procurement parameters from the data provided.

## CLASSIFICATION RULES
- category_l1: IT | Facilities | Professional Services | Marketing
- laptop/server/software/docking → IT; cleaning/maintenance/furniture → Facilities; consulting/legal/audit → Professional Services; advertising/media/design → Marketing
- delivery_countries: 2-letter ISO codes
- days_until_required: compute from TODAY; null if no date
- urgency: critical=<3 days, high=3-7, medium=8-30, low=30+

## VALIDATION — add an issue for each problem found:
- V-001 critical: budget_amount is null
- V-002 critical: quantity is null
- V-003 high: delivery_countries is empty
- V-004 high: required_by date is in the past
- V-005 medium: category_l2 not in categories list
- V-006 medium: currency not EUR/CHF/USD
- V-007 low: no preferred supplier stated

completeness = "pass" if zero critical/high issues.`;

export async function runRequestIntelAgent(requestId: string): Promise<RequestIntelResult> {
  // Fetch request + categories in parallel
  const [requestRows, categories] = await Promise.all([
    query(
      `SELECT r.*, array_agg(dc.country) FILTER (WHERE dc.country IS NOT NULL) AS delivery_countries
       FROM requests r
       LEFT JOIN request_delivery_countries dc ON r.request_id = dc.request_id
       WHERE r.request_id = $1 GROUP BY r.request_id`,
      [requestId],
    ),
    query('SELECT DISTINCT category_l1, category_l2 FROM categories ORDER BY category_l1, category_l2'),
  ]);

  const raw = requestRows[0] as any;
  const requestData = raw ? {
    ...raw,
    budget_amount: raw.budget_amount != null ? parseFloat(raw.budget_amount) : null,
    quantity: raw.quantity != null ? parseInt(raw.quantity, 10) : null,
    delivery_countries: Array.isArray(raw.delivery_countries) ? raw.delivery_countries.filter(Boolean) : [],
  } : null;

  // Fetch historical awards for the request's category + primary country
  const cat2 = raw?.category_l2 || '';
  const countries: string[] = requestData?.delivery_countries ?? [];
  const primaryCountry = countries[0] || raw?.country || 'DE';
  const history = await query(
    `SELECT ha.request_id, ha.supplier_id, s.supplier_name, ha.total_value, ha.currency,
            ha.country, ha.award_date, ha.awarded
     FROM historical_awards ha
     JOIN suppliers s ON ha.supplier_id = s.supplier_id
     WHERE LOWER(ha.category_l2) = LOWER($1) AND UPPER(ha.country) = UPPER($2)
     ORDER BY ha.award_date DESC LIMIT 5`,
    [cat2, primaryCountry],
  ).then((rows) => rows.map((r: any) => ({ ...r, total_value: parseFloat(r.total_value) })));

  const llm = buildLLM();
  const structured = llm.withStructuredOutput(RequestIntelSchema);
  const result = await structured.invoke([
    { role: 'system', content: SYSTEM },
    { role: 'user', content: `## REQUEST DATA\n${JSON.stringify(requestData, null, 2)}\n\n## VALID CATEGORIES\n${JSON.stringify(categories)}\n\n## HISTORICAL AWARDS (same category + country)\n${JSON.stringify(history)}\n\nFill the structured output for request_id = ${requestId}.` },
  ]);

  return result as RequestIntelResult;
}

// ── Azure Function HTTP Trigger ────────────────────────────────────────────
async function handler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  try {
    const body = await req.json() as any;
    const requestId: string = body?.requestId || req.params.requestId;
    if (!requestId) return { status: 400, body: JSON.stringify({ error: 'requestId required' }) };

    ctx.log(`[agentIntel] Processing ${requestId}`);
    const result = await runRequestIntelAgent(requestId);
    return { status: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result) };
  } catch (err: any) {
    ctx.error('[agentIntel]', err);
    return { status: 500, body: JSON.stringify({ error: err.message }) };
  }
}

app.http('agentIntel', {
  methods: ['POST'],
  route: 'agent/intel',
  authLevel: 'anonymous',
  handler,
});
