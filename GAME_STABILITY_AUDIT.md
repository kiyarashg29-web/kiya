# MULTIVERSE WAR — Game Stability Audit (Phase Zero)

**Date:** 2026-12-29 · **Branch:** `arena/38b69d68-kiya` · **Base commit:** `124d88b`
**Method:** direct source inspection of `App.tsx`, `components/views.tsx`, `components/MapCanvas.tsx`, `components/BattleCanvas.tsx`, `styles.css`, `game/types.ts`, `game/data.ts`, `game/engine.ts`, `game/audio.ts`, `game/cloud.ts`, `server/`, `bot/`. Baseline re-verified: **159/159 tests pass**, `tsc` clean, production bundle JS 677,145 B / CSS 47,751 B. Checkpoint backup: `backups/multiverse-war-pre-stability.zip`.
**Scope note:** hero roster/kits/portraits/progression are **out of scope by mission rule** and were not audited for changes; F11 is the only hero-adjacent item and it is a crash-safety fix that changes no valid hero content.

Severity: **C**ritical (data loss / crash), **H**igh (wrong gameplay/accounting), **M**edium (misleading UX, perf), **L**ow (hygiene).

---

## F1 — Silent fresh-game overwrite on unrecoverable save · **C**
- **Files:** `src/App.tsx` `loadInitial()` (~L75–96), `persist()` (L149–158).
- **Finding:** if primary + backup both fail, `loadInitial` silently returns `newGame()`. The next autosave then overwrites the primary key; the damaged raw strings are never preserved anywhere. A player's whole empire can vanish with only a friendly welcome toast.
- **Gameplay impact:** total progress loss from one corrupted write or a bad import. **Technical impact:** no recovery path exists despite a backup slot.
- **Fix (P0):** preserve damaged raws to dedicated keys, show a Recovery screen (export recovery copy / import valid save / explicit new empire), disable persistence until the player chooses.
- **Tests:** fake-storage unit tests for chain reading + recovery decision; manual QA flow 8.

## F2 — Backup is only ~1 tick behind; single generation · **H**
- **Files:** `src/App.tsx` `persist()`; `src/game/types.ts` SAVE keys.
- **Finding:** every persist rotates primary→backup. With ~1s persists, the "backup" is seconds old, so slow corruption (bad state written repeatedly) poisons both slots almost immediately. Only one generation exists.
- **Fix (P0):** bounded 3-generation rotation (`-backup`, `-backup2`, `-backup3`), written oldest-first so the primary is overwritten last; a failed write can never destroy all known-good copies.
- **Tests:** rotation order + failure-injection tests with a fake Storage.

## F3 — Storage errors swallowed; "Saved" feedback lies · **H**
- **Files:** `src/App.tsx` `persist()` catch-all `/* storage full/blocked */`; manual-save handler (~L1226) toasts success unconditionally because `persist()` never throws.
- **Impact:** quota-exceeded / private-browsing failures are invisible; player believes progress is saved when it is not.
- **Fix (P0/P1):** persist returns a status (`saved | warning | unavailable`); header save-status chip shows Saving/Saved/Warning/Unavailable; manual-save toast reflects the real result.

## F4 — Autosave writes the entire save ~every second · **H** (performance + wear)
- **Files:** `src/App.tsx` game loop (1 s `setInterval` → `structuredClone` + `tick` + `commit`), autosave effect deps `[state]` (400 ms debounce) → `persist()` serializes the full state and performs 2 `localStorage` writes + backup rotation every cycle.
- **Finding:** because `tick()` always changes `lastSeenAt`, the autosave effect fires continuously. Full JSON serialize + double write ≈ every 1.4 s, forever, even when idle.
- **Fix (P1):** new `src/game/persistence.ts` scheduler — player actions persist promptly (≥500 ms debounce), passive tick changes checkpoint every 15 s, `pagehide`/`visibilitychange` force a final synchronous write. Tick still updates simulation every second; only persistence is decoupled.
- **Measurement:** scheduled-write counts simulated over a fixed 120 s session before/after (report in PERFORMANCE_REPORT.md).

