import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEYS, DAMAGED_PRIMARY_KEY, SaveScheduler, clearSaveChain,
  firstValidInChain, preserveDamaged, readSaveChain, rotateAndWrite, type StorageLike,
} from './persistence';
import { SAVE_KEY } from './types';
import { deserialize, newGame, serialize } from './engine';
import { heroDef } from './data';
import type { GameState } from './types';

class FakeStorage implements StorageLike {
  data = new Map<string, string>();
  failKeys = new Set<string>();
  writes = 0;
  getItem(k: string) { return this.data.has(k) ? this.data.get(k)! : null; }
  setItem(k: string, v: string) {
    if (this.failKeys.has(k)) throw new Error('QuotaExceededError');
    this.writes += 1;
    this.data.set(k, v);
  }
  removeItem(k: string) { this.data.delete(k); }
}

const corrupted = (mutate: (s: GameState) => void): string => {
  const s = newGame();
  mutate(s);
  return JSON.stringify(s);
};

describe('v27 persistence: bounded backup rotation', () => {
  it('shifts generations oldest-first and writes primary last', () => {
    const st = new FakeStorage();
    rotateAndWrite(st, 'S1');
    rotateAndWrite(st, 'S2');
    rotateAndWrite(st, 'S3');
    rotateAndWrite(st, 'S4');
    expect(st.data.get(SAVE_KEY)).toBe('S4');
    expect(st.data.get(BACKUP_KEYS[0])).toBe('S3');
    expect(st.data.get(BACKUP_KEYS[1])).toBe('S2');
    expect(st.data.get(BACKUP_KEYS[2])).toBe('S1');
  });

  it('identical content is a no-op write (no storage wear)', () => {
    const st = new FakeStorage();
    rotateAndWrite(st, 'S1');
    const writes = st.writes;
    expect(rotateAndWrite(st, 'S1')).toBe('saved');
    expect(st.writes).toBe(writes);
  });

  it('failed primary write returns warning and keeps previous save recoverable in gen1', () => {
    const st = new FakeStorage();
    rotateAndWrite(st, 'GOOD');
    st.failKeys.add(SAVE_KEY);
    expect(rotateAndWrite(st, 'NEW')).toBe('warning');
    // Previous primary was rotated into gen1 BEFORE the failed primary write.
    expect(st.data.get(BACKUP_KEYS[0])).toBe('GOOD');
    const msg = firstValidInChain(readSaveChain(st), (raw) => (raw === 'GOOD' ? 'recovered' : null));
    expect(msg).toBe('recovered');
  });

  it('failed backup shift leaves the primary untouched', () => {
    const st = new FakeStorage();
    rotateAndWrite(st, 'P1');
    rotateAndWrite(st, 'P2');
    rotateAndWrite(st, 'P3');
    st.failKeys.add(BACKUP_KEYS[2]);
    expect(rotateAndWrite(st, 'P4')).toBe('warning');
    expect(st.data.get(SAVE_KEY)).toBe('P3');
  });

  it('chain reading preserves damaged raws and clear removes everything', () => {
    const st = new FakeStorage();
    st.data.set(SAVE_KEY, '{broken');
    st.data.set(BACKUP_KEYS[0], '{also-broken');
    const chain = readSaveChain(st);
    expect(chain.anyRaw).toBe(true);
    expect(firstValidInChain(chain, () => null)).toBeNull();
    preserveDamaged(st, chain);
    expect(st.data.get(DAMAGED_PRIMARY_KEY)).toBe('{broken');
    clearSaveChain(st);
    expect(readSaveChain(st).anyRaw).toBe(false);
  });
});

describe('v27 persist scheduler (actions prompt, passive checkpointed)', () => {
  it('action dirt persists after 500ms debounce, not before', () => {
    const sch = new SaveScheduler();
    sch.markAction();
    expect(sch.due(499)).toBe(false);
    expect(sch.due(500)).toBe(true);
    sch.notePersisted(500);
    expect(sch.dirty).toBe(false);
    expect(sch.due(60_000)).toBe(false);
  });

  it('passive-only dirt waits for the 15s checkpoint', () => {
    const sch = new SaveScheduler();
    sch.notePersisted(0);
    sch.markPassive();
    expect(sch.due(14_999)).toBe(false);
    expect(sch.due(15_000)).toBe(true);
  });

  it('page-hide force flushes any dirt', () => {
    const sch = new SaveScheduler();
    expect(sch.forceDue()).toBe(false);
    sch.markPassive();
    expect(sch.forceDue()).toBe(true);
  });
});

