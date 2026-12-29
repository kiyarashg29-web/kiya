# 🌌 MULTIVERSE WAR — Zero to Legendary

An original, fully playable **isometric multiverse empire-building strategy game**
that runs in the browser and as a **Telegram Mini App**.

You are a Commander who has just lit the first Empire Core between realities.
Build cities, manage seven resources, recruit 18 original heroes, research
16 technologies, launch an 8-class fleet, explore 18 planets, colonize worlds,
hunt 12 artifacts, and conquer six realms — Verdance, Rimefall, Cindermaw,
Sunder, Pelagia and the Orrery — each with its own enemies and boss.

> **Honest scope note:** v1.0 is a complete single-player game with local
> persistence. Simulated arena rivals and the local alliance are *clearly
> labeled as simulated* in-game. Real shared multiplayer is architected
> (Cloudflare Worker + D1 code included) but requires your own deployment —
> see [Telegram & Backend](#-telegram--backend-optional) and `HANDOVER.md`.
> Local storage is never presented as a secure multiplayer database.

---

## 🎮 How to play

| Step | What to do |
|---|---|
| 1 | On the **Empire** map, click a building card below the island, then click a free glowing tile to build. |
| 2 | Keep ⚡Energy, ⬢Credits, ▲Titanium and ◆Crystals flowing (Reactors, Extractors, Crystal Collectors, Trade Centers). |
| 3 | **Summon heroes**, fill your 3-hero team, match synergy tags for +10%. |
| 4 | **Research** permanent bonuses; build the 🌀 Interdimensional Portal to unlock **Rimefall**. |
| 5 | Battle realm nodes → defeat each realm's **boss** → unlock the next dimension. |
| 6 | Build a **Spaceport + fleet**, explore planets (🧭) and **colonize** them for passive income. |
| 7 | Find **artifacts**, equip & upgrade them, finish campaign chapters, dailies and the live event. |

Controls: drag to pan · scroll or ＋/－ to zoom · click tiles/buildings · mobile-friendly bottom nav.

Progress **autosaves in your browser** every second and production keeps accruing
while you're away (capped at 8 hours). Export/import your save as JSON in **Settings**.

---

## ✨ Implemented game systems

- **Isometric world** — custom Canvas engine: 16×16 island, 9 terrain types
  (grass, forest, mountains, crystal fields, ruins, water, volcano, snow, alien),
  procedural per-building art, construction scaffolds & progress, walking
  citizens/workers/scientists/soldiers, drones, starship flybys, animated portal,
  weather bands, fireflies, and a 90-second day/night cycle.
- **18 buildings** — Empire Core, Energy Reactor, Resource Extractor, Crystal
  Collector, Titanium Refinery, Resource Vault, Habitat, Research Lab, Barracks,
  Defense Tower, Shield Generator, Spaceport, Portal, Trading Center, Hero Academy,
  Fleet Command, Embassy, Artifact Observatory. Real costs, build timers, upgrades
  (Lv.1–10), expedited construction, demolition with salvage refunds.
- **Economy** — 7 resources with storage caps, per-second production derived from
  live state (buildings × tech × artifacts × colonies × ships), offline earnings,
  and a Grand Exchange to sell surplus for credits at fixed published rates.
- **18 original heroes** — 7 rarities (Common → Cosmic), 8 classes, backstories,
  unique skills. Summon ×1/×10 (duplicates empower the original), train, evolve
  ★1–5, upgrade skills, equip artifacts, form a 3-hero team with synergy bonuses.
- **6 realms · 18 planets · colonies** — unlock chain (Portal → Verdance boss →
  Rimefall → … → Orrery), campaign nodes, bosses, planet exploration rewards and
  fleet-power-gated colonization with passive yields.
- **8 ship classes** — Scout → Dimensional Ship, shipyard queue, fleet power that
  gates colonization and multiplies exploration rewards.
- **Tactical combat** — real turn-based auto-battles: speed order, focus-fire,
  criticals, healer skills, ultimate skills every 3rd round, streamed battle log,
  survivors with HP, XP/rewards/artifact drops. Arena rivals are labeled SIMULATED.
- **16 technologies in 8 trees** — Energy, Military, Economy, Exploration,
  Dimensional, Fleet, Defense, Ancient — with prerequisites, scaling costs/timers.
- **12 artifacts** — rarity tiers, equip-to-hero, upgrade levels, global bonuses.
- **Living-city additions (v3)**: wooden bridges over water, glowing street lamps
  along roads, hover vehicles cruising the road network, robot citizens, and
  resource motes rising from producing buildings.
- **Achievements**: 12 lifetime honors in Missions, claimable for XP + credits.
- **Battle presentation (v3)**: live animated HP bars for both teams (driven by
  per-action engine snapshots), acting-unit highlighting, damage/crit styling.
- **Galaxy (v3)**: animated planet-system orb strip — pick a world and the view
  glides to its card.
- **Audio (v3)**: independent SFX and music volume sliders (Settings).
- **Story campaign (12 chapters), 4 rotating daily missions, a live daily event**
  (Dimensional Storm, Resource Surge, Portal Awakening, Cosmic Invasion, Lost
  Civilization), all measured from your real lifetime stats.
- **Alliance & ranking (local, honestly labeled)** — found your alliance, donate
  for points/levels; ranked board vs. clearly-labeled simulated commanders.
- **Sound** — synthesized WebAudio SFX (clicks, building, combat, victory, portal)
  plus an optional ambient drone. No audio files; respects browser autoplay rules.
- **Persistence** — versioned localStorage save, autosave + manual save, JSON
  export/import, safe reset. Save format is `GameState` JSON (see
  `src/game/types.ts`) — the same shape the D1 backend stores.

## 🛠️ Tech stack

- **React 19 + TypeScript + Vite 6** (frontend/UI)
- **Custom Canvas 2D isometric engine, rebuilt in the v2 graphics overhaul**
  (`src/components/MapCanvas.tsx`) — layered pre-rendered terrain textures,
  cliff-skirt island, level-evolving buildings, day/night lighting with additive
  light pools, weather/fog and adaptive quality scaling; tiny bundle
  (~122 KB gzipped JS) and identical rendering on desktop, mobile and Telegram
  WebViews. Full details: [`GRAPHICS.md`](GRAPHICS.md).
- **Vitest** unit tests for the engine (19 tests).
- **Optional backend**: Cloudflare Worker (`server/worker.ts`) + D1 schema
  (`db/schema.sql`) + zero-dependency Telegram bot (`bot/telegram-bot.mjs`).

## 🏙️ Empire screen — critical fix (v3)

**Bug:** the capital city did not appear on the Empire page. Root cause was in the
v2 renderer's sky gradient: `mixHex()` returns an `rgb(...)` string, but the final
sky stop fed that string back into a hex-only parser, producing
`rgb(NaN,NaN,NaN)`. `CanvasGradient.addColorStop()` **throws** on an invalid color,
and because the sky is drawn first, the exception aborted every frame before a
single tile or building was painted — a permanently blank city.

**Fix & hardening (v3):**
- Color parsing now accepts both `#hex` and `rgb()` (single `parseColor` path).
- The whole frame draw is wrapped in a safe loop: any future draw error is logged
  (`console.error('[MultiverseWar] Empire renderer error …')`), the RAF loop keeps
  running, and the player sees a recovery overlay instead of a blank screen.
  A React error boundary guards the Empire view too.
- **Empty-city recovery**: `ensureStarterCity()` heals damaged/empty saves to a
  proper starting empire (Core + Reactor + Vault + Habitat) on load — while never
  overwriting an existing city's buildings or positions.
- Loading state + city badge ("🏛️ \<player\> — Capital") on the map, plus clamped
  camera bounds (pan/zoom can no longer lose the island off-screen).

## 🎨 Graphics overhaul (v2)

The presentation was completely rebuilt around the unchanged gameplay engine
(see [`GRAPHICS.md`](GRAPHICS.md) for the full engineering notes):

- **Premium 2.5D world**: textured layered terrain, roads, animated water with
  shoreline foam and waterfalls, a cliff-sided floating-island diorama, layered
  trees/peaks/crystals/ruins, roads, fog, weather (rain/snow/ash) and particles.
- **All 18 buildings re-authored** with multi-layer architecture, windows,
  mechanical animation and level-evolving silhouettes (annexes, antennas, gold trim).
- **Lighting**: 120 s day/night cycle, sun/moon arcs, parallax ridges, dusk warmth,
  and a night-time additive light-pool pass (portals and shields visibly illuminate
  the island). **Graphics quality menu (Low/Medium/High/Ultra)** in Settings with
  automatic particle scaling when frame times slip.
- **Heroes**: original SVG-painted portraits per hero/class with rarity glow,
  a floating cinematic inspector, and a staggered summon-reveal ceremony.
- **Realm key art**: six original painted landscapes in `public/art/` used across
  the Galaxy screen and planet cards.
- **Cinematics**: smooth zoom-to-cursor camera, glide-to-selection focus, pinch
  zoom, portal-discovery flash, victory particle bursts, styled battle log.

## 🚀 Run locally

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts: `npm run build` (production build to `dist/`),
`npm run preview` (serve the production build), `npm test` (engine tests),
`npm run typecheck`.

## 📦 Production build & deployment

```bash
npm run build      # outputs dist/
npm run preview    # smoke-test the production build locally
```

Deploy `dist/` to any static HTTPS host (required for Telegram Mini Apps):

- **Netlify**: `netlify.toml` is included — connect the repo or run
  `netlify deploy --prod` after `npm run build`.
- **Cloudflare Pages / Vercel / any static host**: publish directory `dist`,
  framework preset "Vite", build command `npm run build`.
- `base: './'` in `vite.config.ts` keeps asset paths relative so the same
  build works under any sub-path.

## 📱 Telegram & backend (optional)

The game already works as a Telegram Mini App — launch it from a bot button and
the SDK integration (`src/game/telegram.ts`) initializes the WebApp, expands the
view, fires haptics, and greets the verified Mini App user. **It also runs fully
standalone** in any browser.

To wire up your own bot (5 minutes):

1. Message **@BotFather**, create a bot, copy its token.
2. Deploy the game (above) to HTTPS.
3. Run the bot (keep it running somewhere — your machine, a tiny VPS, or a
   serverless cron):
   ```bash
   TELEGRAM_BOT_TOKEN=<token> GAME_URL=https://your-game-url/ node bot/telegram-bot.mjs
   ```
   `/start` replies with a **🎮 PLAY GAME** button opening your Mini App.
4. (Optional, for shared multiplayer) Deploy `server/worker.ts`:
   ```bash
   cd server && cp wrangler.toml.example wrangler.toml
   wrangler secret put TELEGRAM_BOT_TOKEN
   wrangler d1 create multiverse-war   # then uncomment the D1 binding
   wrangler d1 execute multiverse-war --file=../db/schema.sql
   wrangler deploy
   ```
   The Worker validates `initData` with HMAC-SHA256 (per Telegram's docs)
   before trusting any user id, and honestly reports "local-only" until D1 is
   bound. **Never put the bot token in frontend code or in this repo.**

## 🔐 Environment variables

See [`.env.example`](.env.example). The standalone game needs **none** of them.
`TELEGRAM_BOT_TOKEN` is server-only. `VITE_PUBLIC_GAME_URL` is used by the bot
script. `VITE_API_BASE_URL` is reserved for pointing a future client build at
the Worker.

## 🧪 Testing

```bash
npm test           # 19 engine tests: economy, combat determinism, heroes,
                   # research completion, save round-trip, content integrity
npm run build      # typecheck + production build
node --check bot/telegram-bot.mjs
npx tsc server/worker.ts --noEmit --lib ES2022,DOM,WebWorker --skipLibCheck
```

## 📁 Project structure

```
src/
  game/        types.ts · data.ts (all content) · engine.ts (pure rules)
               audio.ts (WebAudio synth) · telegram.ts (Mini App SDK)
  components/  MapCanvas.tsx (isometric renderer) · views.tsx (tabs/screens) · HeroPortrait.tsx (SVG hero art)
  App.tsx      shell, game loop, actions, empire screen, battle modal
  styles.css   premium sci-fi UI
server/worker.ts        optional Cloudflare Worker (Telegram auth + D1 saves)
bot/telegram-bot.mjs    zero-dependency Telegram bot (/start PLAY GAME)
db/schema.sql           D1 schema for shared multiplayer
public/art/ (6 realm key-art JPGs) · GRAPHICS.md · PROJECT_STATUS.md · HANDOVER.md · README.md
```

## ⚠️ Known limitations (v1.0)

- Single-player local saves; arena/alliance counterparts are **simulated and
  labeled** — shared play needs the Worker + D1 deployment above, plus the
  follow-up client wiring listed in `HANDOVER.md`.
- Artwork is original procedural Canvas/CSS/emoji art — no bespoke sprite sheets.
- Timers (construction/research/ships) are tuned for satisfying in-session
  play (seconds→minutes) rather than multi-hour mobile-game waits.
- The bot and Worker were syntax/type checked but not run against live
  Telegram/Cloudflare accounts (no credentials in this environment).

---

## 🌌 v4 — Legends of the Multiverse (original prototype roster)

> **IP note (per the v4 brief itself):** official Marvel characters/artwork are
> used only "where legally authorized." This build ships **original,
> archetype-inspired legends** — no official Marvel names, logos, artwork, or
> dialogue — filling the same clear roles (armored inventor, storm lord,
> verdant titan, sentinel captain, sovereign panther, web-slingers, cosmic
> court, mutants, starwardens) under original identities. With a license, the
> official roster swaps into `LEGEND_HEROES` in `src/game/data.ts` only — the
> engine, UI, and save format already support it.

- **20 Legends across 5 universes** (Earthdefenders, Web-Verse, Cosmic Court,
  Mutantkind, Starwardens) in a new **Heroes → 🌌 Legends of the Multiverse**
  tab: locked silhouettes with UNDISCOVERED badges, personality, backstory,
  skill, ultimate, passive, and an original quip per legend (quips also fire
  in the battle log).
- **Passives drive the real combat engine** (`simulateBattle`): plating (−25%
  damage taken), stormcharge/arcane (skill every 2nd round), rage (+50% ATK
  below 50% HP), vengeful stacking, commander aura (+15% ATK to allies),
  guardian taunt (60%), reflex dodge (30%), precise crits, drain/siphon
  lifesteal, personal regen, and team aura-regen. All outcomes are calculated
  from the same seeded deterministic engine — no fake battles.
- **Legend summon** (400⬢ / 80◆ / 20●): rarity-weighted roll; duplicates
  convert to +120 XP. Legends level, equip artifacts, and join teams/teams of
  synergy exactly like classic heroes (`ALL_HEROES` = 38 total).
- **Story: Council of Echoes** — a 6-chapter sequential narrative campaign
  (Missions → Legends Story) with original dialogue and resource rewards.
- **Living-city bursts**: construction/upgrade completion now fires a color
  ring + spark burst (bigger for level 4+) in the real Empire renderer.
- Distinct original SVG headgear/identities for all 20 legends
  (`LegendHeadgear` in `HeroPortrait.tsx`).
- Saves remain compatible: legend fields are optional backfilled fields;
  existing v1–v3 progress is untouched. A pre-change backup is kept in
  `backups/multiverse-war-pre-legends-v3.zip` (local only, git-ignored).
