/**
 * Agent Pipeline Orchestrator
 *
 * Azure Function: POST /agent/process/{requestId}
 *
 * Runs all 4 agents in sequence and saves the result to agent_results.
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { query } from '../db';
import { runRequestIntelAgent } from './agentIntel';
import { runPolicyGovernanceAgent } from './agentPolicy';
import { runSupplierArenaAgent } from './agentSuppliers';
import { runDecisionAuditAgent } from './agentDecision';

function jsonResponse(body: unknown, status = 200): HttpResponseInit {
  return { status, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

/**
 * Core pipeline logic. Can be called directly (fire-and-forget) from other functions.
 * Runs all 4 agents, persists results, and updates request status.
 */
export async function runAgentPipelineAsync(requestId: string, ctx: InvocationContext): Promise<void> {
  const startMs = Date.now();
  ctx.log(`[agentProcess] Starting 4-agent pipeline for ${requestId}`);

  ctx.log('[agentProcess] Agent 1: Request Intelligence');
  const intel = await runRequestIntelAgent(requestId);
  const interpretation = intel.request_interpretation as unknown as Record<string, unknown>;
  const validation = intel.validation as unknown as Record<string, unknown>;

  ctx.log('[agentProcess] Agent 2: Policy Governance');
  const policyResult = await runPolicyGovernanceAgent(interpretation, validation);
  const policyEvaluation = policyResult.policy_evaluation as unknown as Record<string, unknown>;

  ctx.log('[agentProcess] Agent 3: Supplier Arena');
  const supplierResult = await runSupplierArenaAgent(interpretation, policyEvaluation);
  const supplierArena = supplierResult as unknown as Record<string, unknown>;

  ctx.log('[agentProcess] Agent 4: Decision & Audit');
  const decisionResult = await runDecisionAuditAgent(interpretation, validation, policyEvaluation, supplierArena);

  const processingTimeMs = Date.now() - startMs;

  await query(
    `INSERT INTO agent_results
       (request_id, agent_model, request_interpretation, validation, policy_evaluation,
        supplier_shortlist, suppliers_excluded, escalations, recommendation, audit_trail,
        status, processing_time_ms)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     ON CONFLICT (request_id) DO UPDATE SET
       agent_model            = EXCLUDED.agent_model,
       request_interpretation = EXCLUDED.request_interpretation,
       validation             = EXCLUDED.validation,
       policy_evaluation      = EXCLUDED.policy_evaluation,
       supplier_shortlist     = EXCLUDED.supplier_shortlist,
       suppliers_excluded     = EXCLUDED.suppliers_excluded,
       escalations            = EXCLUDED.escalations,
       recommendation         = EXCLUDED.recommendation,
       audit_trail            = EXCLUDED.audit_trail,
       status                 = EXCLUDED.status,
       processing_time_ms     = EXCLUDED.processing_time_ms,
       processed_at           = NOW()`,
    [
      requestId,
      process.env.AGENT_MODEL || 'gpt-5.2-chat',
      JSON.stringify(interpretation),
      JSON.stringify(validation),
      JSON.stringify(policyEvaluation),
      JSON.stringify(supplierResult.supplier_shortlist),
      JSON.stringify(supplierResult.suppliers_excluded),
      JSON.stringify(decisionResult.escalations),
      JSON.stringify(decisionResult.recommendation),
      JSON.stringify(decisionResult.audit_trail),
      'completed',
      processingTimeMs,
    ],
  );

  const finalStatus = String((decisionResult.recommendation as any)?.final_status || 'completed');
  const dbStatus = finalStatus === 'escalated' ? 'escalated' : finalStatus === 'pending_approval' ? 'pending_approval' : 'completed';
  await query('UPDATE requests SET status = $1 WHERE request_id = $2', [dbStatus, requestId]).catch(() => {});

  ctx.log(`[agentProcess] Pipeline complete in ${processingTimeMs}ms`);
}

async function handler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  const requestId = req.params.requestId as string;
  if (!requestId) return jsonResponse({ error: 'requestId required' }, 400);

  try {
    await runAgentPipelineAsync(requestId, ctx);
    return jsonResponse({ request_id: requestId, status: 'completed' });
  } catch (err: any) {
    ctx.error('[agentProcess]', err);
    return jsonResponse({ error: err.message || 'pipeline_error', request_id: requestId }, 500);
  }
}

app.http('agentProcess', {
  methods: ['POST'],
  route: 'agent/process/{requestId}',
  authLevel: 'anonymous',
  handler,
});
