# MULTIVERSE WAR — Hero Roster Audit

**Method:** runtime probe of the compiled content database (`tsx` import of `src/game/data.ts`) + source inspection of `HeroPortrait.tsx`, recruitment and combat wiring. Date: 2026-12-29. HEAD `d3d0438`.

## Counts (verified at runtime)

| Metric | Count |
|---|---|
| Total registered character definitions | **52** |
| Total playable characters | **52** (every def reachable + combat-wired) |
| Core roster (`HEROES`) | 18 |
| Legend roster (`LEGEND_HEROES`) | 20 |
| Fusions (`FUSIONS`) | 6 |
| Echoes/variants (`VARIANTS`) | 8 |
| Kits registered (`KITS`) | 52 (1 per character, 0 missing) |
| **Franchise characters (any)** | **0** |
| — Marvel | **0** |
| — DC | **0** |
| — Anime | **0** |
| — Video game | **0** |
| — Movie / TV | **0** |
| Original characters | 52 / 52 |

No unused definitions were counted: there are none. Every registered id resolves through `heroDef()` and appears in a recruitment/acquisition path (table below).

## Roster composition

**By rarity (all 52):** Common 2 · Uncommon 2 · Rare 6 · Epic 18 · Legendary 15 · Mythic 5 · Cosmic 4.

**By class (ALL_HEROES 38):** Warrior 8, Mage 8, Support 5, Assassin 5, Defender 4, Engineer 3, Commander 3, Cosmic Entity 2.

**By universe (all 52, as resolved at runtime):**

| universe value | count | who |
|---|---|---|
| `'The Multiverse'` (fallback) | 18 | all 18 core heroes — **defect, see below** |
| `starforge` | 7 | 4 Legends + 3 fusions |
| `cursedcourt` | 6 | 5 Legends + 1 fusion |
| `silkverse` | 5 | 4 Legends + 1 fusion |
| `aetherwild` | 3 | 2 Legends + 1 fusion |
| `kidominion` | 3 | 3 Legends |
| `stormthrone` | 2 | 2 Legends |
| `'a'` / `'s'` / `'c'` / `'k'` (single chars) | 8 | all 8 echoes — **corrupted, see below** |

The six intended universes exist (Aetherwild, Starforge, Stormthrone, Silkverse, Kidominion, Cursed Court) but only the 26 Legends/fusions carry them correctly.

## Acquisition paths (all functional)

| Set | Path | Implementation |
|---|---|---|
| Core 18 | Summon ×1 / ×10 (rarity-weighted) | `engine.rollHero` pools `HEROES` |
| Legends 20 | Legend banner summon | `engine.rollLegend` pools `LEGEND_HEROES` |
| Fusions 6 | Fusion Lab (parents consumed into new hero, parents retained) | `engine.fuseHeroes`, recipe gates/costs |
| Echoes 8 | Dimensional Echo rescue (chance shown, base hero required) | `engine.rescueVariant` |

## Portraits

- **52/52** characters render a portrait via `components/HeroPortrait.tsx` (procedural SVG: seeded skin/hair/starfield, class silhouette, hero color, emoji badge in cards).
- **20/52** (the Legends) have bespoke per-hero accessory cases (`vela-hale`, `aldric-fen`, … `lotus`).
- Core 18, fusions 6, echoes 8 use the shared class-template renderer (hoods for Assassins, robes for Mage/Support, bulky armor for Warrior/Defender/Commander, robot visor for `tick-9`). Uniform but less distinctive.
- **0 raster/illustrated portrait images** exist for heroes. (11 JPGs in `public/art/` are realm/screen backdrops, not character art.)

## Abilities, Ultimates, combat integration

- **52/52** have complete v25 kits: basic name, secondary, Special 1 (kind), Special 2, Special 3, defensive trigger, signature, mechanic, passive, Ultimate (kind), optional forms. Verified: no kit missing a signature; all fusion parents, echo base heroes and bond ids resolve.
- Signatures: **52 distinct names**. Ultimates: **51 distinct names** — one duplicate pair (`umbra-prime` + fusion `umbral-oracle` both "Between-Star Erasure").
- Combat integration is universal: `toUnit` (`engine.ts:453`) attaches `kitOf(heroId)` to every player/mirror combat unit; `simulateBattle` executes the full kit layer (energy, shields, statuses, forms, death-cheat, revive, DoT) for any hero on either side. Unit tests verify firing on representative heroes; there is no exhaustive per-hero firing test.
- Transformations: kit forms (start-of-battle and low-HP) exist on a subset; 7 DNA awakenings add permanent powered forms. Not every hero has a form (by design in v25 data).

## Has the legacy-roster replacement actually happened?

**Yes — verified in code and at runtime.** The pre-v26 52-character roster (e.g. `kael`, `sister`, `aegis-prime`, `stormlord`, `nyx`, `orun`, …) is absent from `HEROES`, `LEGEND_HEROES`, `FUSIONS`, `VARIANTS`, `KITS`, BONDS and portrait cases. Remaining legacy traces are: (a) the intentional `LEGACY_HERO_MAP` migration table in `engine.ts` (~52 entries, save-compat only), (b) a stale unused `LEGEND_UNIVERSES` constant in `data.ts:713` listing old universe display names, (c) a handful of flavor strings (realm names like "Verdance", a few META texts). Automated test `engine.test.ts` ("Roster replacement (v26)") asserts legacy ids are absent and that an old save migrates with progression preserved.

## Exactly what is still missing

1. **Franchise characters: 0 of the requested Marvel/DC/anime/game/movie sets.** The shipped cast is 100% original characters in original universes. No licensed characters, names, likenesses or copied signature powers exist in the repo. (This is a licensing boundary, not an oversight — see `BUGS_AND_TECHNICAL_DEBT.md` C2.)
2. **Universe metadata defects:** core 18 resolve to `'The Multiverse'`; echoes carry single-character garbage (`'a'`, `'s'`, `'c'`, `'k'`) for universe/faction/synergyTag. Impact: profile universe chips and any universe-based grouping are wrong for 26 of 52 heroes.
3. **No universe/franchise filter** in the Collection UI (search + rarity only), and collection progress counts `/38`, excluding fusions/echoes.
4. **Illustrated portraits:** none — all portraits are procedural SVG; only Legends have bespoke elements.
5. **One duplicate Ultimate name** (`umbra-prime`/`umbral-oracle`).
6. **Per-hero exhaustive combat proof:** kits are engine-uniform and sample-tested, but no test fires every hero's Ultimate/Specials individually.
