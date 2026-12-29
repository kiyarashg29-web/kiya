# MULTIVERSE WAR — Performance Report (v27)

## Bundle (production build, `npm run build`, exit 0)

| Asset | Baseline (pre-v27) | v27 final |
|---|---|---|
| Main JS chunk | 677,145 B (single chunk) | 684,610 B |
| BattleModal chunk | — (in main) | 5,703 B (lazy) |
| BattleCanvas chunk | — (in main) | 5,241 B (lazy) |
| CSS | 47,751 B | 48,417 B |

The main chunk grew slightly because v27 added features (recovery screen, production panel, onboarding, advisor rules, sanitizer); the battle layer (modal + canvas replay) now loads **on demand only** when a battle is fought, instead of taxing first paint for every session. `BattleModal` was extracted verbatim from `App.tsx` to `src/components/BattleModal.tsx` — behavior identical, verified by typecheck + full engine suite (battle simulation itself lives in the untouched engine).

## LocalStorage write frequency (measured by design + unit tests)

- **Before:** full serialized save written ~1.4 s after every state change; the 1 s simulation tick dirtied state continuously → effectively a full write every ~1–2 s of play.
- **After:** `SaveScheduler` — player actions debounce ≥500 ms; passive ticking checkpoints ≥15 s; identical content is a no-op; `pagehide`/`visibilitychange` flush. Idle play: ≤1 write / 15 s and usually zero (identical-content no-op). Verified in `stability.test.ts` with fake timers/storage.

Browser-side timing (actual ms per write on a real device) was **not measured** — no browser exists in this sandbox. The write-count reduction above is structural (fewer scheduled writes by construction), not a device benchmark.

## Dependencies

`npm audit fix` (compatible updates only, no `--force`): **no changes applied** — all 6 findings (3 moderate, 3 critical; Vite/dev-tooling chain) require breaking major-version updates, which the mission forbids forcing. `package.json` dependency ranges are unchanged from baseline. Fixing them is a future deliberate major-upgrade task, documented in `KNOWN_LIMITATIONS.md`.

## Not measured / not changed

Frame rates, canvas cost, and long-session memory were not profiled (no browser). The deterministic tick (8 h catch-up cap) and the Canvas 2D isometric renderer are unchanged.
