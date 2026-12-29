# MULTIVERSE WAR — Changelog

## v27 — Evolution & Stability pass: saves, economy truth, buildings/research correctness, onboarding (183/183 tests)

A stability-and-coherence mission over the v26 game — no rebuild, hero roster/kits/portraits/progression untouched, save format compatible.

- **Save safety (P0/P1):** bounded 3-generation backup rotation (oldest-first, primary last, identical-content no-op); damaged saves are preserved verbatim and surfaced via a Recovery screen (download/import/new-empire) instead of silent overwrite; `sanitizeLoadedState()` repairs corrupt fields (NaN/negatives/illegal refs) without discarding legitimate progress; write errors are visible (save-status chip). Autosave is now scheduled — actions debounce 500 ms, passive checkpoints every 15 s, flush on pagehide — instead of a full write every tick.
- **Economy truth (P2):** `gain()` counts only resources actually received under capacity; production decomposed into buildings/tech/colonies/trade/upkeep/multiplier with an in-game breakdown panel; storage ≥90%/full is warned in the header. Formulas unchanged.
- **Buildings & research (P3/P4):** upgrades keep operating at current level (`pendingLevel`) until completion — no offline cliff; Observatory really boosts artifact finds; Embassy really boosts alliance points; tier-2 research requires an active laboratory; building/tech descriptions corrected to match engine math.
- **Fleets/onboarding (P6/P8):** escort gating shown honestly (trade-pact requirement, readiness warnings); empire-only contextual onboarding derived from live state (skippable, save-aware); Strategic Advisor gained negative-credits, low-readiness, missing-lab and undefended-colony rules.
- **Performance (P10):** battle modal/canvas code-split into lazy chunks (main 684,610 B). `npm audit fix` applied nothing without `--force` (6 dev-chain findings need breaking majors — documented, not forced).
- **Verified, unchanged:** colonies/development/trade routes, fleet composition/formation/commander math, NPC diplomacy persistence, procedural exploration (P5/P6/P7 source-verified).
- Reports: `IMPLEMENTATION_REPORT.md`, `SAVE_MIGRATION_REPORT.md`, `ECONOMY_BALANCE_REPORT.md`, `PERFORMANCE_REPORT.md`, `BROWSER_QA_REPORT.md` (browser QA **not executed** — no browser in sandbox; manual checklist included), `KNOWN_LIMITATIONS.md`.

## v26 — Roster Replacement: A Brand-New Original Cast (159/159 tests)

The legacy 52-character roster was **removed entirely** from the playable game and replaced (not expanded) by a new original multi-universe cast of the same size and balance slots.

**New cast (52)** — six in-fiction universes with full v25 Supreme kits (10 slots each: basic, secondary, Special 1/2/3, defensive, signature, mechanic, passive, Ultimate), procedural SVG portraits, descriptions, stats, fusions, echoes and progression:
- **Aetherwild** (nature wardens): Rowan Ashe, Sister Lumen, Ondine Tideborn, Marea Deep, Oldbark, Matris + Grove Warden/Rowan the Drowned Warden.
- **Starforge** (armored star-inventors): Vela Hale, Tick-9, Bram Ironledger, Covna Prime, Captain Warden, Poleward, Scraps + Stormforge Array, Bastion Twin, Orrery Admiral, Vela Superior.
- **Stormthrone** (thunder heirs): Petra Frostwall, Aldric Fen, Solbrand Dawnshield, Stellan, Gale + Aldric the Rune-King.
- **Silkverse** (street silk-slingers): Jax Rimrunner, Hexa Marl, Wren Arden, Echo, Night-Silk, Silk Noir + Silk Nexus, Wren: Night Shift.
- **Kidominion** (ki martial artists): Pyre Seer, Magmar the Unburnt, Solvane, Clawson + Magmar the Ember Saint.
- **Cursed Court** (sorcerers): Selene Umbra, The Codex, Umbra-Prime, The Tithe-Bearer, Mirth, The Iron Regent, Doctor Wayland, Lotus + Umbral Oracle, Unwritten Queen, Lumen the Eclipse Lantern.

