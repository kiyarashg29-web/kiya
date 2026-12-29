# MULTIVERSE WAR — Known Limitations (honest, updated 2026-12-29)

1. **Browser visual QA pending.** The dev sandbox has no browser (no Chromium/Playwright; downloads restricted). All visuals since v3 are verified by build/tests/asset checks, not eyes. The live preview serves every build — please hard-refresh and check Empire/Empire-refresh, districts rings, nemesis card, replay controls.
2. **No real multiplayer yet.** Arena/alliance/ranking are simulated and labeled as such. The Worker + D1 backend is code-complete but **undeployed** (needs owner Cloudflare account; checklist in BACKEND.md). Nothing multiplayer is claimed until V14 ships and is tested live.
3. **Telegram unproven live.** Bot + Mini App code passes syntax/type checks; launch flow, Back Button, theme, and safe-area need a real-device pass.
4. **Timers are session-tuned** (seconds→minutes), not multi-hour mobile-game waits. Offline production caps at 8h by design.
5. **Iconography is emoji-based** in places (SVG icon set planned V10); portraits are procedural SVG, not painted illustrations (per-hero AI portraits planned in batches, V13).
6. **npm audit:** 6 transitive vulnerabilities reported by `npm install`; none identified as runtime-exploitable in this static SPA, tracked as P0 hygiene in ROADMAP V8.
7. **Save format v1** with layered healing (backfill + starter-city recovery + backup rotation). A v2 migration arrives with Prestige (V11) — existing saves must keep loading (tested backfill path).
8. **Canvas 2D ceiling:** no true 3D, no per-pixel lighting; depth is faked well (AO, cloud shadows, light pools) within frame budgets. Engine migration is documented as not justified at current scope.
9. **`fragments` sink pending:** earned from legend story/nemesis wins; spending arrives with the Artifact Forge (V10). Until then it accumulates by design (visible in HUD, never silently lost).

## v27 update (2026-12-29) — Evolution & Stability pass

Superseded by v27: item 7 (save safety is now the 3-generation rotation + `sanitizeLoadedState()` + recovery screen — see `SAVE_MIGRATION_REPORT.md`); item 9 (`fragments` now has sinks — Artifact Forge and expedition rewards exist). Items 1–6 and 8 remain fully valid.

New v27 limitations:

- **Browser visual QA still pending** — unchanged from item 1; the v27 manual checklist is in `BROWSER_QA_REPORT.md`. No visual/device/Telegram/E2E success is claimed for v27 changes.
- **npm audit:** `npm audit fix` (compatible only) applied nothing — the 6 findings need breaking major updates and were not forced.
- **Bundle:** main JS chunk 684,610 B; battle layer split to lazy chunks (5,703 B + 5,241 B). No further splitting (remaining mass is core game data/engine).
- **P9 responsive polish deferred:** no layout changes were made without browser verification; only storage-state legibility was added.
- **P6 fleet balance not retuned:** verified real and gated honestly; numeric tuning awaits playtest evidence.
- **LocalStorage quota:** the bounded rotation caps growth, but very large empires can approach the ~5 MB browser quota; failures now surface in the save-status chip instead of being swallowed.
- **`LEGEND_UNIVERSES`** (stale unused export in `data.ts`) and prior-audit hero-metadata items (H1/H2 in `BUGS_AND_TECHNICAL_DEBT.md`) remain untouched per the v27 hero-freeze constraint.
