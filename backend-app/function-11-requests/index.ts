import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { query, queryOne } from '../db';
import { runAgentPipelineAsync } from './agentProcess';

// ── GET /health ──────────────────────────────────────────────────────────────
app.http('health', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'health',
  handler: async (_req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const [suppliers] = await query('SELECT COUNT(DISTINCT supplier_id)::int as c FROM suppliers');
    const [requests] = await query('SELECT COUNT(*)::int as c FROM requests');
    const [pricing] = await query('SELECT COUNT(*)::int as c FROM pricing');
    return {
      jsonBody: {
        status: 'ok',
        suppliers_loaded: suppliers.c,
        requests_loaded: requests.c,
        pricing_rows: pricing.c,
      },
    };
  },
});

// ── GET /requests ────────────────────────────────────────────────────────────
app.http('listRequests', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'requests',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const page = parseInt(req.query.get('page') || '1', 10);
    const limit = Math.min(parseInt(req.query.get('limit') || '0', 10), 500);

    if (limit > 0) {
      const offset = (page - 1) * limit;
      const rows = await query(
        `SELECT r.*, array_agg(dc.country) FILTER (WHERE dc.country IS NOT NULL) as delivery_countries
         FROM requests r
         LEFT JOIN request_delivery_countries dc ON r.request_id = dc.request_id
         GROUP BY r.request_id
         ORDER BY r.request_id
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      );
      const [{ total }] = await query('SELECT COUNT(*)::int as total FROM requests');
      return { jsonBody: { total, page, limit, requests: rows } };
    }

    const rows = await query('SELECT request_id FROM requests ORDER BY request_id');
    return { jsonBody: { request_ids: rows.map((r: any) => r.request_id) } };
  },
});

// ── GET /requests/summary ────────────────────────────────────────────────────
app.http('requestsSummary', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'requests/summary',
  handler: async (_req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const [stats] = await query(`
      SELECT
        COUNT(*)::int as total,
        ROUND(SUM(budget_amount)::numeric, 2) as total_budget_eur
      FROM requests
    `);

    const scenarioRows = await query<{ scenario: string; count: number }>(`
      SELECT unnest(scenario_tags) as scenario, COUNT(*)::int as count
      FROM requests
      WHERE scenario_tags IS NOT NULL
      GROUP BY scenario
    `);
    const by_scenario: Record<string, number> = {};
    for (const r of scenarioRows) by_scenario[r.scenario] = r.count;

    const top_categories = await query<{ category_l2: string; count: number }>(`
      SELECT category_l2, COUNT(*)::int as count
      FROM requests WHERE category_l2 IS NOT NULL
      GROUP BY category_l2 ORDER BY count DESC LIMIT 10
    `);

    const top_countries = await query<{ country: string; count: number }>(`
      SELECT country, COUNT(*)::int as count
      FROM requests WHERE country IS NOT NULL
      GROUP BY country ORDER BY count DESC LIMIT 10
    `);

    return {
      jsonBody: {
        total: stats.total,
        by_scenario,
        top_categories,
        top_countries,
        total_budget_eur: parseFloat(stats.total_budget_eur) || 0,
      },
    };
  },
});

// ── GET /request/{id} ────────────────────────────────────────────────────────
app.http('getRequest', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'request/{requestId}',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const requestId = req.params.requestId;
    const row = await queryOne(
      `SELECT r.*, array_agg(dc.country) FILTER (WHERE dc.country IS NOT NULL) as delivery_countries
       FROM requests r
       LEFT JOIN request_delivery_countries dc ON r.request_id = dc.request_id
       WHERE r.request_id = $1
       GROUP BY r.request_id`,
      [requestId]
    );
    if (!row) return { status: 404, jsonBody: { detail: `Request '${requestId}' not found` } };
    return { jsonBody: row };
  },
});

// ── POST /requests ───────────────────────────────────────────────────────────
app.http('createRequest', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'requests',
  handler: async (req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    const body: any = await req.json();
    if (!body.title || !body.request_text) {
      return { status: 400, jsonBody: { detail: 'title and request_text are required' } };
    }

    // Generate next request ID
    const [{ max_id }] = await query(`SELECT COALESCE(MAX(request_id), 'REQ-000000') as max_id FROM requests`);
    const num = parseInt(max_id.split('-')[1], 10) + 1;
    const requestId = `REQ-${String(num).padStart(6, '0')}`;
    const now = new Date().toISOString();

    await query(
      `INSERT INTO requests
       (request_id, created_at, request_channel, request_language, business_unit, country, title, request_text,
        category_l1, category_l2, requester_id, requester_role, currency, budget_amount, quantity,
        unit_of_measure, required_by_date, preferred_supplier_mentioned, incumbent_supplier,
        data_residency_constraint, esg_requirement, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)`,
      [
        requestId, now, body.request_channel || 'api', body.request_language || 'en',
        body.business_unit || null, body.country || null, body.title, body.request_text,
        body.category_l1 || null, body.category_l2 || null,
        body.requester_id || null, body.requester_role || null,
        body.currency || 'EUR', body.budget_amount || null, body.quantity || null,
        body.unit_of_measure || null, body.required_by_date || null,
        body.preferred_supplier_mentioned || null, body.incumbent_supplier || null,
        body.data_residency_constraint || false, body.esg_requirement || false, 'pending',
      ]
    );

    // Insert delivery countries
    for (const country of (body.delivery_countries || [])) {
      if (country) {
        await query(
          `INSERT INTO request_delivery_countries (request_id, country) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [requestId, country]
        );
      }
    }

    // Fire-and-forget: start agent pipeline in background (does not block the 201 response)
    runAgentPipelineAsync(requestId, ctx).catch(err =>
      ctx.warn(`[createRequest] Agent pipeline error for ${requestId}: ${err.message}`)
    );

    return { status: 201, jsonBody: { request_id: requestId, status: 'created', pipeline_started: true } };
  },
});