describe('v27 save sanitization (deserialize hardening)', () => {
  it('valid saves round-trip unchanged', () => {
    const s = newGame();
    const back = deserialize(serialize(s))!;
    expect(back.resources).toEqual(s.resources);
    expect(back.buildings).toHaveLength(s.buildings.length);
    expect(back.terrain).toHaveLength(256);
  });

  it('repairs non-finite / negative resources to defaults', () => {
    const s = deserialize(corrupted((g) => {
      (g.resources as unknown as Record<string, unknown>).energy = null;
      (g.resources as unknown as Record<string, unknown>).credits = -500;
      (g.resources as unknown as Record<string, unknown>).titanium = 'lots';
    }))!;
    expect(s.resources.energy).toBeGreaterThan(0);
    expect(s.resources.credits).toBeGreaterThanOrEqual(0);
    expect(s.resources.titanium).toBeGreaterThanOrEqual(0);
  });

  it('drops unknown buildings, out-of-grid tiles and tile collisions; clamps levels', () => {
    const s = deserialize(corrupted((g) => {
      g.buildings.push({ uid: 'x1', typeId: 'nope-9000', x: 1, y: 1, level: 1, status: 'active', endsAt: 0 });
      g.buildings.push({ uid: 'x2', typeId: 'reactor', x: 99, y: 1, level: 1, status: 'active', endsAt: 0 });
      g.buildings.push({ uid: 'x3', typeId: 'reactor', x: 7, y: 7, level: 1, status: 'active', endsAt: 0 }); // collides with b-core
      g.buildings.push({ uid: 'x4', typeId: 'reactor', x: 2, y: 2, level: 999, status: 'active', endsAt: 0 });
    }))!;
    const ids = s.buildings.map((b) => b.uid);
    expect(ids).not.toContain('x1');
    expect(ids).not.toContain('x2');
    expect(ids).not.toContain('x3');
    expect(s.buildings.find((b) => b.uid === 'x4')!.level).toBe(10);
  });

  it('regenerates irreparable terrain to full 16x16', () => {
    const s = deserialize(corrupted((g) => { g.terrain = g.terrain.slice(0, 10) as never; }))!;
    expect(s.terrain).toHaveLength(256);
  });

  it('drops unknown tech, clamps levels, nulls dangling queues', () => {
    const s = deserialize(corrupted((g) => {
      (g.tech as unknown as Record<string, unknown>)['bogus-tech'] = 3;
      (g.tech as unknown as Record<string, unknown>)['energy-1'] = 99;
      g.researchQueue = { techId: 'bogus-tech', endsAt: Date.now() + 1000 };
      g.shipyardQueue = { shipId: 'bogus-ship', endsAt: Date.now() + 1000 } as never;
    }))!;
    expect(s.tech['bogus-tech']).toBeUndefined();
    expect(s.tech['energy-1']).toBe(5);
    expect(s.researchQueue).toBeNull();
    expect(s.shipyardQueue).toBeNull();
  });

  it('still rejects non-save JSON and wrong versions', () => {
    expect(deserialize('not json')).toBeNull();
    expect(deserialize('{"version":99,"buildings":[],"resources":{}}')).toBeNull();
    expect(deserialize('{}')).toBeNull();
  });
});

describe('v27 stability: heroDef never throws on foreign ids', () => {
  it('falls back instead of crashing render paths', () => {
    expect(() => heroDef('does-not-exist')).not.toThrow();
    expect(heroDef('does-not-exist').name.length).toBeGreaterThan(0);
    expect(heroDef('rowan').name).toBe('Rowan Ashe'); // valid content unchanged
  });
});

