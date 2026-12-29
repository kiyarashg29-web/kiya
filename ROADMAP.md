# MULTIVERSE WAR — Master Roadmap

Versioned plan (brief Part 36). ✅ done · 🚧 in progress · ⏳ planned. Priorities per Part 37. Items link to BLUEPRINT.md deep-dive cards (#1–#10).

## V8 — Prove and Stabilize (P0/P1) — 🚧 in progress
- [x] **Battle Replay Theater** — pause/speed/scrub/click-to-jump over real engine snapshots (v9 build, `f651807`)
- [x] **Strategic Advisor** — rule-based `advise()` + ODIN panel in Empire & Missions (`f651807`)
- [x] **Save integrity** — backup-slot rotation + `recoverSaveState` fallback (`f651807`)
- [ ] Browser visual verification of v3–v9 (needs user-side browser; sandbox has none) — **P0 gate for "visuals proven" claims**
- [ ] Fix findings from that pass; dependency audit (`npm audit` 6 transitive vulns — track, don't panic)

## V9 — Living Civilization (P1/P2) — ✅ shipped as v10 (2026-12-29)
- [x] **Emergent Districts** (BLUEPRINT #3) — cluster bonuses + canvas rings ✅ v10
- [x] **Living Nemesis** (#1) — persistent rival, recorded battles, adaptive power, Chronicle ✅ v10 (revenge *missions* via Advisor/Chronicle hooks planned V10)
- [x] **Civic Pulse** (#4) — workforce/housing/morale derivations (bounded −6%…+5%) ✅ v10
- [x] **Hero Bonds** (#7) — 10 curated bonds/rivalries in `teamUnits` ✅ v10
- [ ] World Memory (decision log feeding events/dialogue) · Civilization DNA (doctrine from choices)

## V10 — Exploration (P2) — ✅ shipped as v11 (2026-12-29)
- [x] Exploration fog + **Discovery Journal** (#6) · **Artifact Forge** (#9) · **Realm Standing** (§14) ✅ v11
- [ ] Weekly missions (same engine, 7-day window) · SVG icon set (replace emoji <24px) · EN/FA i18n extraction + RTL pass

## V11 — Ascension (P2/P3) — ✅ core shipped as v11 (2026-12-29); branching choices/dynamic events remain
- [x] **Prestige** (#8) Ascension + shards + legacy bonuses ✅ v11 (save format stays v1 with backfill — no migration needed yet)
- [x] Dynamic market (daily drift) · Megastructure (Dyson Anchor) ✅ v11 · ⏳ branching choices remain

## V12 — Living Galaxy (P3) — ✅ FULL shipped (build v13): persistent civs, daily sim, diplomacy (pacts/embargo/war/gifts), ownership + invasion, news network
- [ ] NPC civilization simulation (seeded, local) · galactic trade routes · faction development

## V13 — Expansion (P3/P5) — 🚧 fleet core + fleet core + presentation + Advanced Fleet Command shipped (build v14): admirals with XP/levels/specs, readiness & logistics/upkeep, detachments & missions (escort/intercept/expedition), synergies, allied aux power, battle history — co-op is NPC-ally architecture only, no real multiplayer
- [ ] Advanced fleets (modules/formations) · new battle modes (Boss Rush, Defense) · procedural planets · per-hero AI portrait batches

## V14 — Backend & Telegram Platform — 🟡 code complete + tested, deploy owner-gated (build v15)

## V14 — Connected World (P4, backend)
- [ ] Owner deploys Worker + D1 (see BACKEND.md) → async PvP snapshots, real leaderboards, shared events. **No fake multiplayer before this ships.**

## V15 — Endgame & Galactic Conquest — 🟡 dominion tiers + Ancient Entity Saga shipped (build v16): 5 chapters, guardian bosses, branching decisions, 3 endings, Cosmic artifact

## V16 — Planetary Development — ✅ shipped (build v17): tiers 0–4, population/happiness, specialization, defense grids, surveys, trade routes, local events & disasters

## V17+ — Galactic Politics & Infinite Evolution — 🟡 elections/revolutions/disasters/secret civ/hero loyalty/freight shipped (build v18); remaining backlog ideas are tracked in INFINITE_IDEA_BACKLOG.md

## V15+ — Infinite Evolution (P5/P6)
- [ ] New eras/realms/systems per player demand; seasonal arcs; co-op bosses (backend-gated)

## Standing rules (every version)
Tests + build green before commit · backup ZIP per phase (`backups/`, git-ignored) · docs updated same-commit · no simulated system labeled as real · saves never silently reset.


> **v14 checkpoint:** V13 Advanced Fleet Command complete (81/81 tests). Next: V14 backend audit/finish (code-only; deploy owner-gated), V15 Ancient Entity Saga, V16 Planetary Development.
