/**
 * Agent Results — CRUD
 *
 * Azure Functions:
 *   GET  /agent/results           — list all results
 *   GET  /agent/results/{requestId} — get one result
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { query } from '../db';

function jsonResponse(body: unknown, status = 200): HttpResponseInit {
  return { status, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

async function listResults(_req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  try {
    const rows = await query(
      `SELECT id, request_id, processed_at, agent_model, status, processing_time_ms, recommendation
       FROM agent_results ORDER BY processed_at DESC LIMIT 100`,
    );
    return jsonResponse(rows);
  } catch (err: any) {
    ctx.error('[agentResultsList]', err);
    return jsonResponse({ error: err.message }, 500);
  }
}

async function getResult(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  const requestId = req.params.requestId as string;
  if (!requestId) return jsonResponse({ error: 'requestId required' }, 400);
  try {
    const rows = await query('SELECT * FROM agent_results WHERE request_id = $1', [requestId]);
    if (!rows.length) return jsonResponse({ error: 'not_found' }, 404);
    return jsonResponse(rows[0]);
  } catch (err: any) {
    ctx.error('[agentResultsGet]', err);
    return jsonResponse({ error: err.message }, 500);
  }
}

app.http('agentResultsList', {
  methods: ['GET'],
  route: 'agent/results',
  authLevel: 'anonymous',
  handler: listResults,
});

app.http('agentResultsGet', {
  methods: ['GET'],
  route: 'agent/results/{requestId}',
  authLevel: 'anonymous',
  handler: getResult,
});
