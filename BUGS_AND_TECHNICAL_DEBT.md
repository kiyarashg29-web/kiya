# MULTIVERSE WAR — Bugs & Technical Debt Report

**Date:** 2026-12-29 · HEAD `d3d0438`. Priorities: **C**ritical (blocks stated goals/platform), **H**igh (user-visible defects), **M**edium (quality/perf/robustness), **L**ow (hygiene). Evidence paths included; no fixes applied during this audit.

---

## Critical

### C1 — Multiplayer backend is code-complete but never deployed
- **Evidence:** `server/worker.ts` (8 routes), `server/validate.ts`, `db/schema.sql`, `server/migrations/0001–0002` all exist and pass unit tests (14 server tests). But there is **no `wrangler.toml`** (only `.example` with placeholder `database_id`), **no `.env`** (only `.env.example`), no D1 database, no Worker URL, and the client ships with `VITE_API_BASE_URL` unset.
- **Impact:** cloud saves, shared leaderboard, reward claims, account linking, cross-account alliances and real PvP are all unavailable. The game is single-device only. Every "multiplayer" surface in the UI is a local simulation (honestly labeled).
- **Fix cost:** owner-side deployment (Cloudflare account, BotFather token, domain) + one client config value. No code redesign required. See Blueprint P0/P1.

### C2 — Requested franchise roster does not exist (0 characters)
- **Evidence:** runtime probe — 52/52 characters are original creations. Marvel/DC/anime/video-game/movie-TV counts are all **0**.
- **Impact:** the replacement roster delivered in v26 fills the requested *archetypes* (star-inventor, thunder heir, silk-slinger, ki fighter, sorcerer…) with original characters, because shipping licensed characters without licenses would be unpublishable. If the product goal truly requires franchise characters, that is a **business/legal decision** (licensing), not an engineering task. Until decided, any roadmap item "add Marvel/DC heroes" is blocked on C2.

## High

### H1 — Universe/faction/synergy metadata broken for 26 of 52 heroes
- **Evidence:** `data.ts` enrichment maps `synergyTag → universe display name` using the *old* tag set (`verdance`, `earthdefenders`, …). The v26 core heroes use new tags (`aetherwild`, `starforge`, …) → all 18 fall back to `'The Multiverse'`. Separately, the v26 echo definitions were patched with `u[0]`/`u[1]` on already-split strings, so echoes carry single-character values: universe `'a'/'s'/'c'/'k'`, faction/synergyTag likewise truncated.
- **Impact:** wrong universe chips on profiles/cards for 26 heroes; universe-based grouping/search misleading; synergy effects that key off `synergyTag` for echoes may silently miss their intended universe bonuses.
- **Fix:** small data patch (add new tags to the enrichment map; correct the 8 echo defs) + extend the v26 roster test to assert universe values ∈ the six intended universes for all 52.

### H2 — Duplicate Ultimate name
- `umbra-prime` and fusion `umbral-oracle` both define Ultimate **"Between-Star Erasure"** (51 distinct names for 52 heroes; signatures are all distinct). Cosmetic/confusion issue in battle logs and profiles. One-line data fix.

### H3 — `heroDef()` throws on unknown ids
- `data.ts:67` ends with `VARIANTS.find(...)!.def`. Any id not in the three sets throws `TypeError: Cannot read properties of undefined`. The v26 migration covers the 52 known legacy ids, but any other stale/foreign id (future content, hand-edited save, cloud-save drift) crashes hero rendering paths instead of degrading.
- **Fix:** return a safe fallback def (or filter unknown heroes at deserialize) + test.

### H4 — Dependency vulnerabilities
- `npm audit`: **6 vulnerabilities (3 moderate, 3 critical)**, transitive in the dev toolchain (Vite/Vitest-era deps). Runtime deps are only React/ReactDOM. **Fix:** `npm audit fix`/minor bumps; re-run 159 tests + build.

## Medium

