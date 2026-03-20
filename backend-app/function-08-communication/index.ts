import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';

const UNIPILE_DSN = process.env.UNIPILE_DSN || 'https://api23.unipile.com:15377';
const UNIPILE_TOKEN = process.env.UNIPILE_TOKEN || '';

async function unipileFetch(path: string, options?: RequestInit): Promise<Response> {
  const url = `${UNIPILE_DSN}${path}`;
  return fetch(url, {
    ...options,
    headers: {
      'X-API-KEY': UNIPILE_TOKEN,
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });
}

// ── GET /communication/accounts ──────────────────────────────────────────────
app.http('commAccounts', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'communication/accounts',
  handler: async (_req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const res = await unipileFetch('/api/v1/accounts');
      const data = await res.json();
      return { jsonBody: data };
    } catch (err: any) {
      return { status: 502, jsonBody: { error: 'Failed to reach Unipile', detail: err.message } };
    }
  },
});

// ── GET /communication/messages ──────────────────────────────────────────────
app.http('commMessages', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'communication/messages',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const accountId = req.query.get('account_id') || '';
      const limit = req.query.get('limit') || '20';
      const path = accountId
        ? `/api/v1/messages?account_id=${encodeURIComponent(accountId)}&limit=${limit}`
        : `/api/v1/messages?limit=${limit}`;
      const res = await unipileFetch(path);
      const data = await res.json();
      return { jsonBody: data };
    } catch (err: any) {
      return { status: 502, jsonBody: { error: 'Failed to reach Unipile', detail: err.message } };
    }
  },
});

// ── POST /communication/messages/send ────────────────────────────────────────
app.http('commSendMessage', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'communication/messages/send',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const body = await req.json();
      const res = await unipileFetch('/api/v1/messages', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      const data = await res.json();
      return { status: res.status, jsonBody: data };
    } catch (err: any) {
      return { status: 502, jsonBody: { error: 'Failed to reach Unipile', detail: err.message } };
    }
  },
});

// ── GET /communication/chats ─────────────────────────────────────────────────
app.http('commChats', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'communication/chats',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const accountId = req.query.get('account_id') || '';
      const limit = req.query.get('limit') || '20';
      const path = accountId
        ? `/api/v1/chats?account_id=${encodeURIComponent(accountId)}&limit=${limit}`
        : `/api/v1/chats?limit=${limit}`;
      const res = await unipileFetch(path);
      const data = await res.json();
      return { jsonBody: data };
    } catch (err: any) {
      return { status: 502, jsonBody: { error: 'Failed to reach Unipile', detail: err.message } };
    }
  },
});

// ── GET /communication/chat/{chatId}/messages ────────────────────────────────
app.http('commChatMessages', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'communication/chat/{chatId}/messages',
  handler: async (req: HttpRequest, _ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const chatId = req.params.chatId;
      const res = await unipileFetch(`/api/v1/chats/${encodeURIComponent(chatId)}/messages`);
      const data = await res.json();
      return { jsonBody: data };
    } catch (err: any) {
      return { status: 502, jsonBody: { error: 'Failed to reach Unipile', detail: err.message } };
    }
  },
});

// ── POST /communication/connect ──────────────────────────────────────────────
// Creates a hosted auth link for the user to connect a new account (Gmail, LinkedIn, etc.)
app.http('commConnect', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'communication/connect',
  handler: async (req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const body = (await req.json()) as Record<string, unknown>;

      // Unipile hosted auth link requires: type="create", providers, api_url (Unipile DSN), expiresOn
      const providerName = (body.provider as string) || (body.type as string) || '';
      const providerMap: Record<string, string> = {
        GOOGLE: 'GOOGLE', GMAIL: 'GOOGLE',
        LINKEDIN: 'LINKEDIN',
        OUTLOOK: 'OUTLOOK',
        WHATSAPP: 'WHATSAPP',
        SLACK: 'MAIL', TEAMS: 'OUTLOOK',
        MAIL: 'MAIL',
      };
      const mappedProvider = providerMap[providerName.toUpperCase()] || providerName.toUpperCase() || 'GOOGLE';

      // expiresOn: 24h from now in ISO 8601 UTC
      const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const expiresOn = expires.toISOString().replace(/(\.\d{3})\d*Z$/, '$1Z');

      const payload = {
        type: 'create' as const,
        providers: [mappedProvider],
        api_url: UNIPILE_DSN,
        expiresOn,
        name: (body.name as string) || `ChainIQ ${mappedProvider} Account`,
        success_redirect_url: process.env.FRONTEND_URL || 'https://green-ground-016774510.1.azurestaticapps.net',
      };

      ctx.log(`[commConnect] Requesting hosted link: providers=${JSON.stringify(payload.providers)}, api_url=${payload.api_url}`);
      const res = await unipileFetch('/api/v1/hosted/accounts/link', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      ctx.log(`[commConnect] Unipile response status=${res.status}, keys=${Object.keys(data)}`);

      if (!res.ok) {
        return { status: res.status, jsonBody: { error: 'Unipile error', detail: JSON.stringify(data) } };
      }

      const url = data.url || data.object?.url || data.link;
      return { jsonBody: { url, raw: data } };
    } catch (err: any) {
      ctx.error(`[commConnect] error: ${err.message}`);
      return { status: 502, jsonBody: { error: 'Failed to reach Unipile', detail: err.message } };
    }
  },
});

// ── POST /communication/webhook ──────────────────────────────────────────────
// Receives Unipile webhook events (new messages, account status changes, etc.)
// Configure this URL in Unipile dashboard → Settings → Webhooks:
//   https://chainiq-crud-api.azurewebsites.net/communication/webhook
app.http('commWebhook', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'communication/webhook',
  handler: async (req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> => {
    try {
      const event = (await req.json()) as Record<string, unknown>;
      ctx.log(`[Unipile Webhook] event=${event.event || 'unknown'}, account=${event.account_id || ''}`);

      // Acknowledge receipt — Unipile expects 200 OK
      return { status: 200, jsonBody: { received: true } };
    } catch (err: any) {
      ctx.error(`[Unipile Webhook] parse error: ${err.message}`);
      return { status: 400, jsonBody: { error: 'Invalid webhook payload' } };
    }
  },
});