**Save migration**: existing saves load safely — every legacy hero id reincarnates into its mapped equivalent preserving uid, level, xp, stars, skill level and mastery; team/council/tournament (uid-based) stay valid; bond XP and nemesis keys are remapped; cities, resources, buildings and all unrelated progression are untouched.

**Verification**: old roster absent from defs/fusions/echoes/kits/portraits (automated test); every new character has portrait data, profile and full kit; starters, recruitment pools, BONDS, fusion parents, echo bases, the Drex→Jax loot hook and Tova→Petra training discount all rewired to the new cast. Tests 159/159, production build green.

*IP note: all characters are original creations — no licensed franchise characters, names or likenesses.*


## v25 — Supreme combat kits: every character fully kit-complete — 2026-12-29
- Every playable character (38 heroes + 6 fusions + 8 echoes = 52) now has a complete, functional 10-slot combat kit built on their own defined powers: named Basic Attack, triggered Secondary Attack, Special 1 (their signature skill, with 20 mechanical kinds — pierce/drain/mend/cleave/scaling/reckless/rally/mark/shields/revive/haste…), Special 2 (skill-level gate, 7 kinds), Special 3 (40 energy, 7 kinds), Defensive trigger (<40% HP: barriers, second winds, phase-dodges, counters, team aegis, venom wards), mechanical Passive, energy Ultimate (100, Mastery 2+ or Awakened; empirically empowered ×1.25 when Awakened or in form), Signature Opener (first action), Unique Mechanic (17 kinds: momentum, executioner, glass-cannon, thorns, vampire, ignite, shadowbane, def-strip, death-phase, overcharge, combo-master…), and identity Forms (start/low-HP transformations with stat mods and emoji swaps).
- Real systems underneath: energy economy, shields that absorb, vulnerability/weakness/buff timers, damage-over-time, death-cheat and death-phase killing-blow negations, team ATK buffs, ally haste strikes, one revive per battle. Kit-less enemy units behave exactly as before.
- Character profiles now show the full kit with unlock states and requirements, forms, derived strengths/weaknesses, power level, skill level and mastery progress.
- Drex's Salvage Instinct (+15% battle loot) and Tova's Quartermaster (−20% training cost) implemented as real passives; Lyra's deathcheat and Orun's pierce passives implemented in combat.
- Ultimate SFX added (synthesized, plays when an Ultimate line appears in the battle replay).
- Authenticity boundary (unchanged): kits are authored for the original Legends roster from each hero's own skills/passives/lore. No third-party franchise characters, names, or powers were copied; names that evoke inspirations remain the pre-existing original roster's own.
- Tests 155/155 (52-character completeness, unique ultimates/signatures, slot firing, unlock gates, forms, shields, deathcheat, revive, mirror kits, old-save compat).


## v24 — Infinite Multiverse M5: counters matrix + mission close-out — 2026-12-29
- Sixfold Ring UI in Heroes: full counter matrix, per-hero matchup multipliers, realm-class labels; ring completeness test (every class beats exactly one, loses to exactly one; Defender/Cosmic Entity neutral).
- Tests 143/143.

## v23 — Infinite Multiverse M4: Academy, quests, Council, duels, tournament — 2026-12-29
- Training Academy: 5 activities (combat/tactics/ability/team/mentorship) with real costs, per-hero cooldowns, mastery + hero XP, team bond XP and mentor pairing.
- Personal quests: 3 chapters per hero (level + mastery gates, real team battles, Might/Insight reward choice); completing a quest opens the awakening gate without Mastery rank 3.
- Hero Council: 6 seats (Strategist/Science/Intel/Guardian/Diplomat/Exploration) appointed by personality-fit score; bonuses scale with fit and are wired into battle loot, fleet power, research duration, defense power, trade prices, credit production and artifact find chance. Two decisions per seat (60s cooldown) with real resource/readiness effects.
- Mirror duels (1v1 vs a scaling copy of the hero) and a 3-round Champion Tournament bracket (local simulation, real combat engine).
- Hall of Fame (legacy-score ranking) and Relationship Network panels.
- Tests 142/142.

