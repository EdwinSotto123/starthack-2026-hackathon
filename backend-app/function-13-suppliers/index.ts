import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { query } from '../db';

// ── GET /categories ──────────────────────────────────────────────────────────
app.http('listCategories', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'categories',
  handler: async (_req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const rows = await query('SELECT category_l1, category_l2 FROM categories ORDER BY category_l1, category_l2');
    const grouped: Record<string, string[]> = {};
    for (const { category_l1, category_l2 } of rows) {
      (grouped[category_l1] ||= []).push(category_l2);
    }
    return { jsonBody: { categories: grouped } };
  },
});

// ── GET /suppliers ───────────────────────────────────────────────────────────
app.http('listSuppliers', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'suppliers',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const categoryL2 = req.query.get('category_l2');
    const country = req.query.get('country');

    let sql = `
      SELECT sc.supplier_id, s.supplier_name, s.country_hq, s.currency,
             sc.category_l1, sc.category_l2, sc.quality_score, sc.risk_score, sc.esg_score,
             sc.preferred_supplier, sc.is_restricted, sc.capacity_per_month,
             string_agg(DISTINCT sr.country, ';') as service_regions
      FROM supplier_categories sc
      JOIN suppliers s ON sc.supplier_id = s.supplier_id
      LEFT JOIN supplier_service_regions sr ON sc.supplier_id = sr.supplier_id
    `;
    const params: any[] = [];
    const where: string[] = [];

    if (categoryL2) {
      params.push(categoryL2.toLowerCase());
      where.push(`LOWER(sc.category_l2) = $${params.length}`);
    }
    if (country) {
      params.push(country.toUpperCase());
      where.push(`sc.supplier_id IN (SELECT supplier_id FROM supplier_service_regions WHERE UPPER(country) = $${params.length})`);
    }

    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += ' GROUP BY sc.supplier_id, s.supplier_name, s.country_hq, s.currency, sc.category_l1, sc.category_l2, sc.quality_score, sc.risk_score, sc.esg_score, sc.preferred_supplier, sc.is_restricted, sc.capacity_per_month';

    const rows = await query(sql, params);
    return { jsonBody: { total: rows.length, suppliers: rows } };
  },
});

// ── GET /suppliers/{id} ──────────────────────────────────────────────────────
app.http('getSupplier', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'suppliers/{supplierId}',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const supplierId = req.params.supplierId;
    const supplier = await query(
      'SELECT supplier_id, supplier_name, country_hq, currency, contract_status FROM suppliers WHERE supplier_id = $1',
      [supplierId]
    );
    if (!supplier.length) return { status: 404, jsonBody: { detail: `Supplier '${supplierId}' not found` } };

    const categories = await query(
      `SELECT category_l1, category_l2, pricing_model, quality_score, risk_score, esg_score,
              preferred_supplier, is_restricted, restriction_reason, data_residency_supported, capacity_per_month
       FROM supplier_categories WHERE supplier_id = $1`,
      [supplierId]
    );
    const regions = await query(
      'SELECT country FROM supplier_service_regions WHERE supplier_id = $1',
      [supplierId]
    );

    return {
      jsonBody: {
        ...supplier[0],
        service_regions: regions.map((r: any) => r.country),
        categories,
      },
    };
  },
});
