# MULTIVERSE WAR — Graphics Overhaul Implementation Notes (v2)

_What changed visually, how it's rendered, and how quality/performance is controlled.
Gameplay logic was not touched: `src/game/engine.ts`, `src/game/data.ts` and the save
format are unchanged except for one additive settings field (`settings.graphics`)._

## Renderer decision

The existing **custom Canvas 2D isometric engine was kept and rebuilt**, rather than
migrating to PixiJS/Three.js/Phaser:

- All gameplay already consumed `GameState` through this renderer; replacing the
  engine would have risked the economy/combat/save systems for no gameplay gain.
- The target look (layered 2.5D vector-painted buildings, baked terrain textures,
  additive lighting) is exactly what Canvas 2D does well, with predictable
  performance on mid-range phones and inside Telegram WebViews (no WebGL context
  loss issues, no extra dependency weight: JS bundle is ~122 KB gzipped total).
- Pre-rendered offscreen textures + batched gradients keep the per-frame cost low.

## World rendering (`src/components/MapCanvas.tsx`)

- **Layered terrain**: 3 pre-rendered texture variants per terrain type (mottling,
  grass blades/flowers, cracks, crystal dust, snow sparkle, water bands) drawn
  clipped to each diamond, plus bevel light/shade edges for a carved-tile feel.
- **Island diorama**: front-edge tiles extrude into rock-strata cliff skirts with
  hanging vines/roots or glow crystals; soft radial grounding shadow beneath.
- **Roads**: dirt-and-plank road tiles cross the island and through the core;
  skipped under buildings.
- **Living terrain decor** (deterministic per-tile hash, so no flicker): layered
  round trees, triple-canopy forest trees with sway, twin snow peaks, volcano
  crater with pulsing lava flow, faceted crystal clusters with glints, broken
  ruins with lintel, alien glow mushrooms, snow drifts.
- **Water**: animated sheen bands, sparkle glints, shoreline foam against land,
  and **waterfalls** where mountain/forest tiles meet water below the cliff.
- **Citizens**: redesigned figures — stride-animated legs, arm swing, role gear
  (worker helmet + hammering / scientist datapad / soldier shield), soft shadows;
  walkers pause to work near structures instead of robotic looping.

## Buildings (all 18 re-authored, level-evolving)

Every building is rebuilt from layered parts (beveled bodies with lit/shaded faces,
windows that brighten at night, trims, mechanical animations) and **visually evolves**:
height grows with level, side annexes appear at Lv.3+, antennas/arrays at Lv.6+,
gold crown lighting at Lv.8+. Highlights: Core with rotating holo-rings and energy
channels; Reactor glass dome with pulsing plasma core + rotating segments + steam
stacks; Spaceport landing pad with chase lights, hangar and flickering rocket;
Portal spiral vortex with segmented counter-rotating ring and inward-sucked
particles; Defense Tower rotating lance with scan cone; Lab glass tower with
sweeping scanner beam and orbiting holo-cubes; Shield bubble with rotating shimmer
arcs. Construction shows a holographic blueprint ghost, scaffold, swinging crane
with load, dust and blinkers.

## Lighting & atmosphere

- **120-second day/night cycle**: dawn→day→dusk→night with moving sun/moon,
  night-fading stars, parallax mountain ridges, warm dusk gradient.
- **Additive lighting pass** at night/dusk: per-building colored light pools on the
  ground (Portal/Shields especially strong), emissive glow dots in buildings.
- **Weather rotation** (each ~26 s slice): clear, rain streaks, drifting snow,
  ash/dust wind, heavy fog bank — plus permanent low fog at night on High/Ultra.
- **Particles**: ambient motes, volcano embers, crystal sparkles, night fireflies,
  drone/starship engine trails; cinematic screen vignette.

## Camera

- Smooth exponential pan/zoom (target vs. current), **zoom-to-cursor** on wheel,
  two-finger pinch zoom on touch, drag pan with soft trailing, and **cinematic
  glide-to-selection** when a building is clicked/selected. Initial framing centers
  the whole island.

## Heroes (`src/components/HeroPortrait.tsx`)

Original per-hero **SVG illustrations** replace emoji placeholders: class-correct
silhouettes (hoods, crowns, robot visor for Orun-9, cosmic halos), layered armor/robe
with gem belt and chest emblem showing the hero's rune, class weaponry (greatsword,
shield, lantern staff, rifle tools, orb staff…), planet/starfield backdrop and aura.
Used in collection cards (with animated rarity glow for Legendary/Mythic/Cosmic),
the floating cinematic inspector, and the summon reveal.

## Realm artwork (`public/art/*.jpg`)

Six original AI-painted key-art landscapes (Verdance, Rimefall, Cindermaw, Sunder,
Pelagia, Orrery), resized/compressed to 1280px JPEGs (~190–300 KB each, 1.4 MB total
for all six) and displayed as Galaxy banner art and per-planet card headers with
per-planet cropping.

