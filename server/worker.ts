/**
 * MULTIVERSE WAR — optional Cloudflare Worker backend (multiplayer-ready foundation).
 *
 * This file is NOT part of the Vite frontend build. It is the server half of the
 * architecture described in BACKEND.md:
 *
 *   POST /telegram/validate  -> verifies Telegram Mini App initData server-side
 *   POST /save               -> stores a player's save (requires valid initData, sanity-clamped)
 *   POST /claim              -> idempotent reward claims (one grant per key, ever)
 *   POST /link/code          -> mint an account-link code (hash stored, code shown once)
 *   POST /link/redeem        -> link two verified accounts via a code
 *   GET  /profile            -> own profile summary (+ linked account)
 *   GET  /leaderboard        -> reads the D1-backed shared ranking
 *   GET  /health             -> liveness probe
 *
 * SECURITY RULES (also in BACKEND.md):
 *  - TELEGRAM_BOT_TOKEN lives ONLY as a Worker secret (`wrangler secret put`),
 *    never in frontend code, never in this repo.
 *  - The client is never trusted: the Telegram user id is taken from the
 *    cryptographically verified initData payload, never from a request field.
 *  - Without a D1 binding (env.DB) the Worker honestly reports local mode
 *    instead of pretending to be a shared database.
 *  - Every sensitive route is rate-limited (isolate-local fixed windows;
 *    see "Known limits" in BACKEND.md for the Durable Object upgrade path).
 *
 * Deploy: see BACKEND.md. Schema: db/schema.sql; migrations: server/migrations/.
 */
import { LINK_CODE_TTL_MS, MAX_SAVE_BYTES, RateLimiter, randomLinkCode, sha256Hex, validateClaim, validateSavePayload } from './validate';

interface Env {
  TELEGRAM_BOT_TOKEN?: string;
  DB?: D1DatabaseLike;
}

interface D1DatabaseLike {
  prepare(query: string): {
    bind(...values: unknown[]): {
      run(): Promise<unknown>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
      first<T = Record<string, unknown>>(): Promise<T | null>;
    };
  };
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const json = (data: unknown, status = 200, extraHeaders: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...CORS, ...extraHeaders } });

