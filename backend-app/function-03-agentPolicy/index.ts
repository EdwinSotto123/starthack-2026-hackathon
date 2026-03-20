/**
 * Agent 2 — Policy Governance
 *
 * Azure Function: POST /agent/policy
 *
 * Evaluates all procurement policies:
 *   - Approval threshold matching
 *   - Preferred / restricted supplier checks
 *   - Category-specific rules
 *   - Geography / data-residency rules
 *   - Escalation trigger identification
 *
 * Tools: fetch_approval_thresholds · fetch_preferred_suppliers ·
 *        fetch_restricted_suppliers · fetch_category_rules ·
 *        fetch_geography_rules · fetch_escalation_rules
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { z } from 'zod';
import { buildLLM } from '../agents/shared';
import { query } from '../db';

// ── Zod response schema ────────────────────────────────────────────────────
export const PolicyGovSchema = z.object({
  policy_evaluation: z.object({
    approval_threshold: z.object({
      rule_applied: z.string(),
      threshold_band: z.string(),
      quotes_required: z.number(),
      managed_by: z.array(z.string()),
      deviation_approval: z.array(z.string()),
    }),
    preferred_supplier_check: z.object({
      supplier_mentioned: z.string().nullable(),
      is_preferred: z.boolean(),
      covers_delivery_country: z.boolean(),
      region_scope: z.array(z.string()).nullable(),
      policy_note: z.string().nullable(),
    }),
    restricted_suppliers_flagged: z.array(z.object({
      supplier_id: z.string(),
      supplier_name: z.string(),
      restriction_scope: z.array(z.string()),
      restriction_reason: z.string(),
    })),
    category_rules_applied: z.array(z.object({
      rule_id: z.string(),
      rule_type: z.string(),
      rule_text: z.string(),
      impact: z.string(),
    })),
    geography_rules_applied: z.array(z.object({
      rule_id: z.string(),
      rule_type: z.string(),
      rule_text: z.string(),
      impact: z.string(),
    })),
    escalation_triggers_identified: z.array(z.object({
      rule_id: z.string(),
      trigger: z.string(),
      escalate_to: z.string(),
      reason: z.string(),
      blocking: z.boolean(),
    })),
  }),
});

export type PolicyGovResult = z.infer<typeof PolicyGovSchema>;

// ── Gather-then-Synthesize ─────────────────────────────────────────────────
function buildSystem(interpretation: unknown, validation: unknown): string {
  return `You are the Policy Governance Agent for ChainIQ.

## REQUEST INTERPRETATION
${JSON.stringify(interpretation, null, 2)}

## VALIDATION SUMMARY
${JSON.stringify(validation, null, 2)}

## RULES
- Approval threshold: find band where min_amount ≤ budget_amount ≤ max_amount
- Preferred: region_scope=null → global; ["EU"]=EU countries (DE AT NL BE FR IT ES PL); UK and CH are NOT EU
- Prohibited: scope=["all"] → globally blocked; otherwise check if delivery_country is in scope
- Escalation triggers (fire all that apply):
  ER-001: missing required info
  ER-002: preferred supplier is also restricted
  ER-003: budget > 500k EUR / 550k CHF / 540k USD
  ER-004: zero compliant suppliers
  ER-005: data_residency rule detected
  ER-006: quantity > supplier capacity
  ER-007: Marketing + brand safety
  ER-008: unregistered supplier

Fill the structured policy_evaluation schema.`;
}

export async function runPolicyGovernanceAgent(
  interpretation: Record<string, unknown>,
  validation: Record<string, unknown>,
): Promise<PolicyGovResult> {
  const currency = String(interpretation.currency || 'EUR').toUpperCase();
  const category_l2 = String(interpretation.category_l2 || '');
  const deliveryCountries = Array.isArray(interpretation.delivery_countries)
    ? (interpretation.delivery_countries as string[]).filter(Boolean)
    : [];

  // Fetch all policy data in parallel
  const [thresholds, preferred, restricted, categoryRules, escalationRules] = await Promise.all([
    query(
      `SELECT threshold_id, currency, min_amount, max_amount, quotes_required, managed_by, deviation_approval
       FROM approval_thresholds WHERE UPPER(currency) = UPPER($1) ORDER BY min_amount`,
      [currency],
    ).then((rows) => rows.map((r: any) => ({ ...r, min_amount: parseFloat(r.min_amount), max_amount: parseFloat(r.max_amount) }))),
    query(
      `SELECT ps.supplier_id, s.supplier_name, ps.category_l1, ps.category_l2, ps.region_scope, ps.policy_note
       FROM policy_preferred_suppliers ps
       JOIN suppliers s ON ps.supplier_id = s.supplier_id
       WHERE LOWER(ps.category_l2) = LOWER($1)`,
      [category_l2],
    ),
    query(
      `SELECT rs.supplier_id, s.supplier_name, rs.restriction_scope, rs.restriction_reason
       FROM policy_restricted_suppliers rs
       JOIN suppliers s ON rs.supplier_id = s.supplier_id
       WHERE LOWER(rs.category_l2) = LOWER($1)`,
      [category_l2],
    ),
    query(
      'SELECT rule_id, category_l1, category_l2, rule_type, rule_text FROM category_rules WHERE LOWER(category_l2) = LOWER($1)',
      [category_l2],
    ),
    query('SELECT rule_id, trigger_name, action, escalate_to, applies_to_currencies FROM escalation_rules ORDER BY rule_id'),
  ]);

  // Geography rules for all delivery countries (parallel)
  const geoArrays = await Promise.all(
    deliveryCountries.map((c) =>
      query(
        'SELECT rule_id, applies_to_country, applies_to_region, rule_type, rule_text FROM geography_rules WHERE UPPER(applies_to_country) = UPPER($1)',
        [c],
      ),
    ),
  );
  const geographyRules = geoArrays.flat();

  const llm = buildLLM();
  const structured = llm.withStructuredOutput(PolicyGovSchema);
  const result = await structured.invoke([
    { role: 'system', content: buildSystem(interpretation, validation) },
    {
      role: 'user',
      content: `## APPROVAL THRESHOLDS\n${JSON.stringify(thresholds)}\n\n## PREFERRED SUPPLIERS\n${JSON.stringify(preferred)}\n\n## PROHIBITED SUPPLIERS\n${JSON.stringify(restricted)}\n\n## CATEGORY RULES\n${JSON.stringify(categoryRules)}\n\n## GEOGRAPHY RULES\n${JSON.stringify(geographyRules)}\n\n## ESCALATION RULES\n${JSON.stringify(escalationRules)}\n\nFill the structured policy_evaluation schema.`,
    },
  ]);

  return result as PolicyGovResult;
}

// ── Azure Function HTTP Trigger ────────────────────────────────────────────
async function handler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  try {
    const body = await req.json() as any;
    if (!body?.interpretation) return { status: 400, body: JSON.stringify({ error: 'interpretation required' }) };
    ctx.log('[agentPolicy] Running policy governance agent');
    const result = await runPolicyGovernanceAgent(body.interpretation, body.validation || {});
    return { status: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result) };
  } catch (err: any) {
    ctx.error('[agentPolicy]', err);
    return { status: 500, body: JSON.stringify({ error: err.message }) };
  }
}

app.http('agentPolicy', {
  methods: ['POST'],
  route: 'agent/policy',
  authLevel: 'anonymous',
  handler,
});
