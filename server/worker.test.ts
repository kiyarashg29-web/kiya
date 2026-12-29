import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import worker, { validateInitData } from './worker';

const TOKEN = 'test-bot-token-for-validation-only';

function signInitData(userId: number, authDate = Math.floor(Date.now() / 1000), token = TOKEN): string {
  const params: Record<string, string> = {
    auth_date: String(authDate),
    query_id: 'AAtestquery',
    user: JSON.stringify({ id: userId, first_name: 'Test', username: 'tester' }),
  };
  const dcs = Object.entries(params).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = createHmac('sha256', secret).update(dcs).digest('hex');
  return new URLSearchParams({ ...params, hash }).toString();
}

/** Minimal in-memory D1 double covering exactly the queries the Worker issues. */
class FakeDB {
  players = new Map<number, Record<string, unknown>>();
  claims = new Set<string>();
  links = new Map<string, Record<string, unknown>>();
  audits: Record<string, unknown>[] = [];
  prepare(sql: string) {
    const db = this;
    let args: unknown[] = [];
    const stmt = {
      bind(...a: unknown[]) { args = a; return stmt; },
      async run(): Promise<unknown> {
        if (sql.includes('INSERT INTO reward_claims')) {
          const k = `${args[0]}:${args[1]}`;
          if (db.claims.has(k)) throw new Error('UNIQUE constraint failed: reward_claims');
          db.claims.add(k);
          return {};
        }
        if (sql.includes('INSERT INTO link_codes')) {
          db.links.set(args[0] as string, { code_hash: args[0], telegram_id: args[1], expires_at: args[2], used_at: null });
          return {};
        }
        if (sql.includes('UPDATE link_codes')) {
          const r = db.links.get(args[1] as string);
          if (r) r.used_at = args[0];
          return {};
        }
        if (sql.includes('INSERT INTO audit_log')) {
          db.audits.push({ telegram_id: args[0], action: args[1], detail: args[2] });
          return {};
        }
        if (sql.includes('INSERT INTO players')) {
          const id = args[0] as number;
          const prev = db.players.get(id) ?? {};
          db.players.set(id, {
            ...prev, telegram_id: id, save_json: args[1], power: args[2], updated_at: args[3],
            linked_id: args.length > 4 ? args[4] : (prev.linked_id ?? null),
          });
          return {};
        }
        return {};
      },
      async all() {
        if (sql.includes('FROM players')) {
          const results = [...db.players.values()].sort((x, y) => Number(y.power) - Number(x.power)).slice(0, 100);
          return { results };
        }
        return { results: [] };
      },
      async first() {
        if (sql.includes('FROM link_codes')) return db.links.get(args[0] as string) ?? null;
        if (sql.includes('FROM players')) return db.players.get(args[0] as number) ?? null;
        return null;
      },
    };
    return stmt;
  }
}