function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacHex(keyBytes: Uint8Array | string, message: string): Promise<string> {
  const rawKey: Uint8Array<ArrayBuffer> = typeof keyBytes === 'string'
    ? new TextEncoder().encode(keyBytes)
    : new Uint8Array(keyBytes);
  const key = await crypto.subtle.importKey(
    'raw',
    rawKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return hex(new Uint8Array(sig));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export interface VerifiedTelegramUser {
  id: number;
  firstName: string;
  username?: string;
  authDate: number;
}

/**
 * Validate Telegram Web App initData per https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 * Returns the verified user, or null when anything fails. Caller must treat null as unauthenticated.
 */
export async function validateInitData(initData: string, botToken: string): Promise<VerifiedTelegramUser | null> {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');
    const pairs = [...params.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`);
    const dataCheckString = pairs.join('\n');
    // secret_key = HMAC_SHA256(key="WebAppData", message=bot_token); expected = HMAC_SHA256(secret_key, dataCheckString)
    const secretHex = await hmacHex('WebAppData', botToken);
    const secretBytes = Uint8Array.from(secretHex.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
    const expected = await hmacHex(secretBytes, dataCheckString);
    if (!timingSafeEqual(expected, hash)) return null;
    const authDate = Number(params.get('auth_date') ?? 0);
    if (!authDate || Math.abs(Date.now() / 1000 - authDate) > 24 * 3600) return null; // stale payload
    const rawUser = params.get('user');
    if (!rawUser) return null;
    const user = JSON.parse(rawUser) as { id: number; first_name?: string; username?: string };
    if (!user?.id) return null;
    return { id: user.id, firstName: user.first_name ?? 'Commander', username: user.username, authDate };
  } catch {
    return null;
  }
}

async function requireUser(request: Request, env: Env): Promise<VerifiedTelegramUser | null> {
  if (!env.TELEGRAM_BOT_TOKEN) return null;
  const auth = request.headers.get('Authorization') ?? '';
  const initData = auth.startsWith('tma ') ? auth.slice(4) : (request.headers.get('X-Telegram-Init-Data') ?? '');
  if (!initData) return null;
  return validateInitData(initData, env.TELEGRAM_BOT_TOKEN);
}

/* ------------------------------- rate limiting ------------------------------- */
const limiters = {
  ip: new RateLimiter(240, 60_000),
  validate: new RateLimiter(30, 60_000),
  save: new RateLimiter(30, 60_000),
  claim: new RateLimiter(120, 60_000),
  link: new RateLimiter(20, 60_000),
};
const clientIp = (request: Request): string =>
  request.headers.get('cf-connecting-ip') ?? (request.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim() ?? 'unknown';
const rateLimited = (retryAfterMs: number) =>
  json({ ok: false, error: 'Rate limit exceeded. Slow down and retry shortly.' }, 429, { 'Retry-After': String(Math.max(1, Math.ceil(retryAfterMs / 1000))) });

async function audit(db: D1DatabaseLike, telegramId: number, action: string, detail: string): Promise<void> {
  try {
    await db.prepare('INSERT INTO audit_log (telegram_id, action, detail, created_at) VALUES (?, ?, ?, ?)')
      .bind(telegramId, action, detail.slice(0, 500), new Date().toISOString()).run();
  } catch { /* audit is best-effort; never fail the request because of it */ }
}

const ROUTES = ['/health', '/telegram/validate', '/save', '/claim', '/link/code', '/link/redeem', '/profile', '/leaderboard'];

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const ipHit = limiters.ip.take(clientIp(request));
    if (!ipHit.ok) return rateLimited(ipHit.retryAfterMs);

    if (url.pathname === '/health') {
      return json({
        ok: true, service: 'multiverse-war-worker',
        mode: env.DB ? 'shared-d1' : 'local-only (no D1 binding)',
        telegramAuth: env.TELEGRAM_BOT_TOKEN ? 'configured' : 'not configured',
        rateLimit: 'isolate-local fixed window',
        routes: ROUTES,
      });
    }

    if (url.pathname === '/telegram/validate' && request.method === 'POST') {
      const hit = limiters.validate.take(clientIp(request));
      if (!hit.ok) return rateLimited(hit.retryAfterMs);
      if (!env.TELEGRAM_BOT_TOKEN) return json({ ok: false, error: 'TELEGRAM_BOT_TOKEN secret is not configured on the Worker.' }, 503);
      const body = (await request.json().catch(() => null)) as { initData?: string } | null;
      if (!body?.initData) return json({ ok: false, error: 'Missing initData.' }, 400);
      const user = await validateInitData(body.initData, env.TELEGRAM_BOT_TOKEN);
      if (!user) return json({ ok: false, error: 'Invalid or expired Telegram initData.' }, 401);
      return json({ ok: true, user: { id: user.id, firstName: user.firstName, username: user.username ?? null } });
    }

    if (url.pathname === '/save' && request.method === 'POST') {
      const user = await requireUser(request, env);
      if (!user) return json({ ok: false, error: 'Unauthenticated. Send valid Telegram initData in Authorization: tma <initData>.' }, 401);
      const hit = limiters.save.take('u' + user.id);
      if (!hit.ok) return rateLimited(hit.retryAfterMs);
      if (!env.DB) return json({ ok: false, error: 'Shared saves are not enabled: no D1 binding (env.DB). The client remains in honest local mode.' }, 503);
      const raw = await request.text().catch(() => '');
      if (raw.length > MAX_SAVE_BYTES) return json({ ok: false, error: 'Save payload too large (max 512 KB).' }, 413);
      const body = (() => { try { return JSON.parse(raw) as { save?: unknown; power?: number }; } catch { return null; } })();
      if (!body?.save) return json({ ok: false, error: 'Missing save payload.' }, 400);
      // V14: server-side sanity validation (shared rules in validate.ts, unit-tested).
      // Leaderboards must never trust client-claimed numbers beyond these bounds.
      const err = validateSavePayload(body.save, body.power);
      if (err) return json({ ok: false, error: err }, 400);
      const power = Math.floor(typeof body.power === 'number' && Number.isFinite(body.power) ? body.power : 0);
      await env.DB.prepare(
        'INSERT INTO players (telegram_id, save_json, power, updated_at) VALUES (?, ?, ?, ?) ' +
        'ON CONFLICT(telegram_id) DO UPDATE SET save_json = excluded.save_json, power = excluded.power, updated_at = excluded.updated_at',
      ).bind(user.id, JSON.stringify(body.save), power, new Date().toISOString()).run();
      return json({ ok: true, savedFor: user.id });
    }

    if (url.pathname === '/claim' && request.method === 'POST') {
      const user = await requireUser(request, env);
      if (!user) return json({ ok: false, error: 'Unauthenticated. Send valid Telegram initData in Authorization: tma <initData>.' }, 401);
      const hit = limiters.claim.take('u' + user.id);
      if (!hit.ok) return rateLimited(hit.retryAfterMs);
      if (!env.DB) return json({ ok: false, error: 'Shared claims are not enabled: no D1 binding (env.DB).' }, 503);
      const raw = await request.text().catch(() => '');
      if (raw.length > 8192) return json({ ok: false, error: 'Claim payload too large.' }, 413);
      const body = (() => { try { return JSON.parse(raw); } catch { return null; } })();
      const claim = validateClaim(body);
      if ('error' in claim) return json({ ok: false, error: claim.error }, 400);
      try {
        await env.DB.prepare(
          'INSERT INTO reward_claims (telegram_id, claim_key, kind, amount, created_at) VALUES (?, ?, ?, ?, ?)',
        ).bind(user.id, claim.key, claim.kind, claim.amount, new Date().toISOString()).run();
      } catch {
        // Unique (telegram_id, claim_key) violation → this reward was already granted.
        // Idempotent success: the client may safely retry; nothing double-grants.
        return json({ ok: true, granted: false, duplicate: true, kind: claim.kind });
      }
      await audit(env.DB, user.id, 'claim', `${claim.kind}:${claim.key} amount=${claim.amount}`);
      return json({ ok: true, granted: true, duplicate: false, kind: claim.kind, amount: claim.amount });
    }

    if (url.pathname === '/link/code' && request.method === 'POST') {
      const user = await requireUser(request, env);
      if (!user) return json({ ok: false, error: 'Unauthenticated. Send valid Telegram initData in Authorization: tma <initData>.' }, 401);
      const hit = limiters.link.take('u' + user.id);
      if (!hit.ok) return rateLimited(hit.retryAfterMs);
      if (!env.DB) return json({ ok: false, error: 'Account linking is not enabled: no D1 binding (env.DB).' }, 503);
      const code = randomLinkCode();
      const hash = await sha256Hex(code);
      const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS).toISOString();
      await env.DB.prepare('INSERT INTO link_codes (code_hash, telegram_id, expires_at) VALUES (?, ?, ?)')
        .bind(hash, user.id, expiresAt).run();
      await audit(env.DB, user.id, 'link.code.mint', 'minted');
      // The plaintext code is returned exactly once; only its SHA-256 hash is stored.
      return json({ ok: true, code, expiresInMs: LINK_CODE_TTL_MS });
    }

    if (url.pathname === '/link/redeem' && request.method === 'POST') {
      const user = await requireUser(request, env);
      if (!user) return json({ ok: false, error: 'Unauthenticated. Send valid Telegram initData in Authorization: tma <initData>.' }, 401);
      const hit = limiters.link.take('u' + user.id);
      if (!hit.ok) return rateLimited(hit.retryAfterMs);
      if (!env.DB) return json({ ok: false, error: 'Account linking is not enabled: no D1 binding (env.DB).' }, 503);
      const body = (await request.json().catch(() => null)) as { code?: string } | null;
      const code = (body?.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 8) return json({ ok: false, error: 'Link codes are 8 characters.' }, 400);
      const hash = await sha256Hex(code);
      const row = await env.DB.prepare('SELECT telegram_id, expires_at, used_at FROM link_codes WHERE code_hash = ?')
        .bind(hash).first<{ telegram_id: number; expires_at: string; used_at: string | null }>();
      if (!row || row.used_at) return json({ ok: false, error: 'Invalid or already-used link code.' }, 400);
      if (new Date(row.expires_at).getTime() < Date.now()) return json({ ok: false, error: 'Link code expired. Mint a fresh one.' }, 400);
      if (row.telegram_id === user.id) return json({ ok: false, error: 'You cannot link an account to itself.' }, 400);
      await env.DB.prepare('UPDATE link_codes SET used_at = ? WHERE code_hash = ?')
        .bind(new Date().toISOString(), hash).run();
      const now = new Date().toISOString();
      const linkStmt = 'INSERT INTO players (telegram_id, save_json, power, updated_at, linked_id) VALUES (?, ?, ?, ?, ?) ' +
        'ON CONFLICT(telegram_id) DO UPDATE SET linked_id = excluded.linked_id';
      await env.DB.prepare(linkStmt).bind(user.id, '{}', 0, now, row.telegram_id).run();
      await env.DB.prepare(linkStmt).bind(row.telegram_id, '{}', 0, now, user.id).run();
      await audit(env.DB, user.id, 'link.redeem', `linked to ${row.telegram_id}`);
      return json({ ok: true, linkedTo: row.telegram_id });
    }

    if (url.pathname === '/profile' && request.method === 'GET') {
      const user = await requireUser(request, env);
      if (!user) return json({ ok: false, error: 'Unauthenticated. Send valid Telegram initData in Authorization: tma <initData>.' }, 401);
      if (!env.DB) return json({ ok: false, error: 'Profiles are not enabled: no D1 binding (env.DB).' }, 503);
      const row = await env.DB.prepare('SELECT telegram_id, power, linked_id, updated_at FROM players WHERE telegram_id = ?')
        .bind(user.id).first<{ telegram_id: number; power: number; linked_id: number | null; updated_at: string }>();
      if (!row) return json({ ok: true, profile: null });
      return json({ ok: true, profile: { id: row.telegram_id, power: row.power, linkedId: row.linked_id ?? null, updatedAt: row.updated_at } });
    }

    if (url.pathname === '/leaderboard' && request.method === 'GET') {
      if (!env.DB) return json({ ok: false, mode: 'local-only', error: 'No D1 binding configured; leaderboard is local/simulated in the client.', rows: [] }, 503);
      const { results } = await env.DB.prepare(
        'SELECT telegram_id, power, updated_at FROM players ORDER BY power DESC LIMIT 100',
      ).bind().all<{ telegram_id: number; power: number; updated_at: string }>();
      const rows = results
        .filter((r) => r.power > 0)
        .map((r, i) => ({ rank: i + 1, name: `Commander ${r.telegram_id}`, power: r.power, updatedAt: r.updated_at }));
      return json({ ok: true, mode: 'shared-d1', rows });
    }

    return json({ ok: false, error: `Not found. Routes: ${ROUTES.join(', ')}` }, 404);
  },
};
