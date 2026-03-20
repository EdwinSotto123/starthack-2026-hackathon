import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { query, queryOne } from '../db';
import { createHash, randomBytes } from 'crypto';

// Simple SHA-256 hash with salt for password storage
function hashPassword(password: string, salt: string): string {
  return createHash('sha256').update(salt + password).digest('hex');
}

// ── POST /auth/register ──────────────────────────────────────────────────────
app.http('authRegister', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/register',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const body = (await req.json()) as { email?: string; password?: string; full_name?: string };
    const { email, password, full_name } = body;

    if (!email || !password || !full_name) {
      return { status: 400, jsonBody: { error: 'email, password, and full_name are required' } };
    }

    // Check if user already exists
    const existing = await queryOne('SELECT user_id FROM users WHERE email = $1', [email]);
    if (existing) {
      return { status: 409, jsonBody: { error: 'User with this email already exists' } };
    }

    const salt = randomBytes(16).toString('hex');
    const password_hash = hashPassword(password, salt);

    const user = await queryOne<{ user_id: number; email: string; full_name: string; role: string; created_at: string }>(
      `INSERT INTO users (email, full_name, password_hash, salt, role)
       VALUES ($1, $2, $3, $4, 'analyst')
       RETURNING user_id, email, full_name, role, created_at`,
      [email, full_name, password_hash, salt]
    );

    return {
      status: 201,
      jsonBody: { user: user },
    };
  },
});

// ── POST /auth/login ─────────────────────────────────────────────────────────
app.http('authLogin', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/login',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const body = (await req.json()) as { email?: string; password?: string };
    const { email, password } = body;

    if (!email || !password) {
      return { status: 400, jsonBody: { error: 'email and password are required' } };
    }

    const user = await queryOne<{
      user_id: number; email: string; full_name: string; role: string;
      password_hash: string; salt: string; avatar_url: string | null;
    }>(
      'SELECT user_id, email, full_name, role, password_hash, salt, avatar_url FROM users WHERE email = $1',
      [email]
    );

    if (!user) {
      return { status: 401, jsonBody: { error: 'Invalid email or password' } };
    }

    const attemptHash = hashPassword(password, user.salt);
    if (attemptHash !== user.password_hash) {
      return { status: 401, jsonBody: { error: 'Invalid email or password' } };
    }

    // Update last_login
    await query('UPDATE users SET last_login = NOW() WHERE user_id = $1', [user.user_id]);

    return {
      jsonBody: {
        user: {
          user_id: user.user_id,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          avatar_url: user.avatar_url,
        },
      },
    };
  },
});

// ── GET /auth/me ─────────────────────────────────────────────────────────────
app.http('authMe', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'auth/me/{userId}',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    const userId = req.params.userId;

    const user = await queryOne<{
      user_id: number; email: string; full_name: string; role: string; avatar_url: string | null; created_at: string; last_login: string | null;
    }>(
      'SELECT user_id, email, full_name, role, avatar_url, created_at, last_login FROM users WHERE user_id = $1',
      [userId]
    );

    if (!user) {
      return { status: 404, jsonBody: { error: 'User not found' } };
    }

    return { jsonBody: { user } };
  },
});
