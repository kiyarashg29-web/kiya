# MULTIVERSE WAR — Backend Architecture & Deployment

## Status (honest): CODE COMPLETE, NOT DEPLOYED
The game is fully playable standalone (localStorage). The server code in this repo is **type-checked and unit-tested** (real HMAC verification, fake-D1 route tests — `server/worker.test.ts`, `server/validate.test.ts`), but it has **never run against a live Cloudflare account**, and there are no credentials in the repo or ZIP. Nothing multiplayer is claimed until the owner deploys (checklist below) and verifies with two independent accounts.

## Routes (`server/worker.ts`, optional)
| Route | Auth | Purpose |
|---|---|---|
| `GET /health` | none | liveness + mode (`local-only` vs `shared-d1`) + route list |
| `POST /telegram/validate` | — | verifies Telegram Mini App `initData` (HMAC, server-side) |
| `POST /save` | initData | stores a sanitized save in D1 (512 KB cap, resource/level/buildings/power clamps) |
| `POST /claim` | initData | **idempotent** reward claims — one grant per (player, key) ever; retries return `duplicate: true` |
| `POST /link/code` | initData | mint an 8-char account-link code (only its SHA-256 hash is stored; shown once; 10-min expiry) |
| `POST /link/redeem` | initData (different account) | links two **verified** accounts both ways; single-use |
| `GET /profile` | initData | own profile summary + linked account id |
| `GET /leaderboard` | none | ranked rows from D1 (alias names, positive power only) |

Without a D1 binding every data route returns an honest `503` describing local mode; the standalone game is unaffected.

## Security model
- Bot token lives **only** in Worker secrets (`wrangler secret put TELEGRAM_BOT_TOKEN`) — never in frontend code, `.env` committed files, or ZIPs (`.env.example` holds placeholders only).
- `initData` validation: HMAC_SHA256 with the `WebAppData` key derivation, sorted data-check string, constant-time compare, 24 h `auth_date` freshness. The user id is taken **only** from the verified payload.
- `/save` validation (shared rules in `server/validate.ts`, unit-tested): resources 0..1e12, commanderLevel 1..1000, buildings array ≤ 512, power 0..1e9, payload ≤ 512 KB.
- `/claim` validation: kind whitelist with per-kind caps (`daily_reward` 10k … `compensation` 1M), key format, DB uniqueness is the anti-double-claim guarantee.
- Rate limiting: fixed-window buckets per IP (all routes) and per user (`/save` 30/min, `/claim` 120/min, `/link/*` 20/min, `/telegram/validate` 30/min/IP) → `429` + `Retry-After`. State is **isolate-local** (best-effort across Worker isolates).
- Audit log: claims and link operations are appended to `audit_log` (best-effort; never blocks the request).

## Known limits (read before enabling competitive play)
1. **Leaderboard power is range-checked, not recomputed.** The server bounds `power` (0..1e9) but does not yet recompute empire power from `save_json` with the game's own formula. Before any ranked season: extract a shared server-side power validator (same `fleetPower`/`empirePower` inputs from the stored save) and store the recomputed value.
2. **Rate limits are isolate-local.** A Durable Object per user (or Cloudflare Rate Limiting bindings) is the upgrade path if abuse appears. DOs were evaluated for V14 and deliberately not enabled: the current surface is keyed CRUD over D1, and DOs would add a second deployment/consistency surface without a realtime feature to justify them yet.
3. **Account linking records the relationship; it does not merge saves.** Linked accounts keep separate saves; `/profile` exposes `linkedId`. Automatic save merge is intentionally not implemented — it needs an explicit, tested merge policy (which save wins, what happens to conflicting claims).
4. Alliances (`alliances`, `alliance_members` tables) exist in schema only — no routes yet. They are **not** presented as a live feature.
5. CORS is `*` (the API carries no cookies; auth is the `Authorization: tma …` credential). Tighten `Access-Control-Allow-Origin` to the deployed game origin at deploy time.

## Data schema & migrations
- Fresh DB: `db/schema.sql` (players + alliances + reward_claims + link_codes + audit_log).
- Existing DB: `server/migrations/` — `0001_init.sql` (baseline), `0002_v14_claims_links_audit.sql` (linked_id, claims, link codes, audit). Apply with `wrangler d1 migrations apply multiverse-war --remote`.
- Saves carry `version: 1`; the server accepts the payload as-is and the client migrates forward on load (`deserialize` backfill). Never downgrade or wipe server saves during deploys.

## Deployment checklist (owner-run, ~15 min)
1. Create Cloudflare account; `npm i -g wrangler` (or use npx) in a dev environment.
2. `cp server/wrangler.toml.example server/wrangler.toml` — do not commit the filled file if it contains your database id in a shared repo (it is fine in a private one).
3. `wrangler d1 create multiverse-war` → put the returned id in `wrangler.toml`.
4. Apply schema: fresh DB → `wrangler d1 execute multiverse-war --file=db/schema.sql --remote`; or migrations → `wrangler d1 migrations apply multiverse-war --remote`.
5. `wrangler secret put TELEGRAM_BOT_TOKEN` (from @BotFather; bot script is `bot/telegram-bot.mjs`, needs `GAME_URL`).
6. `cd server && wrangler deploy` → note the `*.workers.dev` URL; verify `GET /health` reports `shared-d1`.
7. Client: build with `VITE_API_BASE_URL=https://<worker>` (see `.env.example`). Cloud sync then activates **inside Telegram only** (throttled to 1 push/min from the normal autosave path in `src/game/cloud.ts`); standalone browsers stay local.
8. Verify with **two independent Telegram accounts**: validate → save → claim (twice: second must be `duplicate`) → link code redeem → leaderboard.
9. Start the bot: `TELEGRAM_BOT_TOKEN=… GAME_URL=https://<game>/ node bot/telegram-bot.mjs`, then test `/start` → PLAY GAME on a real device (Back Button, safe areas, theme) before claiming Telegram-live.

## Rollback & recovery
- Worker rollback: `wrangler rollback` (previous deployment) — instant, no data change.
- Schema rollback: migrations are additive by design (0002 only adds); to revert data, restore from a D1 export: `wrangler d1 export multiverse-war --output=backup.sql --remote` **before** applying migrations, and import with `wrangler d1 execute multiverse-war --file=backup.sql --remote` on a fresh database if disaster strikes.
- Client saves are independent: deleting the Worker/D1 never touches localStorage saves (rotation backup in `SAVE_BACKUP_KEY`).

## Telegram
- Bot: `/start` replies with a PLAY GAME button opening the Mini App (`bot/telegram-bot.mjs`, zero dependencies, token from env only).
- Mini App: SDK in `index.html`; `src/game/telegram.ts` degrades gracefully outside Telegram (standalone browser is a first-class target).
- **Not yet verified in a real Telegram client**: launch flow, Back Button, theme params, and safe-area need a device pass before claiming completeness.
