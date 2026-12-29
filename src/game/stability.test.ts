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
