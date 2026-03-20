import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { query } from '../db';

// ── GET /policies/thresholds ─────────────────────────────────────────────────
app.http('getThresholds', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'policies/thresholds',
  handler: async (_req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const rows = await query(
      'SELECT threshold_id, currency, min_amount, max_amount, quotes_required, managed_by, deviation_approval FROM approval_thresholds ORDER BY currency, min_amount'
    );
    return {
      jsonBody: {
        approval_thresholds: rows.map((t: any) => ({
          ...t,
          min_amount: parseFloat(t.min_amount),
          max_amount: parseFloat(t.max_amount),
          managed_by: t.managed_by || [],
          deviation_approval: t.deviation_approval || [],
        })),
      },
    };
  },
});

// ── GET /policies/escalation-rules ───────────────────────────────────────────
app.http('getEscalationRules', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'policies/escalation-rules',
  handler: async (_req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const rows = await query('SELECT rule_id, trigger_name, action, escalate_to FROM escalation_rules ORDER BY rule_id');
    return {
      jsonBody: {
        escalation_rules: rows.map((e: any) => ({
          rule_id: e.rule_id,
          trigger: e.trigger_name,
          action: e.action,
          escalate_to: e.escalate_to,
        })),
      },
    };
  },
});

// ── GET /policies/preferred-suppliers ────────────────────────────────────────
app.http('getPreferredSuppliers', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'policies/preferred-suppliers',
  handler: async (_req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const rows = await query(
      `SELECT ps.supplier_id, s.supplier_name, ps.category_l1, ps.category_l2, ps.region_scope, ps.policy_note
       FROM policy_preferred_suppliers ps
       JOIN suppliers s ON ps.supplier_id = s.supplier_id
       ORDER BY ps.supplier_id`
    );
    return { jsonBody: { preferred_suppliers: rows } };
  },
});

// ── GET /policies/restricted-suppliers ───────────────────────────────────────
app.http('getRestrictedSuppliers', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'policies/restricted-suppliers',
  handler: async (_req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const rows = await query(
      `SELECT rs.supplier_id, s.supplier_name, rs.category_l1, rs.category_l2, rs.restriction_scope, rs.restriction_reason
       FROM policy_restricted_suppliers rs
       JOIN suppliers s ON rs.supplier_id = s.supplier_id
       ORDER BY rs.supplier_id`
    );
    return { jsonBody: { restricted_suppliers: rows } };
  },
});

// ── GET /policies/category-rules ─────────────────────────────────────────────
app.http('getCategoryRules', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'policies/category-rules',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const categoryL2 = req.query.get('category_l2');
    let sql = 'SELECT rule_id, category_l1, category_l2, rule_type, rule_text FROM category_rules';
    const params: any[] = [];
    if (categoryL2) {
      params.push(categoryL2);
      sql += ' WHERE LOWER(category_l2) = LOWER($1)';
    }
    sql += ' ORDER BY rule_id';
    const rows = await query(sql, params);
    return { jsonBody: { category_rules: rows } };
  },
});

// ── GET /policies/geography-rules ────────────────────────────────────────────
app.http('getGeographyRules', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'policies/geography-rules',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const country = req.query.get('country');
    let sql = 'SELECT rule_id, applies_to_country, applies_to_region, rule_type, rule_text FROM geography_rules';
    const params: any[] = [];
    if (country) {
      params.push(country.toUpperCase());
      sql += ' WHERE UPPER(applies_to_country) = $1';
    }
    sql += ' ORDER BY rule_id';
    const rows = await query(sql, params);
    return { jsonBody: { geography_rules: rows } };
  },
});

// ── GET /historical-awards ───────────────────────────────────────────────────
app.http('getHistoricalAwards', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'historical-awards',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const categoryL2 = req.query.get('category_l2');
    const country = req.query.get('country');
    const awarded = req.query.get('awarded');

    let sql = `
      SELECT ha.*, s.supplier_name
      FROM historical_awards ha
      LEFT JOIN suppliers s ON ha.supplier_id = s.supplier_id
    `;
    const params: any[] = [];
    const where: string[] = [];

    if (categoryL2) {
      params.push(categoryL2);
      where.push(`LOWER(ha.category_l2) = LOWER($${params.length})`);
    }
    if (country) {
      params.push(country.toUpperCase());
      where.push(`UPPER(ha.country) = $${params.length}`);
    }
    if (awarded) {
      params.push(awarded.toLowerCase() === 'true');
      where.push(`ha.awarded = $${params.length}`);
    }

    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += ' ORDER BY ha.award_id';

    const rows = await query(sql, params);
    return { jsonBody: { total: rows.length, awards: rows } };
  },
});

