# MULTIVERSE WAR — Game Design & Balance Rules

## Core loop
Build → produce → research/equip → explore/battle → new resources & realms → rebuild stronger. Offline gains accrue capped at **8 hours** (`tick` dtCap) so returns are rewarding, never runaway.

## Economy rules (Part 31 guardrails)
- **Sources:** building production (× tech × artifacts × colonies multipliers), mission/event rewards, trade (fixed-rate sink/source), exploration rolls, summon duplicates (+120 XP, not currency).
- **Sinks:** construction, upgrades (cost scales with level), research, ships, colonization, legend summon (400⬢/80◆/20⬤), hero evolution.
- **Storage caps** per resource from buildings/tech — overflow is lost, which is a *decision* (spend vs store), surfaced by the Advisor at ≥92%.
- **Invariants under test:** production ≥ 0; spending never goes negative; offline gain = rate × min(elapsed, 8h); costs are monotonic in level. No resource may lack a sink (audit: `fragments` sink = Artifact Forge, V10; until then it accumulates from legend story by design).

## Combat rules
Deterministic seeded battles: speed-ordered turns, skill every 3rd round (2nd with arcane/stormcharge passives), 12% base crit (+25% precise), 30-round cap, synergy +10%/matched pair, commander aura +15% ATK. Passives (plating/stormcharge/rage/vengeful/command/guardian/reflex/precise/drain/siphon/arcane/regen/aura-regen) modify real damage/heal numbers inside `simulateBattle` — no cosmetic-only abilities. Every action emits an HP snapshot; the battle view and Replay Theater render *those snapshots*, so replays are exact by construction.

## Progression
Commander XP/levels · hero levels (cap 60) / stars / skill levels · tech levels (prerequisite-gated) · realm nodes (5 + boss, sequential) · colonies · achievements (12, claimable) · settings (graphics Low→Ultra, independent SFX/music volumes, reduced-motion respected).

## Content & IP policy (standing)
All heroes/buildings/art are **original** (v4 Legends are archetype-inspired originals under the v4 brief's IP clause). Official licensed characters, if ever secured, swap into `LEGEND_HEROES` data + portrait cases only — engine/saves already support it. Simulated rivals/alliances/rankings are **labeled simulated everywhere they appear**.

## Anti-exploit posture (local game)
Client-side only today: integrity = save rotation + recovery (corrupt primary → backup → starter-city heal; progress is never silently reset). Server-side anti-cheat arrives with V14 backend (stat clamping at the Worker) — see BACKEND.md.
