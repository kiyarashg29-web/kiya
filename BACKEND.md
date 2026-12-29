# MULTIVERSE WAR — Backend Architecture & Deployment

## Status (honest): NOT DEPLOYED
The game is fully playable standalone (localStorage). The server code in this repo is **syntax/type-verified only** — it has never run against a live Cloudflare account, and there are no credentials in the repo or ZIP. Nothing multiplayer is claimed until V14 (ROADMAP.md).

## What exists (`server/worker.ts`, optional)
- `GET /health` — liveness + mode (`local-only` vs `d1`).
- `POST /telegram/validate` — verifies Telegram Mini App `initData` via HMAC-SHA256 with the bot token (server-side only; client identity is never trusted from the client).
- `POST /save` — stores a player save in D1 (requires D1 binding; returns honest `503 local-only` without it).
- `GET /leaderboard` — reads ranked rows from D1 (same honesty rule).

## Security model
- Bot token lives **only** in Worker secrets (`wrangler secret put TELEGRAM_BOT_TOKEN`) — never in frontend code, `.env` committed files, or ZIPs (`.env.example` holds placeholders only).
- `initData` validation: HMAC over the sorted query string, `auth_date` freshness window, constant-time compare.
- Planned for V14 before any competitive use: server-side stat sanity clamps (reject impossible resources/levels), rate limiting per user/IP, save version negotiation, account recovery flow. **Do not enable leaderboards before clamps ship.**

## Deployment checklist (owner-run, ~15 min)
1. Create Cloudflare account; `npm i -g wrangler` (or use npx) in a dev environment.
2. `cp server/wrangler.toml.example server/wrangler.toml` — fill database_id after step 3.
3. `wrangler d1 create multiverse-war` → put the returned id in wrangler.toml.
4. `wrangler d1 execute multiverse-war --file=db/schema.sql`.
5. `wrangler secret put TELEGRAM_BOT_TOKEN` (from @BotFather; bot script is `bot/telegram-bot.mjs`, needs `VITE_PUBLIC_GAME_URL`).
6. `wrangler deploy` from `server/` → note the `*.workers.dev` URL.
7. Client: build with `VITE_API_BASE_URL=https://<worker>` (reserved in `.env.example`). Standalone remains the default when unset.

## Telegram
- Bot: `/start` replies with a PLAY GAME button opening the Mini App (`bot/telegram-bot.mjs`, zero dependencies).
- Mini App: SDK in `index.html`; `src/game/telegram.ts` degrades gracefully outside Telegram (standalone browser is a first-class target).
- **Not yet verified in a real Telegram client** (Part 24 honesty): launch flow, Back Button, theme params, and safe-area need a device pass before claiming completeness.

## Data schema
`db/schema.sql` (D1): players (telegram id, name, power, updated_at) + saves blob. Versioning: saves carry `version: 1`; server accepts 1 and migrates forward only — never downgrades or wipes.
