# MULTIVERSE WAR — Save & Migration Report (v27)

Save keys: primary `multiverse-war-save-v1`; generations `…-backup`, `…-backup2`, `…-backup3`; preserved damaged raws `…-damaged-primary`, `…-backup-damaged`, etc. All logic in `src/game/persistence.ts` + `sanitizeLoadedState()` in `src/game/engine.ts`.

## Rotation semantics (v27a)

- On persist: generations shift oldest-first (gen3 ← gen2 ← gen1 ← primary), then the new primary is written **last**, so a crash mid-write never destroys the last good primary.
- Writing content identical to the current primary is a **no-op** (no rotation churn).
- Bounded: exactly 3 backups; no unbounded key growth.
- Reset / new-empire explicitly clears **all** generations (`clearSaveChain`) — fixing the old defect where reset left a recoverable stale backup (F10).

## Load semantics (v27a)

1. Read the chain (primary → gen1 → gen2 → gen3).
2. First entry that deserializes **and sanitizes** wins. Sanitization repairs rather than discards wherever progress is legitimately recoverable:
   - resources: non-finite → 0, negatives → 0, above capacity → clamped;
   - buildings: unknown type ids dropped, levels clamped to `[1, maxLevel]`, coords validated against the grid, duplicate tiles deconflicted, `pendingLevel` cleared if malformed;
   - tech: unknown ids dropped, levels clamped;
   - ships: unknown ids dropped, negative/non-finite counts → 0;
   - queues: malformed research/shipyard/building-construction entries repaired or dropped;
   - colonies/planets: unknown planet ids dropped;
   - timestamps: non-finite `lastSeenAt` → now;
   - heroes (general guard only): unknown hero ids dropped, non-finite numerics repaired. **Valid hero content and progression are never altered.**
3. If **every** generation is invalid: raw strings are preserved verbatim under the `-damaged` keys and the app opens the **Recovery screen** (download all preserved raws as JSON, import a valid file, or explicitly confirm a brand-new empire). The game never silently overwrites with `newGame()` (F1 fixed).

## Migrations (explicit, idempotent)

| Migration | Introduced | Behavior on old saves |
|---|---|---|
| Legacy hero-id remap (`LEGACY_HERO_MAP`, v26) | pre-v27 | Unchanged by v27; runs before sanitization; idempotent (new ids pass through). |
| `onboarding` field | v27d | Absent on old saves → treated as “not done”, then derived from existing progress (a veteran save auto-completes most milestones and shows little/no tour). Malformed values → `{done:false}`. |
| `PlacedBuilding.pendingLevel` | v27c | Absent = no upgrade in flight (all pre-v27 saves). Only set by the upgrade action; applied & cleared on completion tick. |
| Sanitize-on-load | v27a | Runs on every load; valid saves are value-identical after sanitize (verified by tests). |

No save-format version bump was required: all v27 fields are optional/additive, and the sanitizer is the single explicit migration point for damaged data.

## Scheduling (P1)

`SaveScheduler` (`src/game/persistence.ts`): action-dirty saves debounce ≥500 ms; passive (tick-only) dirt saves at ≥15 s checkpoints; `forceDue()` on `pagehide`/`visibilitychange` writes immediately. Before v27 the app wrote the full serialized save ~1.4 s after every state change including each 1 s tick; after v27 idle play writes at most once per 15 s checkpoint, and identical content writes nothing. Storage failures set the save-status chip (`unavailable`/`warning`) instead of being swallowed (F3 fixed).

## Tests

`src/game/stability.test.ts`: rotation oldest-first + primary-last, identical-content no-op, chain reading fallback per generation, damaged-raw preservation, `clearSaveChain`, scheduler debounce/checkpoint behaviour, sanitizer repairs (NaN/negative/over-capacity resources, bad buildings/tech/ships/queues), valid-save invariance, recovery-path selection. All passing (183/183 suite-wide).