## UI transformation (`src/styles.css` v2 layer)

Metallic-glass panels with gradient sheen and inner highlights, glowing nav,
button sheen sweeps, rarity pulse animations, custom scrollbars, cinematic modal
entrances, a portal-flash + spin effect on realm discovery, a staggered **summon
reveal ceremony** with portraits, battle-log line styling (skills/crits/fallen)
and a victory particle burst with realm-accented battle frames.

## Graphics quality menu (Settings → 🎨 Graphics Quality)

| Level | DPR cap | Terrain textures | Decor | Particles | Light pools | Fog/weather |
|---|---|---|---|---|---|---|
| Low | 1.0 | flat gradients | minimal | off | off | clear only |
| Medium | 1.5 | ✅ | ✅ | 14 | ✅ | rain/snow/ash |
| High | 2.0 | ✅ | full | 30 | ✅ | ✅ fog banks |
| Ultra | 2.0 | ✅ | full+ | 55 | ✅ | ✅ densest |

**Adaptive scaling**: on High/Ultra the renderer tracks frame-time EMA; if frames
exceed ~21–30 ms it automatically scales particle counts down (×0.65 / ×0.35) to
hold smoothness on weaker devices, and restores them when headroom returns.
Quality applies instantly (mid-session) and persists in the save.

## Performance notes

- Bundle: JS ≈390 KB (122 KB gz), CSS ≈28 KB (7 KB gz); realm art lazy-loads only
  on the Galaxy screen (browser `<img>`-style background fetch, not in first paint).
- Terrain textures are pre-rendered once (30 small canvases) and reused.
- Glow uses radial gradients (no `shadowBlur` except a few accents) and one
  additive pass; texture/decor/particle budgets scale with the quality setting.
- Verified here: production build, 20/20 engine tests, HTTP serving of build + art.
  No headless browser exists in this sandbox, so on-device FPS/visual QA on real
  phones remains a manual step (see HANDOVER.md).


## v3 addendum — Empire visibility fix & living-city details

- **Root cause (blank city)**: sky gradient stop fed an `rgb()` string into a
  hex-only parser → `rgb(NaN,NaN,NaN)` → `addColorStop` threw before any world
  drawing. Fixed via unified `parseColor()` (hex + rgb) and mix clamping; the
  frame loop is now exception-safe (see PROJECT_STATUS.md) so a draw fault can
  never silently blank the city again — it logs and shows a recovery overlay.
- **Bridges**: plank decks with rails/posts spawn on water tiles with land on
  both opposing sides (both iso axes).
- **Street lamps**: posts along road tiles every third tile, radial glow at night.
- **Hover vehicles**: three craft cruise the y=8 / x=8 road cross, banking along
  their axis, skipping tiles occupied by buildings, with night underglow.
- **Robot citizens**: boxy walkers with glowing eye, antenna beacon and rolling
  wheel, animated alongside organic citizens.
- **Resource motes**: colored sparks rise and fade cyclically above producing
  buildings (particle-budget aware; disabled on Low).
- **Battle HP bars**: `simulateBattle` records HP snapshots after every action;
  the modal renders both rosters with animated bars and acting-unit emphasis.

---

## v5 addendum — TOTAL VISUAL GOD MODE (2026-12-29, time-boxed session)

### Phase 1: negative-radius arc crash — root cause + repair
- **Reported:** `Failed to execute 'arc' ... radius (-0.74303) is negative`.
- **Root cause (found by audit):** reactor steam particles computed their
  phase as `((t/1100 + i/3 + dx) % 1)` with `dx = -19` for the left stack.
  JS `%` keeps the dividend's sign, so the phase went negative (≈ −0.749),
  making the particle radius `3 + ph*5 ≈ -0.743` — exactly the reported value.
- **Source fix:** all signed-modulo phases now use `phase01()` (normalizes to
  [0,1)) — 5 sites in MapCanvas.tsx (reactor steam, foundry smoke, dust,
  portal particles, upgrade motes).
- **Defense in depth:** new `src/game/canvasSafe.ts` — `safeArc`,
  `safeEllipse`, `safeRadialGradient`, `sanitizeRadius`. **All 82 arc, 17
  ellipse, and 14 radial-gradient call sites** in the renderer were rerouted
  through them (grep-verifiable: zero raw `ctx.arc(` remains outside the
  wrappers). Invalid geometry is clamped to 0 and logged with a callsite
  label (`arc:402` etc.), rate-limited to 25 warnings — the frame never dies.
  `roundRect` radii are sanitized too. The v3 exception-safe RAF loop +
  error overlay remain as final backstop (not a substitute for the fix).
- **Tests:** `canvasSafe.test.ts` (6 tests) reproduces the exact reported
  value, proves phase01 normalization, clamp behavior, and diagnostics.

