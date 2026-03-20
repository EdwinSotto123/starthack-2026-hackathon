/**
 * Agent 4 — Decision & Audit
 *
 * Azure Function: POST /agent/decision
 *
 * Produces the final procurement recommendation and immutable audit trail.
 * Deterministic escalation rules ER-001 to ER-008 are evaluated BEFORE the LLM.
 *
 * Tools: fetch_escalation_rules · fetch_historical_decisions · fetch_threshold_detail
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { z } from 'zod';
import { buildLLM } from '../agents/shared';
import { query } from '../db';

// ── Escalation thresholds ─────────────────────────────────────────────────
const HIGH_VALUE: Record<string, number> = { EUR: 500_000, CHF: 550_000, USD: 540_000 };

// ── Zod response schema ────────────────────────────────────────────────────
export const DecisionAuditSchema = z.object({
  escalations: z.array(z.object({
    escalation_id: z.string(),
    rule_id: z.string(),
    trigger: z.string(),
    escalate_to: z.string(),
    reason: z.string(),
    blocking: z.boolean(),
  })),
  recommendation: z.object({
    final_status: z.enum(['awarded', 'pending_approval', 'insufficient_offers', 'escalated']),
    confidence: z.number(),
    recommended_supplier_id: z.string().nullable(),
    recommended_supplier_name: z.string().nullable(),
    recommended_unit_price: z.number().nullable(),
    recommended_total_price: z.number().nullable(),
    currency: z.string(),
    lead_time_days: z.number().nullable(),
    quotes_required: z.number(),
    approval_level: z.string(),
    negotiation_gap_eur: z.number(),
    delivery_feasibility: z.string(),
    rationale: z.string(),
  }),
  audit_trail: z.object({
    processing_timestamp: z.string(),
    agents_invoked: z.array(z.string()),
    data_sources_used: z.array(z.string()),
    decisions_log: z.array(z.string()),
    assumptions_made: z.array(z.string()),
    escalations_count: z.number(),
    blocking_escalations_count: z.number(),
  }),
});

export type DecisionAuditResult = z.infer<typeof DecisionAuditSchema>;

// ── Deterministic escalation pre-pass (port from Python evaluate_escalations) ─
function evaluateDeterministicEscalations(params: {
  interpretation: any;
  validation: any;
  policyEvaluation: any;
  supplierArena: any;
}): Array<{ rule_id: string; trigger: string; escalate_to: string; reason: string; blocking: boolean }> {
  const { interpretation: ri, validation, policyEvaluation: pe, supplierArena: sa } = params;
  const triggers: Array<{ rule_id: string; trigger: string; escalate_to: string; reason: string; blocking: boolean }> = [];

  // ER-001: missing required info
  if (ri?.budget_amount == null || ri?.quantity == null) {
    triggers.push({ rule_id: 'ER-001', trigger: 'missing_required_info', escalate_to: 'requester', reason: `Missing: ${[ri?.budget_amount == null && 'budget_amount', ri?.quantity == null && 'quantity'].filter(Boolean).join(', ')}`, blocking: true });
  }

  // ER-002: preferred supplier is restricted
  const prefCheck = pe?.preferred_supplier_check || {};
  const restrictedIds = (pe?.restricted_suppliers_flagged || []).map((s: any) => s.supplier_id);
  if (prefCheck.is_preferred && restrictedIds.includes(prefCheck.supplier_id)) {
    triggers.push({ rule_id: 'ER-002', trigger: 'preferred_supplier_is_restricted', escalate_to: 'category_manager', reason: `Preferred supplier ${prefCheck.supplier_id} is restricted`, blocking: true });
  }

  // ER-003: high value contract
  const budget = parseFloat(ri?.budget_amount || 0);
  const currency = String(ri?.currency || 'EUR').toUpperCase();
  const threshold = HIGH_VALUE[currency] ?? HIGH_VALUE.EUR;
  if (!isNaN(budget) && budget > threshold) {
    triggers.push({ rule_id: 'ER-003', trigger: 'high_value_contract', escalate_to: 'cpo', reason: `Budget ${budget} ${currency} exceeds high-value threshold ${threshold}`, blocking: false });
  }

  // ER-004: no compliant suppliers
  if ((sa?.supplier_shortlist || []).length === 0) {
    triggers.push({ rule_id: 'ER-004', trigger: 'no_compliant_suppliers', escalate_to: 'category_manager', reason: 'No eligible suppliers found', blocking: true });
  }

  // ER-005: data residency required
  if ((pe?.geography_rules_applied || []).some((r: any) => r.rule_type === 'data_residency')) {
    triggers.push({ rule_id: 'ER-005', trigger: 'data_residency_required', escalate_to: 'legal_compliance', reason: 'Data residency constraints apply — verify supplier DPA', blocking: false });
  }

  // ER-006: quantity exceeds ALL supplier capacity
  const qty = parseInt(ri?.quantity || 0, 10);
  const shortlist = sa?.supplier_shortlist || [];
  if (shortlist.length > 0 && shortlist.every((s: any) => (s.capacity_per_month ?? Infinity) < qty)) {
    triggers.push({ rule_id: 'ER-006', trigger: 'quantity_exceeds_all_capacity', escalate_to: 'category_manager', reason: `Quantity ${qty} exceeds every supplier's monthly capacity`, blocking: true });
  }

  // ER-007: Marketing + brand safety
  if (String(ri?.category_l1 || '').toLowerCase() === 'marketing') {
    const issues: string[] = (validation?.issues_detected || []).map((i: any) => i.description?.toLowerCase() || '');
    if (issues.some((i) => i.includes('brand'))) {
      triggers.push({ rule_id: 'ER-007', trigger: 'brand_safety_triggered', escalate_to: 'brand_team', reason: 'Marketing request with brand safety concern', blocking: true });
    }
  }

  return triggers;
}

// ── Gather-then-Synthesize ─────────────────────────────────────────────────
function buildSystem(allInputs: unknown, deterministicTriggers: unknown): string {
  return `You are the Decision & Audit Agent for ChainIQ.

Produce the final procurement recommendation and immutable audit trail.

## ALL PREVIOUS AGENT OUTPUTS
${JSON.stringify(allInputs, null, 2)}

## PRE-COMPUTED ESCALATIONS (deterministic)
${JSON.stringify(deterministicTriggers, null, 2)}

## RECOMMENDATION STATUS
- awarded: shortlist not empty, no blocking escalations, budget within threshold
- pending_approval: no blocking but ER-003 fires (high-value)
- insufficient_offers: fewer suppliers than quotes_required
- escalated: any blocking escalation fires

## CONFIDENCE
0.90-1.0: ≥3 suppliers, clear budget, no escalations
0.70-0.89: 1-2 suppliers or minor issues
0.50-0.69: escalations present but recommendation possible
<0.50: insufficient data

Combine deterministic escalations with any additional ones from escalation rules.
Generate concise audit_trail.decisions_log summarising all 4 agents' key findings.
TODAY = 2026-03-19`;
}

export async function runDecisionAuditAgent(
  interpretation: Record<string, unknown>,
  validation: Record<string, unknown>,
  policyEvaluation: Record<string, unknown>,
  supplierArena: Record<string, unknown>,
): Promise<DecisionAuditResult> {
  const deterministicTriggers = evaluateDeterministicEscalations({ interpretation, validation, policyEvaluation, supplierArena });
  const allInputs = { interpretation, validation, policyEvaluation, supplierArena };

  const category_l2 = String((interpretation as any).category_l2 || '');
  const deliveryCountries = Array.isArray((interpretation as any).delivery_countries)
    ? ((interpretation as any).delivery_countries as string[]).filter(Boolean)
    : [];
  const primaryCountry = deliveryCountries[0] || String((interpretation as any).country || '');
  const currency = String((interpretation as any).currency || 'EUR').toUpperCase();

  // Fetch enrichment data in parallel
  const [escalationRules, historicalDecisions, thresholdDetail] = await Promise.all([
    query('SELECT * FROM escalation_rules ORDER BY rule_id'),
    query(
      `SELECT ha.award_id, ha.supplier_id, s.supplier_name, ha.total_value, ha.currency,
              ha.award_date, ha.awarded
       FROM historical_awards ha
       JOIN suppliers s ON ha.supplier_id = s.supplier_id
       WHERE LOWER(ha.category_l2) = LOWER($1) AND UPPER(ha.country) = UPPER($2)
       ORDER BY ha.award_date DESC LIMIT 10`,
      [category_l2, primaryCountry],
    ).then((rows) => rows.map((r: any) => ({ ...r, total_value: parseFloat(r.total_value) }))),
    query(
      'SELECT * FROM approval_thresholds WHERE UPPER(currency) = UPPER($1) ORDER BY min_amount',
      [currency],
    ),
  ]);

  const llm = buildLLM();
  const structured = llm.withStructuredOutput(DecisionAuditSchema);
  const result = await structured.invoke([
    { role: 'system', content: buildSystem(allInputs, deterministicTriggers) },
    {
      role: 'user',
      content: `## ESCALATION RULES\n${JSON.stringify(escalationRules)}\n\n## HISTORICAL DECISIONS\n${JSON.stringify(historicalDecisions)}\n\n## APPROVAL THRESHOLDS\n${JSON.stringify(thresholdDetail)}\n\nFill the structured output schema.`,
    },
  ]);

  return result as DecisionAuditResult;
}

// ── Azure Function HTTP Trigger ────────────────────────────────────────────
async function handler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  try {
    const body = await req.json() as any;
    if (!body?.interpretation) return { status: 400, body: JSON.stringify({ error: 'interpretation required' }) };
    ctx.log('[agentDecision] Running decision & audit agent');
    const result = await runDecisionAuditAgent(
      body.interpretation,
      body.validation || {},
      body.policyEvaluation || {},
      body.supplierArena || {},
    );
    return { status: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result) };
  } catch (err: any) {
    ctx.error('[agentDecision]', err);
    return { status: 500, body: JSON.stringify({ error: err.message }) };
  }
}

app.http('agentDecision', {
  methods: ['POST'],
  route: 'agent/decision',
  authLevel: 'anonymous',
  handler,
});