// ── PUT/PATCH /requests/{id} ───────────────────────────────────────────────
app.http('updateRequest', {
  methods: ['PUT', 'PATCH'],
  authLevel: 'anonymous',
  route: 'requests/{requestId}',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const requestId = req.params.requestId;
    const body: any = await req.json().catch(() => ({}));

    const existing = await queryOne('SELECT request_id FROM requests WHERE request_id = $1', [requestId]);
    if (!existing) {
      return { status: 404, jsonBody: { detail: `Request '${requestId}' not found` } };
    }

    await query(
      `UPDATE requests SET
         request_channel = COALESCE($2, request_channel),
         request_language = COALESCE($3, request_language),
         business_unit = COALESCE($4, business_unit),
         country = COALESCE($5, country),
         title = COALESCE($6, title),
         request_text = COALESCE($7, request_text),
         category_l1 = COALESCE($8, category_l1),
         category_l2 = COALESCE($9, category_l2),
         requester_id = COALESCE($10, requester_id),
         requester_role = COALESCE($11, requester_role),
         currency = COALESCE($12, currency),
         budget_amount = COALESCE($13, budget_amount),
         quantity = COALESCE($14, quantity),
         unit_of_measure = COALESCE($15, unit_of_measure),
         required_by_date = COALESCE($16, required_by_date),
         preferred_supplier_mentioned = COALESCE($17, preferred_supplier_mentioned),
         incumbent_supplier = COALESCE($18, incumbent_supplier),
         data_residency_constraint = CASE WHEN $19::boolean IS NULL THEN data_residency_constraint ELSE $19::boolean END,
         esg_requirement = CASE WHEN $20::boolean IS NULL THEN esg_requirement ELSE $20::boolean END,
         status = COALESCE($21, status)
       WHERE request_id = $1`,
      [
        requestId,
        body.request_channel ?? null,
        body.request_language ?? null,
        body.business_unit ?? null,
        body.country ?? null,
        body.title ?? null,
        body.request_text ?? null,
        body.category_l1 ?? null,
        body.category_l2 ?? null,
        body.requester_id ?? null,
        body.requester_role ?? null,
        body.currency ?? null,
        body.budget_amount ?? null,
        body.quantity ?? null,
        body.unit_of_measure ?? null,
        body.required_by_date ?? null,
        body.preferred_supplier_mentioned ?? null,
        body.incumbent_supplier ?? null,
        body.data_residency_constraint !== undefined ? !!body.data_residency_constraint : null,
        body.esg_requirement !== undefined ? !!body.esg_requirement : null,
        body.status ?? null,
      ]
    );

    if (Array.isArray(body.delivery_countries)) {
      await query('DELETE FROM request_delivery_countries WHERE request_id = $1', [requestId]);
      for (const country of body.delivery_countries) {
        if (country) {
          await query(
            `INSERT INTO request_delivery_countries (request_id, country) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [requestId, country]
          );
        }
      }
    }

    const updated = await queryOne(
      `SELECT r.*, array_agg(dc.country) FILTER (WHERE dc.country IS NOT NULL) as delivery_countries
       FROM requests r
       LEFT JOIN request_delivery_countries dc ON r.request_id = dc.request_id
       WHERE r.request_id = $1
       GROUP BY r.request_id`,
      [requestId]
    );

    return { jsonBody: { updated: true, request: updated } };
  },
});

// ── DELETE /requests/{id} ───────────────────────────────────────────────────
app.http('deleteRequest', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: 'requests/{requestId}',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const requestId = req.params.requestId;

    const existing = await queryOne('SELECT request_id FROM requests WHERE request_id = $1', [requestId]);
    if (!existing) {
      return { status: 404, jsonBody: { detail: `Request '${requestId}' not found` } };
    }

    await query('DELETE FROM request_delivery_countries WHERE request_id = $1', [requestId]);
    await query('DELETE FROM agent_results WHERE request_id = $1', [requestId]).catch(() => {});
    await query('DELETE FROM requests WHERE request_id = $1', [requestId]);

    return { jsonBody: { deleted: true, request_id: requestId } };
  },
});
