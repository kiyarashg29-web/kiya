# MULTIVERSE WAR — Developer Handover

Everything a new developer (human or AI) needs to continue this project.

## 1. Project structure

```
index.html                  Vite entry; loads Telegram SDK script + /src/main.tsx
vite.config.ts              React plugin, base './', dev/preview on 0.0.0.0, allowedHosts true
tsconfig.json               strict TS for src/ (server/ is checked separately, see §6)
public/favicon.svg          original logo mark
src/
  main.tsx                  React root
  App.tsx                   App shell: topbar/nav, 1s game loop, ALL player actions,
                            Empire screen + build bar, Settings, Battle modal, toasts/confirms
  styles.css                entire UI theme (dark cosmic glass, responsive, bottom nav ≤820px)
  components/
    MapCanvas.tsx           isometric Canvas renderer + camera/placement input
    views.tsx               Heroes, Galaxy, Fleet, Research, Missions, Inventory,
                            Alliance, Ranking screens (+ shared UI bits: CostLine, fmtTime)
  game/
    types.ts                ResourceId/Resources, GameState, all defs, GRID=16, SAVE_KEY
    data.ts               ALL game content (balance lives here — tune here first)
    engine.ts             pure rules: newGame, tick, economy, heroes, combat, trades, saves
    engine.test.ts        Vitest suite (19 tests — keep green)
    audio.ts              WebAudio synth (sfx.* + setAmbientMusic/setSfxEnabled)
    telegram.ts           Mini App detection/init/haptics (client trusts nothing)
server/
  worker.ts               OPTIONAL Cloudflare Worker: initData validation, /save, /leaderboard
  wrangler.toml.example   copy to wrangler.toml to deploy
bot/telegram-bot.mjs      OPTIONAL zero-dep Telegram bot (/start PLAY GAME button)
db/schema.sql             D1 schema for shared saves/alliances
netlify.toml              deploy config (build + SPA fallback)
.env.example              every env var, with warnings — no real secrets anywhere
```

## 2. Important files & where things live

| Concern | File / symbol |
|---|---|
| Balance & content (buildings, heroes, realms…) | `src/game/data.ts` |
| Production math, tick, combat, saves | `src/game/engine.ts` (`tick`, `productionPerSecond`, `simulateBattle`, `computeCapacity`) |
| State shape | `src/game/types.ts` (`GameState`, `SAVE_KEY = 'multiverse-war-save-v1'`) |
| Player actions (spend/grant/toast wiring) | `src/App.tsx` (`mutate(...)` pattern + `actions: GameActions`) |
| Screen components & shared action types | `src/components/views.tsx` (`GameActions` interface) |
| Map rendering/animation | `src/components/MapCanvas.tsx` (reads latest state via ref each frame) |
| Sound | `src/game/audio.ts`; respects `state.settings.sound/music` |
| Telegram client | `src/game/telegram.ts` (`initTelegram`, `isTelegramMiniApp`, `telegramHaptic`) |

**State pattern:** `App` clones `stateRef` (`structuredClone`), mutates the clone in
pure-engine style, then `commit()`s it. The 1-second interval calls `engine.tick()`
and pushes completion toasts. Autosave debounces `serialize(state)` to localStorage.
Never mutate React state directly; go through `mutate()`.

**Daily missions/events:** progress = `stats[k] − dailyClaimBaseline[k]`; baseline and
daily claim keys (`dailyKey:missionId`) reset in `tick()` at UTC midnight. The live
event rotates by `floor(Date.now()/86400000) % DYNAMIC_EVENTS.length` in both
`views.tsx` and `App.tsx` — keep those two formulas in sync if you change them.

**Realm unlocks:** predicates live in `data.ts` (`REALMS[].unlock(state)`), evaluated
every tick; `tick()` toasts new discoveries. Campaign progress is
`realmProgress[realmId]` 0–6 (5 nodes + boss).

## 3. Development commands

```bash
npm install
npm run dev            # dev server (0.0.0.0:5173)
npm run build          # tsc -b && vite build  → dist/
npm run preview        # serve dist/ (0.0.0.0:4173)
npm test               # Vitest engine tests
npm run typecheck
node --check bot/telegram-bot.mjs
npx tsc server/worker.ts --noEmit --target ES2022 --module ESNext \
  --moduleResolution bundler --lib ES2022,DOM,WebWorker --skipLibCheck
```

## 4. Configuration

