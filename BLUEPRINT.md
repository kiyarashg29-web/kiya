# MULTIVERSE WAR — Infinite Ideas Master Blueprint

**Document type:** audit + idea classification + development roadmap (§43 of the brief)
**Date:** 2026-12-29 · **Baseline:** v7 `cefba9a` · **Session scope:** audit & blueprint only — *no gameplay code changed* (per brief §44.3: small, verifiable phases; do not implement blindly)

## How to read this document

Every idea from brief §01–§41 is classified:

| Tag | Meaning |
|---|---|
| ✅ Implemented | Working today, connected to real game state |
| 🟡 Partial | Exists in simpler form; depth/economy/visuals incomplete |
| ❌ Missing | Not present; feasible in the current architecture |
| 🔧 Redesign | Present but needs rework to reach the vision |
| 🖥️ Backend | Requires server infrastructure (Worker/D1 skeleton already in repo) |
| 🚫 Impractical | Not advisable with current tech/constraints |
| 🔭 Future | Deliberately deferred to an expansion phase |

Priorities: **P0** stability/data integrity · **P1** core gameplay & visual quality · **P2** important missing systems · **P3** advanced depth · **P4** multiplayer/social · **P5** long-term expansion · **P6** experimental.

---

## 0. Verified current state (audited from source, 2026-12-29)

**Architecture:** React 19 + TypeScript + Vite 6 SPA. Pure deterministic engine (`src/game/engine.ts`, renderer-independent) · Canvas 2D isometric renderer (`MapCanvas.tsx`, ~1,700 lines, v5 safe-geometry layer) · procedural SVG hero portraits · synthesized WebAudio (SFX + ambient drone, independent volumes) · localStorage save v1 with healing migration · optional Cloudflare Worker (`server/worker.ts`, Telegram initData HMAC validation, **not deployed — no credentials in repo**) · Telegram Mini App SDK + zero-dep bot script · 37/37 Vitest tests.

**Content inventory (verified by counting `data.ts`):**

| Content | Count | Content | Count |
|---|---|---|---|
| Buildings | 18 (max level 10) | Realms | 6 |
| Classic heroes | 18 (Common→Cosmic) | Planets | 18 (3/realm) |
| Legend heroes (original) | 20 (5 universes) | Campaign chapters | 12 + 6 legend story |
| Artifacts | 12 | Daily mission pool | 8 (4/day) |
| Technologies | 16 (8 categories) | Dynamic events | 5 |
| Ship classes | 8 | Simulated rivals | 6 (**labeled simulated**) |
| Resources | 7 | Achievements | 12 |

**Systems that exist and are interconnected today:** production = buildings × tech × artifacts × colonies × fleet (8h-capped offline gains) · seeded deterministic combat (speed order, skills, crits, 13 passive kinds, per-action HP snapshots) · hero synergy (+10%/matched tag pair) · commander aura · building-gated realm unlocks · fleet-gated colonization · colony passive income · research queue with prerequisites · trading · daily/event rotation by UTC date · achievements with claimable rewards.

**Honest limitations today:** single-player local saves only (arena/alliance/ranking are **simulated and labeled as such** — never presented as real multiplayer) · construction/research timers tuned for in-session play · no browser QA available in the dev sandbox (visual sign-off pending user-side since v3) · Worker/bot syntax-checked but never run against live accounts · npm audit reports 6 unaddressed vulnerabilities.

---

## 1–41. Category audit

### 01 The Multiverse itself
| Idea | Status | Notes |
|---|---|---|
| 6 distinct realms w/ unique art, physics flavor, enemies, resources | ✅ | Verdance/Rimefall/Cindermaw/Sunder/Pelagia/Orrery |
| Infinite-looking galaxy / procedural discovery | 🟡 P2 | Fixed 18-planet catalog; procedural generation is feasible post-v10 (seeded planet factory from existing templates) |
| Reality fractures/anomalies/cosmic storms | 🟡 P2 | Dynamic events (§23) are the seed; tie to exploration (§16) |
| Multiverse politics/balance | ❌ P3 | Future faction diplomacy (§14) gives this a home |

