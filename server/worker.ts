/**
 * MULTIVERSE WAR — optional Cloudflare Worker backend (multiplayer-ready foundation).
 *
 * This file is NOT part of the Vite frontend build. It is the server half of the
 * architecture described in README/HANDOVER:
 *
 *   POST /telegram/validate  -> verifies Telegram Mini App initData server-side
 *   POST /save               -> stores a player's save (requires valid initData)
 *   GET  /leaderboard        -> reads the D1-backed shared ranking
 *   GET  /health             -> liveness probe
 *
 * SECURITY RULES (also in README):
 *  - TELEGRAM_BOT_TOKEN lives ONLY as a Worker secret (`wrangler secret put`),
 *    never in frontend code, never in this repo.
 *  - The client is never trusted: the Telegram user id is taken from the
 *    cryptographically verified initData payload, never from a request field.
 *  - Without a D1 binding (env.DB) the Worker honestly reports local mode
 *    instead of pretending to be a shared database.
 *
 * Deploy: see HANDOVER.md ("Backend (optional)"). Schema: db/schema.sql.
 */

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

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...CORS } });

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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });

    if (url.pathname === '/health') {
      return json({ ok: true, service: 'multiverse-war-worker', mode: env.DB ? 'shared-d1' : 'local-only (no D1 binding)', telegramAuth: env.TELEGRAM_BOT_TOKEN ? 'configured' : 'not configured' });
    }

    if (url.pathname === '/telegram/validate' && request.method === 'POST') {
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
      if (!env.DB) return json({ ok: false, error: 'Shared saves are not enabled: no D1 binding (env.DB). The client remains in honest local mode.' }, 503);
      const body = (await request.json().catch(() => null)) as { save?: unknown; power?: number } | null;
      if (!body?.save) return json({ ok: false, error: 'Missing save payload.' }, 400);
      // V14 hardening: server-side sanity clamps before anything is stored.
      // Leaderboards must never trust client-claimed numbers.
      const sv = body.save as Record<string, unknown>;
      const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
      const res = (sv.resources ?? {}) as Record<string, unknown>;
      for (const k of ['energy', 'credits', 'titanium', 'crystals', 'rareMatter', 'darkEnergy', 'fragments']) {
        const v = num(res[k]);
        if (v < 0 || v > 1e12) return json({ ok: false, error: `Invalid resource value: ${k}` }, 400);
      }
      const lvl = num(sv.commanderLevel);
      if (lvl < 1 || lvl > 1000) return json({ ok: false, error: 'Invalid commanderLevel.' }, 400);
      const buildings = sv.buildings as unknown[] | undefined;
      if (!Array.isArray(buildings) || buildings.length > 512) return json({ ok: false, error: 'Invalid buildings payload.' }, 400);
      const claimedPower = Math.floor(num(body.power));
      if (claimedPower < 0 || claimedPower > 1e9) return json({ ok: false, error: 'Invalid power claim.' }, 400);
      const power = claimedPower;
      await env.DB.prepare(
        'INSERT INTO players (telegram_id, save_json, power, updated_at) VALUES (?, ?, ?, ?) ' +
        'ON CONFLICT(telegram_id) DO UPDATE SET save_json = excluded.save_json, power = excluded.power, updated_at = excluded.updated_at',
      ).bind(user.id, JSON.stringify(body.save), power, new Date().toISOString()).run();
      return json({ ok: true, savedFor: user.id });
    }

    if (url.pathname === '/leaderboard' && request.method === 'GET') {
      if (!env.DB) return json({ ok: false, mode: 'local-only', error: 'No D1 binding configured; leaderboard is local/simulated in the client.', rows: [] }, 503);
      const { results } = await env.DB.prepare(
        'SELECT telegram_id, power, updated_at FROM players ORDER BY power DESC LIMIT 100',
      ).bind().all<{ telegram_id: number; power: number; updated_at: string }>();
      return json({ ok: true, mode: 'shared-d1', rows: results });
    }

    return json({ ok: false, error: 'Not found. Routes: /health, /telegram/validate, /save, /leaderboard' }, 404);
  },
};