Copy `.env.example` → `.env.local` if your tooling needs it. The game itself needs
**no** environment variables for single-player. `TELEGRAM_BOT_TOKEN` is used only by
`bot/` and the Worker secret store. `VITE_API_BASE_URL` is reserved for the future
shared-backend client wiring (currently unused by design — local mode is explicit).

## 5. Deployment

**Frontend (required for play + Telegram):**
1. `npm run build`
2. Publish `dist/` to Netlify (config included), Cloudflare Pages, Vercel, or any
   static HTTPS host. Keep `base: './'`.
3. Smoke-test the HTTPS URL on desktop + mobile + Telegram.

**Bot (optional):**
```bash
TELEGRAM_BOT_TOKEN=<from @BotFather> GAME_URL=https://<your-game>/ node bot/telegram-bot.mjs
```
Keep the process alive (your machine/VPS/serverless poller). `/start` → PLAY GAME button.

**Backend (optional, for real shared multiplayer):**
```bash
cd server && cp wrangler.toml.example wrangler.toml
wrangler secret put TELEGRAM_BOT_TOKEN
wrangler d1 create multiverse-war        # paste database_id into wrangler.toml, uncomment binding
wrangler d1 execute multiverse-war --file=../db/schema.sql
wrangler deploy
```
Then verify: `GET /health` shows `mode: shared-d1`, and `POST /telegram/validate`
accepts a real Mini App `initData`.

## 6. Next recommended tasks (in order)

1. **Real-device QA**: play a full session on desktop Chrome + Android/iOS Telegram;
   check canvas touch pan/zoom, bottom-nav overlap, modal scrolling, and that the
   1s autosave never loses a just-placed building on refresh. (This sandbox had no
   browser — this is the #1 unverified area; everything else is unit/build verified.)
2. **Client ↔ Worker wiring**: when `VITE_API_BASE_URL` is set, send
   `Authorization: tma <initData>`; call `/telegram/validate` on launch; load the
   D1 save if present (fall back to local + migrate once); POST saves (throttled);
   replace simulated ranking rows with `/leaderboard` rows — keep the SIMULATED
   labels until then, and never show local data as global.
3. **Server-authoritative validation** before ranked rewards matter: recompute
   production/combat server-side from the submitted action log; treat client power
   as a claim to verify, not truth (schema already stores `power` for this).
4. **Alliance wars / shared events** on top of `alliances` + `alliance_members`.
5. **Art upgrade path**: replace procedural Canvas building drawings with sprite
   sheets behind the same `drawBuilding` switch in `MapCanvas.tsx`; hero portraits
   behind the `.hero-portrait` block in `views.tsx`. Add realms/planets/heroes as
   pure `data.ts` entries (tests assert counts ≥ current minimums — update them).
6. **Balance pass**: summon costs vs. early income, boss difficulty curve
   (`enemyTeamForRealm` scaling), artifact drop rates (`maybeFindArtifact` calls in `App.tsx`).

## 7. Guardrails (do not regress)

- No secrets in repo or frontend bundle — tokens live in env/secrets only.
- Never trust a client-supplied user id; Telegram identity comes only from
  verified `initData` (see `server/worker.ts: validateInitData`).
- Keep simulated/local features labeled as such in UI copy.
- Keep `npm test` and `npm run build` green; add engine tests for new systems
  (the engine is intentionally pure and testable without a browser).
- Bump `GameState.version` + migration in `deserialize()` when changing the save shape.


---

## v4 handover notes — Legends of the Multiverse

- **Licensed swap-in point:** if/when official character licensing is secured,
  replace the `LEGEND_HEROES` entries in `src/game/data.ts` (same fields:
  id/name/title/rarity/heroClass/color/emoji/universe/personality/synergyTag/
  backstory/skillName/skillText/ultimateName/ultimateText/passiveName/
  passiveText/passiveKind/quip/base) and add matching `LegendHeadgear` cases
  in `src/components/HeroPortrait.tsx`. Engine, summon, roster UI, story
  campaign wiring, and saves need no changes.
- Passive kinds are engine switches in `simulateBattle` (engine.ts):
  `plating, stormcharge, rage, vengeful, command, guardian, reflex, precise,
  drain, siphon, arcane, regen, aura-regen`. Unknown kinds are ignored safely.
- `LEGEND_CAMPAIGN` chapters resolve through the same `claimMission` path as
  the classic campaign; keep rewards in Cost[] format.
- Balance knobs: `LEGEND_SUMMON_COST` (engine.ts), rarity weights in
  `rollLegend`, passive magnitudes inline in `simulateBattle`.