## F5 — Deserialization accepts poisoned values · **H**
- **Files:** `src/game/engine.ts` `deserialize()` (L1104–1135), `ensureStarterCity()`.
- **Finding:** merge `{...fresh, ...parsed}` lets `NaN`/`Infinity`/negative resources, unknown building/tech/ship ids, out-of-grid coordinates, malformed terrain and dangling queue references straight into live state. Several lookups (`buildingDef`, `techDef`, `shipDef`) use non-null assertions and would throw during render. `ensureStarterCity` heals only a narrow slice (missing buildings array, empty heroes/team, resources shape, building uids).
- **Fix (P0):** `sanitizeLoadedState()` step in `deserialize`: finite/non-negative resources, known-id filtering for buildings/techs/ships/colonies, coordinate + level clamping, terrain length/kind validation (regenerate only if irreparable), queue reference validation, timestamp repair, duplicate-uid de-dup. Valid saves pass through unchanged (tested by deep-equality).
- **Tests:** corrupted-fixture suite (NaN, negatives, unknown ids, bad coords, truncated terrain, dangling queues, empty object, partial fields).

## F6 — `gain()` over-counts collected resources under overflow · **H** (economy correctness)
- **Files:** `src/game/engine.ts` `gain()` (L64–71).
- **Finding:** `stats.resourcesCollected += Math.round(v)` uses the *requested* amount even when capacity clamps receipt. At full storage, mission/daily progress for collection stats advances for resources never received.
- **Fix (P2):** accumulate the *actual* delta applied. Mission progress semantics become "received" (documented in ECONOMY_BALANCE_REPORT.md). No other behavior changes.
- **Tests:** capped-gain accounting test.

## F7 — Resource overflow is silent · **M**
- **Files:** header resource bar (`App.tsx` ~L1063), `productionPerSecond`.
- **Finding:** chips show amount/capacity/rate in a tooltip, but nothing warns when production is being discarded at cap.
- **Fix (P2):** `productionBreakdown()` engine export (buildings/tech/colonies/trade-pacts/haulers/upkeep/multipliers/net); overflow chip highlight ≥90% with tooltip citing capacity, net rate and remedy (spend/trade/build storage); breakdown panel in the Empire view.

## F8 — Upgrading buildings go fully offline (production/capacity/defense cliff) · **H**
- **Files:** `App.tsx` `upgradeBuilding` (level++ immediately, status→`constructing`); `engine.ts` filters `status !== 'active'` in `computeCapacity` (L36), `productionPerSecond` (L93), `defensePower` (L128), `fleetPower` fleetcmd check (L139), `housingCapacity` (L159), districts/jobs, spaceport gate (`App.tsx:502`).
- **Finding:** during an upgrade the building contributes **nothing** — including storage capacity, so e.g. upgrading a Vault can strand the treasury above the new cap and halt gains; upgrading a Reactor zeroes energy income for the duration. The UI says only "crew on site!".
- **Decision (P3):** downtime-as-feature is legitimate, but a silent production cliff is not. Smallest correct fix: upgrading buildings **remain operational at their current level**; the new level applies on completion (`pendingLevel` field, backwards-compatible). Fresh constructions remain inactive. Inspector text states both facts.
- **Tests:** production/capacity/defense identical during upgrade, increased after completion tick; fresh build still offline.

## F9 — Building/tech descriptions that don't match the engine · **M**
Verified mismatches (bonusText/effectText vs actual calculation):
| Item | Claim | Reality | Fix |
|---|---|---|---|
| Observatory (`data.ts`) | "+Fragments /s, artifact finds" | Fragments ✓; artifact chance at call sites (`App.tsx:320/529`) ignores observatory | Real effect: `artifactFindChance()` adds +1%/active observatory level |
| Embassy (`data.ts`) | "Alliance level · +Credits" | Credits ✓ (0.5/s); alliance points (`App.tsx` donateAlliance) ignore embassy | Real effect: donation points ×(1+10%/embassy level); text updated |
| Lab (`data.ts`) | "Required for advanced tech" | `startResearch` has **no lab gate at all** | Real gate: tier-2 techs (those with `requires`) need an active Lab; engine helper `canResearch()` used by App + UI |
| energy-1 / energy-2 (`data.ts`) | "+15% / +40% Energy per level" | Flat +0.25 / +0.8 energy/s per level (`engine.ts:98`) | Correct effectText to flat values (no balance change) |
| eco-1 (`data.ts`) | "+12% Credits / level" | Flat +0.6 credits/s per level (`engine.ts:99`) | Correct effectText |
| dim-1 (`data.ts`) | "…+Dark Energy" | dim-1 grants none; dim-2 trickles 0.12/lvl (`engine.ts:100`) | Correct effectText |
| anc-1 / anc-2 (`data.ts`) | "+8% artifact power" / "+20% everything" | Both feed only the artifact *resource* bonus pool (+8/+20 pts) in `artifactBonuses()` | Correct effectText |
| fleetcmd (`data.ts`) | "Fleet power bonus" | ✅ Real: +15% fleet power while active (`engine.ts:139`) — but flat, not per-level | Clarify bonusText "+15% fleet power" |
| spaceport (`data.ts`) | "Required to build ships" | ✅ Real gate (`App.tsx:502`) | None |
| portal (`data.ts`) | "Unlocks Rimefall" | ✅ Real (`data.ts` REALMS unlock) | None |