// ══════════════════════════════════════════════════════════════════════════════
//  POST ENDPOINTS — CREATE RULES
// ══════════════════════════════════════════════════════════════════════════════

// ── POST /policies/category-rules ─────────────────────────────────────────────
app.http('createCategoryRule', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'policies/category-rules',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const body = (await req.json()) as Record<string, unknown>;
    const { rule_id, category_l1, category_l2, rule_type, rule_text } = body;
    if (!rule_id || !category_l1 || !category_l2 || !rule_type || !rule_text) {
      return { status: 400, jsonBody: { error: 'Missing required fields: rule_id, category_l1, category_l2, rule_type, rule_text' } };
    }
    await query(
      'INSERT INTO category_rules (rule_id, category_l1, category_l2, rule_type, rule_text) VALUES ($1,$2,$3,$4,$5)',
      [rule_id, category_l1, category_l2, rule_type, rule_text]
    );
    return { status: 201, jsonBody: { created: true, rule_id } };
  },
});

// ── POST /policies/geography-rules ────────────────────────────────────────────
app.http('createGeographyRule', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'policies/geography-rules',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const body = (await req.json()) as Record<string, unknown>;
    const { rule_id, applies_to_country, applies_to_region, rule_type, rule_text } = body;
    if (!rule_id || !rule_type || !rule_text) {
      return { status: 400, jsonBody: { error: 'Missing required fields: rule_id, rule_type, rule_text' } };
    }
    await query(
      'INSERT INTO geography_rules (rule_id, applies_to_country, applies_to_region, rule_type, rule_text) VALUES ($1,$2,$3,$4,$5)',
      [rule_id, applies_to_country || null, applies_to_region || null, rule_type, rule_text]
    );
    return { status: 201, jsonBody: { created: true, rule_id } };
  },
});

// ── POST /policies/escalation-rules ───────────────────────────────────────────
app.http('createEscalationRule', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'policies/escalation-rules',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const body = (await req.json()) as Record<string, unknown>;
    const { rule_id, trigger_name, action, escalate_to, applies_to_currencies } = body;
    if (!rule_id || !trigger_name) {
      return { status: 400, jsonBody: { error: 'Missing required fields: rule_id, trigger_name' } };
    }
    await query(
      'INSERT INTO escalation_rules (rule_id, trigger_name, action, escalate_to, applies_to_currencies) VALUES ($1,$2,$3,$4,$5)',
      [rule_id, trigger_name, action || 'escalate', escalate_to || null, applies_to_currencies || null]
    );
    return { status: 201, jsonBody: { created: true, rule_id } };
  },
});

// ── POST /policies/thresholds ─────────────────────────────────────────────────
app.http('createThreshold', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'policies/thresholds',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const body = (await req.json()) as Record<string, unknown>;
    const { threshold_id, currency, min_amount, max_amount, quotes_required, managed_by, deviation_approval } = body;
    if (!threshold_id || !currency || min_amount === undefined || max_amount === undefined || !quotes_required) {
      return { status: 400, jsonBody: { error: 'Missing required fields' } };
    }
    await query(
      'INSERT INTO approval_thresholds (threshold_id, currency, min_amount, max_amount, quotes_required, managed_by, deviation_approval) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [threshold_id, currency, min_amount, max_amount, quotes_required, managed_by || [], deviation_approval || []]
    );
    return { status: 201, jsonBody: { created: true, threshold_id } };
  },
});

// ── DELETE /policies/rule/{ruleId} ────────────────────────────────────────────
app.http('deleteRule', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  route: 'policies/rule/{ruleId}',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const ruleId = req.params.ruleId;
    const table = req.query.get('table');
    const allowed: Record<string, { table: string; pk: string }> = {
      category_rules: { table: 'category_rules', pk: 'rule_id' },
      geography_rules: { table: 'geography_rules', pk: 'rule_id' },
      escalation_rules: { table: 'escalation_rules', pk: 'rule_id' },
      approval_thresholds: { table: 'approval_thresholds', pk: 'threshold_id' },
    };
    const target = allowed[table || ''];
    if (!target) {
      return { status: 400, jsonBody: { error: 'Invalid table parameter. Use: category_rules, geography_rules, escalation_rules, approval_thresholds' } };
    }
    await query(`DELETE FROM ${target.table} WHERE ${target.pk} = $1`, [ruleId]);
    return { jsonBody: { deleted: true, ruleId } };
  },
});
