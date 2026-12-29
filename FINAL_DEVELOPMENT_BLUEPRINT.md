# MULTIVERSE WAR — Final Development Blueprint (Roadmap Proposal)

**Basis:** repository audit of 2026-12-29 (HEAD `d3d0438`). This is a plan only — nothing here is implemented by this document.
Conventions: Complexity **S** <1 week · **M** 1–3 weeks · **L** >3 weeks (±, one experienced dev). Risk = regression/product risk if done badly.

---

## P0 — "Ship what exists" + metadata fixes *(do first; unblocks everything)*

**Goal:** the already-built platform goes live; known data defects fixed.

| Item | What | Depends on | Complexity | Risk | Testing |
|---|---|---|---|---|---|
| 0.1 | Deploy Worker + D1: create DB, apply migrations 0001/0002, `wrangler secret put TELEGRAM_BOT_TOKEN`, deploy; verify `/health`, `/save`, `/leaderboard` against live D1 | Owner's Cloudflare account | S (code) / M (ops) | Low | Smoke script vs live endpoints; extend `worker.test.ts` with integration run |
| 0.2 | Host bot (any always-on process) with token + `GAME_URL` → deployed static URL; register Mini App with BotFather | 0.1, static hosting | S | Low | Real-device checklist (see P3 QA) |
| 0.3 | Fix universe metadata (bug H1): add new synergy tags to enrichment map; correct 8 echo defs (`universe/faction/synergyTag`) | — | S | Low | Extend v26 test: all 52 universes ∈ six intended values |
| 0.4 | Rename duplicate Ultimate (H2); remove/repurpose `LEGEND_UNIVERSES` (M2) | — | S | Low | Existing suite |
| 0.5 | Harden `heroDef()` (H3): fallback def or deserialize-time filtering of unknown ids | — | S | Low | New unit tests (unknown id, legacy save) |
| 0.6 | `npm audit fix` + bump toolchain (H4) | — | S | Low | Full suite + build |
| 0.7 | Set `VITE_API_BASE_URL` in production build; confirm cloud push fires in Telegram | 0.1, 0.2 | S | Low | Device test (P3) |

**Exit criteria:** a real Telegram user can open the Mini App, play, and see their save land in D1; roster metadata correct.

## P1 — Wire the client to the backend *(multiplayer-lite)*

**Goal:** cloud saves and shared board become real features, not local simulations.

| Item | What | Depends on | Complexity | Risk | Testing |
|---|---|---|---|---|---|
| 1.1 | Cloud **pull** on start (profile/save fetch; merge strategy: newest `updated_at` wins, local backup retained) | P0 | M | Medium (save conflicts) | Migration/merge tests; airplane-mode fallback tests |
| 1.2 | RankingView switches from `SIMULATED_RIVALS` to `GET /leaderboard` (keep sims as labeled NPC rows only if desired) | P0 | S | Low | Contract tests |
| 1.3 | Wire `POST /claim` for daily/achievement grants (idempotent keys) — client first, rewards server-gated | P0 | M | Medium (economy dupes) | Double-claim tests (server suite exists) |
| 1.4 | Account-link UI (code mint/redeem) for multi-device | P0, 1.1 | M | Medium | End-to-end on two devices |
| 1.5 | Server-save validation tightening (M5): recompute/bound `power` from save payload server-side | P0 | M | Low | `validate.test.ts` additions |

**Exit criteria:** two devices/accounts share one progression; leaderboard reflects real players; no double-claim possible.

## P2 — Real social + PvP *(the two biggest missing systems)*

