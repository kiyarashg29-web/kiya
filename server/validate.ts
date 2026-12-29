/**
 * MULTIVERSE WAR — pure server-side validators & helpers (V14).
 * No Cloudflare-specific globals here, so this file is unit-testable in Node.
 * The Worker (worker.ts) wires these into fetch handlers; competitive
 * integrity decisions live here and are covered by server/validate.test.ts.
 */

export const MAX_SAVE_BYTES = 512 * 1024;

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/**
 * Validate a client-submitted save before storage. Returns an error string,
 * or null when the payload is acceptable. The server never trusts claimed
 * resources/levels beyond these sanity bounds; stored leaderboard power is
 * the (range-checked) claimed value — see BACKEND.md "Known limits" for the
 * remaining server-side recompute step required before competitive seasons.
 */
export function validateSavePayload(save: unknown, claimedPower: unknown): string | null {
  if (!save || typeof save !== 'object') return 'Missing save payload.';
  const sv = save as Record<string, unknown>;
  const res = (sv.resources ?? {}) as Record<string, unknown>;
  for (const k of ['energy', 'credits', 'titanium', 'crystals', 'rareMatter', 'darkEnergy', 'fragments']) {
    const v = num(res[k]);
    if (v < 0 || v > 1e12) return `Invalid resource value: ${k}`;
  }
  const lvl = num(sv.commanderLevel);
  if (lvl < 1 || lvl > 1000) return 'Invalid commanderLevel.';
  const buildings = sv.buildings as unknown[] | undefined;
  if (!Array.isArray(buildings) || buildings.length > 512) return 'Invalid buildings payload.';
  const power = Math.floor(num(claimedPower));
  if (power < 0 || power > 1e9) return 'Invalid power claim.';
  return null;
}

/** Whitelisted reward-claim kinds with per-claim amount caps. */
export const CLAIM_KINDS: Record<string, number> = {
  daily_reward: 10_000,
  event_reward: 50_000,
  achievement_reward: 100_000,
  compensation: 1_000_000,
};

export interface ClaimRequest { key: string; kind: string; amount: number; }

/** Validate a reward-claim body. The idempotency key makes retries safe. */
export function validateClaim(body: unknown): ClaimRequest | { error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const key = typeof b.key === 'string' ? b.key : '';
  if (!/^[A-Za-z0-9:_-]{8,128}$/.test(key)) return { error: 'Invalid claim key (8-128 chars: letters, digits, : _ -).' };
  const kind = typeof b.kind === 'string' ? b.kind : '';
  const cap = CLAIM_KINDS[kind];
  if (cap === undefined) return { error: `Unknown claim kind: ${kind || '(none)'}` };
  const amount = Math.floor(num(b.amount));
  if (amount <= 0 || amount > cap) return { error: `Amount must be 1..${cap} for kind ${kind}.` };
  return { key, kind, amount };
}

/** Fixed-window rate limiter (per key). In-isolate state: best-effort across
 *  Worker isolates; a Durable Object per user is the upgrade path (BACKEND.md). */
export class RateLimiter {
  private buckets = new Map<string, { count: number; resetAt: number }>();
  constructor(private limit: number, private windowMs: number, private now: () => number = () => Date.now()) {}
  take(key: string): { ok: boolean; retryAfterMs: number } {
    const t = this.now();
    let b = this.buckets.get(key);
    if (!b || t >= b.resetAt) {
      b = { count: 0, resetAt: t + this.windowMs };
      this.buckets.set(key, b);
      if (this.buckets.size > 10000) { // opportunistic cleanup keeps memory bounded
        for (const [k, v] of this.buckets) if (t >= v.resetAt) this.buckets.delete(k);
      }
    }
    if (b.count >= this.limit) return { ok: false, retryAfterMs: Math.max(1, b.resetAt - t) };
    b.count++;
    return { ok: true, retryAfterMs: 0 };
  }
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Unbiased-ish 8-char link code from the Crockford-ish alphabet (no ambiguous glyphs). */
export function randomLinkCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
}

export const LINK_CODE_TTL_MS = 10 * 60 * 1000;
