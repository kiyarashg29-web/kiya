# MULTIVERSE WAR — Gameplay Improvement Plan

**Companion to:** `GAME_STABILITY_AUDIT.md` (findings F1–F12). **Date:** 2026-12-29 · base `124d88b`.
**Scope guardrails:** offline-first preserved; hero system untouched (no roster/kit/portrait/progression/UI changes); no new currencies, menus, or frameworks; every change below maps to a verified finding and ships with tests.

## Phase map (mission order → concrete work)

### P0 — Save system & data reliability *(F1, F2, F3, F5, F10, F11)*
1. New `src/game/persistence.ts`: bounded 3-generation backup rotation (oldest-first writes; primary last), chain reader preserving damaged raws, pure persist-scheduler, `StorageLike` adapter for tests.
2. `deserialize()` hardening via `sanitizeLoadedState()` in `engine.ts` (resources finite/≥0; known-id filtering; coord/level clamps; terrain validation; queue refs; timestamps; uid de-dup). Valid saves byte-identical in behavior.
3. `heroDef()` non-throwing fallback (stability only).
4. App recovery screen when all save generations are invalid but raw data exists: download recovery copy, import a valid save, or explicitly start new. Persistence stays off until choice made. Damaged raws preserved under dedicated keys; never silently overwritten.
5. Reset clears primary + all generations. Manual-save toast reflects real persist result.
- **Tests:** `stability.test.ts` — sanitizer fixtures, rotation/failure injection, scheduler decisions, heroDef fallback. **Commit:** `v27a`.

### P1 — Game loop & autosave *(F3, F4)*
1. `mutate()` marks action-dirty; the 1 s tick marks passive-dirty only.
2. Scheduler: actions persist after ≥500 ms; passive checkpoints every 15 s; `visibilitychange`/`pagehide` force-sync when dirty.
3. Header save-status chip (Saving…/Saved/⚠ Save warning/Storage unavailable/Recovery available).
- **Measurement:** scripted 120 s session counting scheduled writes, old logic vs new (≈85 writes → ≤10). **Commit:** `v27a` (with P0, same module) or `v27b` if split needed.

### P2 — Economy correctness *(F6, F7)*
1. `gain()` counts actually-received resources only.
2. `productionBreakdown(s)` export: per-resource buildings/tech/colonies/trade/haulers/upkeep/multiplier/net decomposition of the existing `productionPerSecond` math (no formula changes).
3. Empire UI: breakdown panel + ≥90%-capacity overflow highlight with remedy tooltip; negative-net credits shown honestly (already floored at 0 in tick — breakdown shows the deficit).
- **Tests:** overflow accounting; breakdown sums to `productionPerSecond` (within float tolerance) across seeded states (fresh/early/mid/late/colony-heavy/upkeep-heavy); offline cap; long-tick finiteness. **Commit:** `v27b`.

### P3 — Empire & city *(F8, F9-part)*
1. Upgrade-stays-operational: `pendingLevel` on `PlacedBuilding`; `buildingOperational()` helper replaces bare `status==='active'` checks in engine calcs + spaceport/fleetcmd gates; completion applies level. Inspector explains "operational at Lv.X while upgrading to Lv.Y".
2. Observatory artifact-find bonus (real +1%/level) at the 3 call sites via `artifactFindChance()`.
3. Embassy alliance-points bonus (real +10%/level on donations).
4. District panel lists member building names (uids resolved), not just counts.
- **Tests:** upgrade production continuity; observatory chance; embassy points. **Commit:** `v27c`.

### P4 — Research *(F9-part)*
1. Lab gate for tier-2 techs via engine `canResearch()` (shared by App handler + ResearchView note "Requires an active Research Laboratory").
2. Correct effectText for energy-1/2, eco-1, dim-1, anc-1/2, fleetcmd bonusText (text-only; zero balance change).
- **Tests:** `canResearch` matrix (no lab/lab constructing/tier1/tier2/blocked-by-prereq/maxed). **Commit:** `v27c`.

### P5–P7 — Planets/colonies, fleets, NPC diplomacy *(verification-first)*
Source-verified during audit: planet identity already drives production/hazards via `PLANET` data + `planetDevOf`/`hazardPenalty`; procedural planets persist in save; fleet power composes ships×upgrades×tech×formation×commander×readiness×fleetcmd (all real); NPC pacts/gifts/war mutate relations/economy and the daily sim is bounded. Planned work is limited to: (a) exposing mission risk inputs already computed by `runFleetMission` in its result text (power diff + chance explanation), (b) advisor rule for undefended colonies. No redesign; anything deeper deferred with rationale in the implementation report.

### P8 — Onboarding & advisor
1. Empire-only onboarding card (steps checked against live state: build reactor → storage → lab/research → spaceport/ship → explore → colonize → fleet mission → diplomacy), skippable, resumable via new optional `onboarding` state field (backfilled for old saves), auto-advances when its condition holds.
2. Advisor rules added: negative net credits, fleet readiness <30% with ships owned, colonized planet with very low defense tier, tier-2 research available but no lab.
- **Tests:** step-condition predicates; advisor rules on crafted states. **Commit:** `v27d`.

### P9 — Interface polish (non-hero screens only)
Save-status chip, overflow highlights, breakdown panel, recovery screen, demolish confirm already exists (adds explicit salvage amounts), district member names, research lab note. No Heroes-screen changes. Responsive/code behavior verified by checklist (no browser in sandbox — see BROWSER_QA_REPORT.md).

### P10 — Performance
1. View-level `React.lazy` for the nine non-Empire views (and HeroesView *import only* — content untouched) with Suspense fallback; measure initial chunk before/after.
2. `npm audit fix` (compatible only); record residuals.
- **Commit:** `v27e`.

### P11 — Testing
New `stability.test.ts` (sanitizer, persistence, scheduler, economy scenarios, building upgrade continuity, canResearch, gain accounting, advisor/onboarding predicates). Full suite + build must stay green at every commit. Playwright E2E: browser binaries unavailable in sandbox (egress allowlist) → deliver executable manual QA checklist instead; do not claim E2E results.

### P12 — Final review & release
Docs: IMPLEMENTATION_REPORT, SAVE_MIGRATION_REPORT, ECONOMY_BALANCE_REPORT, PERFORMANCE_REPORT, BROWSER_QA_REPORT, KNOWN_LIMITATIONS update, CHANGELOG v27. Final ZIP `multiverse-war-final.zip` (sources+assets+reports, excl. node_modules/dist/backups/stale zips), `unzip -t`, SHA-256, commit + push, persistent GitHub download + attachment.

## Explicitly out of scope (by mission rule)
Hero roster/kits/portraits/progression/balance/collection UI; universe-metadata correction for hero defs (F12/H1 from prior audit); multiplayer deployment; new currencies/systems; engine/framework replacement.


## Final status (v27, 2026-12-29)

P0 ✅ · P1 ✅ · P2 ✅ · P3 ✅ · P4 ✅ · P5 ✅ verified · P6 ◐ verified + gating honesty · P7 ✅ verified · P8 ✅ · P9 ◐ state legibility only · P10 ◐ code-split done, audit fix limited · P11 ⛔ browser QA not executed (no browser in sandbox — manual checklist in `BROWSER_QA_REPORT.md`; engine suite 183/183) · P12 ✅ reports + `multiverse-war-final.zip`. Detail: `IMPLEMENTATION_REPORT.md`.
