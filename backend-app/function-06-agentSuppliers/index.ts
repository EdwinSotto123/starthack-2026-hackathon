/**
 * Agent 3 — Supplier Arena
 *
 * Azure Function: POST /agent/suppliers
 *
 * Scores and ranks all eligible suppliers:
 *   composite = Price×0.40 + Quality×0.30 + ESG×0.20 + (100-Risk)×0.10
 *
 * Tools: find_eligible_suppliers · get_supplier_pricing · get_supplier_history ·
 *        get_supplier_detail · search_procurement_documents (RAG)
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { z } from 'zod';
import { buildLLM } from '../agents/shared';
import { query } from '../db';

// ── Country → Pricing Region ───────────────────────────────────────────────
const COUNTRY_TO_REGION: Record<string, string> = {
  DE: 'EU', AT: 'EU', NL: 'EU', BE: 'EU', FR: 'EU', IT: 'EU', ES: 'EU', PL: 'EU',
  UK: 'EU', CH: 'EU',   // CH and UK use EU pricing region in DB
  US: 'US', CA: 'US', MX: 'US',
  AE: 'MEA', SA: 'MEA',
  AU: 'APAC', NZ: 'APAC', SG: 'APAC', JP: 'APAC',
};

// ── Zod response schema ────────────────────────────────────────────────────
const SupplierEntrySchema = z.object({
  rank: z.number(),
  supplier_id: z.string(),
  supplier_name: z.string(),
  composite_score: z.number(),
  price_score: z.number(),
  quality_score: z.number(),
  esg_score: z.number(),
  risk_score: z.number(),
  unit_price: z.number(),
  currency: z.string(),
  total_price: z.number(),
  lead_time_days: z.number().nullable(),
  capacity_per_month: z.number().nullable(),
  covers_quantity: z.boolean(),
  previous_awards_count: z.number(),
  notes: z.string().optional(),
});

export const SupplierArenaSchema = z.object({
  supplier_shortlist: z.array(SupplierEntrySchema),
  suppliers_excluded: z.array(z.object({
    supplier_id: z.string(),
    supplier_name: z.string(),
    reason: z.string(),
    detail: z.string(),
  })),
  scoring_metadata: z.object({
    pricing_region: z.string(),
    quantity: z.number(),
    min_unit_price_in_set: z.number().nullable(),
    rag_guidance_applied: z.string().optional(),
    total_eligible_evaluated: z.number(),
  }),
});

export type SupplierArenaResult = z.infer<typeof SupplierArenaSchema>;

// ── Gather-then-Synthesize ─────────────────────────────────────────────────
function buildSystem(interpretation: unknown, policyEvaluation: unknown): string {
  return `You are the Supplier Arena Agent for ChainIQ.

Score and rank ALL eligible suppliers. Top ≤ 5 in shortlist.

## COMPOSITE SCORING FORMULA
composite = (price_score × 0.40) + (quality_score × 0.30) + (esg_score × 0.20) + ((100 - risk_score) × 0.10)
price_score = 100 × (min_unit_price_in_set / this_supplier_unit_price)  → cheapest supplier = 100
quality_score, esg_score are 0-100. risk_score 0-100 (lower = better), invert.
Round all scores to 2 decimal places.

## REGION MAP
DE/AT/NL/BE/FR/IT/ES/PL = EU | UK = UK | CH = CH | US/CA/MX = NA | AE/SA = ME | AU/NZ/SG/JP = APAC

## REQUEST INTERPRETATION
${JSON.stringify(interpretation, null, 2)}

## POLICY EVALUATION
${JSON.stringify(policyEvaluation, null, 2)}

Exclude any supplier flagged as prohibited in policy evaluation.
EXCLUSION REASONS: prohibited | capacity | no_pricing | missing_data

Fill the structured output.`;
}

export async function runSupplierArenaAgent(
  interpretation: Record<string, unknown>,
  policyEvaluation: Record<string, unknown>,
): Promise<SupplierArenaResult> {
  const deliveryCountries = Array.isArray(interpretation.delivery_countries)
    ? (interpretation.delivery_countries as string[]).filter(Boolean)
    : [];
  const primaryCountry = deliveryCountries[0] || String(interpretation.country || 'DE');
  const pricingRegion = COUNTRY_TO_REGION[primaryCountry.toUpperCase()] || 'EU';
  const category_l2 = String(interpretation.category_l2 || '');
  const quantity = Number(interpretation.quantity) || 1;

  // Step 1: find eligible suppliers for this region + category
  const eligibleSuppliers: any[] = await query(
    `SELECT sc.supplier_id, s.supplier_name, s.country_hq, sc.quality_score, sc.esg_score,
            sc.risk_score, sc.capacity_per_month, sc.is_restricted
     FROM supplier_categories sc
     JOIN suppliers s ON sc.supplier_id = s.supplier_id
     WHERE s.contract_status = 'active'
       AND LOWER(sc.category_l2) = LOWER($1)
       AND sc.supplier_id IN (
         SELECT supplier_id FROM pricing
         WHERE LOWER(category_l2) = LOWER($1)
           AND UPPER(region) = UPPER($2)
       )
     ORDER BY sc.supplier_id`,
    [category_l2, pricingRegion],
  ).then((rows) => rows.map((r: any) => ({
    ...r,
    quality_score: parseFloat(r.quality_score),
    esg_score: parseFloat(r.esg_score),
    risk_score: parseFloat(r.risk_score),
    capacity_per_month: r.capacity_per_month != null ? parseInt(r.capacity_per_month, 10) : null,
  })));

  // Step 2: fetch pricing + history for all suppliers in parallel
  const [pricingResults, historyResults] = await Promise.all([
    Promise.all(
      eligibleSuppliers.map((s) =>
        query(
          `SELECT pricing_id, unit_price, currency, min_quantity, max_quantity, standard_lead_time_days
           FROM pricing
           WHERE UPPER(supplier_id) = UPPER($1)
             AND LOWER(category_l2) = LOWER($2)
             AND UPPER(region) = UPPER($3)
             AND min_quantity <= $4
             AND max_quantity >= $4
           ORDER BY unit_price LIMIT 1`,
          [s.supplier_id, category_l2, pricingRegion, quantity],
        ).then((rows) => {
          if (rows.length) return { supplier_id: s.supplier_id, pricing: rows.map((r: any) => ({ ...r, unit_price: parseFloat(r.unit_price) })) };
          // fallback: any price band
          return query(
            `SELECT pricing_id, unit_price, currency, min_quantity, max_quantity, standard_lead_time_days
             FROM pricing WHERE UPPER(supplier_id) = UPPER($1)
               AND LOWER(category_l2) = LOWER($2) AND UPPER(region) = UPPER($3)
             ORDER BY min_quantity`,
            [s.supplier_id, category_l2, pricingRegion],
          ).then((r2) => ({ supplier_id: s.supplier_id, pricing: r2.map((r: any) => ({ ...r, unit_price: parseFloat(r.unit_price) })) }));
        }),
      ),
    ),
    Promise.all(
      eligibleSuppliers.map((s) =>
        query(
          `SELECT award_id, request_id, award_date, total_value, currency, country, awarded
           FROM historical_awards
           WHERE UPPER(supplier_id) = UPPER($1) AND LOWER(category_l2) = LOWER($2)
           ORDER BY award_date DESC LIMIT 5`,
          [s.supplier_id, category_l2],
        ).then((rows) => ({
          supplier_id: s.supplier_id,
          history: rows.map((r: any) => ({ ...r, total_value: parseFloat(r.total_value) })),
        })),
      ),
    ),
  ]);

  // Step 3: RAG search for procurement guidance
  let ragDocs: any[] = [];
  try {
    const endpoint = process.env.AZURE_SEARCH_ENDPOINT || '';
    const key = process.env.AZURE_SEARCH_KEY || '';
    if (endpoint && key) {
      const { SearchClient, AzureKeyCredential } = await import('@azure/search-documents');
      const indexName = process.env.AZURE_SEARCH_INDEX || 'chainiq-documents';
      const client = new SearchClient(endpoint, indexName, new AzureKeyCredential(key));
      const res = await client.search(`${category_l2} supplier procurement`, { top: 4, select: ['id', 'content', 'fileName'] });
      for await (const r of res.results) {
        const doc = r.document as any;
        ragDocs.push({ id: doc.id, content: (doc.content || '').slice(0, 600) });
      }
    }
  } catch (_) { /* RAG optional */ }

  // Combine supplier data for LLM synthesis
  const suppliersWithData = eligibleSuppliers.map((s) => ({
    ...s,
    pricing: pricingResults.find((p) => p.supplier_id === s.supplier_id)?.pricing || [],
    previous_awards_count: historyResults.find((h) => h.supplier_id === s.supplier_id)?.history.length || 0,
    history_sample: (historyResults.find((h) => h.supplier_id === s.supplier_id)?.history || []).slice(0, 3),
  }));

  const llm = buildLLM();
  const structured = llm.withStructuredOutput(SupplierArenaSchema);
  const result = await structured.invoke([
    { role: 'system', content: buildSystem(interpretation, policyEvaluation) },
    {
      role: 'user',
      content: `## PRICING REGION\n${pricingRegion}\n\n## ELIGIBLE SUPPLIERS (with pricing and history)\n${JSON.stringify(suppliersWithData, null, 2)}\n\n## RAG GUIDANCE\n${JSON.stringify(ragDocs)}\n\nScore and rank. Fill the structured output schema.`,
    },
  ]);

  return result as SupplierArenaResult;
}

// ── Azure Function HTTP Trigger ────────────────────────────────────────────
async function handler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  try {
    const body = await req.json() as any;
    if (!body?.interpretation) return { status: 400, body: JSON.stringify({ error: 'interpretation required' }) };
    ctx.log('[agentSuppliers] Running supplier arena agent');
    const result = await runSupplierArenaAgent(body.interpretation, body.policyEvaluation || {});
    return { status: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result) };
  } catch (err: any) {
    ctx.error('[agentSuppliers]', err);
    return { status: 500, body: JSON.stringify({ error: err.message }) };
  }
}

app.http('agentSuppliers', {
  methods: ['POST'],
  route: 'agent/suppliers',
  authLevel: 'anonymous',
  handler,
});