describe('v27 economy correctness', () => {
  it('gain() counts only resources actually received under the capacity cap', async () => {
    const { computeCapacity, gain } = await import('./engine');
    const s = newGame();
    const cap = computeCapacity(s);
    s.resources.energy = cap.energy; // full
    const before = s.stats.resourcesCollected;
    gain(s, { energy: 500 });
    expect(s.resources.energy).toBe(cap.energy);
    expect(s.stats.resourcesCollected).toBe(before); // nothing received, nothing counted
    s.resources.energy = cap.energy - 10;
    gain(s, { energy: 50 });
    expect(s.resources.energy).toBe(cap.energy);
    expect(s.stats.resourcesCollected).toBe(before + 10); // only the 10 that fit
  });

  it('productionBreakdown nets exactly to productionPerSecond across seeded states', async () => {
    const { productionBreakdown, productionPerSecond } = await import('./engine');
    const states: GameState[] = [];
    const fresh = newGame(); states.push(fresh);
    const developed = newGame();
    developed.tech = { 'energy-1': 3, 'eco-1': 4, 'eco-2': 2, 'dim-2': 2 };
    (developed as never as { galCivs: { tradePact: boolean; economy: number }[] }).galCivs.forEach((c) => { c.tradePact = true; });
    developed.ships = { hauler: 12, cruiser: 5 };
    developed.buildings.push({ uid: 't1', typeId: 'trade', x: 1, y: 1, level: 4, status: 'active', endsAt: 0 });
    states.push(developed);
    for (const st of states) {
      const bd = productionBreakdown(st);
      const pps = productionPerSecond(st);
      (Object.keys(bd.net) as (keyof typeof bd.net)[]).forEach((r) => {
        expect(bd.net[r]).toBeCloseTo(pps[r] ?? 0, 9);
      });
      expect(bd.upkeepPerSecond).toBeGreaterThanOrEqual(0);
      expect(bd.multiplier).toBeGreaterThan(0);
    }
  });

  it('seeded economy scenarios: fresh empire is sane, storage upgrades raise caps, ticks stay finite and capped', async () => {
    const { computeCapacity, fleetUpkeepPerSecond, productionPerSecond, tick } = await import('./engine');
    const s = newGame();
    const pps = productionPerSecond(s);
    expect(pps.energy).toBeGreaterThan(0); // starting reactor produces
    expect(pps.credits).toBeGreaterThan(0);
    const capBefore = computeCapacity(s).credits;
    s.buildings.push({ uid: 'v2', typeId: 'vault', x: 3, y: 3, level: 2, status: 'active', endsAt: 0 });
    expect(computeCapacity(s).credits).toBeGreaterThan(capBefore);
    // 8h offline tick: never exceeds capacity, never NaN
    const t0 = s.lastSeenAt;
    tick(s, t0 + 8 * 3600 * 1000, 8 * 3600);
    const cap = computeCapacity(s);
    (Object.keys(cap) as (keyof typeof cap)[]).forEach((r) => {
      expect(Number.isFinite(s.resources[r])).toBe(true);
      expect(s.resources[r]).toBeLessThanOrEqual(cap[r] + 1e-9);
    });
    // Long-elapsed tick beyond the cap still respects the 8h rule
    const energyBefore = s.resources.energy;
    tick(s, t0 + 30 * 24 * 3600 * 1000, 8 * 3600);
    expect(s.resources.energy).toBeLessThanOrEqual(cap.energy + 1e-9);
    expect(s.resources.energy).toBeGreaterThanOrEqual(0);
    expect(energyBefore).toBeGreaterThanOrEqual(0);
    // Fleet upkeep can drive credit production negative (floored at 0 in tick)
    const s2 = newGame();
    s2.ships = { battleship: 400 };
    expect(fleetUpkeepPerSecond(s2)).toBeGreaterThan(productionPerSecond(s2).credits ?? 0);
    const t1 = s2.lastSeenAt;
    tick(s2, t1 + 3600 * 1000, 3600);
    expect(s2.resources.credits).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(s2.resources.credits)).toBe(true);
  });
});