## F10 — Reset leaves the old empire in the backup slot · **M**
- **Files:** `App.tsx` reset handler (~L1220) removes only `SAVE_KEY`.
- **Finding:** after an explicit reset, the previous empire survives in backup; a later corruption + recovery could resurrect the deleted empire over the player's new one.
- **Fix (P0):** reset clears primary + all backup generations (safe: reset is an explicit confirmed action; export is offered in its dialog text already).

## F11 — `heroDef()` throws on unknown ids · **H** (stability only)
- **Files:** `src/game/data.ts:67` ends `VARIANTS.find(...)!.def`.
- **Finding:** any id outside the three sets crashes render paths. The v26 migration covers known legacy ids; foreign/future ids still crash.
- **Fix (P0, within mission's stability allowance):** fall back instead of throwing. No valid hero content changes.
- **Tests:** `heroDef('does-not-exist')` returns a def without throwing.

## F12 — Dead/legacy leftovers & bundle weight · **M/L**
- `LEGEND_UNIVERSES` (`data.ts:713`) — pre-v26 constant, unused. (Hero-adjacent file; removal changes no hero content, but per exclusion rule it is left untouched and merely reported.)
- Single 677 KB JS chunk; all views statically imported (`App.tsx` ← `views.tsx`). Fix (P10): view-level `React.lazy` code-splitting, measured before/after.
- `npm audit`: 6 vulns (3 moderate, 3 critical) in transitive dev deps → compatible `npm audit fix` only, recorded residuals.
- Universe metadata for core/echo heroes (audit H1) — **not fixed here**: correcting echo/core hero definitions is hero-content work, explicitly out of scope for this mission (Part 2). Recorded as a known limitation.

## Verified-healthy (no change needed)
Deterministic combat & economy tick math; building placement/terrain/demolish-with-confirm+salvage; spaceport gating; fleetcmd bonus; portal realm unlocks; procedural planet persistence in save; fleet groups/commanders/formations wired to power calcs; NPC daily sim bounded (7-day catch-up cap); import invalid-file rejection (toast, no overwrite); export JSON download.

## Positive notes
`structuredClone` mutation pattern keeps tick/actions pure-ish and testable; seeded RNG makes balance tests deterministic; single-file content DB makes description audits tractable.


## Resolution status (v27, final)

- F1 silent `newGame()` overwrite — **fixed** (recovery screen + damaged-raw preservation).
- F2 single-generation ~1-tick backup — **fixed** (3-generation rotation).
- F3 swallowed storage errors — **fixed** (save-status chip, honest manual-save).
- F4 full-save write every ~1.4 s — **fixed** (`SaveScheduler`: 500 ms action debounce, 15 s passive checkpoint, pagehide flush, identical-content no-op).
- F5 deserialize poison / throwing lookups — **fixed** (`sanitizeLoadedState()`, non-throwing `heroDef()` fallback).
- F6 `gain()` counted requested not received — **fixed** (actual-received accounting).
- F7 silent storage overflow — **fixed** (header ≥90%/full warnings + advisor rule + breakdown panel).
- F8 upgrade-offline cliff — **fixed** (`pendingLevel` upgrades stay operational).
- F9 description mismatches — **fixed** (fleetcmd/observatory/embassy/lab gates + energy/eco/dim/anc effect texts now match engine math).
- F10 reset left stale backup — **fixed** (`clearSaveChain` on reset/new-empire).
- F11 `heroDef()` throws — **fixed** (fallback; hero content untouched).
- F12 dead `LEGEND_UNIVERSES` / single chunk / npm vulns — **partial**: battle layer code-split; `LEGEND_UNIVERSES` left per hero-freeze constraints; 6 audit findings remain (need breaking majors, not forced).

Full detail: `IMPLEMENTATION_REPORT.md`.
