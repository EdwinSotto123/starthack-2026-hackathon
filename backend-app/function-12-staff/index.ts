/**
 * Staff / Internal Workers endpoints
 *
 * GET  /staff                           — list all internal workers (users table)
 * PATCH /requests/{requestId}/assign    — assign a request to a worker
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { query, queryOne } from '../db';

// ── GET /staff ─────────────────────────────────────────────────────────────────
// Returns all internal users with their assigned-request counts
app.http('listStaff', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'staff',
  handler: async (_req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const rows = await query(`
      SELECT
        u.user_id,
        u.email,
        u.full_name,
        u.role,
        u.avatar_url,
        u.created_at,
        u.last_login,
        COUNT(r.request_id)::int AS assigned_requests,
        COUNT(r.request_id) FILTER (WHERE r.status = 'pending')::int AS pending_count,
        COUNT(r.request_id) FILTER (WHERE r.status = 'completed')::int AS completed_count,
        COUNT(r.request_id) FILTER (WHERE r.status = 'escalated')::int AS escalated_count
      FROM users u
      LEFT JOIN requests r ON r.assigned_to = u.user_id
      GROUP BY u.user_id, u.email, u.full_name, u.role, u.avatar_url, u.created_at, u.last_login
      ORDER BY u.full_name
    `);
    return { jsonBody: { staff: rows, total: rows.length } };
  },
});

// ── PATCH /requests/{requestId}/assign ────────────────────────────────────────
// Body: { user_id: number }
app.http('assignRequest', {
  methods: ['PATCH'],
  authLevel: 'anonymous',
  route: 'requests/{requestId}/assign',
  handler: async (req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    const requestId = req.params.requestId;
    const body: any = await req.json().catch(() => ({}));
    const userId: number | null = body.user_id ?? null;

    // Validate: if user_id provided, check it exists
    if (userId !== null) {
      const user = await queryOne('SELECT user_id FROM users WHERE user_id = $1', [userId]);
      if (!user) {
        return { status: 404, jsonBody: { error: `User ${userId} not found` } };
      }
    }

    const request = await queryOne('SELECT request_id FROM requests WHERE request_id = $1', [requestId]);
    if (!request) {
      return { status: 404, jsonBody: { error: `Request ${requestId} not found` } };
    }

    await query('UPDATE requests SET assigned_to = $1 WHERE request_id = $2', [userId, requestId]);

    ctx.log(`[assignRequest] ${requestId} assigned to user ${userId}`);
    return {
      jsonBody: { request_id: requestId, assigned_to: userId, updated: true },
    };
  },
});

// ── GET /staff/{userId}/requests ──────────────────────────────────────────────
// Returns all requests assigned to a specific worker
app.http('getStaffRequests', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'staff/{userId}/requests',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const userId = parseInt(req.params.userId, 10);
    if (isNaN(userId)) {
      return { status: 400, jsonBody: { error: 'Invalid userId' } };
    }

    const user = await queryOne('SELECT user_id, full_name, email, role FROM users WHERE user_id = $1', [userId]);
    if (!user) {
      return { status: 404, jsonBody: { error: `User ${userId} not found` } };
    }

    const requests = await query(`
      SELECT r.request_id, r.title, r.status, r.category_l2, r.country,
             r.budget_amount, r.currency, r.created_at, r.required_by_date
      FROM requests r
      WHERE r.assigned_to = $1
      ORDER BY r.created_at DESC
    `, [userId]);

    return { jsonBody: { user, requests, total: requests.length } };
  },
});