## v22 — Infinite Multiverse M3: bonds, combos, nemeses, legacy — 2026-12-29
- Evolved bonds: relationship XP from fighting together; deterministic kinds (Friendship/Rivalry/Mentorship/Trust/Conflict) from personality + XP; tiers to Legendary Partnership; team combat modifiers (trust/friendship +, rivalry glass-cannon, conflict −4% ATK, mentorship shields the mentee).
- Combo attacks: bonded pairs (150+ bond XP) unleash a named cinematic strike once per battle in the real combat log.
- Per-hero nemeses: deterministic identity per hero, intensity drift, adaptation after 3 battles (+10% power), defeat rewards at 3 wins; legacy counters (battles/wins/boss kills/fusion parenting) with a Hall-of-Fame score.
- Tests 138/138.

## v21 — Infinite Multiverse M2: mastery, talents, awakening, equipment — 2026-12-29
- Mastery: separate XP from real battles/training; 10 ranks with titles; +1.5% stats per rank.
- Talent trees: 2 paths × 3 tiers per class (incl. Defender/Cosmic Entity), path-locked, class-gated, respec for credits; all effects feed heroStats.
- Awakenings: 7 DNA paths (Cosmic/Celestial/Shadow/Time/Chaos/Eternal/Dimensional) gated by level 25 + Mastery rank 3 (or completed quest) + materials; permanent ATK/HP bonuses.
- Legendary equipment: 22 items across 6 slots, forge tiers with printed odds, equip/swap, upgrades to Lv5, class-fit (100% vs 50%), Bulwark/Eclipse/Storm set bonuses, 22% battle drop chance. All modifiers flow through heroStatMods — fresh heroes stay exactly neutral.
- Tests 134/134.

## v20 — Infinite Multiverse M1: DNA, personality, variants, counters — 2026-12-29
- Multiverse DNA (10 dimensions) assigned to every hero; drives fusion resonance, awakening paths, equipment fit and counters.
- Personality engine: 8 deterministic dimensions per hero (courage…curiosity), class-biased; shapes loyalty drift and shown as bars in hero profiles.
- Dimensional Echoes: 8 original timeline variants with distinct stats/skills/purposes; rescue requires the base hero, prints success chance, always spends cost, inherits base level/stars.
- Class counters: six-class ring (+15% vs next, −10% vs previous) applied in both damage lines of simulateBattle; realm/boss/saga enemies carry classes.
- Roster note (unchanged): heroes are the original Legends cast — mission examples referencing third-party character names were realized as original archetype variants/echoes only.
- Tests 128/128; old saves backfill new fields (bondXp/council/heroQuests/equipment/heroNemesis/councilCd/tourney*).


## v19 — Hero sprint: profiles, bond-bond ranks, favorites, FUSION — 2026-12-29
- Complete profiles for all 38 original Legends heroes (+6 fusion forms): faction, element, role, universe, ultimate + passive (base 18 completed via metadata enrichment).
- Level cap raised 60 → 100; hero ranks (Bronze→Mythic) from level/stars/skill; exact next-level stat preview in the detail panel.
- FUSION Laboratory: 6 original fusion recipes (e.g. Kael+Sister → Verdant Aegis; Aegis Prime+Stormlord → Tempest Aegis; Nyx+Lyra → Eclipse Oracle) — gated by ownership/min-level/cost, previewed in full, each achievable once; parents are RETAINED and the fused hero progresses normally. Journal + Chronicle record fusions.
- Collection UI: search (name/faction/element/role), rarity filter, sort (power/level/name/rarity), favorites-only view + per-hero favorites, two-hero comparison table, team synergy/bonds panel with exact ATK/HP percentages.
- Note: the roster remains the original 'Legends of the Multiverse' (Marvel characters/art require authorization and were not used); portraits are procedural by class/color/rarity, so fusion forms look distinct.
- Tests 122/122.

