import { describe, expect, it } from 'vitest';
import { RateLimiter, randomLinkCode, sha256Hex, validateClaim, validateSavePayload } from './validate';

const goodSave = {
  commanderLevel: 12,
  buildings: [{ typeId: 'core' }],
  resources: { energy: 100, credits: 500, titanium: 10, crystals: 0, rareMatter: 0, darkEnergy: 0, fragments: 3 },
};

describe('V14 validateSavePayload', () => {
  it('accepts a sane save + power', () => {
    expect(validateSavePayload(goodSave, 12345)).toBeNull();
  });
  it('rejects negative or absurd resources', () => {
    expect(validateSavePayload({ ...goodSave, resources: { ...goodSave.resources, credits: -1 } }, 10)).toMatch(/credits/);
    expect(validateSavePayload({ ...goodSave, resources: { ...goodSave.resources, energy: 1e13 } }, 10)).toMatch(/energy/);
  });
  it('rejects bad level, buildings and power claims', () => {
    expect(validateSavePayload({ ...goodSave, commanderLevel: 0 }, 10)).toMatch(/commanderLevel/);
    expect(validateSavePayload({ ...goodSave, buildings: 'nope' }, 10)).toMatch(/buildings/);
    expect(validateSavePayload(goodSave, 2e9)).toMatch(/power/);
    expect(validateSavePayload(null, 10)).toMatch(/Missing/);
  });
});

describe('V14 validateClaim', () => {
  it('accepts a whitelisted kind within cap', () => {
    expect(validateClaim({ key: 'daily:2026-12-29', kind: 'daily_reward', amount: 500 }))
      .toEqual({ key: 'daily:2026-12-29', kind: 'daily_reward', amount: 500 });
  });
  it('rejects unknown kinds, over-cap amounts and malformed keys', () => {
    expect(validateClaim({ key: 'valid-key-1', kind: 'free_money', amount: 10 })).toHaveProperty('error');
    expect(validateClaim({ key: 'valid-key-1', kind: 'daily_reward', amount: 999999 })).toHaveProperty('error');
    expect(validateClaim({ key: 'short', kind: 'daily_reward', amount: 10 })).toHaveProperty('error');
    expect(validateClaim({ key: 'has spaces in it', kind: 'daily_reward', amount: 10 })).toHaveProperty('error');
    expect(validateClaim({ key: 'valid-key-1', kind: 'daily_reward', amount: 0 })).toHaveProperty('error');
    expect(validateClaim(null)).toHaveProperty('error');
  });
});

describe('V14 RateLimiter', () => {
  it('allows up to the limit then blocks until the window resets', () => {
    let t = 1000;
    const rl = new RateLimiter(3, 1000, () => t);
    expect(rl.take('a').ok).toBe(true);
    expect(rl.take('a').ok).toBe(true);
    expect(rl.take('a').ok).toBe(true);
    const blocked = rl.take('a');
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
    expect(rl.take('other-key').ok).toBe(true); // independent buckets
    t += 1001;
    expect(rl.take('a').ok).toBe(true); // window reset
  });
});

describe('V14 link code helpers', () => {
  it('codes are 8 unambiguous characters and hashes are stable 64-hex', async () => {
    for (let i = 0; i < 20; i++) expect(randomLinkCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
    const h1 = await sha256Hex('ABCDEFGH');
    const h2 = await sha256Hex('ABCDEFGH');
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(await sha256Hex('ABCDEFGH')).not.toBe(await sha256Hex('ABCDEFGI'));
  });
});
