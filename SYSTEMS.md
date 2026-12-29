# MULTIVERSE WAR — Systems Architecture & Dependencies

## Module map (source of truth: `src/`)

| Module | Responsibility | May depend on |
|---|---|---|
| `game/types.ts` | All shared types + `SAVE_KEY`/`SAVE_BACKUP_KEY`, `GRID=16` | — |
| `game/data.ts` | All content tables (18 buildings, 38 heroes, 12 artifacts, 16 techs, 8 ships, 6 realms, 18 planets, missions, events, rivals, achievements) | types |
| `game/engine.ts` | **Pure rules**: economy (`productionPerSecond`, `tick` 8h cap), combat (`simulateBattle`, seeded), heroes/synergy, trading, research/fleet timers, `serialize/deserialize` (+healing), `recoverSaveState`, `advise` | data, types |
| `game/canvasSafe.ts` | Canvas geometry guards (`safeArc/…`, `phase01`, `visualTier`) | — |
| `game/audio.ts` | WebAudio SFX + ambient drone, independent volumes | — |
| `game/telegram.ts` | Mini App detection/init/haptics (standalone-safe) | — |
| `components/MapCanvas.tsx` | Isometric renderer; consumes `GameState`, **never** source of truth | engine (reads), canvasSafe |
| `components/HeroPortrait.tsx` | Procedural SVG portraits (38 heroes) | types |
| `components/views.tsx` | Heroes/Galaxy/Fleet/Research/Missions/Alliance/Ranking/Inventory screens + `AdvisorPanel` | engine, data |
| `App.tsx` | Shell, 1s tick loop, all `GameActions`, battle/summon modals, save rotation (`persist`) | everything above |
| `server/worker.ts` | Optional Cloudflare Worker: initData HMAC validation, `/save`, `/leaderboard` (503 local-only without D1) | — (standalone) |

## Dependency graph (Part 30 — inputs → outputs)

```
buildings ──► productionPerSecond ──► resources ──► construction/research/ships/heroes (sinks)
   ▲                ▲   ▲                    │
   │                │   │                    ▼
   │           tech ┘ artifacts      trade (market sink/source)
   │                ▲                    ▲
colonies ───────────┘                    │
   ▲                                     │
fleetPower ──► colonization gate ──► planets ──► colony income ──┘
heroes ──► teamUnits (+synergy, bonds*) ──► simulateBattle ──► rewards/XP ──► heroes
   ▲                 ▲                        │
   └── artifacts/tech┘                        ▼
                                    campaign/daily/event claims ──► resources/XP
buildings ──► realm unlocks ──► planets/battles ──► realmProgress
advisor (read-only) ◄── all of the above (never mutates state)
renderer (read-only) ◄── buildings (positions/status/level), terrain, settings
(* = planned V9)
```

**Invariants:** production is the *only* resource source besides rewards/trade/colonization rolls; every sink routes through `spend()`/`canAfford()`; combat outcomes derive solely from seeded RNG + unit stats (replays are therefore exact); the renderer and advisor are read-only projections.

## Save format (v1)
`JSON.stringify(GameState)` under `SAVE_KEY`; previous value rotated to `SAVE_BACKUP_KEY` on every persist; load = `recoverSaveState(primary, backup)` → `deserialize` (backfills new fields from `newGame()`, then `ensureStarterCity` heals empty/corrupt cities *without ever moving a valid city*). Export/import JSON available in Settings. A v2 migration (with explicit `migrateV1toV2` + round-trip tests) is planned with Prestige (V11) — never silently.

## Performance model
Canvas 2D retained (no engine migration justified): DPR-capped draws, pre-rendered terrain tiles, quality tiers (Low→Ultra: DPR/decor/particles), adaptive FPS scaler, day/night 120s cycle, weather slices. Mobile/Telegram-first budgets: ≤16ms frames at High on mid-range phones.

## V9+ additions (2026-12-29)
- **Districts:** `districtsOf(state)` (positions → clusters) feeds `productionPerSecond` + `defensePower` multipliers and the renderer's dashed rings. Read-only projection; no stored state.
- **Civic Pulse:** `civicPulse(state)` derives jobs/housing/employment/morale from buildings+ships+population; `productionMult` (0.94–1.05) multiplies global production. No timers, no stored state.
- **Hero Bonds:** `BONDS` table (data) → `bondModsFor` inside `teamUnits` (atk/hp % alongside synergy + commander aura); `bondSummary` for UI chips.
- **Nemesis + Chronicle:** stored slice (power/wins/losses/streak) mutated only by `recordNemesisBattle` at real battle settle; `chronicle` (capped 30) is append-only World Memory, backfilled on old saves via fresh-merge.
- **Advisor:** read-only consumer of all of the above; never mutates.