let ipSeq = 0;
const request = (path: string, init: { method?: string; userId?: number; body?: unknown; ip?: string } = {}): Request => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'cf-connecting-ip': init.ip ?? `10.0.0.${++ipSeq}` };
  if (init.userId !== undefined) headers.Authorization = `tma ${signInitData(init.userId)}`;
  return new Request(`http://worker${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
};
const call = async (req: Request, env: Record<string, unknown>) => {
  const res = await worker.fetch(req, env as never);
  return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> | null };
};
const goodSave = {
  commanderLevel: 12,
  buildings: [{ typeId: 'core' }],
  resources: { energy: 100, credits: 500, titanium: 10, crystals: 0, rareMatter: 0, darkEnergy: 0, fragments: 3 },
};

describe('V14 validateInitData (real HMAC)', () => {
  it('accepts a correctly signed payload and extracts the verified user', async () => {
    const u = await validateInitData(signInitData(424242), TOKEN);
    expect(u?.id).toBe(424242);
    expect(u?.username).toBe('tester');
  });
  it('rejects tampered payloads, wrong tokens and stale auth_date', async () => {
    const good = signInitData(111);
    const tampered = good.replace('111', '999');
    expect(await validateInitData(tampered, TOKEN)).toBeNull();
    expect(await validateInitData(signInitData(111, Math.floor(Date.now() / 1000), 'wrong-token'), TOKEN)).toBeNull();
    expect(await validateInitData(signInitData(111, Math.floor(Date.now() / 1000) - 90000), TOKEN)).toBeNull();
    expect(await validateInitData('garbage', TOKEN)).toBeNull();
  });
});

describe('V14 Worker routes', () => {
  it('/health reports mode honestly with and without D1', async () => {
    const withDb = await call(request('/health'), { TELEGRAM_BOT_TOKEN: TOKEN, DB: new FakeDB() });
    expect(withDb.status).toBe(200);
    expect(withDb.body?.mode).toBe('shared-d1');
    expect(withDb.body?.routes).toContain('/claim');
    const without = await call(request('/health'), { TELEGRAM_BOT_TOKEN: TOKEN });
    expect(String(without.body?.mode)).toContain('local-only');
  });
  it('/save requires auth, clamps payloads, stores valid saves, 503s without D1', async () => {
    const db = new FakeDB();
    const env = { TELEGRAM_BOT_TOKEN: TOKEN, DB: db };
    const unauth = await call(request('/save', { method: 'POST', body: { save: goodSave, power: 10 } }), env);
    expect(unauth.status).toBe(401);
    const badPower = await call(request('/save', { method: 'POST', userId: 777, body: { save: goodSave, power: 2e9 } }), env);
    expect(badPower.status).toBe(400);
    const badRes = await call(request('/save', { method: 'POST', userId: 777, body: { save: { ...goodSave, resources: { ...goodSave.resources, credits: -50 } }, power: 10 } }), env);
    expect(badRes.status).toBe(400);
    const ok = await call(request('/save', { method: 'POST', userId: 777, body: { save: goodSave, power: 12345 } }), env);
    expect(ok.status).toBe(200);
    expect(db.players.get(777)?.power).toBe(12345);
    const noDb = await call(request('/save', { method: 'POST', userId: 777, body: { save: goodSave, power: 10 } }), { TELEGRAM_BOT_TOKEN: TOKEN });
    expect(noDb.status).toBe(503);
  });
  it('/claim grants exactly once per key (idempotent retries, no double-grant)', async () => {
    const db = new FakeDB();
    const env = { TELEGRAM_BOT_TOKEN: TOKEN, DB: db };
    const claim = { key: 'daily:2026-12-29', kind: 'daily_reward', amount: 500 };
    const first = await call(request('/claim', { method: 'POST', userId: 555, body: claim }), env);
    expect(first.body?.granted).toBe(true);
    const retry = await call(request('/claim', { method: 'POST', userId: 555, body: claim }), env);
    expect(retry.body?.duplicate).toBe(true);
    expect(retry.body?.granted).toBe(false);
    expect(db.claims.size).toBe(1);
    expect(db.audits.some((a) => a.action === 'claim')).toBe(true);
    const badKind = await call(request('/claim', { method: 'POST', userId: 555, body: { key: 'valid-key-9', kind: 'free_money', amount: 10 } }), env);
    expect(badKind.status).toBe(400);
    const otherUser = await call(request('/claim', { method: 'POST', userId: 556, body: claim }), env);
    expect(otherUser.body?.granted).toBe(true); // keys are per-player
  });
  it('/link/code + /link/redeem link two verified accounts exactly once', async () => {
    const db = new FakeDB();
    const env = { TELEGRAM_BOT_TOKEN: TOKEN, DB: db };
    const mint = await call(request('/link/code', { method: 'POST', userId: 1001 }), env);
    expect(mint.body?.ok).toBe(true);
    const code = String(mint.body?.code ?? '');
    expect(code).toMatch(/^[A-Z0-9]{8}$/);
    const selfRedeem = await call(request('/link/redeem', { method: 'POST', userId: 1001, body: { code } }), env);
    expect(selfRedeem.status).toBe(400);
    const redeem = await call(request('/link/redeem', { method: 'POST', userId: 2002, body: { code } }), env);
    expect(redeem.body?.ok).toBe(true);
    expect(redeem.body?.linkedTo).toBe(1001);
    const replay = await call(request('/link/redeem', { method: 'POST', userId: 3003, body: { code } }), env);
    expect(replay.status).toBe(400);
    const profile = await call(request('/profile', { userId: 2002 }), env);
    expect((profile.body?.profile as Record<string, unknown>)?.linkedId).toBe(1001);
  });
  it('rate limiting returns 429 after the per-endpoint budget is exhausted', async () => {
    const env = { TELEGRAM_BOT_TOKEN: TOKEN, DB: new FakeDB() };
    let saw429 = false;
    for (let i = 0; i < 40; i++) {
      const res = await call(request('/telegram/validate', { method: 'POST', ip: '9.9.9.9', body: { initData: 'x' } }), env);
      if (res.status === 429) { saw429 = true; break; }
    }
    expect(saw429).toBe(true);
  });
});