### M1 — Collection UX gaps vs. roster claims
- No universe/franchise filter (search + rarity filter + sort only); progress reads `owned/38`, excluding 14 fusions/echoes from the completion denominator; Legends tab duplicates part of Collection. Fix with H1 (correct metadata first, then add the filter).

### M2 — Stale legacy constant `LEGEND_UNIVERSES` (`data.ts:713`)
Lists pre-v26 universe names (`Earthdefenders`, `Web-Verse`, …); currently unused. Misleading for future devs; delete or repurpose.

### M3 — Monolith bundle & unoptimized assets
- Single JS chunk **677,145 B** (>500 kB Vite warning), CSS 47.8 KB, ~2.0 MB of JPG art with no responsive/lazy variants. No code-splitting (all views in one chunk). Impact: slower first paint on mobile/slow networks. Fix: dynamic `import()` per view + image variants/compression (Blueprint P3).

### M4 — Portrait differentiation ceiling
- Only the 20 Legends have bespoke portrait elements; core/fusions/echoes share class templates (seeded colors/emoji differ). Visually repetitive in the Collection grid. (No raster art exists at all.)

### M5 — Backend trust boundaries (if deployed as-is)
- Worker `POST /save` sanitizes shape/ranges, but `power` is **client-claimed** (range-checked only) → leaderboard is soft-integrity. CORS is `*`. Rate limiter is isolate-local (best-effort per `BACKEND.md`). Fine for a casual board; must harden before any prizes/competitive stakes (recompute or bound power server-side from the save; Durable Objects for real rate limits).

### M6 — No end-to-end verification
- Zero browser/E2E tests; Telegram never exercised on a real client; Worker never run against a real D1. Canvas rendering, touch layout and Mini App behavior are **unverified** despite careful code. Highest-value QA investment after P0 (Blueprint P3).

## Low

- **L1 — Workspace clutter:** `backups/` holds 15 stale pre-release ZIPs (~36 MB, gitignored) and `tsconfig.tsbuildinfo` sits in the tree (gitignored). Harmless; archive/remove.
- **L2 — Flavor drift:** a few pre-v26 world names survive in strings (realm "Verdance", META texts mentioning old places). Cosmetic inconsistency with the new universe names.
- **L3 — Dead schema:** `alliances`/`alliance_members` tables exist with no endpoints or client wiring (see C1/P2). Either wire or document as reserved.
- **L4 — Echo/counter matrices & panels** are complete but discoverability is via tabs; no onboarding beyond welcome toasts (product, not bug).

## Architectural concerns (not bugs)

- **A1 — Monolith files:** `engine.ts` 3,250 lines, `MapCanvas.tsx` 1,829, `App.tsx` 1,565, `views.tsx` 1,535. Workable now; raises review/regression risk as features grow. Split by domain when next touched (events/fleets/civ sim are natural seams).
- **A2 — Client-authoritative state:** the entire game state is client-side JSON; `localStorage` is user-editable and cloud sync trusts payload shape. Acceptable for single-player; mandatory to address (server re-simulation/validation) before competitive multiplayer (Blueprint P2).
- **A3 — No transport layer:** no router, no API client abstraction beyond one `fetch` in `cloud.ts`; polling-free. Fine today; P1 introduces reads (profile/leaderboard/claims) that need a small client.
- **A4 — Deterministic engine is portable:** `simulateBattle` is seeded and pure — a deliberate strength that makes server-side re-simulation (anti-cheat PvP) feasible without redesign.

## Security summary
No committed secrets (verified). Token handling is env/secret-only; identity is never client-claimed (initData HMAC). Residual: M5 items + H4. No known exploitable bug in shipped client code paths found during inspection.

## Performance summary
Build: 677 KB JS / 47.8 KB CSS / ~2.0 MB art (M3). Runtime: canvas city + 8 h-capped tick. No profiling data exists; no load test for the (undeployed) backend. 100-CCU feasibility is architectural inference only — see PROJECT_AUDIT.md §9.
