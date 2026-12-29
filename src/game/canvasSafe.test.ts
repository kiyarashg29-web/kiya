import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  invalidGeometryCount, phase01, resetInvalidGeometryCount,
  safeArc, safeEllipse, safeRadialGradient, sanitizeRadius,
} from './canvasSafe';

function fakeCtx() {
  const calls: unknown[][] = [];
  return {
    calls,
    arc: vi.fn((...a: unknown[]) => { calls.push(['arc', ...a]); }),
    ellipse: vi.fn((...a: unknown[]) => { calls.push(['ellipse', ...a]); }),
    createRadialGradient: vi.fn((...a: unknown[]) => { calls.push(['grad', ...a]); return { fake: true }; }),
  };
}

describe('canvasSafe — negative-radius crash repair (v5 Phase 1)', () => {
  beforeEach(() => resetInvalidGeometryCount());

  it('phase01 normalizes negative phases into [0,1) — the original bug', () => {
    // t/1100 + i/3 + dx with dx=-19 was negative; JS % keeps the sign.
    for (const x of [-18.7, -0.7486, -19, -100.25, 0, 0.5, 2.25, 17.999]) {
      const p = phase01(x);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(1);
    }
    expect(phase01(2.25)).toBeCloseTo(0.25);
    expect(phase01(-0.75)).toBeCloseTo(0.25);
    // The exact reported failure: radius 3 + ph*5 with ph from dx=-19 stack.
    const ph = phase01(500 / 1100 + 0 / 3 - 19);
    expect(3 + ph * 5).toBeGreaterThan(0);
    expect(phase01(NaN)).toBe(0);
    expect(phase01(Infinity)).toBe(0);
  });

  it('sanitizeRadius clamps negative/NaN/Infinity to 0 and passes valid values', () => {
    expect(sanitizeRadius(-0.74303)).toBe(0);
    expect(sanitizeRadius(NaN)).toBe(0);
    expect(sanitizeRadius(Infinity)).toBe(0);
    expect(sanitizeRadius(0)).toBe(0);
    expect(sanitizeRadius(4.5)).toBe(4.5);
  });

  it('safeArc never forwards a negative radius and reports the callsite', () => {
    const ctx = fakeCtx();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    safeArc(ctx as never, 10, 20, -0.74303, 0, Math.PI * 2, 'test:steam');
    expect(ctx.arc).toHaveBeenCalledWith(10, 20, 0, 0, Math.PI * 2);
    expect(invalidGeometryCount()).toBe(1);
    expect(warn.mock.calls[0][0]).toContain('test:steam');
    warn.mockRestore();
  });

  it('safeArc passes valid radii through untouched with no diagnostic', () => {
    const ctx = fakeCtx();
    safeArc(ctx as never, 1, 2, 3.5, 0, 1, 'ok');
    expect(ctx.arc).toHaveBeenCalledWith(1, 2, 3.5, 0, 1);
    expect(invalidGeometryCount()).toBe(0);
  });

  it('safeEllipse clamps each axis independently', () => {
    const ctx = fakeCtx();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    safeEllipse(ctx as never, 0, 0, -5, 3, 0, 0, Math.PI * 2, 'test:ellipse');
    expect(ctx.ellipse).toHaveBeenCalledWith(0, 0, 0, 3, 0, 0, Math.PI * 2);
    expect(invalidGeometryCount()).toBe(1);
  });

  it('safeRadialGradient clamps radii and guarantees outer >= inner', () => {
    const ctx = fakeCtx();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    safeRadialGradient(ctx as never, 0, 0, -2, 0, 0, -9, 'test:grad');
    expect(ctx.createRadialGradient).toHaveBeenCalledWith(0, 0, 0, 0, 0, 0);
    safeRadialGradient(ctx as never, 0, 0, 10, 0, 0, 4, 'test:grad2');
    expect(ctx.createRadialGradient).toHaveBeenLastCalledWith(0, 0, 10, 0, 0, 10);
  });
});

import { visualTier } from './canvasSafe';

describe('visualTier — v6 building visual progression', () => {
  it('maps levels to tiers 0..5 with meaningful feature thresholds', () => {
    expect(visualTier(1)).toBe(0);
    expect(visualTier(2)).toBe(1);
    expect(visualTier(3)).toBe(2);
    expect(visualTier(4)).toBe(2);
    expect(visualTier(5)).toBe(3);
    expect(visualTier(7)).toBe(4);
    expect(visualTier(9)).toBe(4);
    expect(visualTier(10)).toBe(5);
    expect(visualTier(99)).toBe(5);
    expect(visualTier(0)).toBe(0);
    expect(visualTier(NaN)).toBe(0);
  });
});
