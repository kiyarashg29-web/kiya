# MULTIVERSE WAR — System Status Matrix

Classification key: **1** Fully implemented · **2** Partially implemented · **3** UI only · **4** Backend only · **5** Mock/placeholder · **6** Broken · **7** Missing.
"Scope" = where the system actually runs today: **Local** = single-device single-player; **Server** = needs the undeployed Worker.

| # | System | Class | Scope | Evidence (path) | Notes |
|---|---|---|---|---|---|
| 1 | Empire & city management | 1 | Local | `App.tsx` grid placement (~L196), `engine.ts` terrain/districts/`civicPulse` | Terrain rules, districts, morale/employment sim |
| 2 | Buildings & upgrades | 1 | Local | `data.ts` BUILDINGS×18; `App.tsx` upgrade/expedite/demolish | Construction timers, scaling costs |
| 3 | Resources & economy | 1 | Local | `engine.ts` `productionPerSecond`, capacity, `tradeSell`, market multiplier | 7 resources; fleet upkeep & readiness drain |
| 4 | Hero collection | 1 | Local | `views.tsx` HeroesView: search, rarity filter, sort, favorites, compare | **No universe filter**; progress denominator = 38 (excl. fusions/echoes) |
| 5 | Hero profiles | 1 | Local | `views.tsx` inspector + kit panel; `engine.ts` `heroStats` | Stats, kit, talents, mastery, equipment, bonds, DNA |
| 6 | Character database | 1 | Local | `data.ts` HEROES/LEGEND_HEROES/FUSIONS/VARIANTS | 52 defs, runtime-verified (see roster audit) |
| 7 | Character recruitment | 1 | Local | `engine.ts` `rollHero` (core pool), `rollLegend`, `fuseHeroes`, `rescueVariant` | Costs enforced; dupes → XP |
| 8 | Character images | 2 | Local | `components/HeroPortrait.tsx` | Procedural SVG for 52/52; bespoke accessory art for 20 Legends only; no raster portraits |
| 9 | Hero abilities | 1 | Local | `types.ts` kit unions; `engine.ts` `simulateBattle` kit layer | S1×20 kinds, S2 rotation, S3 energy, secondary, signature, defensive, mechanics×17 |
| 10 | Ultimate abilities | 1 | Local | `engine.ts` kit ultimates; `data.ts` KITS×52 | Energy 100 + mastery gates; 51 distinct names (1 duplicate — bug H2) |
| 11 | Transformations | 1 | Local | Kit forms (start/lowhp) in `simulateBattle`; `awakenHero` ×7 paths | Stat mods + transform log lines |
| 12 | Combat engine | 1 | Local | `engine.ts` `simulateBattle` (seeded `mulberry32`) | Determines all battle outcomes; class ring, statuses, shields, DoT, revive |
| 13 | Battle animations | 2 | Local | `components/BattleCanvas.tsx`, `BattleModal` in `App.tsx` | Canvas playback from HP snapshots/log; no character sprite animation |
| 14 | Equipment | 1 | Local | `data.ts` EQUIPMENT×22 + sets; `engine.ts` forge/upgrade | Plus 13 artifacts as separate system |
| 15 | Mastery | 1 | Local | `engine.ts` `masteryRankOf` (10 ranks), `awardMasteryXp` | XP from battles/training |
| 16 | Talents | 1 | Local | `data.ts` TALENTS×48; `chooseTalent`/`respecTalents` | 2 paths × 3 tiers per class |
| 17 | Fusion | 1 | Local | `data.ts` FUSIONS×6; `engine.ts` `fuseHeroes` | Parents retained; full preview/gates |
| 18 | Echoes (variants) | 1 | Local | `data.ts` VARIANTS×8; `engine.ts` `rescueVariant` | Chance-based, odds shown; **echo universe metadata corrupted (bug H1)** |
| 19 | Alliances | 3 | Local (UI) | `views.tsx` AllianceView; `s.alliance` local state | Simulated envoys, honestly labeled; DB tables exist, **no API endpoints** |
| 20 | Diplomacy | 1 | Local | `engine.ts` `signTradePact/signPact/giftCiv/embargoCiv/declareWarOn` | Deterministic daily NPC sim; **not** between real accounts |
| 21 | NPC civilizations | 1 | Local | `engine.ts` `advanceGalacticDay`, `galCivs`, secret civ | Elections, disasters, economy/tech growth |
| 22 | Galaxy exploration | 1 | Local | `engine.ts` `exploreOutcome`, `deepScanPlanet` (procedural) | 18 planets + generated worlds |
| 23 | Planets | 1 | Local | `data.ts` PLANETS×18; `surveyPlanet`, `upgradePlanet`, defenses | Dev tiers, specializations |
| 24 | Colonies | 1 | Local | `colonyProduction/colonyTickHourly/colonyDailyEvent` | Happiness, trade routes, defense |
| 25 | Fleets | 1 | Local | `engine.ts` ship/fleet groups/commanders/missions | Missions resolve immediately w/ power checks; formations matter |
| 26 | Boss battles | 1 | Local | `bossRush*`, `sagaBoss*`, realm bosses, nemesis | Multiple boss ladders |
| 27 | PvE | 1 | Local | 6 realms × campaign (12) + legend campaign (6) + dailies/events | Deterministic enemy teams |
| 28 | PvP | 3 | Local (sim) | `SIMULATED_RIVALS`, `duelTeamFor`, `tournamentTeamFor` | **Simulated/generated opponents only; no server-authoritative PvP** |
| 29 | Quests | 1 | Local | CAMPAIGN, LEGEND_CAMPAIGN, academy quests (3 chapters) | Might/Insight choices |
| 30 | Events | 1 | Local | `DYNAMIC_EVENTS`, galactic-day disasters/elections | Local deterministic |
| 31 | Achievements | 1 | Local | `data.ts` ACHIEVEMENTS×12 | Claim flow wired |
| 32 | Reports | 1 | Local | Battle log/replay, `battleHistory` (cap 30), chronicle, journal | No server reports |
| 33 | Notifications | 1 | Local | Toasts in `App.tsx`; tick events | No push/email |
| 34 | Settings | 1 | Local | `App.tsx` SettingsView | Sound/music/animation toggles, volumes, graphics quality, rename, export/import/reset/manual save |
| 35 | Save / load | 1 local · 4 server-ready | Local (+server code) | `engine.ts` `serialize/deserialize/recoverSaveState`; `cloud.ts`; Worker `POST /save` | localStorage+backup; cloud push implemented, **backend undeployed**, no cloud pull |
| 36 | Telegram Mini App | 2 | — (undeployed) | `index.html` SDK, `telegram.ts`, `bot/telegram-bot.mjs`, Worker auth | Code-complete; never deployed or device-tested |
| 37 | Cloud multiplayer backend | 4 | Server (code only) | `server/worker.ts`, `validate.ts`, D1 schema/migrations | 8 routes unit-tested; **not deployed** (no wrangler.toml, no D1) |
| 38 | Shared leaderboard | 4 | Server (code only) | Worker `GET /leaderboard`; client RankingView is local sim | Client never calls the endpoint |
| 39 | Reward claims (anti-double-claim) | 4 | Server (code only) | Worker `POST /claim` + `reward_claims` PK | Client never calls it |
| 40 | Account linking | 4 | Server (code only) | Worker `/link/code`, `/link/redeem` | Client never calls it |
| 41 | Audio | 2 | Local | `game/audio.ts` WebAudio synth | SFX synthesized; no music tracks |
| 42 | Localization / i18n | 7 | — | — | English only |
| 43 | Push notifications | 7 | — | — | — |

**Reading note:** "Fully implemented" above means *fully implemented as a local single-player system*. Every multiplayer-shaped feature (19, 28, 38–40) is simulated locally and labeled as such in the UI — the honest classification is UI-only/simulated until P0–P2 of the blueprint ship.