describe('v27 buildings/research correctness', () => {
  it('upgrading building stays operational at current level; new level applies on completion; fresh builds stay offline', async () => {
    const { buildingOperational, computeCapacity, defensePower, productionPerSecond, tick } = await import('./engine');
    const s = newGame();
    const reactor = s.buildings.find((b) => b.typeId === 'reactor')!;
    const before = productionPerSecond(s).energy ?? 0;
    const capBefore = computeCapacity(s).energy;
    const defBefore = defensePower(s);
    // Simulate the App upgrade path: pendingLevel set, still constructing.
    reactor.pendingLevel = reactor.level + 1;
    reactor.status = 'constructing';
    reactor.endsAt = Date.now() + 60_000;
    expect(buildingOperational(reactor)).toBe(true);
    expect(productionPerSecond(s).energy).toBeCloseTo(before, 9); // no production cliff
    expect(computeCapacity(s).energy).toBe(capBefore);
    expect(defensePower(s)).toBe(defBefore);
    // Complete the upgrade via tick.
    tick(s, reactor.endsAt + 1000);
    expect(reactor.level).toBe(2);
    expect(reactor.pendingLevel).toBeUndefined();
    expect(reactor.status).toBe('active');
    expect(productionPerSecond(s).energy ?? 0).toBeGreaterThan(before);
    // Fresh construction (no pendingLevel) is still offline.
    const fresh = { uid: 'nb', typeId: 'reactor', x: 0, y: 0, level: 1, status: 'constructing' as const, endsAt: Date.now() + 5000 };
    expect(buildingOperational(fresh)).toBe(false);
  });

  it('observatory levels raise artifact find chance; embassy levels raise donation points', async () => {
    const { allianceDonationPoints, artifactFindChance } = await import('./engine');
    const s = newGame();
    expect(artifactFindChance(s, 0.1)).toBeCloseTo(0.1, 9);
    s.buildings.push({ uid: 'obs', typeId: 'observatory', x: 4, y: 4, level: 3, status: 'active', endsAt: 0 });
    expect(artifactFindChance(s, 0.1)).toBeCloseTo(0.13, 9);
    expect(allianceDonationPoints(s, 100)).toBe(30);
    s.buildings.push({ uid: 'emb', typeId: 'embassy', x: 5, y: 4, level: 2, status: 'active', endsAt: 0 });
    expect(allianceDonationPoints(s, 100)).toBe(36); // +10%/level ×2
    expect(allianceDonationPoints(s, 1000)).toBe(132);
  });

  it('canResearch gates tier-2 techs behind an operational laboratory', async () => {
    const { canResearch } = await import('./engine');
    const s = newGame();
    s.tech = { 'energy-1': 1 };
    expect(canResearch(s, 'energy-2').ok).toBe(false); // no lab yet
    s.buildings.push({ uid: 'lab1', typeId: 'lab', x: 6, y: 6, level: 1, status: 'active', endsAt: 0 });
    expect(canResearch(s, 'energy-2').ok).toBe(true);
    // tier-1 needs no lab
    const s2 = newGame();
    expect(canResearch(s2, 'energy-1').ok).toBe(true);
    // prerequisite still enforced before lab check
    const s3 = newGame();
    s3.buildings.push({ uid: 'lab1', typeId: 'lab', x: 6, y: 6, level: 1, status: 'active', endsAt: 0 });
    expect(canResearch(s3, 'energy-2').ok).toBe(false);
    // maxed + queue busy
    s.tech['energy-2'] = 3;
    expect(canResearch(s, 'energy-2').ok).toBe(false);
    const s4 = newGame();
    s4.researchQueue = { techId: 'energy-1', endsAt: Date.now() + 5000 };
    expect(canResearch(s4, 'eco-1').ok).toBe(false);
  });
});

describe('v27 onboarding + advisor (empire-only, no hero mechanics)', () => {
  it('onboarding derives first incomplete empire milestone from live state and completes', async () => {
    const { onboardingDone, onboardingSteps } = await import('./engine');
    const s = newGame();
    const steps = onboardingSteps(s);
    expect(steps).toHaveLength(8);
    // Starter city already includes a reactor -> step 0 complete; storage is next for a fresh game
    expect(steps[0].complete).toBe(true);
    expect(onboardingDone(s)).toBe(false);
    s.buildings.push({ uid: 'v9', typeId: 'vault', x: 2, y: 2, level: 1, status: 'active', endsAt: 0 });
    expect(onboardingSteps(s)[1].complete).toBe(true);
    s.onboarding = { done: true };
    expect(onboardingDone(s)).toBe(true);
  });

  it('advisor flags negative credits and low readiness', async () => {
    const { advise } = await import('./engine');
    const s = newGame();
    s.ships = { battleship: 400 };
    s.fleetReadiness = 10;
    const ids = advise(s).map((a) => a.id);
    expect(ids).toContain('negative-credits');
    expect(ids).toContain('readiness-low');
  });

  it('advisor flags missing lab for tier-2 research and undefended colonies', async () => {
    const { advise } = await import('./engine');
    const { CAMPAIGN, DYNAMIC_EVENTS } = await import('./data');
    const s = newGame();
    // Suppress higher-priority claim/team rules so the new rules surface in the top 4.
    s.claimedMissions = CAMPAIGN.map((m) => m.id);
    const ev = DYNAMIC_EVENTS[Math.floor(Date.now() / 86400000) % DYNAMIC_EVENTS.length];
    s.eventClaimedKey = `${new Date().toISOString().slice(0, 10)}-${ev.id}`;
    s.dailyClaimBaseline = { ...s.stats };
    s.heroes.push({ uid: 'h-third', heroId: 'rowan', level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 });
    s.team = ['h-rowan', 'h-lumen', 'h-third'];
    s.tech = { 'energy-1': 1 };
    s.colonies = ['verdance-major'];
    const rules = advise(s);
    const ids = rules.map((a) => a.id);
    expect(ids).toContain('lab-missing');
    expect(ids).toContain('colony-defense');
    rules.forEach((a) => expect(a.text.length).toBeGreaterThan(10));
  });
});