## v18 — Galactic politics & people (roadmap V17+) — 2026-12-29
- Galactic Council elections every 30 days (deterministic scores from power/relations/pacts; player chair = +50% trade income, recorded in `councilChair`).
- Civilization revolutions for impoverished powers (stance rotation, economy reset, relation shocks, Chronicle).
- Galactic disasters (seeded strikes on colonies; defense grids mitigate; journaled).
- Secret civilization: the Veilchoir Concord revealed at 8 colonies or saga completion — fully diplomatic afterwards.
- Hero loyalty 0–100 (default 50 neutral): team service and battle outcomes raise it, benching decays to neutral; ±5% combat stats at extremes, shown on hero cards.
- Interdimensional freight: cross-realm trade routes pay +50%.
- Tests 114/114.

## v17 — Planetary Development (roadmap V16) — 2026-12-29
- Every colony now develops: 5 tiers (Outpost→Capital World) with housing/jobs, population growth, happiness equilibrium (surplus/employment/hazard), production specialization (resource ×2.2 / fortress), defense grids feeding real defense power, one-time planetary surveys (+25%), trade routes to pact civs (suspend on embargo), and seeded local events/crises journaled per world.
- Tests 106/106.

## v16 — Ancient Entity Saga (roadmap V15) — 2026-12-29
- "Veshkaar, the Drowned Harmonic": 5-chapter endgame saga (objectives → guardian bosses via real simulateBattle → branching decisions with permanent consequences: civ relations, Nemesis power, colony sacrifice, resources). Endings (Requiem/Throne/Drift) by harmony tally; grants the Cosmic artifact *Choir of the Drowned Harmonic*; persists across ascensions; wired into Chronicle/Journal. Finale is a Phase II vengeful boss.
- Tests 100/100.

## v15 — Backend hardening (roadmap V14 code-complete, NOT deployed) — 2026-12-29
- Worker: rate limiting (per-IP + per-user, 429/Retry-After), 512 KB save cap, idempotent `/claim` rewards (DB-unique keys), account linking (`/link/code` hashed single-use codes + `/link/redeem`, `/profile`), audit log, alias leaderboard. Shared pure validators in `server/validate.ts`.
- Schema: `reward_claims`, `link_codes`, `audit_log`, `players.linked_id`; migrations `server/migrations/0001+0002`; wrangler example updated (DO evaluated, deliberately not enabled — documented).
- Client: optional cloud sync (`src/game/cloud.ts`) active only with `VITE_API_BASE_URL` + Telegram initData; standalone stays local.
- Tests: 14 new server tests (real HMAC sign/verify/tamper/expiry, fake-D1 route tests incl. claim idempotency + link flow + rate limit). Total 95/95. **Deployment requires owner credentials — nothing claimed live.**

## v14 — Advanced Fleet Command (roadmap V13 FULL core) — 2026-12-29
- Six recruitable admirals with specs (assault/guardian/logistics/exploration/interception/veteran), XP→level progression (max 10), exclusive assignments to main fleet or detachments; bonuses feed fleetPower/defensePower/upkeep/deep-scan costs.
- Fleet logistics: readiness 0–100 (drains on operations, regens 2%/h, logistics-doubled), fleet power scales ×0.55–1.0 with readiness, upkeep −credits/s by ship count (discounted by logistics), paid maintenance action.
- Detachments (max 3): detach/return ships from reserve (conserved), per-group formation & commander, seeded missions — Escort convoy (trade-pact economy), Interception (scout/interdiction bonuses), Deep expedition (energy fuel) — with cooldowns, allied aux power from defensive pacts, battle history ledger.
- Combined-arms synergies and conditional formations (Pincer needs ≥2 classes; Scout Screen scales with scouts). Tests 81/81.