| Item | What | Depends on | Complexity | Risk | Testing |
|---|---|---|---|---|---|
| 2.1 | Alliance API on existing schema (`alliances`, `alliance_members`): create/join/leave, points aggregation; client AllianceView reads server state | P0 | M | Medium | API + client contract tests |
| 2.2 | Async PvP: challenge = snapshot upload; **server re-simulates** with the ported deterministic engine (seeded) — decisive result, anti-cheat by construction | P0, engine port to Worker-compatible TS | L | High (balance exploits) | Deterministic-parity tests (client vs server same seed ⇒ same result); fuzz saves |
| 2.3 | Seasonal ladder on re-simulated results; rewards via `/claim` | 2.2, 1.3 | M | Medium | Load + abuse tests |
| 2.4 | (Optional) realtime presence/chat via Durable Objects — only if product demands it | P0 | L | Medium | Load test |

**Note:** the seeded pure combat engine (`mulberry32` + `simulateBattle`) is the key enabler — no redesign needed, just a port + parity harness.

## P3 — Content depth & quality *(parallelizable after P0)*

| Item | What | Depends on | Complexity | Risk | Testing |
|---|---|---|---|---|---|
| 3.1 | Roster presentation: bespoke portrait elements for core/fusions/echoes (extend `HeroPortrait` overrides), or commissioned raster portraits (52) if budget allows | H1 fixed | M (SVG) / L (raster) | Low | Visual QA checklist |
| 3.2 | Collection upgrades: universe filter, `/52` progress incl. fusions/echoes, franchise-style grouping by universe | 0.3 | S | Low | UI tests |
| 3.3 | Code-splitting per view (`import()`), art compression + responsive variants (M3) | — | M | Low | Bundle-size budget in CI; Lighthouse |
| 3.4 | E2E suite (Playwright): boot, build, summon, battle, save/reload; Telegram-webview smoke on device | P0 | M | Low | CI gate |
| 3.5 | Owner decision on franchise/IP direction (C2): license, commission originals, or drop the requirement explicitly | — (business) | — | High if ignored | — |

## P4 — Scale & hardening

| Item | What | Depends on | Complexity | Risk | Testing |
|---|---|---|---|---|---|
| 4.1 | Load test Worker+D1 (target: 100 CCU save-sync profile; measure p95, D1 throttles) | P0 | M | Low | k6/artillery script; publish results before claiming capacity |
| 4.2 | Rate limiting → Durable Objects (per-user buckets), CORS allowlist (M5) | P0 | M | Low | Abuse tests |
| 4.3 | Split monoliths (`engine.ts`, `App.tsx`, `views.tsx`) by domain as areas are touched (A1) | — | L (incremental) | Medium | Existing 159 tests as safety net |
| 4.4 | CI: typecheck + tests + build + audit on every push | — | S | Low | — |

---

## Dependency graph (summary)

```
P0 (deploy + data fixes) ──► P1 (client wiring) ──► P2 (alliances API, re-simulated PvP)
        │                          │
        └──► P3 (content/QA) ◄─────┘        P4 (load/hardening) after P0, continuous
C2 (IP decision) gates any franchise-roster workstream, independent of engineering.
```

## What to fix first / complete / redesign / remove / add

- **Fix first:** H1 metadata, H2 duplicate, H3 `heroDef` crash path, H4 deps (all S, all typed & tested by the existing suite pattern).
- **Complete:** backend deployment (C1) and client wiring (P1) — the code mostly exists; completion is ops + wiring, not new systems.
- **Redesign:** nothing wholesale. Ranking/Alliance/PvP *surfaces* are redesigned onto server data (P1/P2); engines stay.
- **Remove:** stale `LEGEND_UNIVERSES` (M2), workspace backup clutter (L1), simulated-rival leaderboard once real one is live (or clearly keep as NPC flavor).
- **Add:** cloud pull/merge, alliance endpoints, server re-simulation harness, E2E tests, CI, load tests.
- **Explicitly not planned:** licensed franchise characters — blocked on C2 (legal/business), not engineering effort.

## Testing requirements per phase
P0: live-endpoint smoke + regression suite. P1: merge/conflict + double-claim + contract tests. P2: parity/fuzz + abuse + load. P3: Playwright E2E + device QA. P4: load-test evidence before any capacity claim; CI gates throughout.
