/**
 * Save persistence layer (v27 stability mission).
 *
 * Pure, storage-adapter based helpers so the rotation/scheduling logic is
 * unit-testable without a browser. The game itself stays localStorage-first:
 * primary slot + three bounded backup generations.
 *
 * Rotation rule: backups are shifted oldest-first and the primary slot is
 * written LAST, so a failed write at any point leaves at least the previous
 * generations intact. Identical content short-circuits to a no-op write.
 */
import { SAVE_KEY, SAVE_BACKUP_KEY } from './types';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Generation 1 is the legacy backup key (existing saves keep working). */
export const BACKUP_KEYS: readonly string[] = [
  SAVE_BACKUP_KEY,
  `${SAVE_KEY}-backup2`,
  `${SAVE_KEY}-backup3`,
];

export const DAMAGED_PRIMARY_KEY = `${SAVE_KEY}-damaged-primary`;
export const DAMAGED_BACKUP_KEYS: readonly string[] = BACKUP_KEYS.map((k) => `${k}-damaged`);

export type SaveStatus = 'saved' | 'warning' | 'unavailable';

const safeGet = (storage: StorageLike, key: string): string | null => {
  try { return storage.getItem(key); } catch { return null; }
};

/**
 * Rotate the current primary into the backup generations, then write the new
 * primary. Returns 'warning' when any write fails (previous generations are
 * preserved; the caller must not claim success).
 */
export function rotateAndWrite(storage: StorageLike, nextSerialized: string): SaveStatus {
  try {
    const currentPrimary = safeGet(storage, SAVE_KEY);
    if (currentPrimary === nextSerialized) return 'saved'; // no-op: nothing changed
    // Shift generations oldest-first: gen3 <- gen2 <- gen1 <- primary.
    for (let i = BACKUP_KEYS.length - 1; i >= 1; i--) {
      const prev = safeGet(storage, BACKUP_KEYS[i - 1]);
      if (prev !== null) storage.setItem(BACKUP_KEYS[i], prev);
    }
    if (currentPrimary !== null) storage.setItem(BACKUP_KEYS[0], currentPrimary);
    storage.setItem(SAVE_KEY, nextSerialized);
    return 'saved';
  } catch {
    return 'warning';
  }
}

export interface SaveChain {
  primary: string | null;
  backups: (string | null)[];
  /** True when any slot held raw data (even if every slot is unrecoverable). */
  anyRaw: boolean;
}

/** Read the full save chain without interpreting contents. Never throws. */
export function readSaveChain(storage: StorageLike): SaveChain {
  const primary = safeGet(storage, SAVE_KEY);
  const backups = BACKUP_KEYS.map((k) => safeGet(storage, k));
  return { primary, backups, anyRaw: primary !== null || backups.some((b) => b !== null) };
}

/** Try each raw candidate in order; returns the first that parses via `tryParse`. */
export function firstValidInChain<T>(chain: SaveChain, tryParse: (raw: string) => T | null): T | null {
  const candidates = [chain.primary, ...chain.backups];
  for (const raw of candidates) {
    if (!raw) continue;
    const parsed = tryParse(raw);
    if (parsed) return parsed;
  }
  return null;
}

/** Preserve damaged raw saves under dedicated keys (best effort, bounded). */
export function preserveDamaged(storage: StorageLike, chain: SaveChain): void {
  try { if (chain.primary !== null) storage.setItem(DAMAGED_PRIMARY_KEY, chain.primary); } catch { /* best effort */ }
  chain.backups.forEach((raw, i) => {
    try { if (raw !== null) storage.setItem(DAMAGED_BACKUP_KEYS[i], raw); } catch { /* best effort */ }
  });
}

/** Remove primary + all backup generations (explicit player reset only). */
export function clearSaveChain(storage: StorageLike): void {
  try { storage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  for (const k of BACKUP_KEYS) { try { storage.removeItem(k); } catch { /* ignore */ } }
}

/** Browser localStorage adapter; reads degrade to null when blocked. */
export const browserStorage: StorageLike = {
  getItem: (k) => { try { return window.localStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => { window.localStorage.setItem(k, v); },
  removeItem: (k) => { try { window.localStorage.removeItem(k); } catch { /* ignore */ } },
};

/* ------------------------- Persist scheduling ------------------------- */

/** Player actions become durable quickly… */
export const ACTION_DEBOUNCE_MS = 500;
/** …while passive simulation checkpoints on a calm interval. */
export const PASSIVE_CHECKPOINT_MS = 15_000;

/**
 * Decides when the full save must be serialized/written. The 1-second game
 * tick marks passive dirt only; meaningful actions mark action dirt. The
 * scheduler never decides on its own timers — App polls `due()` per tick and
 * forces on page hide, so correctness never depends on a background timer.
 */
export class SaveScheduler {
  private lastPersistAt = 0;
  private actionDirty = false;
  private passiveDirty = false;

  markAction(): void { this.actionDirty = true; }
  markPassive(): void { this.passiveDirty = true; }

  get dirty(): boolean { return this.actionDirty || this.passiveDirty; }
  get actionPending(): boolean { return this.actionDirty; }

  due(now: number): boolean {
    if (!this.dirty) return false;
    if (this.actionDirty) return now - this.lastPersistAt >= ACTION_DEBOUNCE_MS;
    return now - this.lastPersistAt >= PASSIVE_CHECKPOINT_MS;
  }

  /** Page hide / visibility loss: persist whenever anything is pending. */
  forceDue(): boolean { return this.dirty; }

  notePersisted(now: number): void {
    this.lastPersistAt = now;
    this.actionDirty = false;
    this.passiveDirty = false;
  }

  reset(): void {
    this.lastPersistAt = 0;
    this.actionDirty = false;
    this.passiveDirty = false;
  }
}
