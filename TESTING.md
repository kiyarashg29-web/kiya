# MULTIVERSE WAR — Testing & Verification

## Automated suite (Vitest, 45 tests)
```bash
npm test            # full suite (engine + canvasSafe)
npm run build       # tsc typecheck + production build
node --check bot/telegram-bot.mjs
npx tsc server/worker.ts --noEmit --target ES2022 --lib ES2022,DOM,WebWorker --skipLibCheck
```

## Coverage map
| File | Covers |
|---|---|
| `src/game/engine.test.ts` — economy | production/capacity math, 8h offline cap, trading, costs never negative |
| — combat | determinism (same seed ⇒ same result), snapshot↔log alignment (replay correctness), passive effects (plating damage cut, reflex dodge in log, commander aura, rage wiring) |
| — V8 advisor | rule firing/suppression per fixture, priority order, determinism, no double-claim advice |
| — V8 save recovery | `recoverSaveState` primary-wins / corrupt→backup / both-bad→null; round-trip preserves resources & buildings |
| — saves/city (v3 P1) | empty-city recovery, valid city preserved byte-identical, duplicate/off-grid cleanup, deserialize healing |
| — content integrity | 18 buildings / 38 heroes / 12 artifacts / … unique ids; Legends originality guard (no official roster names) |
| `src/game/canvasSafe.test.ts` | the v5 arc crash: `phase01` normalization (incl. exact −0.74303 case), radius clamping, labeled diagnostics, gradient outer≥inner, `visualTier` thresholds |

## Manual QA checklist (browser — run at each phase gate)
1. **Empire acceptance (v3 P1):** open → city visible → refresh → still visible → place building → appears at the clicked tile → refresh → persists → upgrade → appearance/state update → resources consistent.
2. **Save rotation:** play 2 min (backup slot written) → corrupt primary in devtools (`localStorage` SAVE_KEY) → reload → game recovers from backup, toast/progress intact.
3. **Replay:** fight any battle → Missions → 🎬 Replay → pause/scrub/click-log/speed all track the same snapshots; restart replays identically.
4. **Advisor:** Empire + Missions panels show state-derived advice; claim a reward → advice updates next tick.
5. **Pages:** Heroes (summon reveal, legends tab), Galaxy (orbs, locked realm), Research (queue), Fleet, Inventory (equip), Settings (graphics tiers + volumes persist after refresh).
6. **Responsive:** 360px portrait + desktop; touch pan/pinch on Empire; modals fit small screens.
7. **Telegram (when device available):** bot /start → PLAY GAME → Mini App loads, Back Button returns, no console errors. *Not yet done — do not claim.*

## Honest status
Automated: build + 45/45 ✅ (re-run at every commit). Browser visual QA: **pending user-side** — the sandbox has no browser; the preview serves each build for immediate checking. Worker/bot: type/syntax-checked, never run live.