## v13 — Living Galaxy (roadmap V12 FULL, V13 fleet core, V16-lite) — 2026-12-29
- Persistent galactic civilizations with daily deterministic simulation (crises, disputes, expansion), diplomacy actions (trade/defensive pacts, embargo, war, gifts), territorial ownership + invasion conquest, Galactic News Network.
- Fleet upgrades Lv0–5, formations (balanced/assault/guardian), seeded fleet battles, defense drills; Boss Rush ⟪Phase II⟫ bosses.
- Deep Scan procedural planets (seeded, colonizable, production-linked).
- **V15-lite Galactic Conquest**: dominion tiers (Foothold→Galactic Unifier) claimed from real colony counts.
- **V13 battle presentation**: animated BattleCanvas driven by real battle snapshots (projectiles, explosions, shield flashes), safe-geometry only, reduced-motion aware.
- Tests 74/74.

## v11 — Exploration, Ascension & beyond (2026-12-29)
- Exploration fog + discovery outcomes + Journal; Artifact Forge; Realm Standing; dynamic market; Prestige/Ascension + Legacy; Dyson Anchor megastructure; NPC galactic powers (lite); Boss Rush. Worker /save hardened with sanity clamps. 61/61 tests.

## v10 — Living Civilization (2026-12-29)
- Emergent Districts (+15% clusters, canvas rings), Civic Pulse (morale→production), Hero Bonds/Rivalries (10 curated), Living Nemesis with recorded outcomes + adaptive power + World Chronicle. 51/51 tests.

## v9 — V8 phase (2026-12-29)
- Battle Replay Theater (pause/speed/scrub/click-to-jump over real snapshots), ODIN Strategic Advisor (8 explainable rules), save backup rotation + recovery. 45/45 tests.

## v8 — Master Blueprint (2026-12-29)
- BLUEPRINT.md: verified audit, §01–§41 classification with P0–P6, 10 flagship idea cards, roadmap v8→v13. Docs-only.

## v7 — Level ∞ (2026-12-29)
- In-canvas generated sky, beach fringe, AO contact shadows, cloud shadows, sky birds, Hall of Legends banner, battle embers, galaxy pan.

## v6 — AAA Visual Revolution (2026-12-29)
- galaxy-wide / battle-arena / portal-summon key art wired in; building visual tiers (lanterns→conduit→drone→runes→crown); water currents; portrait grounding; planet orbit rings.

## v5 — God Mode (2026-12-29)
- **Critical fix:** Canvas `arc()` negative-radius crash (signed-% phase) repaired at source via `phase01()`; all 113 geometry calls routed through `canvasSafe` wrappers. Unified premium CSS design system.

## v4 — Legends of the Multiverse (2026-12-29)
- 20 original legend heroes (5 universes) with personalities/passives/ultimates/quips wired into the real combat engine; legend summon; Council of Echoes story (6 chapters). Original-IP roster per brief clause.

## v3 — Ultimate Transformation (2026-12-29)
- **Critical fix:** blank Empire city — `rgb()` color fed to hex parser threw before first frame; `parseColor()` + exception-safe loop + error boundary + `ensureStarterCity` recovery. Achievements, battle snapshots, galaxy orbs, volume controls.

## v2 — Graphics Overhaul (2026-12-29)
- Premium 2.5D renderer rebuild, SVG hero portraits, 6 realm key-art pieces, day/night + weather + light pools, graphics-quality menu, summon ceremony.

## v1.0 — Zero to Legendary (2026-12-29)
- Full game from zero: isometric empire (18 buildings), 18 heroes/7 rarities, 6 realms/18 planets, 8 ship classes, tech tree, artifacts, missions/dailies/events, simulated arena (labeled), Telegram bot + optional Worker, localStorage saves with offline gains.
