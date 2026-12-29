# MULTIVERSE WAR — Infinite Idea Backlog (traceability)

Every idea from the Master Blueprint (§01–§41 + Categories A–X) carries a status here. **Implemented** = works in-game with tests (Part 35 rule: UI alone never counts). Grouped rows reference the shared system that covers them (MERGED).

## Core systems (implemented & tested)
| Idea group | Status | Evidence |
|---|---|---|
| City building, placement, upgrades, construction FX | ✅ Implemented | 18 buildings, MapCanvas painter + tiers, save-persisted positions (v3 P1 fix) |
| Economy: 7 resources, production chains, storage caps, trading, offline 8h | ✅ Implemented | `productionPerSecond`, `tick`, `tradeSell` |
| Emergent Districts (+15% clusters) | ✅ Implemented (V9) | `districtsOf`, renderer rings, DistrictsPanel |
| Civic Pulse (jobs/housing/morale → production) | ✅ Implemented (V9) | `civicPulse`, CivicPanel |
| Heroes: 38, classes/rarities/XP/stars/equipment/synergy/passives/ultimates | ✅ Implemented | engine combat + portraits |
| Hero Bonds & Rivalries | ✅ Implemented (V9) | `BONDS`, `teamUnits`, HeroesView chips |
| Living Nemesis + World Chronicle (memory) | ✅ Implemented (V9) | `nemesisTeam`, `recordNemesisBattle`, Missions card |
| Tactical combat (seeded, snapshots) + Battle Replay Theater | ✅ Implemented | `simulateBattle`, replay transport |
| Strategic Advisor (explainable rules) | ✅ Implemented (V8) | `advise()`, ODIN panels |
| Research tree (16 techs, prerequisites, queue) | ✅ Implemented | effects feed production/combat |
| Fleets (8 classes, build/power gates), colonies, planets (18×6 realms) | ✅ Implemented | Galaxy/Fleet screens |
| Missions: campaign 12 + legends 6 + dailies + live events + achievements | ✅ Implemented | UTC rotation, real-stat measurement |
| Artifacts (12, equip bonuses) | ✅ Implemented (base) | Inventory; forge = planned below |
| Save integrity: rotation backup + recovery + healing migration | ✅ Implemented (V8) | `persist`, `recoverSaveState`, `ensureStarterCity` |
| Graphics: canvas world (day/night, weather, citizens, drones, birds, cloud shadows, beaches, AO), 11 generated art pieces, premium UI system | ✅ Implemented | GRAPHICS.md |
| Audio: synthesized SFX + ambience, independent volumes | ✅ Implemented | `audio.ts` |
| Telegram: bot script + Mini App SDK + server validate code | 🟡 Partial | Code complete; **not run in real Telegram** (no credentials/device) |
| Backend multiplayer (Worker/D1 skeleton) | 🟡 Partial / BLOCKED | Code + schema ready; deployment needs owner Cloudflare account — see BACKEND.md |

## Planned (tracked, not yet built) — by roadmap phase
| Idea group | Status | Phase |
|---|---|---|
| Exploration fog + Discovery Journal + ruins/anomalies | ✅ Implemented (V10/V11) | — |
| Artifact Forge (fragments sink: craft/upgrade) | ✅ Implemented (V11) | — |
| Realm Standing (diplomacy-lite → trade rates) | ✅ Implemented (V11) | — |
| Weekly missions · SVG icon set · EN/FA i18n + RTL | 📋 Planned | V10 |
| Prestige/Ascension + Legacy | ✅ Implemented (V11; save migration deferred — v1 backfill covers fields) | — |
| Dynamic market + Megastructure (Dyson Anchor) | ✅ Implemented (V11); branching choices 📋 Planned | V11+ |
| NPC civilizations (seeded daily drift, Alliance screen) | 🟡 Partial (lite) | V12 |
| Boss Rush mode | ✅ Implemented (V11); advanced fleets 📋 Planned | V13 |
| Procedural planets · per-hero AI portraits (batches) | 📋 Planned | V13 |
| Async PvP, real leaderboards/alliances, shared events | 🚫 Blocked (owner backend) | V14 |
| Civilization DNA/ideologies (from district/pulse choices) | 📋 Planned | V9-followup |
| Hero evolution branches, mentorship, personal quests | 📋 Planned | V9/V13 (bonds are the first step) |
| Dynamic per-context music layers (synth programs) | 📋 Planned | V11 |

## Rejected / impractical (with reasons, Part 35)
| Idea | Reason |
|---|---|
| Voice acting for heroes | Requires licensed talent/budget; synthesized UI barks only |
| Real-time battles | Deterministic snapshot model is the game's contract; RT would invalidate replay/save integrity |
| WebGL/Three.js rewrite | No measurable benefit over current Canvas2D at this scope; migration risk without a browser to verify (Part 20 evaluation) |
| Real-money anything | Out of scope; no currencies beyond in-game resources |
| Official IP characters without license | Brief's own IP clause — original Legends stand in until licensed (swap-in documented in HANDOVER.md) |

## New ideas discovered this session (Category X)
- **District Identity inheritance:** districts formed early bias Nemesis taunts (“the Forgeworks boy”) — cheap once both systems exist. Status: 📋 Planned (V9-followup).
- **Chronicle-driven Advisor:** advisor cites chronicle events (“after your last duel defeat…”) — 📋 Planned (V10).
- **Morale-visible citizens:** citizen sprite tint by morale tier — 📋 Planned polish (V10).
- **Nemesis alliance events:** nemesis taunts reference realm bosses you defeated (state-dependent lines) — 📋 Planned (V12).


## V17+ status update (build v18, 2026-12-29)
- Galactic elections — IMPLEMENTED (30-day council elections, deterministic scoring, player-chair trade bonus).
- Civilization revolutions — IMPLEMENTED (poverty-triggered, seeded).
- Galactic disasters — IMPLEMENTED (seeded colony strikes, defense mitigation).
- Secret civilizations — IMPLEMENTED (Veilchoir Concord; reveal at 8 colonies / saga completion).
- Hero loyalty & personality drift — PARTIALLY IMPLEMENTED (loyalty 0–100 with combat effects; deeper personality arcs not modeled).
- Interdimensional trade — IMPLEMENTED as cross-realm freight premium on trade routes (+50%).
- Still PLANNED (only if gameplay value proves out): player-created megastructures beyond Dyson Anchor, galactic museums/archives UI, alternate timelines, living planetary ecosystems, ancient machine intelligence as a recurring actor (the Dreaming Engine appears in the Saga).
