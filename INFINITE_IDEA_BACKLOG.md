# MULTIVERSE WAR — Infinite Idea Backlog (traceability)

Every idea from the Master Blueprint (§01–§41 + Categories A–X) carries a status here. **Implemented** = works in-game with tests (Part 35 rule: UI alone never counts). Grouped rows reference the shared system that covers them (MERGED).

## Infinite Multiverse hero transformation (v20–v24) — traceability
| ID | Idea | Status | Evidence |
|---|---|---|---|
| IM-01 | Multiverse variants / timeline versions | ✅ Implemented (original archetypes; IP boundary) | `VARIANTS` ×8, `rescueVariant`, Echo panel |
| IM-02 | Personality engine (8 dims) | ✅ Implemented | `personalityOf`, loyalty drift, profile bars |
| IM-03 | Bond evolution (7 relationship kinds/tiers) | ✅ Implemented | `bondRelation`, `awardBondXpForBattle`, team modifiers |
| IM-04 | Awakening (7 paths) | ✅ Implemented | `AWAKENINGS`, `awakenHero`, quest/mastery gates |
| IM-05 | Talent trees (branching + respec) | ✅ Implemented | `TALENTS`, `chooseTalent`, `respecTalents` |
| IM-06 | Legendary equipment (slots/rarity/upgrade/sets/compat) | ✅ Implemented | `EQUIPMENT`, `forgeEquipment`, `equipmentModsFor` |
| IM-07 | Mastery (ranks/titles/passives/achievements) | ✅ Implemented | `masteryRankOf`, battle legacy hooks |
| IM-08 | Legacy & Hall of Fame | ✅ Implemented | `legacyScore`, `hallOfFame`, counters on OwnedHero |
| IM-09 | Training Academy | ✅ Implemented | `ACADEMY`, `runAcademyTraining` |
| IM-10 | Personal quests (chapters/decisions/boss→awakening) | ✅ Implemented | `questChapterFor`, `recordQuestBattle` (Might/Insight) |
| IM-11 | Duels & tournaments (real engine, local sim) | ✅ Implemented (labeled local) | `duelTeamFor`, `enterTournament` |
| IM-12 | Combination attacks | ✅ Implemented | combo strike in `simulateBattle` |
| IM-13 | Classes & counters (no universal superior) | ✅ Implemented | `CLASS_RING`, `classAdvantage`, counters matrix UI |
| IM-14 | Discovery & collection (rescues, transparent odds) | ✅ Implemented | Echo rescue chances printed; fusions; summons |
| IM-15 | Visual identity per hero/awakening/fusion/rank | 🟡 Partial | Procedural SVG portraits + rarity/echo/awakening badges + form emoji swaps; no hand-animated art (by design — original assets only) |
| IM-16 | Multiverse DNA (10 dims) | ✅ Implemented | `dnaOf`, drives awakenings/equipment/council fit |
| IM-17 | Hero Echoes (alternate-timeline purpose) | ✅ Implemented | Echo panel + inherited progression |
| IM-18 | Hero Nemesis (intensity/adaptation/rewards) | ✅ Implemented | `heroNemesisFor`, `recordHeroNemesisBattle` |
| IM-19 | Hero Council (6 seats, real bonuses + decisions) | ✅ Implemented | `appointCouncil`, `councilDecision`, 7 bonus hooks |
| IM-20 | Interconnection (academy→mastery→talents; quests→awakening; DNA→equipment; bonds→combos; nemesis→legacy; council→economy) | ✅ Implemented | shared `heroStatMods` pipeline + gate wiring |
| IM-21 | Animated portraits / cinematic presentation | 🟡 Partial | Combo/Ultimate logs + rarity tags + procedural portraits + ultimate SFX; no sprite animation pipeline |
| IM-22 | Supreme requirement: complete 10-slot kit per character | ✅ Implemented (52/52) | `KITS`, `kitOf`, battle-layer resolvers, kit profile panel; completeness tests |
| IM-23 | Character-specific ultimates (unique name/effect/energy cost) | ✅ Implemented | `ultimateNameOf` (unique across 52, tested), energy 100, distinct kinds |
| IM-24 | Transformations/forms with stat + ability mods | ✅ Implemented (identity forms) | `KitForm` start/lowhp transforms in `toUnit`/`simulateBattle` |
| IM-25 | Power progression integration (level/skill/mastery/talent/awakening/equipment) | ✅ Implemented | S2=SkillLv2, S3=Mastery3, Ult=Mastery2/Awakened; empowered ×1.25; talents/equipment feed heroStats |
| IM-26 | Visual/audio per ability | 🟡 Partial | Distinct log presentation per ability + ultimate SFX; canvas projectiles from HP deltas (no per-ability sprite anims) |
| IM-27 | Authentic franchise powers (Marvel/DC/anime characters) | 🚫 Rejected by IP boundary | Original roster only — kits authored from each hero's own defined powers; no copied characters/names/art |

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
