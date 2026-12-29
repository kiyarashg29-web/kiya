# MULTIVERSE WAR — Economy Report (v27b)

All formulas are **unchanged** from baseline — v27 corrected accounting and visibility, not balance numbers. Deterministic behavior preserved (seeded tests added).

## The `gain()` fix (F6)

Before: `gain()` added the full requested amount to `resourcesCollected` even when storage capacity capped what was actually stored — overflow was silently counted as collected. After: `gain()` returns/records only the amount actually received under the cap; `resourcesCollected` reflects real receipts, keeping mission/daily baselines (`dailyClaimBaseline` deltas) consistent.

## Production decomposition

`productionPerSecond()` was refactored into `productionBuckets()` + `productionMultiplier()` with a new `productionBreakdown()` view. Buckets:

- **buildings** — Σ building production × level × district bonus (operational buildings only, v27c);
- **tech** — flat rates: energy-1 `+0.25 Energy/s/lvl`, energy-2 `+0.8 Energy/s/lvl`, eco-1 `+0.6 Credits/s/lvl`, dim-2 `+0.12 DarkEnergy/s/lvl`;
- **colonies** — `colonyProduction()` (tier ×1+0.5, survey ×1.25, happiness, specialization, trade-route premium);
- **tradePactCredits** — Σ civ economy × 0.004 (×1.5 under player council chair);
- **haulerCredits** — 0.08/ship;
- **upkeep** — fleet upkeep subtracted from credits (credits floored at 0 in application);
- **multiplier** — eco-2 (×1+0.20/lvl) × artifacts × civic pulse × legacy bonus; credits additionally ×(1+0.10×council exploration); energy ×(1+0.15×megastructure stage).

The Empire view renders this breakdown (`ProductionPanel`); bucket nets equal `productionPerSecond` exactly (test-asserted).

## Overflow visibility (F7)

Header resource chips highlight at ≥90% of capacity and show an explicit “full — production lost” warning at capacity. Advisor additionally flags full storage with a build-a-vault/Vault-upgrade recommendation. Overflow still occurs by design (it is the capacity pressure mechanic), but it is no longer silent.

## Resources audited

Energy, credits, titanium, crystals, rareMatter, darkEnergy, fragments — all 7 flow through the same bucket/capacity/`gain()` paths above; spend paths (`spend`, `canAfford`) were already capacity-symmetric and unchanged.

## Tests (seeded, deterministic)

`stability.test.ts` v27b block: actual-received accounting under cap, breakdown nets to PPS across representative states (fresh game, tech, colonies, trade pacts, haulers, upkeep), overflow does not inflate `resourcesCollected`. No balance constants were altered, so pre-v27 economy pacing is identical for non-overflowing play.