### Phases 3–7: unified art direction (additive CSS design-system layer)
- Deep-cosmic shell: layered nebula gradients + a slow-drifting CSS starfield
  behind the whole game; glass topbar/sidenav/bottomnav with blur + gradient
  hairlines; pill resource HUD; glass panels/cards with gradient borders and
  hover lift; button sheen-sweep + glow; view transition (fade/rise) per tab;
  cinematic battle-modal arena backdrop + gradient frame + HP-bar easing;
  framed Empire canvas; themed scrollbars/selection/focus.
- `@media (prefers-reduced-motion)` disables the new animations.
- Renderer evaluation (Phase 7): Canvas 2D retained — it already supports
  DPR scaling, quality tiers, adaptive perf, and Telegram-safe sizing; a
  WebGL rewrite was not justified within the time box and risked regressions.
- Existing v2/v3 renderer richness (living city, day/night, weather, realm
  key art, hero portraits, completion bursts) is unchanged and now sits
  inside the coherent v5 chrome.

---

## v6 addendum — AAA VISUAL REVOLUTION (2026-12-29)

### New original key art (AI-generated this session, resized ≤1280px JPEG)
- `public/art/galaxy-wide.jpg` (109KB) — nebula/wormhole vista; now the
  cinematic band behind the Galaxy planet-orbit strip.
- `public/art/battle-arena.jpg` (157KB) — twilight crystal battle arena;
  now the BattleModal backdrop (under a darkening gradient, accent glow and
  existing box-shadow logic preserved).
- `public/art/portal-summon.jpg` (135KB) — summoning vortex dais; now the
  SummonReveal modal backdrop.

### Empire renderer upgrades (MapCanvas.tsx, visual-only)
- **Building visual tiers** (`visualTier()` in canvasSafe.ts, unit-tested):
  features now unlock with level instead of mere scaling —
  Lv2 plinth corner lanterns · Lv3 pulsing ground conduit ring in the
  building's color · Lv5 orbiting service drone · Lv7 rotating rune-ward
  segments · Lv10 twin gold beacons + rising crown motes. Construction state
  keeps its scaffold/crane/progress presentation untouched.
- **Water currents**: drifting foam streaks per water tile (on top of the
  existing glints + shoreline foam).

### Heroes / Galaxy / Battle presentation
- HeroPortrait: floor shadow + hero-color halo ring ground every figure;
  high-rarity sparkles. Hero cards: rarity-glow frames (Legendary/Mythic/
  Cosmic) + hover lift.
- Galaxy orbs: rotating conic orbit-light ring per planet (faster on the
  selected world, dimmed when locked), hover scale/glow; planet-art sheen
  sweep on card hover. All new animation respects reduced-motion.

### Verification
- `npm run build` ✅ · `npm test` ✅ **37/37** · all 3 new art files HTTP 200
  from the preview · v5 safety intact (0 raw `ctx.arc(`; phase01 root-cause
  fix present). ⚠️ No browser in sandbox — visual sign-off remains user-side.

---

## v7 addendum — LEVEL ∞ / ABSOLUTE VISUAL ASCENSION (2026-12-29)

### New original key art (AI-generated, PIL-resized ≤1280px JPEG)
- `public/art/sky-empire.jpg` (77KB) — cosmic golden-hour panorama now
  **composited inside the canvas renderer** (cover-fit `drawImage` over the
  procedural gradient every frame once loaded; graceful fallback to pure
  gradient before load/on error). Existing night/dusk tinting still drives
  mood; stars/sun/moon draw above it as before.
- `public/art/heroes-hall.jpg` (150KB) — Hall of Legends banner atop the
  Heroes screen (collection count now read from real state in the banner).

### Empire renderer (MapCanvas.tsx — actual world graphics, all safe-geometry wrapped)
- **Beach fringe**: sandy shoreline strokes on land tiles bordering water
  (direction-aware per neighbor) — natural terrain transitions.
- **Ambient-occlusion contact shadows** under every building.
- **Cloud shadows**: three soft multiply-blended shadows drift over the
  island on independent cycles (moving light/depth; decor-tier gated).
- **Daytime birds**: a five-bird flock glides across the sky on a ~28s cycle
  with flapping wing strokes (daytime only, respects animations setting).
- All additions reuse phase01/safeEllipse; zero raw canvas geometry calls.

### Screens/UI system
- Hero portraits idle-bob on hover; mission rows get gradient-edge glass +
  ready-state glow; progress tracks shimmer with eased fill; research pips
  glow; battle modal gains drifting CSS embers over the v6 arena art;
  Galaxy orbit strip slowly pans. Reduced-motion honored throughout.

### Verification
- `npm run build` ✅ · `npm test` ✅ **37/37** · sky/hall art HTTP 200 ·
  preview on new bundle · v5 safety intact. ⚠️ No browser in sandbox —
  visual sign-off remains user-side (hard-refresh once).