### 02 Galaxies, star systems, planets
| Idea | Status | Notes |
|---|---|---|
| 18 hand-authored planets w/ specialty, difficulty, population flavor | ✅ | Colonize + explore rewards wired to economy |
| Planet identity (art, kind, desc, population) | ✅ | Realm key art + per-planet card crops |
| Moons/rings/asteroids/stations visuals | 🟡 P1 | CSS ring + generated nebula art; canvas asteroid field = cheap add |
| Planetary disasters/defense/research | ❌ P3 | Defense events exist as dynamic events only |

### 03 Empire & civilization building
| Idea | Status | Notes |
|---|---|---|
| Free placement, drag/zoom/pinch camera, upgrades, demolition path | ✅ | 16×16 grid, real saved positions |
| Colonies on planets | ✅ | Passive income in production formula |
| Districts/specialization | ❌ P2 | → Deep-dive #3 (emergent districts from placement clusters) |
| Happiness/population simulation | 🟡 P3 | Population number exists; roles/happiness = Deep-dive #4 |
| Multiple settlements/capitals | 🟡 P5 | Colonies are income-only; full second cities = expansion scale |

### 04 Building ecosystem
| Idea | Status | Notes |
|---|---|---|
| 18 buildings, 6 families, distinct painters, level evolution (tiers) | ✅ | v6 visual tiers: lanterns→conduit→drone→runes→crown |
| Construction stages (scaffold/crane/progress/burst) | ✅ | Canvas, real timers |
| Maintenance costs / damage states | ❌ P3 | Tune carefully — upkeep taxes can frustrate; gate behind research |
| Synergies between buildings | 🟡 P2 | District emergence (#3) covers this without new buildings |

### 05 Living population
| Idea | Status | Notes |
|---|---|---|
| Citizens/workers/scientists/soldiers walking, hover vehicles, drones | ✅ (visual) | Count scales with population stat; purely ambient today |
| Role-based simulation (jobs filled by buildings) | ❌ P2 | → Deep-dive #4 |
| Happiness events/crises | ❌ P3 | Emergent from #4 metrics |

### 06 Economy & trade
| Idea | Status | Notes |
|---|---|---|
| 7 resources, production chains via buildings/tech/artifacts/colonies, storage caps, market trading | ✅ | `tradeSell` at fixed rates |
| Dynamic prices/supply-demand | 🟡 P3 | Feasible: price drift seeded by day + event modifiers |
| Trade routes/contracts/NPC merchants | ❌ P3 | Daily missions partially cover contracts |

### 07 Heroes & legendary characters
| Idea | Status | Notes |
|---|---|---|
| 38 heroes, 8 classes, 7 rarities, levels/XP/stars/skill levels, artifact equipment, 3-hero teams, tag synergy | ✅ | Classic + original Legends rosters |
| Personalities, passives, ultimates, quips (Legends) | ✅ | 13 passive kinds live in the combat engine |
| Hero bonds/rivalries/storylines | ❌ P2 | → Deep-dive #7 |
| Evolution sequences | 🟡 P2 | Star-ups exist; presentation = polish task |
| Voice acting | 🚫 | Requires licensed talent/budget; synthesized barks only |

### 08 Character art & animation
| Idea | Status | Notes |
|---|---|---|
| Unique SVG portraits (silhouette, headgear, weapons, halo, floor shadow) | ✅ | Per-id LegendHeadgear; idle bob on hover |
| AI-generated full illustrations per hero | 🔭 P5 | 38-image pipeline is asset-heavy; do in batches by rarity |
| Battle animations (entrance stagger, acting highlight, ult glow) | 🟡 P1 | DOM-based; canvas battle sprites = bigger investment |

### 09 Spaceships & fleets
| Idea | Status | Notes |
|---|---|---|
| 8 ship classes, build/upgrade, fleet power, colonization gate, exploration multiplier | ✅ | Fleet screen + shipyard timers |
| Ship modules/formations/expeditions | ❌ P3 | Timed expeditions = Deep-dive-adjacent (#6 journal gives destinations) |
| Fleet battles | 🟡 P3 | Abstracted into battle power today |

### 10 Combat & warfare
| Idea | Status | Notes |
|---|---|---|
| Deterministic tactical auto-battles (speed, skills, passives, crits, 30-round cap) | ✅ | Seeded RNG; snapshots emitted per action |
| Bosses per realm + campaign nodes | ✅ | Sequential gating, real rewards |
| Formations/front-back/flanking | ❌ P3 | Speed-order targets weakest; formation = targeting-rule layer |
| Status effects/morale | 🟡 P3 | Passive kinds are the hook; formal status system = refactor |
| Battle replay | ❌ P1 | → Deep-dive #5 (snapshots already exist — cheapest flagship win) |

### 11 Intelligent enemies · 12 Nemesis & rivalry
| Idea | Status | Notes |
|---|---|---|
| Realm bosses w/ names, simulated rivals w/ growth curves | 🟡 | Rivals are stat-only shells |
| Persistent nemesis with recorded history | ❌ P1 | → Deep-dive #1 (top gameplay priority) |
| Adaptive enemy tactics | 🟡 P3 | Enemy team composition by realm/difficulty exists; adaptation needs #1's memory |

### 13 Factions & civilizations
Realm cultures exist as flavor + specialty resources 🟡 P3; full diplomacy = #10-light below. Faction heroes/tech trees 🔭 P5.

### 14 Diplomacy & politics
❌ P3 — lightweight version: **Realm Standing** (campaign progress + explored planets per realm → standing tiers → trade-rate bonus + event flavor). No backend needed; connects §01/§02/§06.

### 15 Alliances & community · 33 Multiplayer
| Idea | Status | Notes |
|---|---|---|
| Alliance screen, simulated members | 🟡 (honest) | Explicitly labeled SIMULATED/local-only |
| Real alliances, PvP, co-op bosses, leaderboards | 🖥️ P4 | Worker + D1 skeleton exists (`server/worker.ts`, `db/schema.sql`); needs deployment, accounts, anti-cheat, moderation — see Deep-dive #10. **Never ship fake versions.** |

### 16 Exploration & discovery
| Idea | Status | Notes |
|---|---|---|
| Planet explore (instant reward roll) | ✅ | Energy-gated |
| Fog-of-war + discovery journal + hidden worlds | ❌ P2 | → Deep-dive #6 |

### 17 Story & narrative
| Idea | Status | Notes |
|---|---|---|
| 12-chapter campaign + 6-chapter Council of Echoes (original dialogue) | ✅ | Sequential gating |
| Branching choices/consequences | ❌ P3 | Choice nodes with resource/standing outcomes (§14 hook) |
| Character storylines | ❌ P2 | Hero bonds (#7) + nemesis (#1) supply the cast |

### 18 Missions & quests
| Idea | Status | Notes |
|---|---|---|
| Campaign, dailies (UTC rotation), legends story, live event | ✅ | All measured from real stats |
| Weekly/secret/multi-stage | 🟡 P2 | Weekly = same engine, longer window; secrets via exploration (#6) |

### 19 Technology & research
| Idea | Status | Notes |
|---|---|---|
| 16 techs / 8 categories, prerequisites, queue, timed research, combat/production effects | ✅ | Effects feed the real formulas |
| Breakthrough moments | 🟡 P1 | Presentation polish (completion FX exist in world; add reveal) |

### 20 Artifacts & relics
| Idea | Status | Notes |
|---|---|---|
| 12 artifacts, equip bonuses, rarity presentation | ✅ | Direct stat effects |
| Crafting from fragments | ❌ P2 | → Deep-dive #9 (`fragments` resource already flows from legend story) |

### 21 Progression & prestige · 22 Endgame
| Idea | Status | Notes |
|---|---|---|
| Commander XP/levels, hero stars, achievements, collection counts | ✅ | Lifetime stats tracked |
| Prestige/ascension reset w/ legacy bonuses | ❌ P2 | → Deep-dive #8 |
| Endgame bosses/seasons | 🔭 P5 | Needs prestige loop first |

### 23 Events & live world · 24 Dynamic simulation
| Idea | Status | Notes |
|---|---|---|
| 5 rotating dynamic events + daily reset (real UTC date) | ✅ | Local clock; server time only meaningful with backend 🖥️ |
| World bosses/shared events | 🖥️ P4 | Requires §33 |
| Deterministic simulation | ✅ | Seeded RNG everywhere; offline cap 8h |

### 25 Art direction · 26 Animation/VFX · 28 Cinematic presentation
Procedural-canvas world + generated key art (11 images) + synthesized audio ✅; gaps: per-hero AI portraits 🔭, intro/realm cinematics 🟡 (CSS modal intros + art crossfades are the feasible tier), battle canvas sprites 🔭. Particle budgets already quality-scaled; completion bursts, portal flash, summon ceremony exist.

### 27 Sound & music
Synthesized SFX + ambient drone, independent SFX/music volumes, mute/reduced-motion settings ✅. Per-realm/battle music layers: feasible with the existing WebAudio synth (oscillator programs per context) 🟡 P2 — cheap, high atmosphere value. Licensed VO 🚫.

### 29 UI/UX · 31 Personalization
Premium HUD/cards/modals/toasts ✅ (v5–v7 design system). Missing: favorites/recently-used sorting 🟡 P2 (pure UI state), saved teams 🟡 P2, commander profile skinning 🔭 P5. Icon system is emoji-based — a custom SVG icon set is a P2 polish axis (consistency at small sizes).

### 30 Strategic assistant
❌ P1 — → Deep-dive #2 (rule-based advisor over real state; no AI service needed).

### 32 Social · 34 Game modes · 35 Challenge/puzzle
All 🖥️/🔭 except: **Boss Rush** and **Daily Challenge** (seeded fixed battles) are ❌→P2-feasible on the existing engine; puzzle encounters 🔭 P6 (needs new interaction verbs).

### 36 Collection & completion
Hero/planet/artifact/achievement counts surface in UI 🟡; a unified **Museum/Codex** view (completion %, lore entries) ❌ P2 — pairs naturally with #6 journal.

### 37 Onboarding
Guided first-build flow exists implicitly (campaign Ch.1) 🟡; interactive tutorial overlay = P2 polish once browser QA exists.

### 38 Accessibility & localization
Reduced-motion ✅, scalable layout ✅, color-independent labels (rarity text + stars) 🟡. **FA (Persian) + EN localization with RTL** ❌ P2 — string-table extraction is mechanical; user base signal (brief lists Persian first) makes this P2 not P5. Full keyboard navigation 🚫-ish (canvas game; partial support only).

### 39 Technical architecture
See dedicated section below.

### 40 Future expansion
Content is data-driven (`data.ts` tables + optional fields) — new heroes/realms/buildings are additive by design ✅. The constraint is balance/QA, not architecture.

---

## 42. The interconnected universe — current loops & designed loops

**Real loops shipping today:**
`buildings → production → resources → buildings/research/ships → realm unlocks → planets → colony income → faster everything`;
`heroes (levels/stars/artifacts/synergy/passives) → battle wins → campaign rewards → resources → hero growth`;
`fleet power → colonization → income`; `research → production & combat multipliers`; `achievements → XP/credits`.

**Designed loops (roadmap):** nemesis memory → revenge missions → unique rewards (#1); districts → cluster bonuses → placement strategy (#3); advisor → smarter queues → retention (#2); exploration journal → hidden worlds → artifacts (#6/#9); bonds → team-building depth (#7); prestige → legacy bonuses → endgame (#8); standing → trade rates → diplomacy flavor (§14); backend → async PvP/leaderboards (#10).

---

## 41. Flagship idea cards (the ten questions)

### #1 Living Nemesis — *“The rival who remembers you”* · P1
1. **What:** one persistent rival commander generated from your battle history (wins/losses vs a named foe, escalating power, taunt/win/loss dialogue, revenge contract missions).
2. **Why:** turns faceless nodes into a story; gives defeats meaning and victories a face.
3. **How:** new `nemesis` state slice (name/title/power/record/lastOutcome) updated in `claimMission`/battle resolution; rival team = `enemyTeamForRealm` scaled by record; revenge missions appended to Missions from real loss records.
4. **Connects:** combat (§10), missions (§18), story (§17), rivals (§11/12).
5. **Requires:** engine + App wiring + one portrait silhouette variant. No backend, no new assets needed.
6. **Feasible:** yes — snapshots/results already recorded at settle time.
7. **Complexity:** M (2–3 days incl. tests).
8. **Impact:** gameplay ★★★★☆ · visuals ★★☆☆☆ (portrait + modal exist).
9. **Testing:** engine tests (record increments only on real outcomes; power scaling monotonic; save round-trip).

### #2 Strategic Advisor — *“ODIN, your command intelligence”* · P1
1. **What:** a dismissible advisor card/panel recommending the single best next action from *your actual numbers* (idle extractors, unaffordable bottleneck resource, unclaimed mission at 100%, research finishing soon, weakest team slot vs next boss).
2. **Why:** strategy games live/die on “what do I do now?” — especially after offline returns.
3. **How:** pure function `advise(state): Advice[]` in engine, ranked rules w/ explanations; UI surface in Empire + Missions. Deterministic, unit-testable, no AI service.
4. **Connects:** economy (§06), research (§19), heroes (§07), missions (§18), onboarding (§37).
5. **Requires:** engine module + small UI. 6. **Feasible:** yes. 7. **Complexity:** S–M.
8. **Impact:** gameplay ★★★★☆ · visuals ★★☆☆☆.
9. **Testing:** fixture states per rule (each rule fires/suppresses correctly).

### #3 Emergent Districts — *“Your city zones itself”* · P2
1. **What:** clusters of ≥3 same-family buildings within radius 2 form a district: +15% family output, visualized ring + name (“Foundry Quarter”) on the canvas.
2. **Why:** makes placement a *strategic* act, not just slot-filling; cities gain identity.
3. **How:** compute in `productionPerSecond`/capacity from building positions (already saved); draw subtle ground ring per district in renderer.
4. **Connects:** buildings (§04), empire (§03), economy (§06), visuals (§25).
5. **Requires:** engine calc + renderer ring + tooltip text. 6. **Feasible:** yes (positions are source of truth).
7. **Complexity:** M. 8. **Impact:** gameplay ★★★★★ · visuals ★★★☆☆.
9. **Testing:** cluster detection fixtures; bonus math; ring renders for occupied tiles only.

### #4 Civic Pulse — citizen roles & morale · P2/P3
1. **What:** derive workforce from buildings (each extractor staffs N, habitat houses M); show Employment/Housing/Morale on Empire; morale ≥ thresholds grant tiny global production %; citizens in canvas wear role colors when morale high.
2. **Why:** population becomes a *system*, not a number; the living-city visuals gain meaning.
3. **How:** pure derivations in engine (no new timers); morale from housing/jobs/events balance; keep bonuses ≤ +10% to avoid frustration spirals.
4. **Connects:** §05 population, §03 empire, §06 economy, renderer citizens.
5. **Requires:** engine + HUD row + citizen tint. 6. **Feasible:** yes. 7. **Complexity:** M.
8. **Impact:** gameplay ★★★☆☆ · visuals ★★★☆☆.
9. **Testing:** derivation invariants (jobs/housing non-negative; morale clamps).

### #5 Battle Replay Theater · P1 (quick win)
1. **What:** “Watch replay” on settled battles — step through the already-emitted per-action snapshots with play/pause/speed, team HP animation, and the original log lines.
2. **Why:** the engine already records everything; players currently get a wall of text. Replay makes combat *watchable* and shareable-by-screenshot.
3. **How:** retain last `BattleResult` in App state (+optional localStorage slot); replay modal reuses `bunit` components at snapshot index `t`.
4. **Connects:** §10 combat, §28 cinematics, §29 UX.
5. **Requires:** UI only. 6. **Feasible:** yes — zero engine change. 7. **Complexity:** S.
8. **Impact:** gameplay ★★☆☆☆ · visuals ★★★★☆.
9. **Testing:** snapshot/log alignment already covered by engine tests; UI smoke when browser QA exists.

### #6 Exploration Fog + Discovery Journal · P2
1. **What:** planets start shrouded (silhouette + “signal only”); exploring reveals them permanently and writes a journal entry (proc-written from planet fields + rare anomaly outcomes: ruins → fragments, storm → nothing, cache → resources).
2. **Why:** exploration becomes *discovery*, planets get biographies, fragments gain a faucet for #9.
3. **How:** `discovered: string[]` in state (backfilled = all currently colonized/explored); journal array capped; seeded outcomes per planet+day.
4. **Connects:** §02 planets, §16 exploration, §20 artifacts, §36 collection.
5. **Requires:** state slice + Galaxy UI + journal panel. 6. **Feasible:** yes. 7. **Complexity:** M.
8. **Impact:** gameplay ★★★☆☆ · visuals ★★★☆☆.
9. **Testing:** backfill correctness; reveal idempotence; journal cap.

### #7 Hero Bonds · P2
1. **What:** curated pairs/trios (legends + classics) grant small synergy when teamed (“Stormlord + Verdant Titan: Old Oaths”), shown in team panel with bond icon; rivals likewise penalize (“The Titan & Wile” −5% ATK, proudly).
2. **Why:** team-building becomes character-driven, not tag-matching arithmetic.
3. **How:** `BONDS` table in data.ts (heroId pairs, kind, text, modifier); `synergyBonus` extended to include bonds.
4. **Connects:** §07 heroes, §10 combat, §17 story.
5. **Requires:** data + engine + team UI chip. 6. **Feasible:** yes. 7. **Complexity:** S.
8. **Impact:** gameplay ★★★★☆ · visuals ★★☆☆☆.
9. **Testing:** bond math fixtures (bond beats tag tie; rival penalty floors at 0).

### #8 Prestige — Cosmic Ascension · P2/P3
1. **What:** at commander level threshold, optionally reset empire (keep heroes/achievements/codex) for **Ascension Shards** spent on permanent legacy bonuses (starting resources, +5% production tiers…).
2. **Why:** gives veterans a reason to rebuild and turns the 16×16 board into a roguelite canvas.
3. **How:** new prestige slice + `ascend()` action with confirm modal; shards = f(level, achievements); legacy bonuses read in production/hero calcs.
4. **Connects:** §21/22 progression/endgame, §03 empire, §24 simulation.
5. **Requires:** careful save migration + economy re-balance guardrails. 6. **Feasible:** yes, but balance-sensitive. 7. **Complexity:** L.
8. **Impact:** gameplay ★★★★★ · visuals ★★☆☆☆.
9. **Testing:** ascension preserves heroes/achievements exactly; shard math; post-ascend city re-heals via `ensureStarterCity`.

### #9 Artifact Forge · P2
1. **What:** spend `fragments` (+resources) to craft/upgrade artifacts; forge UI in Inventory with rarity outcomes.
2. **Why:** fragments currently accumulate from legend story with no sink; artifacts gain a progression ladder.
3. **How:** recipes in data.ts; forge action mirrors research timers; seeded success tiers (no gambling feel — deterministic tiers by material spend).
4. **Connects:** §20 artifacts, §06 economy, §36 collection.
5. **Requires:** data + action + inventory UI. 6. **Feasible:** yes. 7. **Complexity:** M.
8. **Impact:** gameplay ★★★★☆ · visuals ★★☆☆☆.
9. **Testing:** cost deduction, tier outcomes, insufficient-funds paths.

### #10 Async PvP & real leaderboards (backend) · P4
1. **What:** real shared leaderboards + async PvP snapshots (defend with your saved team) via the existing Worker/D1.
2. **Why:** the only honest path to “multiplayer” — the game currently (correctly) labels rivals simulated.
3. **How:** deploy Worker (wrangler.toml.example ready), D1 schema exists, client posts signed saves; server validates initData (HMAC, implemented) + sanity-clamps stats (new); leaderboards read D1.
4. **Connects:** §15/§33, §23 shared events (later), Telegram (§39).
5. **Requires:** Cloudflare account/secrets by the owner, client sync layer, anti-cheat clamps, privacy/moderation basics. 6. **Feasible:** technically yes; operationally owner-gated. 7. **Complexity:** L.
8. **Impact:** gameplay ★★★★☆ · visuals ★☆☆☆☆.
9. **Testing:** worker tests with fake D1; initData fixtures; clamp abuse cases.

---

## 39. Technical architecture roadmap

- **Save format:** stay v1 until a *needed* migration; when #6/#8 land, ship `SAVE_VERSION=2` with explicit `migrateV1toV2` + round-trip tests (pattern already proven by `deserialize` healing). Never reset progression silently.
- **Backend:** owner deploys Worker when ready (checklist in HANDOVER.md); client feature-flag `VITE_API_BASE_URL` so standalone remains the default.
- **Performance budgets:** canvas frame ≤16ms at High on mid-range phones (adaptive scaler exists); particle caps per quality tier (exist); no per-frame allocations in hot loops (audited sites: temp arrays in tier ornaments are allocs — acceptable, revisit if profiler says so).
- **Testing pyramid:** engine unit tests (37 today) → add advisor/district/bond/prestige fixtures per feature → browser smoke suite when a browser is available (Playwright) covering Empire place/upgrade/refresh persistence (the v3 acceptance flow) → worker tests with fake D1.
- **Asset pipeline:** generated images ≤1280px JPEG q74 into `public/art/`; SVG for portraits/icons; new SVG icon set (P2) replaces emoji where size <24px for legibility.
- **i18n:** extract strings to a table (EN first), then FA + RTL pass over CSS logical properties (P2, §38).

## 43. Phased roadmap

| Phase | Priority | Scope | Gate |
|---|---|---|---|
| **v8 — Prove it** | P0/P1 | Browser QA of v3–v7 visuals (user-assisted), fix any findings; Battle Replay (#5); Advisor (#2) | Visual sign-off exists |
| **v9 — Living systems** | P1/P2 | Nemesis (#1), Emergent Districts (#3), Civic Pulse (#4), Hero Bonds (#7) | Engine tests per system |
| **v10 — Discovery** | P2 | Exploration Fog + Journal (#6), Artifact Forge (#9), Realm Standing (§14), Weekly missions, SVG icons, FA/EN i18n spike | Balance pass |
| **v11 — Ascension** | P2/P3 | Prestige (#8), branching story choices (§17), dynamic market (§06), per-context synth music (§27) | Save-migration tests |
| **v12 — Connected** | P4 | Worker deployment (owner), async PvP + real leaderboards (#10), shared events | Backend live |
| **v13+ — Expansion** | P5/P6 | Procedural planets, faction content, per-hero AI portraits, seasonal arcs | Content pipeline proven |

## Appendix A — honest limitations (today)
Browser visual QA pending since v3 (no browser in sandbox) · multiplayer simulated-and-labeled only · Worker/bot unproven against live accounts · timers tuned for sessions, not days · emoji iconography · `npm audit` 6 unaddressed vulnerabilities (transitive; no runtime exposure identified, tracked as P0 hygiene).

## Appendix B — this session's compliance (§44)
Backup taken (`backups/multiverse-war-pre-blueprint-v7.zip`) · audit from source (counts verified above) · **zero gameplay changes** (planning deliverable) · build + tests re-verified · ZIP verified. No feature was claimed without evidence.

---

## Implementation note — V8 phase shipped (2026-12-29, commit `f651807`)
- **#5 Battle Replay Theater → ✅ Implemented.** Last `BattleResult` retained in App; BattleModal transport (pause/play, 0.5×/1×/2×, restart, timeline scrubber, click-log-line-to-jump) steps the *real* engine snapshots. Entry: Missions → 🎬 Replay last battle.
- **#2 Strategic Advisor → ✅ Implemented.** Pure rule-based `advise(state, now)` in engine (8 rules, prioritized, explainable, deterministic) + ODIN panel in Empire and Missions. No AI service involved.
- **Save integrity (P0) → ✅ Implemented.** `persist()` rotates the previous save to `SAVE_BACKUP_KEY` before overwrite; load uses `recoverSaveState(primary, backup)` so corruption can no longer wipe progress.
- Still pending (honest): browser visual QA of v3–v9 (user-side), npm audit hygiene.
