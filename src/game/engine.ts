import {
  ACADEMY, ARTIFACTS, AWAKENING_BY_DNA, AWAKENINGS, BUILDINGS, COMMANDER_RECRUIT_COST, COMMANDERS, COUNCIL_ROLES, EQUIPMENT, EQUIPMENT_SETS, FUSIONS, HEROES, kitOf, LEGEND_HEROES, PLANETS, QUEST_CHAPTER_TITLES, RARITY_WEIGHT, REALMS, SAGA_BOSSES, SAGA_CHAPTERS, SHIPS, TALENTS, TECHS, VARIANTS, awakeningById, equipmentById, talentById, talentsForClass, ultimateNameOf,
  artifactDef, buildingDef, commanderDef, heroDef, planetDef, realmDef, sagaBossDef, shipDef, techDef,
} from './data';
import type {
  BattleHistoryEntry, BattleResult, CombatUnit, Cost, FleetGroup, GameState, HeroDef, HeroNemesisTrack, PlanetDev, OwnedHero, OwnedItem, Resources, TerrainKind, ResourceId, HeroBond, NemesisState, PlacedBuilding, JournalEntry, GalCiv, ProceduralPlanet } from './types';
import { GRID } from './types';

/* ---------------------------------- RNG ---------------------------------- */

/** Deterministic RNG so battles/tests are reproducible from a seed. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}


/** v27: a building contributes iff it is active, or it is mid-UPGRADE
 *  (status 'constructing' with a pendingLevel — it keeps working at its
 *  current level until the upgrade completes). Fresh constructions
 *  (no pendingLevel) remain offline, as before. */
export function buildingOperational(b: PlacedBuilding): boolean {
  return b.status === 'active' || (b.status === 'constructing' && b.pendingLevel !== undefined);
}

export function artifactFindChance(s: GameState, base: number): number {
  const obsLevels = s.buildings.filter((b) => b.typeId === 'observatory' && buildingOperational(b)).reduce((acc, b) => acc + b.level, 0);
  return Math.min(0.95, base + obsLevels * 0.01);
}

export function allianceDonationPoints(s: GameState, amount: number): number {
  const basePts = amount >= 1000 ? 110 : 30;
  const embassyLevels = s.buildings.filter((b) => b.typeId === 'embassy' && buildingOperational(b)).reduce((acc, b) => acc + b.level, 0);
  return Math.round(basePts * (1 + embassyLevels * 0.1));
}

/** v27 research gate shared by the App handler and the Research UI. */
export function canResearch(s: GameState, techId: string): { ok: boolean; reason: string } {
  const def = techDef(techId);
  if (!def) return { ok: false, reason: 'Unknown technology.' };
  const lvl = s.tech[techId] ?? 0;
  if (lvl >= def.maxLevel) return { ok: false, reason: `${def.name} is already at max level.` };
  if (s.researchQueue) return { ok: false, reason: 'The laboratory is busy with another technology.' };
  if (def.requires && (s.tech[def.requires] ?? 0) < 1) return { ok: false, reason: `Requires ${techDef(def.requires).name} first.` };
  // Tier-2 technologies (those with a prerequisite) need an operational laboratory.
  if (def.requires && !s.buildings.some((b) => b.typeId === 'lab' && buildingOperational(b))) {
    return { ok: false, reason: 'Advanced technology requires an operational Research Laboratory.' };
  }
  return { ok: true, reason: '' };
}

/* ------------------------------- Resources ------------------------------- */

export const emptyResources = (): Resources => ({
  energy: 300, credits: 450, titanium: 220, crystals: 90, rareMatter: 15, darkEnergy: 0, fragments: 10,
});

const ZERO_RES: Resources = { energy: 0, credits: 0, titanium: 0, crystals: 0, rareMatter: 0, darkEnergy: 0, fragments: 0 };

/** Base storage every commander gets, before buildings add more. */
export const BASE_CAPACITY: Resources = { energy: 500, credits: 600, titanium: 500, crystals: 350, rareMatter: 200, darkEnergy: 300, fragments: 400 };

export function computeCapacity(s: GameState): Resources {
  const cap: Resources = { ...BASE_CAPACITY };
  for (const b of s.buildings) {
    if (!buildingOperational(b)) continue;
    const def = buildingDef(b.typeId);
    if (!def.capacity) continue;
    (Object.entries(def.capacity) as [keyof Resources, number][]).forEach(([r, v]) => { cap[r] += v * b.level; });
  }
  return cap;
}

export function costAtLevel(defId: string, level: number): Cost[] {
  const def = buildingDef(defId);
  const mult = Math.pow(1.55, level - 1);
  return def.baseCost.map((c) => ({ resource: c.resource, amount: Math.round(c.amount * mult) }));
}
export function upgradeCost(defId: string, currentLevel: number): Cost[] {
  return costAtLevel(defId, currentLevel + 1).map((c) => ({ ...c, amount: Math.round(c.amount * 1.35) }));
}
export function buildSeconds(defId: string, level: number): number {
  return Math.round(buildingDef(defId).buildSeconds * Math.pow(1.45, level - 1));
}

export function canAfford(s: GameState, costs: Cost[]): boolean {
  return costs.every((c) => (s.resources[c.resource] ?? 0) >= c.amount);
}
export function spend(s: GameState, costs: Cost[]): boolean {
  if (!canAfford(s, costs)) return false;
  for (const c of costs) s.resources[c.resource] -= c.amount;
  return true;
}
export function gain(s: GameState, gains: Partial<Resources>, respectCapacity = true) {
  const cap = computeCapacity(s);
  (Object.entries(gains) as [keyof Resources, number][]).forEach(([r, v]) => {
    if (v <= 0) return;
    const before = s.resources[r];
    s.resources[r] = respectCapacity ? Math.min(cap[r], before + v) : before + v;
    // v27 economy correctness: mission statistics count resources RECEIVED,
    // not requested — overflow lost to a full store is not progress.
    s.stats.resourcesCollected += Math.round(s.resources[r] - before);
  });
}

/* ------------------------------ Bonuses ---------------------------------- */

export function artifactBonuses(s: GameState) {
  let combat = 0, resource = 0;
  for (const a of s.artifacts) {
    const def = artifactDef(a.artifactId);
    const lvlMult = 1 + (a.level - 1) * 0.35;
    combat += def.combatBonus * lvlMult;
    resource += def.resourceBonus * lvlMult;
  }
  const anc = (s.tech['anc-1'] ?? 0) * 8 + (s.tech['anc-2'] ?? 0) * 20;
  return { combat, resource: resource + anc };
}

/** Pre-multiplier production sources, shared by productionPerSecond and the UI breakdown. */
interface ProductionBuckets {
  buildings: Partial<Resources>;
  tech: Partial<Resources>;
  colonies: Partial<Resources>;
  tradePactCredits: number;
  haulerCredits: number;
}

function productionBuckets(s: GameState): ProductionBuckets {
  const buckets: ProductionBuckets = { buildings: {}, tech: {}, colonies: {}, tradePactCredits: 0, haulerCredits: 0 };
  const addTo = (target: Partial<Resources>, r: keyof Resources, v: number) => { target[r] = (target[r] ?? 0) + v; };
  const dMult = districtBonusMap(s);
  for (const b of s.buildings) {
    if (!buildingOperational(b)) continue;
    const def = buildingDef(b.typeId);
    if (def.production) (Object.entries(def.production) as [keyof Resources, number][]).forEach(([r, v]) => addTo(buckets.buildings, r, v * b.level * (dMult.get(b.uid) ?? 1)));
  }
  addTo(buckets.tech, 'energy', (s.tech['energy-1'] ?? 0) * 0.25 + (s.tech['energy-2'] ?? 0) * 0.8);
  addTo(buckets.tech, 'credits', (s.tech['eco-1'] ?? 0) * 0.6);
  addTo(buckets.tech, 'darkEnergy', (s.tech['dim-2'] ?? 0) * 0.12);
  buckets.colonies = colonyProduction(s);
  // V12: trade pacts with NPC civilizations trickle credits
  const councilMult = s.councilChair === 'player' ? 1.5 : 1;
  for (const c of s.galCivs) if (c.tradePact) buckets.tradePactCredits += c.economy * 0.004 * councilMult;
  buckets.haulerCredits = (s.ships['hauler'] ?? 0) * 0.08;
  return buckets;
}

/** Global production multiplier (eco tech × artifacts × civic morale × legacy). */
export function productionMultiplier(s: GameState): number {
  const eco2 = 1 + (s.tech['eco-2'] ?? 0) * 0.20;
  const art = 1 + artifactBonuses(s).resource / 100;
  const civic = civicPulse(s).productionMult;
  const legacy = 1 + legacyBonusPct(s) / 100;
  return eco2 * art * civic * legacy;
}

/** Production per second, fully derived from live state (buildings + tech + colonies + artifacts + ships). */
export function productionPerSecond(s: GameState): Partial<Resources> {
  const b = productionBuckets(s);
  const out: Partial<Resources> = {};
  const add = (r: keyof Resources, v: number) => { out[r] = (out[r] ?? 0) + v; };
  (Object.entries(b.buildings) as [keyof Resources, number][]).forEach(([r, v]) => add(r, v));
  (Object.entries(b.tech) as [keyof Resources, number][]).forEach(([r, v]) => add(r, v));
  (Object.entries(b.colonies) as [keyof Resources, number][]).forEach(([r, v]) => add(r, v));
  add('credits', b.tradePactCredits + b.haulerCredits);
  const mult = productionMultiplier(s);
  (Object.keys(out) as (keyof Resources)[]).forEach((r) => { out[r] = (out[r] ?? 0) * mult; });
  out.credits = (out.credits ?? 0) * (1 + 0.10 * councilBonusScale(s, 'exploration'));
  out.credits = (out.credits ?? 0) - fleetUpkeepPerSecond(s);
  const megaStage = s.projects[MEGASTRUCTURE.id] ?? 0;
  if (megaStage > 0 && out.energy) out.energy *= 1 + megaStage * 0.15;
  return out;
}

export interface ResourceBreakdown {
  buildings: Partial<Resources>;
  tech: Partial<Resources>;
  colonies: Partial<Resources>;
  tradePactCredits: number;
  haulerCredits: number;
  /** Fleet upkeep subtracted from credits/s (already inside `net`). */
  upkeepPerSecond: number;
  /** Global multiplier applied to the summed sources (before council/megastructure tweaks). */
  multiplier: number;
  /** Exactly productionPerSecond(), decomposed for display. */
  net: Partial<Resources>;
}

/** v27: explainable production accounting — every term of productionPerSecond, exposed for the UI. */
export function productionBreakdown(s: GameState): ResourceBreakdown {
  const b = productionBuckets(s);
  return {
    buildings: b.buildings,
    tech: b.tech,
    colonies: b.colonies,
    tradePactCredits: b.tradePactCredits,
    haulerCredits: b.haulerCredits,
    upkeepPerSecond: fleetUpkeepPerSecond(s),
    multiplier: productionMultiplier(s),
    net: productionPerSecond(s),
  };
}

/* -------------------------------- Power ---------------------------------- */

export function defensePower(s: GameState): number {
  const dMult = districtBonusMap(s);
  let p = 0;
  for (const b of s.buildings) {
    if (!buildingOperational(b)) continue;
    p += (buildingDef(b.typeId).defense ?? 0) * b.level * (dMult.get(b.uid) ?? 1);
  }
  const colonyDef = colonyDefensePower(s);
  return Math.round((p * (1 + (s.tech['def-1'] ?? 0) * 0.10 + (s.tech['def-2'] ?? 0) * 0.25) * formationDefenseMult(s, s.ships) * commanderDefenseMult(s)) * (1 + 0.06 * councilBonusScale(s, 'guardian')) + colonyDef);
}

export function fleetPower(s: GameState): number {
  let p = 0;
  for (const [id, n] of Object.entries(s.ships)) p += shipDef(id).power * n * (1 + (s.fleetUpgrades[id] ?? 0) * 0.08);
  const mult = 1 + (s.tech['fleet-1'] ?? 0) * 0.10 + (s.tech['fleet-2'] ?? 0) * 0.20;
  const hasFleetcmd = s.buildings.some((b) => b.typeId === 'fleetcmd' && buildingOperational(b));
  return Math.round(p * mult * (hasFleetcmd ? 1.15 : 1) * formationFleetMult(s, s.ships) * commanderFleetMultFor(s, s.mainCommander, s.formation) * fleetSynergyMult(s.ships) * readinessMult(s) * (1 + 0.04 * councilBonusScale(s, 'strategist')));
}

export function heroPower(s: GameState, h: OwnedHero): number {
  const st = heroStats(s, h);
  return Math.round(st.hp / 10 + st.atk * 4 + st.def * 3 + st.spd * 2);
}

export function empirePower(s: GameState): number {
  const heroP = s.team.reduce((acc, uid) => {
    const h = s.heroes.find((x) => x.uid === uid);
    return acc + (h ? heroPower(s, h) : 0);
  }, 0);
  const buildingLevels = s.buildings.reduce((a, b) => a + b.level, 0);
  return heroP + fleetPower(s) + defensePower(s) + buildingLevels * 12 + s.commanderLevel * 60;
}

export function housingCapacity(s: GameState): number {
  let n = 6;
  for (const b of s.buildings) if (b.typeId === 'habitat' && buildingOperational(b)) n += (buildingDef('habitat').housing ?? 0) * b.level;
  return n;
}
export function population(s: GameState): number {
  // Citizens arrive over time; derived from housing use + commander level.
  return Math.min(housingCapacity(s), 4 + s.commanderLevel * 2 + s.buildings.filter((b) => buildingOperational(b)).length * 2);
}

/* ------------------------------- New game -------------------------------- */

export function generateTerrain(seed = 1337): TerrainKind[] {
  const rnd = mulberry32(seed);
  const tiles: TerrainKind[] = [];
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    const cx = x - GRID / 2, cy = y - GRID / 2;
    const center = Math.hypot(cx, cy) < 3;
    if (center) { tiles.push('grass'); continue; }
    const r = rnd();
    if (r < 0.34) tiles.push('grass');
    else if (r < 0.44) tiles.push('forest');
    else if (r < 0.52) tiles.push('mountain');
    else if (r < 0.60) tiles.push('crystal');
    else if (r < 0.67) tiles.push('ruin');
    else if (r < 0.76) tiles.push(y > GRID - 4 ? 'water' : 'grass');
    else if (r < 0.83) tiles.push('volcano');
    else if (r < 0.90) tiles.push('snow');
    else tiles.push('alien');
  }
  return tiles;
}
export const tileAt = (s: GameState, x: number, y: number) => s.terrain[y * GRID + x];
export const isBuildableTerrain = (t: TerrainKind) => t !== 'water' && t !== 'mountain' && t !== 'volcano';

function makeHero(uid: string, heroId: string): OwnedHero {
  return { uid, heroId, level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 };
}

export function todayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function newGame(): GameState {
  const now = Date.now();
  const state: GameState = {
    version: 1,
    playerName: 'Commander Nova',
    commanderLevel: 1,
    commanderXp: 0,
    resources: emptyResources(),
    capacityBonus: { ...ZERO_RES },
    buildings: [
      { uid: 'b-core', typeId: 'core', x: 7, y: 7, level: 1, status: 'active', endsAt: 0 },
      { uid: 'b-reactor', typeId: 'reactor', x: 9, y: 7, level: 1, status: 'active', endsAt: 0 },
      { uid: 'b-vault', typeId: 'vault', x: 7, y: 9, level: 1, status: 'active', endsAt: 0 },
      { uid: 'b-habitat', typeId: 'habitat', x: 9, y: 9, level: 1, status: 'active', endsAt: 0 },
    ],
    terrain: generateTerrain(),
    heroes: [makeHero('h-rowan', 'rowan'), makeHero('h-lumen', 'lumen')],
    team: ['h-rowan', 'h-lumen'],
    artifacts: [],
    tech: {},
    researchQueue: null,
    ships: {},
    shipyardQueue: null,
    unlockedRealms: ['verdance'],
    colonies: [],
    exploredPlanets: [],
    realmProgress: { verdance: 0 },
    claimedMissions: [],
    nemesis: { name: 'The Hollow Regent', title: 'Exiled Courtier of the Broken Throne', power: 60, wins: 0, losses: 0, streak: 0, lastResult: null },
    chronicle: [],
    journal: [],
    legacy: { shards: 0, ascensions: 0 },
    projects: {},
    bossRushStage: 0,
    saga: { chapter: 0, stage: 'objective', decisions: {}, bossesDefeated: [], ending: '' },
    planetDev: {},
    heroLoyalty: {},
    favHeroes: [],
    bondXp: {},
    council: {},
    heroQuests: {},
    equipment: [],
    heroNemesis: {},
    councilCd: {},
    tourneyStage: 0,
    tourneyHero: '',
    councilChair: '',
    lastElectionDay: 0,
    galCivs: initialGalCivs(),
    galDay: Math.floor(now / 86400000),
    planetOwners: initialPlanetOwners(),
    fleetUpgrades: {},
    formation: 'balanced',
    commanders: {},
    mainCommander: '',
    fleetReadiness: 100,
    fleetGroups: [],
    battleHistory: [],
    proceduralPlanets: [],
    stats: { buildingsBuilt: 4, buildingsUpgraded: 0, heroesRecruited: 2, battlesWon: 0, battlesFought: 0, researchDone: 0, shipsBuilt: 0, planetsExplored: 0, coloniesFounded: 0, artifactsFound: 0, resourcesCollected: 0, heroLevels: 0, alliancePoints: 0 },
    dailyKey: todayKey(),
    dailyClaimBaseline: { buildingsBuilt: 4, buildingsUpgraded: 0, heroesRecruited: 2, battlesWon: 0, battlesFought: 0, researchDone: 0, shipsBuilt: 0, planetsExplored: 0, coloniesFounded: 0, artifactsFound: 0, resourcesCollected: 0, heroLevels: 0, alliancePoints: 0 },
    eventClaimedKey: '',
    alliance: null,
    onboarding: { done: false },
    lastSeenAt: now,
    createdAt: now,
    settings: { sound: true, music: false, animations: true, graphics: 'high', volumeSfx: 70, volumeMusic: 40 },
    nextUid: 100,
  };
  state.capacityBonus = computeCapacity(state);
  return state;
}

/* ------------------------------- Tick ------------------------------------ */

export interface TickEvent { kind: 'building' | 'research' | 'ship' | 'level' | 'realm'; text: string; }

export function commanderXpForLevel(level: number) { return 100 + (level - 1) * 80; }

export function grantCommanderXp(s: GameState, xp: number, events?: TickEvent[]) {
  s.commanderXp += xp;
  while (s.commanderXp >= commanderXpForLevel(s.commanderLevel)) {
    s.commanderXp -= commanderXpForLevel(s.commanderLevel);
    s.commanderLevel += 1;
    gain(s, { credits: 120 * s.commanderLevel, energy: 80 * s.commanderLevel });
    events?.push({ kind: 'level', text: `Commander level ${s.commanderLevel}! Bonus resources granted.` });
  }
}

/**
 * Advance production + timed completions. `dtCapSeconds` bounds offline gains.
 * Returns human-readable completion events for toasts.
 */
export function tick(s: GameState, now = Date.now(), dtCapSeconds = 8 * 3600): TickEvent[] {
  const events: TickEvent[] = [];
  const dt = Math.min(Math.max(0, (now - s.lastSeenAt) / 1000), dtCapSeconds);
  if (dt > 0.5) {
    const pps = productionPerSecond(s);
    (Object.entries(pps) as [keyof Resources, number][]).forEach(([r, v]) => {
      if (v > 0) gain(s, { [r]: v * dt } as Partial<Resources>);
    });
    if ((pps.credits ?? 0) < 0) s.resources.credits = Math.max(0, s.resources.credits + (pps.credits ?? 0) * dt);
    // V13: fleet readiness regenerates over time (logistics commander doubles it)
    const regen = 2 * (dt / 3600) * (logisticsDiscount(s) > 0 ? 2 : 1);
    s.fleetReadiness = Math.min(100, (s.fleetReadiness ?? 100) + regen);
    colonyTickHourly(s, dt / 3600);
    loyaltyTickHourly(s, dt / 3600);
  }
  // realm unlocks (checked after completions below too)
  const checkRealms = () => {
    for (const r of REALMS) {
      if (!s.unlockedRealms.includes(r.id) && r.unlock(s)) {
        s.unlockedRealms.push(r.id);
        events.push({ kind: 'realm', text: `🌀 New dimension discovered: ${r.name}!` });
      }
    }
  };
  checkRealms();
  // V12: advance the galactic civilization simulation (daily, deterministic, catch-up capped)
  {
    const targetDay = Math.floor(now / 86400000);
    if (typeof s.galDay !== 'number') { s.galDay = targetDay; }
    let steps = Math.min(Math.max(0, targetDay - s.galDay), 7);
    if (targetDay - s.galDay > 7) s.galDay = targetDay - 7;
    while (steps > 0) { advanceGalacticDay(s, s.galDay); colonyDailyEvent(s, s.galDay); s.galDay++; steps--; }
  }

  for (const b of s.buildings) {
    if (b.status === 'constructing' && b.endsAt > 0 && b.endsAt <= now) {
      if (b.pendingLevel !== undefined) { b.level = b.pendingLevel; delete b.pendingLevel; }
      b.status = 'active'; b.endsAt = 0;
      events.push({ kind: 'building', text: `${buildingDef(b.typeId).icon} ${buildingDef(b.typeId).name} Lv.${b.level} complete!` });
    }
  }
  if (s.researchQueue && s.researchQueue.endsAt <= now) {
    const id = s.researchQueue.techId;
    s.tech[id] = (s.tech[id] ?? 0) + 1;
    s.stats.researchDone += 1;
    s.researchQueue = null;
    grantCommanderXp(s, 30, events);
    events.push({ kind: 'research', text: `🧪 Research complete: ${techDef(id).name}` });
  }
  if (s.shipyardQueue && s.shipyardQueue.endsAt <= now) {
    const id = s.shipyardQueue.shipId;
    s.ships[id] = (s.ships[id] ?? 0) + 1;
    s.stats.shipsBuilt += 1;
    s.shipyardQueue = null;
    events.push({ kind: 'ship', text: `${shipDef(id).icon} ${shipDef(id).name} launched! Fleet power ${fleetPower(s)}.` });
  }
  checkRealms();
  s.capacityBonus = computeCapacity(s);
  s.lastSeenAt = now;
  // daily rollover
  const tk = todayKey(new Date(now));
  if (s.dailyKey !== tk) {
    s.dailyKey = tk;
    s.dailyClaimBaseline = { ...s.stats };
  }
  return events;
}

/* ------------------------------- Heroes ---------------------------------- */

export function xpForLevel(level: number) { return 40 + (level - 1) * 25; }

export function heroStats(s: GameState, h: OwnedHero) {
  const def = heroDef(h.heroId);
  const lvlMult = 1 + (h.level - 1) * 0.22;
  const starMult = 1 + (h.stars - 1) * 0.35;
  let combatBonus = 1;
  if (h.artifactId) {
    const art = s.artifacts.find((a) => a.artifactId === h.artifactId);
    if (art) combatBonus += (artifactDef(art.artifactId).combatBonus * (1 + (art.level - 1) * 0.35)) / 100;
  }
  combatBonus += artifactBonuses(s).combat / 200; // half of global artifact bonus also applies
  combatBonus *= 1 + (s.tech['mil-1'] ?? 0) * 0.08 + (s.tech['mil-2'] ?? 0) * 0.14;
  combatBonus *= 1 + (heroLoyaltyOf(s, h.uid) - 50) * 0.001; // V17 loyalty: ±5% at extremes (50 = neutral)
  const m = lvlMult * starMult;
  const skillMult = 1 + (h.skillLevel - 1) * 0.06; // skill training genuinely raises output
  const raw = {
    hp: Math.round(def.base.hp * m * skillMult * (combatBonus > 1 ? 1 + (combatBonus - 1) * 0.5 : 1)),
    atk: Math.round(def.base.atk * m * combatBonus * skillMult),
    def: Math.round(def.base.def * m * (1 + (combatBonus - 1) * 0.4)),
    spd: Math.round(def.base.spd * (1 + (h.level - 1) * 0.02)),
  };
  const mods = heroStatMods(s, h);
  return {
    hp: Math.max(1, Math.round(raw.hp * mods.hp)),
    atk: Math.max(1, Math.round(raw.atk * mods.atk)),
    def: Math.max(1, Math.round(raw.def * mods.def)),
    spd: Math.max(1, Math.round(raw.spd * mods.spd)),
  };
}

export function grantHeroXp(s: GameState, h: OwnedHero, xp: number): boolean {
  let leveled = false;
  h.xp += xp;
  while (h.xp >= xpForLevel(h.level) && h.level < 100) { // hero sprint: level cap 1..100
    h.xp -= xpForLevel(h.level);
    h.level += 1;
    leveled = true;
    s.stats.heroLevels += 1;
  }
  return leveled;
}

/** Weighted summon. Returns the hero def id granted. */
export function rollHero(rng: () => number = Math.random): string {
  const total = Object.values(RARITY_WEIGHT).reduce((a, b) => a + b, 0);
  let r = rng() * total;
  let rarity = 'Common';
  for (const [rar, w] of Object.entries(RARITY_WEIGHT)) { r -= w; if (r <= 0) { rarity = rar; break; } }
  const pool = HEROES.filter((h) => h.rarity === rarity);
  return pool[Math.floor(rng() * pool.length)].id;
}

export const SUMMON_COST: Cost[] = [{ resource: 'credits', amount: 300 }, { resource: 'crystals', amount: 60 }];
export const SUMMON10_COST: Cost[] = [{ resource: 'credits', amount: 2400 }, { resource: 'crystals', amount: 480 }];
export const LEGEND_SUMMON_COST: Cost[] = [{ resource: 'credits', amount: 400 }, { resource: 'crystals', amount: 80 }, { resource: 'darkEnergy', amount: 20 }];

/** Weighted roll within the Legends prototype roster (rarity-weighted like classic summons). */
export function rollLegend(rng: () => number = Math.random): string {
  const weights = LEGEND_HEROES.map((h) => ({ h, w: RARITY_WEIGHT[h.rarity] ?? 5 }));
  const total = weights.reduce((a, x) => a + x.w, 0);
  let r = rng() * total;
  for (const x of weights) { r -= x.w; if (r <= 0) return x.h.id; }
  return LEGEND_HEROES[LEGEND_HEROES.length - 1].id;
}

export function evolutionCost(h: OwnedHero): Cost[] {
  // Duplicate copies are represented by spending fragments + rare matter.
  return [
    { resource: 'fragments', amount: 20 * h.stars },
    { resource: 'rareMatter', amount: 15 * h.stars },
    { resource: 'credits', amount: 400 * h.stars },
  ];
}

/** Synergy: heroes sharing a tag on the team grant a small team-wide bonus (surfaced in UI + combat). */
export function synergyBonus(s: GameState): { pairs: number; pct: number; tags: string[] } {
  const tags = s.team.map((uid) => s.heroes.find((h) => h.uid === uid)).filter(Boolean).map((h) => heroDef(h!.heroId).synergyTag);
  const counts = tags.reduce<Record<string, number>>((a, t) => { a[t] = (a[t] ?? 0) + 1; return a; }, {});
  const matched = Object.entries(counts).filter(([, n]) => n >= 2).map(([t]) => t);
  return { pairs: matched.length, pct: matched.length * 10, tags: matched };
}

/* ------------------------------- Combat ---------------------------------- */

export function kitUnlocksFor(h: OwnedHero): { s2: boolean; s3: boolean; ult: boolean } {
  return { s2: h.skillLevel >= 2, s3: masteryRankOf(h) >= 3, ult: masteryRankOf(h) >= 2 || !!h.awakened };
}
function toUnit(s: GameState, h: OwnedHero): CombatUnit {
  const def = heroDef(h.heroId);
  const base = heroStats(s, h);
  const kit = kitOf(h.heroId);
  let st = { ...base };
  let emoji = def.emoji;
  let formName: string | undefined;
  let formActive = false;
  if (kit) {
    const startForm = kit.forms.find((f) => f.trigger === 'start');
    if (startForm) {
      st = {
        hp: Math.max(1, Math.round(st.hp * (1 + startForm.hpPct / 100))),
        atk: Math.max(1, Math.round(st.atk * (1 + startForm.atkPct / 100))),
        def: Math.max(1, Math.round(st.def * (1 + startForm.defPct / 100))),
        spd: Math.max(1, Math.round(st.spd * (1 + startForm.spdPct / 100))),
      };
      emoji = startForm.emoji;
      formName = startForm.name;
      formActive = true;
    }
    if (kit.mechanic === 'glass-cannon') {
      st = { ...st, atk: Math.round(st.atk * 1.2), hp: Math.max(1, Math.round(st.hp * 0.85)) };
    }
  }
  const unlocks = kitUnlocksFor(h);
  return {
    name: def.name, emoji, color: def.color, hp: st.hp, maxHp: st.hp, atk: st.atk, def: st.def, spd: st.spd,
    skillName: def.skillName, passiveKind: def.passiveKind ?? kit?.passiveKind, quip: def.quip, heroClass: def.heroClass,
    side: 'player', heroUid: h.uid,
    kit, kitS2: kit ? unlocks.s2 : undefined, kitS3: kit ? unlocks.s3 : undefined, kitUlt: kit ? unlocks.ult : undefined,
    ultEmpowered: kit ? !!h.awakened : undefined, energy: kit ? 15 : undefined, shield: kit ? 0 : undefined,
    formActive: kit ? formActive : undefined, formName, dna: dnaOf(def), mechStacks: kit ? 0 : undefined, atkCount: kit ? 0 : undefined,
  };
}

export function teamUnits(s: GameState): CombatUnit[] {
  const syn = synergyBonus(s);
  const hasCommander = s.team.some((uid) => {
    const h = s.heroes.find((x) => x.uid === uid);
    return h && heroDef(h.heroId).passiveKind === 'command';
  });
  const baseUnits = s.team
    .map((uid) => s.heroes.find((h) => h.uid === uid))
    .filter(Boolean)
    .map((h) => {
      const u = toUnit(s, h!);
      const def = heroDef(h!.heroId);
      if (syn.pairs > 0) { u.atk = Math.round(u.atk * (1 + syn.pct / 100)); u.hp = u.maxHp = Math.round(u.hp * (1 + syn.pct / 200)); }
      if (hasCommander && def.passiveKind !== 'command') u.atk = Math.round(u.atk * 1.15);
      const bb = bondModsFor(s, h!.heroId);
      if (bb.atkPct) u.atk = Math.max(1, Math.round(u.atk * (1 + bb.atkPct / 100)));
      if (bb.hpPct) { u.maxHp = Math.max(1, Math.round(u.maxHp * (1 + bb.hpPct / 100))); u.hp = u.maxHp; }
      return u;
    });
  // Infinite Multiverse M3: evolved pair bonds (friendship/rivalry/conflict…)
  const units = baseUnits;
  const pairMods = new Map<string, { atk: number; hp: number }>();
  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i]; const b = units[j];
      if (!a.heroUid || !b.heroUid) continue;
      const rel = bondRelation(s, a.heroUid, b.heroUid);
      const add = (uid: string, atk: number, hp: number) => {
        const cur = pairMods.get(uid) ?? { atk: 0, hp: 0 };
        cur.atk += atk; cur.hp += hp;
        pairMods.set(uid, cur);
      };
      if (rel.kind === 'Conflict') { add(a.heroUid, -4, 0); add(b.heroUid, -4, 0); }
      else if (rel.kind === 'Rivalry') { add(a.heroUid, 3, -2); add(b.heroUid, 3, -2); }
      else if (rel.kind === 'Mentorship') {
        add(a.heroUid, 1, 0); add(b.heroUid, 1, 0);
        if (rel.menteeUid) add(rel.menteeUid, 0, 4);
      } else if (rel.kind === 'Friendship' || rel.kind === 'Trust') {
        const bonus = 2 + (rel.xp >= 120 ? 1 : 0) + (rel.xp >= 250 ? 1 : 0) + (rel.xp >= 400 ? 1 : 0);
        add(a.heroUid, bonus, 0); add(b.heroUid, bonus, 0);
      }
      if (rel.xp >= 150 && (rel.kind === 'Friendship' || rel.kind === 'Trust' || rel.kind === 'Mentorship')) {
        a.comboWith = b.heroUid; b.comboWith = a.heroUid;
        const name = comboNameFor(a.heroClass ?? '', b.heroClass ?? '');
        a.comboName = name; b.comboName = name;
      }
    }
  }
  for (const u of units) {
    const m = pairMods.get(u.heroUid ?? '');
    if (!m) continue;
    const atkC = Math.max(-10, Math.min(10, m.atk));
    const hpC = Math.max(-8, Math.min(8, m.hp));
    u.atk = Math.max(1, Math.round(u.atk * (1 + atkC / 100)));
    if (hpC !== 0) { u.maxHp = Math.max(1, Math.round(u.maxHp * (1 + hpC / 100))); u.hp = u.maxHp; }
  }
  return units;
}

export function enemyTeamForRealm(s: GameState, realmId: string, node: number, rng: () => number): CombatUnit[] {
  const realm = realmDef(realmId);
  const isBoss = node >= 5;
  const base = isBoss ? realm.boss : realm.enemies[node % realm.enemies.length];
  const partySize = isBoss ? 3 : Math.min(3, 1 + Math.floor(node / 2) + (rng() < 0.4 ? 1 : 0));
  const units: CombatUnit[] = [];
  for (let i = 0; i < partySize; i++) {
    const e = i === 0 ? base : realm.enemies[Math.floor(rng() * realm.enemies.length)];
    const scale = 1 + (realmProgressOf(s, realmId)) * 0.12 + (isBoss && i > 0 ? -0.25 : 0);
    const power = e.power * scale;
    const hp = Math.round(power * 3.2), atk = Math.round(power * 0.16), def = Math.round(power * 0.07), spd = Math.round(6 + rng() * 9);
    units.push({ name: e.name, emoji: e.emoji, color: realm.accent, hp, maxHp: hp, atk, def, spd, skillName: 'Realm Assault', heroClass: REALM_CLASS[realmId] ?? 'Warrior', side: 'enemy' });
  }
  return units;
}

export function realmProgressOf(s: GameState, realmId: string) { return s.realmProgress[realmId] ?? 0; }

/**
 * Real turn-based auto-battle: speed-ordered rounds, skills every 3rd round,
 * damage = atk * variance - def mitigation. Deterministic for a given seed.
 */
export function simulateBattle(player: CombatUnit[], enemy: CombatUnit[], seed = 42): BattleResult {
  const rng = mulberry32(seed);
  const P = player.map((u) => ({ ...u }));
  const E = enemy.map((u) => ({ ...u }));
  const log: BattleResult['log'] = [];
  const snapshots: { p: number[]; e: number[] }[] = [];
  const snap = () => snapshots.push({ p: P.map((u) => Math.max(0, u.hp)), e: E.map((u) => Math.max(0, u.hp)) });
  const pushLog = (round: number, text: string) => { log.push({ round, text }); snap(); };
  let round = 0;
  const usedCombos = new Set<string>();
  const alive = (arr: CombatUnit[]) => arr.filter((u) => u.hp > 0);
  // ---- Supreme combat kit helpers (v25): inert on kit-less units ----
  const teamOf = (u: CombatUnit) => (u.side === 'player' ? P : E);
  const foesOf = (u: CombatUnit) => alive(u.side === 'player' ? E : P);
  const gainEnergy = (u: CombatUnit, amt: number) => {
    if (!u.kit) return;
    const m = u.kit.mechanic === 'combo-master' ? 2 : u.kit.mechanic === 'overcharge' ? 1.5 : 1;
    u.energy = Math.min(100, Math.round((u.energy ?? 0) + amt * m));
  };
  const effAtk = (u: CombatUnit) => {
    let a = u.atk;
    if (u.passiveKind === 'rage' && u.hp < u.maxHp * 0.5) a *= 1.5;
    if (u.kit?.mechanic === 'berserker' && u.hp < u.maxHp * 0.5) a *= 1.3;
    if (u.kit?.mechanic === 'momentum') a *= 1 + Math.min(30, (u.mechStacks ?? 0) * 2) / 100;
    if (u.weakRounds) a *= 0.75;
    if (u.buffRounds && u.buffPct) a *= 1 + u.buffPct / 100;
    return Math.max(1, Math.round(a));
  };
  const dealToTarget = (target: CombatUnit, rawDmg: number, source?: CombatUnit): number => {
    let dmg = Math.max(0, Math.round(rawDmg));
    if (dmg <= 0 || target.hp <= 0) return 0;
    gainEnergy(target, 4);
    if (target.kit?.mechanic === 'death-phase' && dmg >= target.hp + (target.shield ?? 0) && rng() < 0.35) {
      pushLog(round, `🌑 ${target.emoji} ${target.name} phases out of a killing blow — unwritten, unharmed.`);
      return 0;
    }
    const shielded = Math.min(target.shield ?? 0, dmg);
    target.shield = (target.shield ?? 0) - shielded;
    let rem = dmg - shielded;
    let dealt = shielded;
    if (rem >= target.hp && target.hp > 0 && target.passiveKind === 'deathcheat' && !target.deathCheated) {
      target.deathCheated = true;
      dealt += target.hp - 1;
      target.hp = 1;
      rem = 0;
      pushLog(round, `🔮 ${target.emoji} ${target.name} survives a fatal blow at 1 HP — the prophecy is spent.`);
    }
    if (rem > 0) { target.hp -= rem; dealt += rem; }
    if (source && source.hp > 0 && dealt > 0) {
      if (target.kit?.mechanic === 'thorns') source.hp = Math.max(0, source.hp - Math.max(1, Math.round(dealt * 0.15)));
      if (target.counterFlag && target.counterFlag > 0) {
        target.counterFlag -= 1;
        source.hp = Math.max(0, source.hp - Math.max(1, Math.round(dealt * 0.5)));
      }
    }
    return dealt;
  };
  const maybeIgnite = (attacker: CombatUnit, target: CombatUnit) => {
    if (attacker.kit?.mechanic !== 'ignite' || target.hp <= 0) return;
    attacker.atkCount = (attacker.atkCount ?? 0) + 1;
    if (attacker.atkCount % 3 === 0) {
      target.dotAmt = Math.max(target.dotAmt ?? 0, Math.max(3, Math.round(effAtk(attacker) * 0.08)));
      target.dotRounds = 3;
      pushLog(round, `🔥 ${attacker.emoji} ${attacker.name}'s attack ignites ${target.name}!`);
    }
  };
  const kitHit = (attacker: CombatUnit, target: CombatUnit, mult: number, opts?: { pierce?: boolean }): number => {
    if (!target || target.hp <= 0) return 0;
    const wasAlive = target.hp > 0;
    const defMit = (opts?.pierce ? target.def * 0.25 : target.def * 0.5) * (attacker.passiveKind === 'pierce' ? 0.9 : 1);
    const platingMult = target.passiveKind === 'plating' ? 0.75 : 1;
    let m = mult;
    if (attacker.kit?.mechanic === 'executioner' && target.hp < target.maxHp * 0.3) m *= 1.25;
    if (attacker.kit?.mechanic === 'sniper' && target.hp >= target.maxHp) m *= 1.15;
    if (attacker.kit?.mechanic === 'shadowbane' && ((target.dna ?? []).includes('Shadow') || target.heroClass === 'Cosmic Entity')) m *= 1.2;
    const vuln = target.vulnRounds ? 1.2 : 1;
    const raw = Math.max(1, Math.round((effAtk(attacker) * m - defMit) * (0.9 + rng() * 0.3) * platingMult * classAdvantage(attacker.heroClass, target.heroClass) * vuln));
    const dealt = dealToTarget(target, raw, attacker);
    gainEnergy(attacker, 3);
    maybeIgnite(attacker, target);
    if (attacker.kit?.mechanic === 'vampire' && dealt > 0) attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(dealt * 0.1));
    if (attacker.kit?.mechanic === 'leech-kill' && dealt > 0 && target.hp <= 0) attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(attacker.maxHp * 0.1));
    if (wasAlive && target.hp <= 0) pushLog(round, `💀 ${target.name} has fallen!`);
    return dealt;
  };
  const healUnit = (u: CombatUnit, amt: number) => { if (u.hp > 0) u.hp = Math.min(u.maxHp, u.hp + Math.max(0, Math.round(amt))); };
  const shieldUnit = (u: CombatUnit, amt: number) => { u.shield = Math.min(u.maxHp, (u.shield ?? 0) + Math.max(0, Math.round(amt))); };
  const weakestFoe = (u: CombatUnit) => [...foesOf(u)].sort((a, b) => a.hp - b.hp)[0];
  const strongestFoe = (u: CombatUnit) => [...foesOf(u)].sort((a, b) => b.hp - a.hp)[0] ?? weakestFoe(u);
  const fireDefensive = (unit: CombatUnit) => {
    const kit = unit.kit!;
    const def = kit.defensive;
    const allies = alive(teamOf(unit));
    const foes = foesOf(unit);
    const e = unit.emoji; const nm = unit.name;
    switch (def.kind) {
      case 'barrier': { const amt = Math.round(unit.maxHp * 0.3); shieldUnit(unit, amt); pushLog(round, `🛡️ ${e} ${nm} triggers ${def.name} — a barrier of ${amt} absorbs incoming hits.`); break; }
      case 'second-wind': { const amt = Math.round(unit.maxHp * 0.35); healUnit(unit, amt); pushLog(round, `🛡️ ${e} ${nm} triggers ${def.name} — recovering ${amt} HP.`); break; }
      case 'phase': unit.dodgeBuff = 3; pushLog(round, `🛡️ ${e} ${nm} triggers ${def.name} — untouchable for the next attacks.`); break;
      case 'counter': unit.counterFlag = 2; pushLog(round, `🛡️ ${e} ${nm} triggers ${def.name} — the next hits are answered in kind.`); break;
      case 'aegis': for (const a of allies) shieldUnit(a, a.maxHp * 0.12); pushLog(round, `🛡️ ${e} ${nm} triggers ${def.name} — the whole team is shielded.`); break;
      case 'venom-ward': for (const f of foes) f.weakRounds = Math.max(f.weakRounds ?? 0, 2); pushLog(round, `🛡️ ${e} ${nm} triggers ${def.name} — enemies falter, attacks weakened.`); break;
    }
  };
  const secondaryReady = (unit: CombatUnit, target: CombatUnit): boolean => {
    const allies = alive(teamOf(unit));
    const weakAlly = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    switch (unit.kit!.secondary.kind) {
      case 'execute': return target.hp < target.maxHp * 0.3;
      case 'mark': return !target.vulnRounds;
      case 'shred': return (target.vulnRounds ?? 0) < 3;
      case 'leech': return unit.hp < unit.maxHp * 0.7;
      case 'double-strike': return round % 2 === 1;
      case 'barrage': return foesOf(unit).length >= 2;
      case 'shield-ally': return !!weakAlly && weakAlly.hp < weakAlly.maxHp * 0.7;
      case 'weaken': return !target.weakRounds;
      case 'siphon-energy': return (unit.energy ?? 0) < 100;
      case 'guaranteed-crit': return round % 2 === 0;
      default: return false;
    }
  };
  const fireSecondary = (unit: CombatUnit, target: CombatUnit) => {
    const sec = unit.kit!.secondary;
    const e = unit.emoji; const nm = unit.name;
    const logDmg = (d: number, extra = '') => pushLog(round, `${e} ${nm} uses ${sec.name} on ${target.name} for ${d} damage!${extra}`);
    switch (sec.kind) {
      case 'execute': logDmg(kitHit(unit, target, 1.3)); break;
      case 'mark': { const d = kitHit(unit, target, 1.0); target.vulnRounds = Math.max(target.vulnRounds ?? 0, 2); logDmg(d, ' Marked (+20% damage taken).'); break; }
      case 'shred': { const d = kitHit(unit, target, 1.1); target.vulnRounds = Math.max(target.vulnRounds ?? 0, 3); logDmg(d, ' Defense shredded.'); break; }
      case 'leech': { const d = kitHit(unit, target, 1.1); healUnit(unit, d * 0.5); logDmg(d, ` Draining ${Math.round(d * 0.5)} HP.`); break; }
      case 'double-strike': { const d1 = kitHit(unit, target, 1.0); const d2 = target.hp > 0 ? kitHit(unit, target, 0.6) : 0; logDmg(d1 + d2, d2 ? ' Two strikes!' : ''); break; }
      case 'barrage': { const d1 = kitHit(unit, target, 1.0); const second = [...foesOf(unit)].sort((a, b) => a.hp - b.hp)[0]; const d2 = second && second !== target ? kitHit(unit, second, 0.5) : 0; logDmg(d1 + d2, d2 ? ` Plus ${d2} to ${second.name}.` : ''); break; }
      case 'shield-ally': { const allies = alive(teamOf(unit)); const wa = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]; if (wa) { shieldUnit(wa, wa.maxHp * 0.15); pushLog(round, `${e} ${nm} uses ${sec.name} — ${wa.name} gains a shield.`); } break; }
      case 'weaken': { const d = kitHit(unit, target, 0.9); target.weakRounds = Math.max(target.weakRounds ?? 0, 2); logDmg(d, ' Attack weakened.'); break; }
      case 'siphon-energy': { const d = kitHit(unit, target, 1.0); gainEnergy(unit, 12); logDmg(d, ' Siphoning energy.'); break; }
      case 'guaranteed-crit': logDmg(kitHit(unit, target, 1.45), ' CRITICAL!'); break;
    }
  };
  const fireSpecial1 = (unit: CombatUnit, target: CombatUnit) => {
    const kit = unit.kit!;
    const e = unit.emoji; const nm = unit.name;
    const skill = unit.skillName;
    const logHit = (d: number, extra = '') => pushLog(round, `${e} ${nm} unleashes ${skill} on ${target.name} for ${d} damage!${extra}`);
    const alliesAlive = () => alive(teamOf(unit));
    switch (kit.special1Kind) {
      case 'heavy': logHit(kitHit(unit, target, 1.8)); break;
      case 'pierce': logHit(kitHit(unit, target, 1.6, { pierce: true })); break;
      case 'drain': { const d = kitHit(unit, target, 1.6); healUnit(unit, unit.maxHp * 0.1); logHit(d, ` Restoring ${Math.round(unit.maxHp * 0.1)} HP.`); break; }
      case 'mend': { const wa = [...alliesAlive()].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]; const amt = Math.round(effAtk(unit) * 1.6); if (wa) healUnit(wa, amt); pushLog(round, `${e} ${nm} unleashes ${skill} — heals ${wa?.name ?? 'the team'} for ${amt}.`); break; }
      case 'mend-all': case 'mend-cleanse': {
        const amt = Math.round(effAtk(unit) * (kit.special1Kind === 'mend-all' ? 1.1 : 1.3));
        for (const a of alliesAlive()) { healUnit(a, amt); if (kit.special1Kind === 'mend-cleanse') { a.dotRounds = 0; a.dotAmt = 0; a.vulnRounds = 0; a.weakRounds = 0; } }
        pushLog(round, `${e} ${nm} unleashes ${skill} — heals the whole team for ${amt}${kit.special1Kind === 'mend-cleanse' ? ' and cleanses lingering effects' : ''}.`); break; }
      case 'cleave': { const d = kitHit(unit, target, 1.7); const second = [...foesOf(unit)].sort((a, b) => a.hp - b.hp)[0]; const d2 = second && second !== target ? kitHit(unit, second, 1.0) : 0; logHit(d + d2, d2 ? ` Cleaving ${second.name} for ${d2}.` : ''); break; }
      case 'execute': { const mult = target.hp < target.maxHp * 0.5 ? 2.2 : 1.5; const d = kitHit(unit, target, mult); healUnit(unit, d * 0.1); logHit(d); break; }
      case 'scaling': logHit(kitHit(unit, target, Math.min(3.5, 1.2 + round * 0.15))); break;
      case 'reckless': { const d = kitHit(unit, target, 2.2); const burn = Math.round(unit.maxHp * 0.1); unit.hp = Math.max(1, unit.hp - burn); logHit(d, ` The recoil burns for ${burn}.`); break; }
      case 'rally': for (const a of alliesAlive()) { a.buffRounds = 2; a.buffPct = 15; } pushLog(round, `${e} ${nm} unleashes ${skill} — the team surges (+15% ATK, 2 rounds).`); break;
      case 'rally-strike': { const d = kitHit(unit, target, 1.4); for (const a of alliesAlive()) { a.buffRounds = 2; a.buffPct = 10; } logHit(d, ' The team is rallied (+10% ATK).'); break; }
      case 'mark': { const d = kitHit(unit, target, 1.3); target.vulnRounds = Math.max(target.vulnRounds ?? 0, 3); logHit(d, ' Weakness revealed (+20% damage taken).'); break; }
      case 'shield-self': { const d = kitHit(unit, target, 1.2); shieldUnit(unit, unit.maxHp * 0.2); logHit(d, ' Guard raised.'); break; }
      case 'shield-all': { for (const a of alliesAlive()) shieldUnit(a, a.maxHp * 0.12); const d = kitHit(unit, target, 0.8); logHit(d, ' The team is shielded.'); break; }
      case 'repair': { healUnit(unit, unit.maxHp * 0.3); shieldUnit(unit, unit.maxHp * 0.1); pushLog(round, `${e} ${nm} unleashes ${skill} — self-repair in progress.`); break; }
      case 'haste-ally': {
        const allies = alliesAlive();
        const star = [...allies].sort((a, b) => effAtk(b) - effAtk(a))[0] ?? unit;
        const foe = weakestFoe(unit);
        const dAlly = foe ? kitHit(star, foe, 1.0) : 0;
        const dSelf = kitHit(unit, target, 0.8);
        pushLog(round, `${e} ${nm} unleashes ${skill} — drives ${star.name} to strike again for ${dAlly}, then hits for ${dSelf}.`); break; }
      case 'revive': {
        const amt = Math.round(effAtk(unit) * 0.9);
        for (const a of alliesAlive()) healUnit(a, amt);
        let extra = '';
        if (!unit.usedRevive) {
          const dead = teamOf(unit).find((x) => x.hp <= 0);
          if (dead) { dead.hp = Math.round(dead.maxHp * 0.35); unit.usedRevive = true; extra = ` ${dead.name} is REVIVED at 35%!`; }
        }
        pushLog(round, `${e} ${nm} unleashes ${skill} — the team blooms (+${amt} HP).${extra}`); break; }
      case 'decimate-heal': { const d = kitHit(unit, target, 2.0); const amt = Math.round(effAtk(unit) * 0.3); for (const a of alliesAlive()) healUnit(a, amt); logHit(d, ` Reality knit back: team +${amt} HP.`); break; }
      case 'aoe': { let total = 0; for (const f of [...foesOf(unit)]) total += kitHit(unit, f, 1.1); pushLog(round, `${e} ${nm} unleashes ${skill} on the whole enemy team for ${total} damage!`); break; }
      default: logHit(kitHit(unit, target, 1.8)); break;
    }
  };
  const fireSpecial2 = (unit: CombatUnit, target: CombatUnit) => {
    const s2 = unit.kit!.special2;
    const e = unit.emoji; const nm = unit.name;
    const allies = alive(teamOf(unit));
    const foes = foesOf(unit);
    const logLine = (txt: string) => pushLog(round, `${e} ${nm} unleashes ${s2.name} — ${txt}`);
    switch (s2.kind) {
      case 'aoe': { let total = 0; for (const f of [...foes]) total += kitHit(unit, f, 0.95); logLine(`hits the whole enemy team for ${total} damage.`); break; }
      case 'heal-all': { const amt = Math.round(effAtk(unit) * 1.2); for (const a of allies) healUnit(a, amt); logLine(`heals the whole team for ${amt} each.`); break; }
      case 'shield-all': for (const a of allies) shieldUnit(a, a.maxHp * 0.15); logLine('shields the whole team.'); break;
      case 'debuff-all': { for (const f of foes) { f.vulnRounds = Math.max(f.vulnRounds ?? 0, 2); f.weakRounds = Math.max(f.weakRounds ?? 0, 2); } const d = kitHit(unit, target, 0.4); logLine(`weakens every enemy and strikes ${target.name} for ${d}.`); break; }
      case 'poison': { const t = strongestFoe(unit); if (t) { const d = kitHit(unit, t, 1.0); if (t.hp > 0) { t.dotAmt = Math.max(t.dotAmt ?? 0, Math.round(effAtk(unit) * 0.35)); t.dotRounds = 3; } logLine(` Longer injustices: ${t.name} suffers for ${d} now, more later.`); } break; }
      case 'single-nuke': { const t = strongestFoe(unit); if (t) logLine(`crushes ${t.name} for ${kitHit(unit, t, 1.9)} damage.`); break; }
      case 'strip-shield': { target.shield = 0; target.vulnRounds = Math.max(target.vulnRounds ?? 0, 2); logLine(`strips ${target.name}'s guard and strikes for ${kitHit(unit, target, 1.2)}.`); break; }
    }
  };
  const fireSpecial3 = (unit: CombatUnit, target: CombatUnit) => {
    const s3 = unit.kit!.special3;
    const e = unit.emoji; const nm = unit.name;
    const allies = alive(teamOf(unit));
    const foes = foesOf(unit);
    const logLine = (txt: string) => pushLog(round, `${e} ${nm} unleashes ${s3.name} — ${txt}`);
    switch (s3.kind) {
      case 'burst': { const d = kitHit(unit, target, 2.0); target.vulnRounds = Math.max(target.vulnRounds ?? 0, 2); logLine(`bursts ${target.name} for ${d}.`); break; }
      case 'rain': { let total = 0; for (const f of [...foes]) total += kitHit(unit, f, 1.05); logLine(`rains down on the enemy team for ${total}.`); break; }
      case 'drain': { const d = kitHit(unit, target, 1.6); healUnit(unit, d * 0.4); logLine(`drains ${target.name} for ${d} and mends itself.`); break; }
      case 'guardian': shieldUnit(unit, unit.maxHp * 0.35); healUnit(unit, unit.maxHp * 0.15); logLine('raises an immense guard.'); break;
      case 'haste-energy': for (const a of allies) { gainEnergy(a, 30); a.spd += 2; } logLine('overcharges the whole team (+30 energy, +2 SPD).'); break;
      case 'execute-burst': { const mult = target.hp < target.maxHp * 0.4 ? 2.6 : 1.5; logLine(`executes ${target.name} for ${kitHit(unit, target, mult)}.`); break; }
      case 'repair': healUnit(unit, unit.maxHp * 0.35); shieldUnit(unit, unit.maxHp * 0.15); logLine('full self-repair.'); break;
    }
  };
  const fireUltimate = (unit: CombatUnit) => {
    const kit = unit.kit!;
    const kind = kit.ultimate?.kind ?? 'nova-all';
    const ultName = ultimateNameOf(heroDef(kit.heroId));
    const emp = unit.ultEmpowered || unit.formActive ? 1.25 : 1;
    const e = unit.emoji; const nm = unit.name;
    const foes = foesOf(unit);
    const allies = alive(teamOf(unit));
    const logLine = (txt: string) => pushLog(round, `💥 ULTIMATE — ${e} ${nm} unleashes “${ultName}” — ${txt}`);
    switch (kind) {
      case 'nova-all': { let total = 0; for (const f of [...foes]) total += kitHit(unit, f, 1.5 * emp); logLine(`the whole enemy team takes ${total} damage!`); break; }
      case 'apex-single': { const t = strongestFoe(unit); if (t) logLine(`${t.name} takes ${kitHit(unit, t, 3.0 * emp)} damage!`); break; }
      case 'storm-hits': { let total = 0; for (let i = 0; i < 5; i++) { const live = foesOf(unit); if (!live.length) break; total += kitHit(unit, live[Math.floor(rng() * live.length)], 0.8 * emp); } logLine(`five strikes hammer the enemy line for ${total}.`); break; }
      case 'heal-nova': { const amt = Math.round(effAtk(unit) * 1.2 * emp); for (const a of allies) healUnit(a, amt); let total = 0; for (const f of [...foes]) total += kitHit(unit, f, 0.7 * emp); logLine(`the team is restored (+${amt}) and the enemy line breaks for ${total}.`); break; }
      case 'doom-dot': { let total = 0; for (const f of [...foes]) { total += kitHit(unit, f, 1.0 * emp); if (f.hp > 0) { f.dotAmt = Math.max(f.dotAmt ?? 0, Math.round(effAtk(unit) * 0.3 * emp)); f.dotRounds = 3; } } logLine(`doom settles over the enemy team (${total} now, more coming).`); break; }
      case 'barrage-guard': { let total = 0; for (const f of [...foes]) total += kitHit(unit, f, 1.2 * emp); shieldUnit(unit, unit.maxHp * 0.25); logLine(`a barrage breaks the enemy line (${total}) as ${nm} digs in behind a guard.`); break; }
    }
  };
  const kitAct = (unit: CombatUnit, target: CombatUnit, useSkillNow: boolean): boolean => {
    const kit = unit.kit!;
    const e = unit.emoji; const nm = unit.name;
    if (!unit.usedSignature) {
      unit.usedSignature = true;
      const sig = kit.signature;
      if (sig.kind === 'opener-nuke') pushLog(round, `⚡ ${e} ${nm} unleashes ${sig.name} on ${target.name} for ${kitHit(unit, target, 1.7)} damage!`);
      else if (sig.kind === 'ambush') pushLog(round, `⚡ ${e} ${nm} unleashes ${sig.name} on ${target.name} for ${kitHit(unit, target, 2.0)} damage!`);
      else if (sig.kind === 'ward-opener') { for (const a of alive(teamOf(unit))) shieldUnit(a, a.maxHp * 0.1); pushLog(round, `⚡ ${e} ${nm} unleashes ${sig.name} — the team is warded; ${target.name} takes ${kitHit(unit, target, 1.0)}.`); }
      else { const d = kitHit(unit, target, 1.1); target.vulnRounds = Math.max(target.vulnRounds ?? 0, 3); pushLog(round, `⚡ ${e} ${nm} unleashes ${sig.name} on ${target.name} for ${d} — marked for ruin.`); }
      return true;
    }
    if (unit.kitUlt && (unit.energy ?? 0) >= 100) { unit.energy = (unit.energy ?? 0) - 100; unit.usedUlt = true; fireUltimate(unit); return true; }
    const enNow = unit.energy ?? 0;
    // S3 must not starve the Ultimate: while the Ult is unlocked and unfired, S3 holds its energy.
    if (unit.kitS3 && enNow >= 40 && (!unit.kitUlt || unit.usedUlt || enNow >= 95)) { unit.energy = enNow - 40; fireSpecial3(unit, target); return true; }
    if (unit.kitS2 && round % 6 === 5) { fireSpecial2(unit, target); return true; }
    if (useSkillNow) { fireSpecial1(unit, target); return true; }
    if (secondaryReady(unit, target)) { fireSecondary(unit, target); return true; }
    return false;
  };
  while (alive(P).length && alive(E).length && round < 30) {
    round += 1;
    // aura-regen passives (e.g. Lotus): every living ally mends each round
    if (alive(P).some((u) => u.passiveKind === 'aura-regen')) {
      for (const u of alive(P)) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.03));
    }
    // kit round-start: energy, lingering damage, mechanics, auras
    for (const u of [...alive(P), ...alive(E)]) {
      if (!u.kit) continue;
      gainEnergy(u, 5);
      if (u.dotRounds && u.dotRounds > 0 && u.hp > 0) {
        const amt = u.dotAmt ?? 0;
        u.hp -= amt;
        u.dotRounds -= 1;
        if (u.dotRounds <= 0) u.dotAmt = 0;
        pushLog(round, `☠️ ${u.emoji} ${u.name} suffers ${amt} lingering damage.`);
        if (u.hp <= 0) { pushLog(round, `💀 ${u.name} has fallen!`); continue; }
      }
      const mech = u.kit.mechanic;
      if (mech === 'momentum') u.mechStacks = Math.min(15, (u.mechStacks ?? 0) + 1);
      if (mech === 'bulwark-regen') shieldUnit(u, u.maxHp * 0.03);
      if (mech === 'swift') u.spd += 1;
      if (mech === 'aegis-aura' && round === 1) {
        for (const a of alive(teamOf(u))) shieldUnit(a, a.maxHp * 0.08);
        pushLog(round, `🔰 ${u.emoji} ${u.name}'s aura shields the team.`);
      }
    }
    // M3 combo attacks: bonded pairs strike together once per battle
    for (const u of alive(P)) {
      if (!u.comboWith || !u.heroUid) continue;
      const pairKey = [u.heroUid, u.comboWith].sort().join('::');
      if (usedCombos.has(pairKey)) continue;
      const partner = P.find((x) => x.heroUid === u.comboWith && x.hp > 0);
      if (!partner) continue;
      usedCombos.add(pairKey);
      const target = [...alive(E)].sort((a, b) => a.hp - b.hp)[0];
      if (!target) break;
      const dmg = Math.max(1, Math.round(((u.atk + partner.atk) * 0.7 - target.def * 0.5) * (0.9 + rng() * 0.3) * classAdvantage(u.heroClass, target.heroClass)));
      const dealtC = dealToTarget(target, dmg, u);
      pushLog(round, `✨ COMBO — ${u.emoji} ${u.name} & ${partner.emoji} ${partner.name} unleash “${u.comboName ?? 'Dimensional Duet'}” on ${target.name} for ${dealtC} damage!`);
      if (target.hp <= 0) pushLog(round, `💀 ${target.name} has fallen!`);
      if (!alive(E).length) break;
    }
    const order = [...alive(P), ...alive(E)].sort((a, b) => b.spd - a.spd || rng() - 0.5);
    for (const unit of order) {
      if (unit.hp <= 0) continue;
      const foes = alive(unit.side === 'player' ? E : P);
      const allies = alive(unit.side === 'player' ? P : E);
      if (!foes.length) break;
      // personal regeneration passives
      if (unit.passiveKind === 'regen' && unit.hp > 0) {
        const heal = Math.round(unit.maxHp * 0.05);
        unit.hp = Math.min(unit.maxHp, unit.hp + heal);
        pushLog(round, `${unit.emoji} ${unit.name}'s passive restores ${heal} HP.`);
        if (!alive(unit.side === 'player' ? E : P).length) break;
      }
      // kit turn-start: transformation form, then defensive trigger
      if (unit.kit) {
        const lowForm = unit.kit.forms.find((f) => f.trigger === 'lowhp');
        if (lowForm && !unit.formActive && unit.hp < unit.maxHp * 0.45) {
          unit.formActive = true; unit.formName = lowForm.name; unit.emoji = lowForm.emoji;
          unit.atk = Math.max(1, Math.round(unit.atk * (1 + lowForm.atkPct / 100)));
          unit.def = Math.max(1, Math.round(unit.def * (1 + lowForm.defPct / 100)));
          unit.spd = Math.max(1, Math.round(unit.spd * (1 + lowForm.spdPct / 100)));
          const hpGain = Math.round(unit.maxHp * lowForm.hpPct / 100);
          unit.maxHp += hpGain; unit.hp += hpGain;
          pushLog(round, `🔥 ${unit.emoji} ${unit.name} transforms into ${lowForm.name}!`);
        }
        if (!unit.usedDefensive && unit.hp > 0 && unit.hp < unit.maxHp * 0.4) {
          unit.usedDefensive = true;
          fireDefensive(unit);
        }
      }
      const fastSkill = unit.passiveKind === 'arcane' || unit.passiveKind === 'stormcharge';
      const useSkill = fastSkill ? round % 2 === 0 : round % 3 === 0;
      // Support-ish skills: if this unit is much weaker in atk than hp suggests, heal sometimes.
      const weakestAlly = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (useSkill && weakestAlly && weakestAlly.hp / weakestAlly.maxHp < 0.45 && unit.atk < weakestAlly.atk * 0.75) {
        const heal = Math.round(unit.atk * 1.6);
        weakestAlly.hp = Math.min(weakestAlly.maxHp, weakestAlly.hp + heal);
        pushLog(round,  `${unit.emoji} ${unit.name} uses ${unit.skillName} — heals ${weakestAlly.name} for ${heal}.`);
        continue;
      }
      let target = [...foes].sort((a, b) => a.hp - b.hp)[0]; // focus fire weakest
      // guardian taunt: a warded ally draws most attacks
      const guardian = foes.find((u) => u.passiveKind === 'guardian');
      if (guardian && rng() < 0.6) target = guardian;
      if (target.dodgeBuff && target.dodgeBuff > 0 && rng() < 0.6) {
        target.dodgeBuff -= 1;
        pushLog(round, `${target.emoji} ${target.name} phases through the attack.`);
        continue;
      }
      // reflex / illusory dodge
      if (target.passiveKind === 'reflex' && rng() < 0.3) {
        pushLog(round, `${target.emoji} ${target.name} dodges the attack — not even close.`);
        continue;
      }
      // kit actions preempt the basic attack (signature > ultimate > S3 > S2 > S1 > secondary)
      if (unit.kit && kitAct(unit, target, useSkill)) continue;
      // dynamic attack: rage below half HP, vengeful stacking per fallen ally
      let atkVal = unit.atk;
      if (unit.passiveKind === 'rage' && unit.hp < unit.maxHp * 0.5) atkVal = Math.round(atkVal * 1.5);
      const teamAll = unit.side === 'player' ? P : E;
      const fallenAllies = teamAll.filter((u) => u.hp <= 0).length;
      if (unit.passiveKind === 'vengeful' && fallenAllies > 0) atkVal = Math.round(atkVal * (1 + fallenAllies * 0.25));
      if (unit.weakRounds) atkVal = Math.round(atkVal * 0.75);
      if (unit.buffRounds && unit.buffPct) atkVal = Math.round(atkVal * (1 + unit.buffPct / 100));
      if (unit.kit?.mechanic === 'momentum') atkVal = Math.round(atkVal * (1 + Math.min(30, (unit.mechStacks ?? 0) * 2) / 100));
      const platingMult = target.passiveKind === 'plating' ? 0.75 : 1;
      const quipSuffix = () => (unit.quip && rng() < 0.3 ? ` "${unit.quip}"` : '');
      let dealt = 0;
      if (useSkill) {
        const pierceF = unit.passiveKind === 'pierce' ? 0.9 : 1;
        const dmg = Math.max(1, Math.round((atkVal * 1.8 - target.def * 0.5 * pierceF) * (0.9 + rng() * 0.3) * platingMult * classAdvantage(unit.heroClass, target.heroClass) * (target.vulnRounds ? 1.2 : 1)));
        dealt = dealToTarget(target, dmg, unit);
        gainEnergy(unit, 3);
        if (unit.kit?.mechanic === 'def-strip') target.def = Math.max(1, Math.round(target.def * 0.85));
        maybeIgnite(unit, target);
        pushLog(round,  `${unit.emoji} ${unit.name} unleashes ${unit.skillName} on ${target.name} for ${dealt} damage!${quipSuffix()}`);
      } else {
        const critCh = 0.12 + (unit.passiveKind === 'precise' ? 0.25 : 0);
        const crit = rng() < critCh;
        const pierceF = unit.passiveKind === 'pierce' ? 0.9 : 1;
        const dmg = Math.max(1, Math.round((atkVal - target.def * 0.65 * pierceF) * (0.85 + rng() * 0.35) * (crit ? 1.6 : 1) * platingMult * classAdvantage(unit.heroClass, target.heroClass) * (target.vulnRounds ? 1.2 : 1)));
        dealt = dealToTarget(target, dmg, unit);
        gainEnergy(unit, 3);
        maybeIgnite(unit, target);
        pushLog(round,  `${unit.emoji} ${unit.name} strikes ${target.name} for ${dealt}${crit ? ' CRITICAL!' : ''}.${quipSuffix()}`);
      }
      // lifesteal / siphon passives
      if (dealt > 0 && unit.hp > 0) {
        if (unit.passiveKind === 'drain') unit.hp = Math.min(unit.maxHp, unit.hp + Math.round(dealt * 0.25));
        if (unit.passiveKind === 'siphon' && useSkill) unit.hp = Math.min(unit.maxHp, unit.hp + Math.round(dealt * 0.3));
      }
      if (target.hp <= 0) pushLog(round,  `💀 ${target.name} has fallen!`);
    }
    for (const u of [...P, ...E]) {
      if (u.vulnRounds) u.vulnRounds = Math.max(0, u.vulnRounds - 1);
      if (u.weakRounds) u.weakRounds = Math.max(0, u.weakRounds - 1);
      if (u.buffRounds) u.buffRounds = Math.max(0, u.buffRounds - 1);
    }
  }
  const win = alive(E).length === 0 && alive(P).length > 0;
  pushLog(round,  win ? '🏆 Victory! The realm yields its spoils.' : '☠️ Defeat… regroup, grow stronger, and return.');
  return { win, rounds: round, log, playerSurvivors: alive(P), enemySurvivors: alive(E), xpGained: win ? 60 + round * 4 : 15, playerUnits: player.map((u) => ({ ...u })), enemyUnits: enemy.map((u) => ({ ...u })), snapshots };
}

export function weakestCostText(costs: Cost[]): string {
  return costs.map((c) => `${c.amount} ${c.resource}`).join(', ');
}

/* ---------------------------- Rewards/explore ---------------------------- */

export function applyRewards(s: GameState, rewards: Cost[]) {
  const partial: Partial<Resources> = {};
  for (const r of rewards) partial[r.resource] = (partial[r.resource] ?? 0) + r.amount;
  gain(s, partial, false);
}

export function explorationMultiplier(s: GameState): number {
  let m = 1 + (s.tech['exp-1'] ?? 0) * 0.15 + (s.tech['exp-2'] ?? 0) * 0.25;
  m += (s.ships['scout'] ?? 0) * 0.05 + (s.ships['explorer'] ?? 0) * 0.15;
  return m;
}

export function maybeFindArtifact(s: GameState, chance: number, rng: () => number = Math.random): string | null {
  if (rng() > chance) return null;
  const candidates = ARTIFACTS.filter((a) => !s.artifacts.some((o) => o.artifactId === a.id));
  if (!candidates.length) {
    // Already own everything: upgrade a random one instead.
    const owned = s.artifacts[Math.floor(rng() * s.artifacts.length)];
    if (owned) { owned.level += 1; return owned.artifactId; }
    return null;
  }
  // Weighted toward lower rarity finds.
  const weights = candidates.map((a) => ({ a, w: a.rarity === 'Cosmic' ? 1 : a.rarity === 'Mythic' ? 2 : a.rarity === 'Legendary' ? 4 : a.rarity === 'Epic' ? 7 : 10 }));
  const total = weights.reduce((acc, x) => acc + x.w, 0);
  let r = rng() * total;
  let pick = weights[0].a;
  for (const x of weights) { r -= x.w; if (r <= 0) { pick = x.a; break; } }
  s.artifacts.push({ artifactId: pick.id, level: 1, equippedTo: null });
  s.stats.artifactsFound += 1;
  return pick.id;
}

export function planetExploreRewards(s: GameState, planetId: string): Cost[] {
  const p = PLANETS.find((x) => x.id === planetId) ?? s.proceduralPlanets.find((x) => x.id === planetId);
  if (!p) return [];
  const m = explorationMultiplier(s);
  return p.exploreReward.map((x) => ({ resource: x.resource, amount: Math.round(x.amount * m) }));
}

/* ------------------------------- Trading --------------------------------- */

export const TRADE_RATES: Record<string, number> = { energy: 0.5, credits: 1, titanium: 2, crystals: 4, rareMatter: 12, darkEnergy: 20, fragments: 8 };
/** Sell `amount` of a resource for credits at fixed published rates. Deterministic & honest. */
export function tradeSell(s: GameState, resource: keyof Resources, amount: number, now = Date.now()): number {
  if (resource === 'credits') return 0;
  const have = Math.floor(s.resources[resource]);
  const n = Math.min(have, Math.floor(amount));
  if (n <= 0) return 0;
  s.resources[resource] -= n;
  const credits = Math.round(n * tradeRateFor(s, resource, now) * (1 + 0.15 * councilBonusScale(s, 'diplomat')));
  gain(s, { credits }, false);
  return credits;
}

/**
 * EMPTY-CITY RECOVERY + save healing (Priority 1). If a save has no city (fresh,
 * corrupted, or written by a buggy build), restore a proper starting empire:
 * Command Core + Reactor + Vault + Habitat on free buildable tiles near the
 * center. An existing city is NEVER overwritten: valid buildings keep their
 * exact positions/levels; only out-of-bounds/duplicate placements are dropped,
 * a missing terrain grid is regenerated, and missing heroes/resources are healed.
 */
export function ensureStarterCity(s: GameState): GameState {
  if (!Array.isArray(s.terrain) || s.terrain.length !== GRID * GRID) {
    s.terrain = generateTerrain();
  }
  // Drop invalid placements, dedupe occupied tiles (keep the first building).
  const seen = new Set<string>();
  s.buildings = (s.buildings ?? []).filter((b) => {
    if (!b || typeof b.x !== 'number' || typeof b.y !== 'number') return false;
    if (b.x < 0 || b.y < 0 || b.x >= GRID || b.y >= GRID) return false;
    const key = `${b.x},${b.y}`;
    if (seen.has(key)) return false;
    seen.add(key);
    if (!BUILDINGS.some((d) => d.id === b.typeId)) return false;
    b.level = Math.max(1, Math.min(10, Math.floor(b.level) || 1));
    if (b.status !== 'constructing' && b.status !== 'active') b.status = 'active';
    if (b.status === 'active') b.endsAt = 0;
    return true;
  });
  const freeNearCenter = () => {
    for (let r = 0; r < GRID; r++) {
      for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
        if (Math.max(Math.abs(x - 7), Math.abs(y - 7)) !== r) continue;
        if (seen.has(`${x},${y}`)) continue;
        const terr = tileAt(s, x, y);
        if (terr === 'water' || terr === 'mountain' || terr === 'volcano') continue;
        return { x, y };
      }
    }
    return { x: 7, y: 7 };
  };
  const addIfMissing = (typeId: string, preferred?: { x: number; y: number }) => {
    if (s.buildings.some((b) => b.typeId === typeId)) return;
    let spot = preferred && !seen.has(`${preferred.x},${preferred.y}`) && isBuildableTerrain(tileAt(s, preferred.x, preferred.y)) ? preferred : null;
    if (!spot) spot = freeNearCenter();
    s.buildings.push({ uid: `b-heal-${typeId}-${s.nextUid ?? 900}`, typeId, x: spot.x, y: spot.y, level: 1, status: 'active', endsAt: 0 });
    seen.add(`${spot.x},${spot.y}`);
  };
  const wasEmpty = s.buildings.length === 0;
  addIfMissing('core', { x: 7, y: 7 });
  if (wasEmpty) {
    addIfMissing('reactor', { x: 9, y: 7 });
    addIfMissing('vault', { x: 7, y: 9 });
    addIfMissing('habitat', { x: 9, y: 9 });
    s.buildings.forEach((b, i) => { b.uid = b.uid && b.uid.length > 2 ? b.uid : `b-heal-${i}`; });
  }
  // Heal heroes/team/resources if a damaged save is missing them.
  if (!Array.isArray(s.heroes) || s.heroes.length === 0) {
    s.heroes = [
      { uid: 'h-rowan', heroId: 'rowan', level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 },
      { uid: 'h-lumen', heroId: 'lumen', level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 },
    ];
    s.team = ['h-rowan', 'h-lumen'];
  }
  s.team = (s.team ?? []).filter((uid) => s.heroes.some((h) => h.uid === uid)).slice(0, 3);
  if (s.team.length === 0 && s.heroes.length) s.team = [s.heroes[0].uid];
  const res = emptyResources();
  (Object.keys(res) as (keyof Resources)[]).forEach((k) => {
    const v = s.resources?.[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) s.resources[k] = res[k];
  });
  return s;
}

/* ------------------------------ Persistence ------------------------------ */

export function serialize(s: GameState): string { return JSON.stringify(s); }


/**
 * v27 save hardening: coerce a merged (fresh-defaults + parsed) state into a
 * structurally sound one before it reaches the simulation/UI. Valid saves
 * pass through with values unchanged; corrupt entries are repaired to safe
 * defaults or dropped (unknown ids, out-of-grid tiles, dangling queues).
 * Never throws; never discards whole progress for a local defect.
 */
export function sanitizeLoadedState(s: GameState): GameState {
  const finite = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const intIn = (v: unknown, fallback: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.round(finite(v, fallback))));
  // Resources: finite, non-negative.
  const res = emptyResources();
  (Object.keys(res) as ResourceId[]).forEach((k) => { s.resources[k] = Math.max(0, finite(s.resources?.[k], res[k])); });
  // Stats: numeric fields only, finite & non-negative.
  if (s.stats && typeof s.stats === 'object') {
    (Object.keys(s.stats) as (keyof typeof s.stats)[]).forEach((k) => {
      const v = (s.stats as unknown as Record<string, unknown>)[k];
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) (s.stats as unknown as Record<string, unknown>)[k] = 0;
    });
  } else { s.stats = Object.assign({}, s.stats) as GameState['stats']; }
  // Buildings: known types, in-grid integer coords, clamped levels, unique uids/tiles.
  const defById = new Map(BUILDINGS.map((b) => [b.id, b]));
  const seenUid = new Set<string>(); const seenTile = new Set<string>();
  s.buildings = (Array.isArray(s.buildings) ? s.buildings : []).filter((b) => {
    if (!b || typeof b !== 'object') return false;
    const def = defById.get(b.typeId as string);
    if (!def) return false;
    if (!Number.isInteger(b.x) || !Number.isInteger(b.y) || b.x < 0 || b.y < 0 || b.x >= GRID || b.y >= GRID) return false;
    const tile = `${b.x},${b.y}`;
    if (seenTile.has(tile)) return false;
    b.level = intIn(b.level, 1, 1, def.maxLevel);
    b.status = b.status === 'constructing' ? 'constructing' : 'active';
    b.endsAt = b.status === 'active' ? 0 : Math.max(0, finite(b.endsAt, 0));
    if (b.pendingLevel !== undefined) {
      const pl = Math.round(finite(b.pendingLevel, b.level));
      if (b.status === 'constructing' && pl > b.level && pl <= def.maxLevel) b.pendingLevel = pl; else delete b.pendingLevel;
    }
    let uid = typeof b.uid === 'string' && b.uid.length > 0 ? b.uid : `b-fix-${b.x}-${b.y}`;
    if (seenUid.has(uid)) uid = `${uid}-fix${seenUid.size}`;
    b.uid = uid; seenUid.add(uid); seenTile.add(tile);
    return true;
  });
  // Terrain: exact length + known kinds, else fall back to the starter terrain.
  const TERRAIN_KINDS: TerrainKind[] = ['grass', 'forest', 'mountain', 'crystal', 'ruin', 'water', 'volcano', 'snow', 'alien'];
  if (!Array.isArray(s.terrain) || s.terrain.length !== GRID * GRID || !s.terrain.every((t) => TERRAIN_KINDS.includes(t))) {
    s.terrain = generateTerrain();
  }
  // Technology / ships / fleet upgrades: known ids, clamped values.
  const techById = new Map(TECHS.map((t) => [t.id, t]));
  const tech: Record<string, number> = {};
  if (s.tech && typeof s.tech === 'object') for (const [id, v] of Object.entries(s.tech)) { const d = techById.get(id); if (d) tech[id] = intIn(v, 0, 0, d.maxLevel); }
  s.tech = tech;
  const shipIds = new Set(SHIPS.map((x) => x.id));
  const cleanCounts = (rec: Record<string, number> | undefined, hi: number) => {
    const out: Record<string, number> = {};
    if (rec && typeof rec === 'object') for (const [id, v] of Object.entries(rec)) if (shipIds.has(id)) out[id] = intIn(v, 0, 0, hi);
    return out;
  };
  s.ships = cleanCounts(s.ships, 100000);
  s.fleetUpgrades = cleanCounts(s.fleetUpgrades, 5);
  // Queues: references must resolve and times must be finite.
  if (s.researchQueue && !(techById.has(s.researchQueue.techId) && Number.isFinite(s.researchQueue.endsAt))) s.researchQueue = null;
  if (s.shipyardQueue && !(shipIds.has(s.shipyardQueue.shipId) && Number.isFinite(s.shipyardQueue.endsAt))) s.shipyardQueue = null;
  // Colonies/explored: strings only; colonies must reference a known planet.
  const planetIds = new Set<string>([...PLANETS.map((p) => p.id), ...(Array.isArray(s.proceduralPlanets) ? s.proceduralPlanets.map((p) => p.id) : [])]);
  s.exploredPlanets = (Array.isArray(s.exploredPlanets) ? s.exploredPlanets : []).filter((x) => typeof x === 'string');
  s.colonies = [...new Set((Array.isArray(s.colonies) ? s.colonies : []).filter((x) => typeof x === 'string' && planetIds.has(x)))];
  if (s.planetOwners && typeof s.planetOwners === 'object') {
    const owners: Record<string, string> = {};
    for (const [pid, owner] of Object.entries(s.planetOwners)) if (planetIds.has(pid) && typeof owner === 'string' && owner.length > 0) owners[pid] = owner;
    s.planetOwners = owners;
  }
  // Galactic civs: reset to the deterministic seed only if structurally absent.
  if (!Array.isArray(s.galCivs) || s.galCivs.length === 0 || !s.galCivs.every((c) => c && typeof c.id === 'string')) s.galCivs = initialGalCivs();
  // Heroes: objects with string uid+heroId survive; numeric fields coerced.
  const seenHero = new Set<string>();
  s.heroes = (Array.isArray(s.heroes) ? s.heroes : []).filter((h) => {
    if (!h || typeof h !== 'object' || typeof (h as OwnedHero).uid !== 'string' || typeof (h as OwnedHero).heroId !== 'string') return false;
    if (seenHero.has(h.uid)) return false;
    seenHero.add(h.uid);
    h.level = intIn(h.level, 1, 1, 1000);
    h.xp = Math.max(0, finite(h.xp, 0));
    h.stars = intIn(h.stars, 1, 1, 10);
    h.skillLevel = intIn(h.skillLevel, 1, 1, 10);
    if (h.masteryXp !== undefined) h.masteryXp = Math.max(0, finite(h.masteryXp, 0));
    return true;
  });
  s.team = (Array.isArray(s.team) ? s.team : []).filter((u) => typeof u === 'string' && seenHero.has(u));
  // Scalars & timestamps.
  s.commanderLevel = intIn(s.commanderLevel, 1, 1, 10000);
  s.commanderXp = Math.max(0, finite(s.commanderXp, 0));
  s.fleetReadiness = Math.min(100, Math.max(0, finite(s.fleetReadiness, 100)));
  s.lastSeenAt = Number.isFinite(s.lastSeenAt) && s.lastSeenAt > 0 ? s.lastSeenAt : Date.now();
  s.galDay = Number.isFinite(s.galDay) && s.galDay >= 0 ? Math.floor(s.galDay) : Math.floor(Date.now() / 86400000);
  s.nextUid = intIn(s.nextUid, 100, 1, Number.MAX_SAFE_INTEGER);
  if (!Array.isArray(s.claimedMissions)) s.claimedMissions = [];
  if (s.onboarding !== undefined && (typeof s.onboarding !== 'object' || s.onboarding === null || typeof s.onboarding.done !== 'boolean')) s.onboarding = { done: false };
  if (!Array.isArray(s.unlockedRealms) || s.unlockedRealms.length === 0) s.unlockedRealms = ['verdance'];
  return s;
}

export function deserialize(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.buildings) || !parsed.resources) return null;
    // Fill any fields added later so old saves keep loading.
    const fresh = newGame();
    const merged: GameState = { ...fresh, ...parsed, settings: { ...fresh.settings, ...(parsed.settings ?? {}) }, stats: { ...fresh.stats, ...(parsed.stats ?? {}) } };

    // Roster replacement migration: legacy hero ids reincarnate into their
    // mapped equivalents, preserving uid/level/xp/stars/skill/mastery. Team,
    // council and tournament references are uid-based and stay valid.
    const LEGACY_HERO_MAP: Record<string, string> = { 'kael-drowned': 'rowan-drowned', 'aegis-superior': 'vela-superior', 'stormlord-rune': 'aldric-rune', 'arachne-night': 'wren-night', 'nyx-queen': 'umbra-queen', 'orun-heretic': 'tick-heretic', 'khar-saint': 'magmar-saint', 'sister-eclipse': 'lumen-eclipse', 'verdant-aegis': 'grove-warden', 'tempest-aegis': 'stormforge-array', 'bulwark-titan': 'bastion-twin', 'spider-nexus': 'silk-nexus', 'eclipse-oracle': 'umbral-oracle', 'celestial-mechanism': 'orrery-admiral', 'aegis-prime': 'vela-hale', 'stormlord': 'aldric-fen', 'verdant-titan': 'bramble-titan', 'sentinel-captain': 'captain-warden', 'sovereign-panther': 'sable', 'arachne-kid': 'wren-silk', 'ghost-web': 'echo-silk', 'night-spider': 'night-silk', 'noir-spider': 'silk-noir', 'the-titan': 'the-tithe', 'wile-trickster': 'mirth', 'captain-aurora': 'solvane', 'the-regent': 'iron-regent', 'doctor-meridian': 'doctor-wayland', 'rogueclaw': 'clawson', 'magnetar': 'poleward', 'tempest-queen': 'gale-regent', 'bandit-r9': 'scraps', 'elderbark': 'oldbark', 'lotus-empath': 'lotus', 'pelagia-princess': 'ondine', 'the-archivist': 'codex', 'omnimother': 'matris', 'aurelion': 'stellan', 'brannok': 'bram-iron', 'solgard': 'solbrand', 'yemaja': 'marea', 'sister': 'lumen', 'drex': 'jax-rim', 'tova': 'petra-rime', 'ignis': 'pyre-seer', 'orun': 'tick-9', 'vex': 'hexa', 'lyra': 'selene', 'azura': 'covna', 'khar': 'magmar', 'nyx': 'umbra-prime', 'kael': 'rowan' };
    const remapHeroId = (id: string) => LEGACY_HERO_MAP[id] ?? id;
    if (Array.isArray(merged.heroes)) merged.heroes.forEach((h) => { h.heroId = remapHeroId(h.heroId); });
    const remapKeys = (rec: Record<string, unknown>) => {
      const out: Record<string, unknown> = {};
      Object.entries(rec ?? {}).forEach(([k, v]) => {
        const nk = k.split('|').map(remapHeroId).join('|');
        out[nk] = v;
      });
      return out;
    };
    if (merged.bondXp) merged.bondXp = remapKeys(merged.bondXp) as GameState['bondXp'];
    if (merged.heroNemesis) merged.heroNemesis = remapKeys(merged.heroNemesis) as GameState['heroNemesis'];
    return ensureStarterCity(sanitizeLoadedState(merged));
  } catch { return null; }
}

import { BONDS, CAMPAIGN, DAILY_POOL, DYNAMIC_EVENTS, MEGASTRUCTURE, RESOURCE_META } from './data';

/* ---------------- V8: save recovery + Strategic Advisor ---------------- */

/** Try the primary save, fall back to the rotated backup. Never throws. */
export function recoverSaveState(primaryRaw: string | null, backupRaw: string | null): GameState | null {
  if (primaryRaw) { const s = deserialize(primaryRaw); if (s) return s; }
  if (backupRaw) { const s = deserialize(backupRaw); if (s) return s; }
  return null;
}

export interface Advice { id: string; icon: string; title: string; text: string; priority: number }

/**
 * Rule-based Strategic Advisor (BLUEPRINT #2). Pure function of real game
 * state — every recommendation is explainable and unit-testable. No AI
 * service, no hidden state. `now` is injectable for deterministic tests.
 */

/** v27 empire onboarding: derive the first incomplete empire milestone from
 *  live state. Pure derivation — no hero mechanics involved. */
export interface OnboardingStep { title: string; text: string; hint: string; complete: boolean }
export function onboardingSteps(s: GameState): OnboardingStep[] {
  const has = (typeId: string) => s.buildings.some((b) => b.typeId === typeId);
  return [
    { title: 'Power the empire', text: 'Build an Energy Reactor — everything runs on energy.', hint: 'Build bar below the island → Energy Reactor.', complete: has('reactor') },
    { title: 'Store your wealth', text: 'Build a Resource Vault (or upgrade the Core) so production is not wasted at capacity.', hint: 'Watch the storage numbers in the top bar.', complete: has('vault') || (s.buildings.find((b) => b.typeId === 'core')?.level ?? 1) >= 2 },
    { title: 'Open the laboratory', text: 'Build a Research Laboratory, then complete your first technology in the Research tab.', hint: 'Advanced (tier-2) tech requires an active laboratory.', complete: has('lab') && ((s.stats.researchDone ?? 0) >= 1 || !!s.researchQueue) },
    { title: 'Reach for the ships', text: 'Build a Spaceport and launch your first ship in the Fleet tab.', hint: 'Ships need an active Spaceport.', complete: (s.stats.shipsBuilt ?? 0) >= 1 },
    { title: 'Explore the galaxy', text: 'Open the Galaxy tab and explore a planet.', hint: 'Exploration yields resources and can reveal artifacts.', complete: (s.stats.planetsExplored ?? 0) >= 1 },
    { title: 'Plant your flag', text: 'Found your first colony on an explored planet.', hint: 'Colonies produce resources and expand your empire.', complete: (s.stats.coloniesFounded ?? 0) >= 1 },
    { title: 'Command the fleet', text: 'Form a detachment in the Fleet tab and run a mission.', hint: 'Composition, formations and commanders all matter.', complete: s.battleHistory.some((b) => /convoy|Interception|expedition/i.test(b.kind)) },
    { title: 'Statesmanship', text: 'Sign a trade pact with a galactic power in the Alliance tab (or donate to your alliance).', hint: 'Trade pacts trickle credits and unlock escort missions.', complete: s.galCivs.some((c) => c.tradePact) || (s.stats.alliancePoints ?? 0) > 0 },
  ];
}
export function onboardingDone(s: GameState): boolean {
  return s.onboarding?.done === true || onboardingSteps(s).every((x) => x.complete);
}

export function advise(s: GameState, now = Date.now()): Advice[] {
  const out: Advice[] = [];
  // 1) next sequential campaign reward waiting to be claimed
  for (let i = 0; i < CAMPAIGN.length; i++) {
    const md = CAMPAIGN[i];
    if (s.claimedMissions.includes(md.id)) continue;
    const prevOk = i === 0 || s.claimedMissions.includes(CAMPAIGN[i - 1].id);
    if (prevOk && (s.stats[md.stat] ?? 0) >= md.target) {
      out.push({ id: 'claim-campaign', icon: '🎁', title: 'Claim campaign reward', text: `“${md.title}” is complete — claim it in Missions.`, priority: 100 });
    }
    break; // only the next unclaimed chapter matters
  }
  // 2) today's live event complete but unclaimed
  const daySeed = Math.floor(now / 86400000);
  const ev = DYNAMIC_EVENTS[daySeed % DYNAMIC_EVENTS.length];
  const evCur = Math.max(0, (s.stats[ev.stat] ?? 0) - (s.dailyClaimBaseline[ev.stat] ?? 0));
  const evKey = `${new Date(now).toISOString().slice(0, 10)}-${ev.id}`;
  if (evCur >= ev.target && s.eventClaimedKey !== evKey) {
    out.push({ id: 'claim-event', icon: '⛈️', title: 'Live event complete', text: `“${ev.name}” goal reached — claim today's reward before it rotates.`, priority: 96 });
  }
  // 3) a daily contract complete but unclaimed (same UTC rotation as Missions UI)
  const rotated = DAILY_POOL.slice(daySeed % DAILY_POOL.length).concat(DAILY_POOL.slice(0, daySeed % DAILY_POOL.length)).slice(0, 4);
  for (const md of rotated) {
    const cur = Math.max(0, (s.stats[md.stat] ?? 0) - (s.dailyClaimBaseline[md.stat] ?? 0));
    if (cur >= md.target && !s.claimedMissions.includes(`${s.dailyKey}:${md.id}`)) {
      out.push({ id: 'claim-daily', icon: '☀️', title: 'Daily contract complete', text: `“${md.title}” is done — claim it before midnight UTC.`, priority: 95 });
      break;
    }
  }
  // 4) storage nearly full on any resource
  const cap = computeCapacity(s);
  (Object.keys(cap) as ResourceId[]).forEach((r) => {
    if (cap[r] > 0 && s.resources[r] >= cap[r] * 0.92) {
      out.push({ id: `storage-${r}`, icon: '🏦', title: `${RESOURCE_META[r].name} storage nearly full`, text: `${RESOURCE_META[r].icon} ${r} is at ${Math.floor(s.resources[r])}/${Math.floor(cap[r])} — spend it, trade it, or raise storage.`, priority: 80 });
    }
  });
  // 5) open team slots
  if (s.team.length < 3) {
    out.push({ id: 'team-slots', icon: '🦸', title: 'Team slots open', text: `Your team fields ${s.team.length}/3 heroes — a full team is strictly stronger.`, priority: 75 });
  }
  // 6) laboratory idle
  if (!s.researchQueue) {
    const next = TECHS.find((tc) => (s.tech[tc.id] ?? 0) < tc.maxLevel && (!tc.requires || (s.tech[tc.requires] ?? 0) > 0));
    if (next) out.push({ id: 'research-idle', icon: '🧪', title: 'Laboratory idle', text: `No active research — consider “${next.name}” in the Research tab.`, priority: 70 });
  }
  // 7) an affordable upgrade is waiting
  const affordable = s.buildings.find((b) => b.status === 'active' && b.level < buildingDef(b.typeId).maxLevel && canAfford(s, upgradeCost(b.typeId, b.level)));
  if (affordable) {
    out.push({ id: 'upgrade-ready', icon: '⬆️', title: 'Upgrade affordable', text: `You can afford to upgrade your ${buildingDef(affordable.typeId).name} (Lv.${affordable.level} → ${affordable.level + 1}).`, priority: 68 });
  }
  // 8) exploration probe affordable with worlds remaining
  const remaining = PLANETS.filter((pl) => !s.colonies.includes(pl.id)).length;
  if (s.resources.energy >= 50 && remaining > 0) {
    out.push({ id: 'explore-ready', icon: '🧭', title: 'Exploration ready', text: `Energy reserves allow an exploration probe (50⚡) — ${remaining} worlds remain uncolonized.`, priority: 60 });
  }
  // 9) v27: negative net credits (upkeep exceeds income)
  const netCredits = productionPerSecond(s).credits ?? 0;
  if (netCredits < 0 && totalShips(s) > 0) {
    out.push({ id: 'negative-credits', icon: '📉', title: 'Credits are draining', text: `Fleet upkeep exceeds income (${netCredits.toFixed(2)}⬢/s). Build more credit production (Trade Centers, haulers) or shrink the fleet.`, priority: 88 });
  }
  // 10) v27: fleet readiness low with ships owned
  if (totalShips(s) > 0 && (s.fleetReadiness ?? 100) < 30) {
    out.push({ id: 'readiness-low', icon: '🛠️', title: 'Fleet readiness low', text: `Readiness is ${Math.round(s.fleetReadiness ?? 100)}% — missions below 15% are refused. Use Maintain in the Fleet tab.`, priority: 72 });
  }
  // 11) v27: tier-2 research reachable but no operational lab
  const anyTier2Ready = TECHS.some((tc) => !!tc.requires && (s.tech[tc.requires] ?? 0) >= 1 && (s.tech[tc.id] ?? 0) < tc.maxLevel);
  const hasLab = s.buildings.some((b) => b.typeId === 'lab' && buildingOperational(b));
  if (anyTier2Ready && !hasLab) {
    out.push({ id: 'lab-missing', icon: '🧪', title: 'Laboratory needed', text: 'Advanced technologies are within reach, but they require an operational Research Laboratory. Build or repair one.', priority: 66 });
  }
  // 12) v27: colonized world with minimal defense development
  const weakColony = s.colonies.find((pid) => (planetDevOf(s, pid).defense ?? 0) < 1);
  if (weakColony) {
    out.push({ id: 'colony-defense', icon: '🛡️', title: 'Colony undefended', text: `A colony has no planetary defenses yet — build defenses in the Galaxy tab before raiders test it.`, priority: 64 });
  }
  return out.sort((a, b) => b.priority - a.priority).slice(0, 4);
}

/* ---------------- V9: Districts / Civic Pulse / Bonds / Nemesis ---------------- */

/** Building families for emergent districts (BLUEPRINT #3). */
export const DISTRICT_FAMILIES: Record<string, string> = {
  reactor: 'energy', crystal: 'energy',
  extractor: 'industry', refinery: 'industry',
  vault: 'commerce', trade: 'commerce', embassy: 'commerce',
  habitat: 'residential', core: 'residential',
  lab: 'science', observatory: 'science', academy: 'science',
  barracks: 'military', defense: 'military', shield: 'military',
  spaceport: 'orbital', fleetcmd: 'orbital', portal: 'orbital',
};
export const DISTRICT_NAMES: Record<string, string> = {
  energy: '⚡ Energy Grid', industry: '🏭 Forgeworks', commerce: '🏦 Exchange Quarter',
  residential: '🏠 Habitat Blocks', science: '🔬 Knowledge Quarter', military: '🛡️ Bulwark Line', orbital: '🛰️ Orbital Yards',
};
export interface District { id: string; family: string; name: string; members: string[]; bonusPct: number }

/** Connected same-family clusters of ≥3 adjacent active buildings (4-neighborhood). */
export function districtsOf(s: GameState): District[] {
  const active = s.buildings.filter((b) => buildingOperational(b));
  const byPos = new Map(active.map((b) => [`${b.x},${b.y}`, b] as const));
  const seen = new Set<string>();
  const out: District[] = [];
  for (const b of active) {
    if (seen.has(b.uid)) continue;
    const fam = DISTRICT_FAMILIES[b.typeId];
    seen.add(b.uid);
    if (!fam) continue;
    const cluster: PlacedBuilding[] = [];
    const stack = [b];
    while (stack.length) {
      const c = stack.pop()!;
      cluster.push(c);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const n = byPos.get(`${c.x + dx},${c.y + dy}`);
        if (n && !seen.has(n.uid) && DISTRICT_FAMILIES[n.typeId] === fam) { seen.add(n.uid); stack.push(n); }
      }
    }
    if (cluster.length >= 3) out.push({ id: `${fam}-${cluster[0].uid}`, family: fam, name: DISTRICT_NAMES[fam] ?? fam, members: cluster.map((m) => m.uid), bonusPct: 15 });
  }
  return out;
}

/** uid -> production/defense multiplier from district membership (+15%). */
export function districtBonusMap(s: GameState): Map<string, number> {
  const m = new Map<string, number>();
  for (const d of districtsOf(s)) for (const uid of d.members) m.set(uid, 1 + d.bonusPct / 100);
  return m;
}

export interface CivicPulse { population: number; housing: number; jobs: number; employmentPct: number; morale: number; productionMult: number }

/** Civilization vital signs (BLUEPRINT #4) — pure derivations, no new timers. */
export function civicPulse(s: GameState): CivicPulse {
  const housing = housingCapacity(s);
  const pop = population(s);
  let jobs = 0;
  for (const b of s.buildings) if (buildingOperational(b)) jobs += 2 + b.level * 2;
  jobs += Object.values(s.ships).reduce((a, n) => a + n * 2, 0);
  const employmentPct = pop > 0 ? Math.round((Math.min(pop, jobs) / pop) * 100) : 100;
  const spare = housing > 0 ? 1 - pop / housing : 0;
  const morale = Math.max(5, Math.min(100, Math.round(50 + (employmentPct - 70) * 0.4 + spare * 25)));
  const productionMult = morale >= 70 ? 1.05 : morale >= 40 ? 1 : morale >= 20 ? 0.97 : 0.94;
  return { population: pop, housing, jobs, employmentPct, morale, productionMult };
}

/** World Memory (BLUEPRINT §15): capped newest-first event log in the save. */
export function pushChronicle(s: GameState, text: string): void {
  s.chronicle = [`${new Date().toISOString().slice(0, 10)} · ${text}`, ...s.chronicle].slice(0, 30);
}

/** Sum of atk/hp % modifiers from bonds between heroId and current teammates. */
export function bondModsFor(s: GameState, heroId: string): { atkPct: number; hpPct: number } {
  const teamIds = new Set(s.team.map((uid) => s.heroes.find((h) => h.uid === uid)?.heroId).filter(Boolean));
  let atkPct = 0, hpPct = 0;
  for (const b of BONDS) {
    const other = b.a === heroId ? b.b : b.b === heroId ? b.a : null;
    if (other && teamIds.has(other)) { atkPct += b.atkPct; hpPct += b.hpPct; }
  }
  return { atkPct, hpPct };
}

/** Bonds currently active in the player's team (for UI chips). */
export function bondSummary(s: GameState): HeroBond[] {
  const teamIds = new Set(s.team.map((uid) => s.heroes.find((h) => h.uid === uid)?.heroId).filter(Boolean));
  return BONDS.filter((b) => teamIds.has(b.a) && teamIds.has(b.b));
}

const NEMESIS_WIN_LINES = [
  'Impossible. Recalculating every assumption…',
  'You fight like the prophecy said you would. Irritating.',
  'A setback. The Court does not forgive — it schedules.',
  'Enjoy this anomaly. I am keeping receipts.',
];
const NEMESIS_LOSS_LINES = [
  'As foretold. Kneel slower next time.',
  'Your little rebellion remains… quaint.',
  'I broaden my margins. You narrow your options.',
  'The throne counts your victories. It is a short list.',
];

/** The Living Nemesis battle team — scales with recorded history (BLUEPRINT #1). */
export function nemesisTeam(s: GameState, rng: () => number): CombatUnit[] {
  const p = Math.max(25, Math.round(s.nemesis.power * (1 + Math.max(0, s.commanderLevel - 1) * 0.02)));
  const leader: CombatUnit = {
    name: s.nemesis.name, emoji: '👑', color: '#a855f7',
    hp: p * 4, maxHp: p * 4, atk: Math.round(p * 0.22), def: Math.round(p * 0.09), spd: 13,
    skillName: 'Court Decree', passiveKind: 'arcane', side: 'enemy',
  };
  const mk = (name: string, emoji: string, mult: number, spd: number): CombatUnit => {
    const hp = Math.round(p * mult * 3.2);
    return { name, emoji, color: '#c084fc', hp, maxHp: hp, atk: Math.round(p * mult * 0.16), def: Math.round(p * mult * 0.06), spd, skillName: 'Rift Strike', side: 'enemy' };
  };
  return [leader, mk('Court Blade', '🗡️', 1, 10 + Math.floor(rng() * 4)), mk('Rift Adept', '🔮', 0.85, 12 + Math.floor(rng() * 4))];
}

/**
 * Record a real nemesis battle outcome. Adaptation is explicit rule-based
 * behavior (win → power +8% "learning", loss → −3% recalibration with a
 * floor) — never claimed as machine learning. Returns the nemesis' line.
 */
export function recordNemesisBattle(s: GameState, win: boolean): string {
  const n = s.nemesis;
  if (win) {
    n.wins++; n.streak = n.streak > 0 ? n.streak + 1 : 1;
    n.power = Math.min(4000, Math.round(n.power * 1.08));
  } else {
    n.losses++; n.streak = n.streak < 0 ? n.streak - 1 : -1;
    n.power = Math.max(30, Math.round(n.power * 0.97));
  }
  n.lastResult = win ? 'win' : 'loss';
  pushChronicle(s, `Nemesis ${win ? 'defeated' : 'victorious'} — “${n.name}” (power ${n.power}, record ${n.wins}W–${n.losses}L).`);
  const lines = win ? NEMESIS_WIN_LINES : NEMESIS_LOSS_LINES;
  return lines[(n.wins + n.losses) % lines.length];
}

export function nemesisReward(s: GameState, win: boolean): Cost[] {
  const p = s.nemesis.power;
  if (!win) return [{ resource: 'credits', amount: Math.round(40 + p * 0.4) }];
  return [
    { resource: 'credits', amount: Math.round(120 + p * 2) },
    { resource: 'fragments', amount: 2 + Math.floor(p / 60) },
    { resource: 'darkEnergy', amount: 1 + Math.floor(p / 120) },
  ];
}

/* ---------------- V10: Exploration / Standing / Forge ---------------- */

/** Exploration fog: a planet is discovered once explored or colonized. */
export function isDiscovered(s: GameState, planetId: string): boolean {
  return s.exploredPlanets.includes(planetId) || s.colonies.includes(planetId);
}

export function pushJournal(s: GameState, e: Omit<JournalEntry, 'date'>): void {
  s.journal = [{ ...e, date: new Date().toISOString().slice(0, 10) }, ...s.journal].slice(0, 40);
}

/** Seeded discovery roll for an exploration probe (deterministic per rng). */
export function exploreOutcome(planetId: string, rng: () => number): { kind: string; text: string; rewards: Cost[] } {
  void planetId;
  const r = rng();
  if (r < 0.18) return { kind: 'Ancient Ruins', text: 'Pre-collapse ruins beneath the regolith — sealed vaults of raw fragments.', rewards: [{ resource: 'fragments', amount: 3 + Math.floor(rng() * 4) }] };
  if (r < 0.33) return { kind: 'Dimensional Anomaly', text: 'A stable micro-rift hums above the pole. Your collectors drink deep.', rewards: [{ resource: 'darkEnergy', amount: 4 + Math.floor(rng() * 5) }] };
  if (r < 0.45) return { kind: 'Cache', text: 'A derelict hauler from a forgotten trade lane, holds still sealed.', rewards: [{ resource: 'credits', amount: 150 + Math.floor(rng() * 200) }, { resource: 'rareMatter', amount: 6 + Math.floor(rng() * 8) }] };
  const roll = rng();
  if (roll < 0.5) return { kind: 'Crystal Outcrop', text: 'Untouched crystal trees sparkle across the survey grid.', rewards: [{ resource: 'crystals', amount: 10 + Math.floor(rng() * 15) }] };
  return { kind: 'Survey', text: 'Orbital survey complete; the charts are marked and filed.', rewards: [{ resource: 'energy', amount: 20 }] };
}

/** Realm Standing (diplomacy-lite): campaign progress + presence per realm. */
export function realmStanding(s: GameState, realmId: string): { score: number; tier: string; tradeBonusPct: number } {
  const prog = s.realmProgress[realmId] ?? 0;
  const colonies = s.colonies.filter((id) => planetDef(id).realmId === realmId).length;
  const explored = s.exploredPlanets.filter((id) => planetDef(id).realmId === realmId).length;
  const score = prog * 10 + colonies * 15 + explored * 5 + (prog >= 6 ? 25 : 0);
  if (score >= 100) return { score, tier: 'Allied', tradeBonusPct: 10 };
  if (score >= 60) return { score, tier: 'Trusted', tradeBonusPct: 6 };
  if (score >= 30) return { score, tier: 'Friendly', tradeBonusPct: 3 };
  if (score >= 1) return { score, tier: 'Known', tradeBonusPct: 1 };
  return { score, tier: 'Stranger', tradeBonusPct: 0 };
}

export function standingTradeBonus(s: GameState): number {
  return Math.min(10, REALMS.reduce((a, r) => a + realmStanding(s, r.id).tradeBonusPct, 0));
}

/* ---------------- V11: Dynamic Market / Legacy / Megastructure ---------------- */

/** Deterministic daily market drift per resource (0.8x-1.2x). */
export function marketMultiplier(resource: string, now = Date.now()): number {
  const day = Math.floor(now / 86400000);
  let seed = day * 31 + 7;
  for (let i = 0; i < resource.length; i++) seed = (seed * 33 + resource.charCodeAt(i)) >>> 0;
  return 0.8 + mulberry32(seed)() * 0.4;
}

/** Credits per unit when selling: base rate x market drift x standing bonus. */
export function tradeRateFor(s: GameState, resource: keyof Resources, now = Date.now()): number {
  const base = TRADE_RATES[resource] ?? 1;
  return base * marketMultiplier(resource, now) * (1 + standingTradeBonus(s) / 100);
}

export const FORGE_COST: Cost[] = [{ resource: 'fragments', amount: 12 }, { resource: 'rareMatter', amount: 25 }];

export function forgeArtifact(s: GameState, rng: () => number): { ok: boolean; text: string } {
  const unowned = ARTIFACTS.filter((a) => !s.artifacts.some((o) => o.artifactId === a.id));
  const lowest = [...s.artifacts].sort((a, b) => a.level - b.level)[0];
  if (!unowned.length && (!lowest || lowest.level >= 5)) return { ok: false, text: 'Every artifact is mastered (Lv5) — the forge has nothing left to teach.' };
  if (!canAfford(s, FORGE_COST)) return { ok: false, text: `Forge needs ${FORGE_COST.map((c) => `${c.amount} ${RESOURCE_META[c.resource].name}`).join(' + ')}.` };
  spend(s, FORGE_COST);
  if (unowned.length && (rng() < 0.55 || !lowest)) {
    const pick = unowned[Math.floor(rng() * unowned.length) % unowned.length];
    s.artifacts.push({ artifactId: pick.id, level: 1, equippedTo: null });
    s.stats.artifactsFound++;
    return { ok: true, text: `Forged ${pick.icon} ${pick.name} (${pick.rarity}) from raw fragments.` };
  }
  lowest.level++;
  return { ok: true, text: `${artifactDef(lowest.artifactId).icon} ${artifactDef(lowest.artifactId).name} reforged to Lv${lowest.level}.` };
}

export function legacyBonusPct(s: GameState): number {
  return Math.min(30, s.legacy.ascensions * 10 + Math.floor(s.legacy.shards / 5));
}

/**
 * Prestige (BLUEPRINT #8): a deliberate new era. Resets city/resources/tech/
 * fleets/colonies (fresh starter empire, fresh terrain), keeps heroes,
 * artifacts, achievements-progress stats for battles, nemesis, Chronicle,
 * Journal and commander level. Grants Ascension Shards.
 */
export function ascend(s: GameState): { ok: boolean; shards: number; text: string } {
  if (s.commanderLevel < 5) return { ok: false, shards: 0, text: 'Ascension requires Commander Level 5 — your civilization is not ready to be reborn.' };
  const totalProgress = Object.values(s.realmProgress).reduce((a, n) => a + n, 0);
  const gained = 2 + Math.floor(s.commanderLevel / 4) + s.colonies.length + Math.floor(totalProgress / 3);
  const fresh = newGame();
  const keepChronicle = s.chronicle;
  const keepJournal = s.journal;
  const keepBattles = { won: s.stats.battlesWon, fought: s.stats.battlesFought };
  s.buildings = fresh.buildings;
  s.terrain = fresh.terrain;
  s.resources = { ...fresh.resources, credits: fresh.resources.credits + s.legacy.shards * 50 + gained * 100 };
  s.tech = {}; s.ships = {}; s.researchQueue = null; s.shipyardQueue = null;
  s.colonies = []; s.exploredPlanets = [];
  s.realmProgress = { verdance: 0 }; s.unlockedRealms = ['verdance'];
  s.stats = { ...fresh.stats, battlesWon: keepBattles.won, battlesFought: keepBattles.fought, heroesRecruited: s.heroes.length };
  s.claimedMissions = s.claimedMissions.filter((id) => id.startsWith('legcamp-'));
  s.chronicle = keepChronicle; s.journal = keepJournal;
  s.legacy.shards += gained; s.legacy.ascensions++;
  s.capacityBonus = { ...fresh.capacityBonus };
  pushChronicle(s, `Ascension ${s.legacy.ascensions}: the civilization is reborn (+${gained} shards, +${legacyBonusPct(s)}% legacy production).`);
  return { ok: true, shards: gained, text: `Ascended! +${gained} Ascension Shards. Era ${s.legacy.ascensions + 1} begins — heroes, artifacts and memory endure.` };
}

/** Build the next Dyson Anchor stage. Returns status text (or why not). */
export function buildMegastructureStage(s: GameState): { ok: boolean; text: string } {
  const stage = s.projects[MEGASTRUCTURE.id] ?? 0;
  if (stage >= MEGASTRUCTURE.stages.length) return { ok: false, text: 'The Dyson Anchor is complete.' };
  const cost = MEGASTRUCTURE.stages[stage];
  if (!canAfford(s, cost)) return { ok: false, text: `Stage ${stage + 1} needs ${cost.map((c) => `${c.amount} ${RESOURCE_META[c.resource].name}`).join(', ')}.` };
  spend(s, cost);
  s.projects[MEGASTRUCTURE.id] = stage + 1;
  if (stage + 1 >= MEGASTRUCTURE.stages.length) pushChronicle(s, 'Megastructure complete: the Dyson Anchor closes around the home star.');
  return { ok: true, text: `${MEGASTRUCTURE.name} stage ${stage + 1} complete (+15% energy production per stage).` };
}

/* ---------------- V12-lite: NPC galactic powers (local simulation) ---------------- */

export interface NpcCiv { name: string; power: number; territory: number; stance: string }

/** Deterministic per-day NPC civilization drift — a local simulation, labeled as such in UI. Never presented as real players. */
export function npcCivilizations(now = Date.now()): NpcCiv[] {
  const day = Math.floor(now / 86400000);
  const defs = [
    { name: 'Sylvaris Concordat', base: 420, stance: 'Expansionist' },
    { name: 'Cindermaw Dominion', base: 510, stance: 'Militarist' },
    { name: 'Pelagian Tidecourt', base: 380, stance: 'Diplomatic' },
    { name: 'Orrery Machine Synod', base: 460, stance: 'Technocratic' },
    { name: 'Sunder Riftmarches', base: 340, stance: 'Unpredictable' },
  ];
  return defs.map((d, i) => {
    const rng = mulberry32(day * 7919 + i * 131 + 17);
    const drift = 1 + (rng() - 0.42) * 0.1; // slow seeded walk, re-derived daily
    return { name: d.name, power: Math.round(d.base * drift), territory: 3 + Math.floor(rng() * 6), stance: d.stance };
  });
}

/* ---------------- V13-lite: Boss Rush ---------------- */

export function bossRushTeam(s: GameState, stage: number, rng: () => number): CombatUnit[] {
  const realm = REALMS[stage % REALMS.length];
  const e = realm.boss;
  const scale = 1 + stage * 0.18;
  const power = e.power * scale;
  const mkUnit = (name: string, emoji: string, mult: number, spd: number, skillName: string): CombatUnit => {
    const hp = Math.round(power * mult * 3.4);
    return { name, emoji, color: realm.accent, hp, maxHp: hp, atk: Math.round(power * mult * 0.17), def: Math.round(power * mult * 0.07), spd, skillName, heroClass: REALM_CLASS[realm.id] ?? 'Warrior', side: 'enemy' };
  };
  const leader = mkUnit(stage >= 3 ? `${e.name} ⟪Phase II⟫` : e.name, e.emoji, 1, 12, 'Boss Assault');
  if (stage >= 3) leader.passiveKind = 'vengeful';
  return [
    leader,
    mkUnit(realm.enemies[0].name, realm.enemies[0].emoji, 0.8, 10 + Math.floor(rng() * 4), 'Realm Assault'),
    mkUnit(realm.enemies[1].name, realm.enemies[1].emoji, 0.7, 11 + Math.floor(rng() * 4), 'Realm Assault'),
  ];
  void s;
}

export function bossRushReward(stage: number, win: boolean): Cost[] {
  if (!win) return [{ resource: 'fragments', amount: 1 }];
  return [
    { resource: 'credits', amount: 200 + stage * 120 },
    { resource: 'fragments', amount: 4 + stage * 2 },
    { resource: 'darkEnergy', amount: 2 + Math.floor(stage / 2) },
  ];
}

/* ---------------- V12: Galactic Civilizations (local deterministic sim) ---------------- */

const CIV_DEFS = [
  { id: 'sylvaris', name: 'Sylvaris Concordat', stance: 'Expansionist', realmId: 'verdance', power: 420, economy: 120, tech: 3, rel: 15 },
  { id: 'cindermaw', name: 'Cindermaw Dominion', stance: 'Militarist', realmId: 'cindermaw', power: 510, economy: 110, tech: 2, rel: -10 },
  { id: 'tidecourt', name: 'Pelagian Tidecourt', stance: 'Diplomatic', realmId: 'pelagia', power: 380, economy: 140, tech: 3, rel: 20 },
  { id: 'synod', name: 'Orrery Machine Synod', stance: 'Technocratic', realmId: 'orrery', power: 460, economy: 130, tech: 5, rel: 0 },
  { id: 'riftmarches', name: 'Sunder Riftmarches', stance: 'Unpredictable', realmId: 'sunder', power: 340, economy: 90, tech: 2, rel: -20 },
  { id: 'veilchoir', name: 'The Veilchoir Concord', stance: 'Reclusive', realmId: 'sunder', power: 310, economy: 85, tech: 4, rel: 0 },
];
export const SECRET_CIV_ID = 'veilchoir';

export function initialGalCivs(): GalCiv[] {
  return CIV_DEFS.filter((d) => d.id !== SECRET_CIV_ID).map((d) => ({ ...d, territory: 1, tradePact: false, ally: false, rival: false, history: ['Contacts established with the new power in Verdance.'] }));
}

export function initialPlanetOwners(): Record<string, string> {
  const owners: Record<string, string> = {};
  for (const d of CIV_DEFS) {
    const worlds = PLANETS.filter((p) => p.realmId === d.realmId);
    if (worlds[0]) owners[worlds[0].id] = d.id;
    if (d.id === 'cindermaw' && worlds[1]) owners[worlds[1].id] = d.id;
  }
  return owners;
}

export function civById(s: GameState, id: string): GalCiv | undefined {
  return s.galCivs.find((c) => c.id === id);
}

function civPush(c: GalCiv, text: string): void {
  c.history = [text, ...c.history].slice(0, 6);
}

/** One deterministic simulated day for every civilization. */
export function advanceGalacticDay(s: GameState, day: number): void {
  const unowned = () => PLANETS.filter((p) => !s.planetOwners[p.id] && !s.colonies.includes(p.id)).map((p) => p.id);
  s.galCivs.forEach((civ, idx) => {
    const rng = mulberry32(day * 100003 + idx * 911 + 7);
    civ.economy = Math.max(5, Math.min(500, Math.round(civ.economy * (0.98 + rng() * 0.05) + rng() * 4)));
    if (rng() < 0.12 && civ.tech < 12) { civ.tech++; civPush(civ, `Breakthrough: technology rises to Lv${civ.tech}.`); }
    if (rng() < 0.22 && civ.economy > 60) {
      const options = unowned();
      const own = options.filter((id) => PLANETS.find((p) => p.id === id)?.realmId === civ.realmId);
      const pool = own.length ? own : options;
      if (pool.length) {
        const pick = pool[Math.floor(rng() * pool.length) % pool.length];
        s.planetOwners[pick] = civ.id;
        civ.territory = Object.values(s.planetOwners).filter((o) => o === civ.id).length;
        civPush(civ, `Expanded into ${planetDef(pick).name}.`);
      }
    }
    const ev = rng();
    if (ev < 0.06) { civ.economy = Math.max(5, Math.round(civ.economy * 0.9)); civPush(civ, 'Trade crisis: convoys grounded, markets shudder.'); }
    else if (ev < 0.11) { civPush(civ, 'A border dispute simmers with a neighbor.'); }
    if (civ.economy < 35 && rng() < 0.05) {
      const stances = ['Expansionist', 'Diplomatic', 'Technocratic', 'Militarist', 'Unpredictable', 'Isolationist'];
      civ.stance = stances[(stances.indexOf(civ.stance) + 1) % stances.length];
      civ.economy = Math.min(500, Math.round(civ.economy * 1.35) + 12);
      civ.rel = Math.max(-100, Math.min(100, civ.rel + (rng() < 0.5 ? 12 : -12)));
      civPush(civ, `REVOLUTION: a new government rises — now ${civ.stance}.`);
      pushChronicle(s, `Revolution in ${civ.name}: new ${civ.stance} government (economy ${civ.economy}).`);
    }
    if (civ.tradePact) civ.rel = Math.min(100, civ.rel + 1);
    if (civ.rival) civ.rel = Math.max(-100, civ.rel - 1);
    civ.power = Math.max(20, Math.round(civ.economy * 0.6 + civ.tech * 22 + civ.territory * 18));
  });
  if (day > 0 && day % 30 === 0) runGalacticElection(s, day);
  disasterRoll(s, day);
  revealSecretCiv(s);
}

/* Diplomacy (V12): every action mutates real state with real consequences. */
export interface DiploResult { ok: boolean; text: string }

export function signTradePact(s: GameState, id: string): DiploResult {
  const c = civById(s, id);
  if (!c) return { ok: false, text: 'Unknown civilization.' };
  if (c.rival) return { ok: false, text: `${c.name} is at war with you — no trade until peace.` };
  if (c.tradePact) return { ok: false, text: 'A trade pact already stands.' };
  if (c.rel < -25) return { ok: false, text: `${c.name} refuses: relations too hostile (min −25). Send gifts or ease tensions first.` };
  c.tradePact = true; c.rel = Math.min(100, c.rel + 10);
  pushChronicle(s, `Trade pact signed with ${c.name}.`);
  civPush(c, 'Trade pact signed with your empire.');
  return { ok: true, text: `Trade pact with ${c.name}: convoys now trickle credits.` };
}

export function signPact(s: GameState, id: string): DiploResult {
  const c = civById(s, id);
  if (!c) return { ok: false, text: 'Unknown civilization.' };
  if (c.rival) return { ok: false, text: `${c.name} is your rival — diplomacy must come before pacts.` };
  if (c.ally) return { ok: false, text: 'Already allied.' };
  if (c.rel < 30) return { ok: false, text: `A defensive pact needs relations ≥ +30 (currently ${c.rel}). Trade and gifts warm them.` };
  c.ally = true; c.rel = Math.min(100, c.rel + 15);
  pushChronicle(s, `Defensive pact allied with ${c.name}.`);
  civPush(c, 'Defensive pact sealed with your empire.');
  return { ok: true, text: `Defensive pact with ${c.name}: friendly convoys, no expansion against you.` };
}

export function giftCiv(s: GameState, id: string): DiploResult {
  const c = civById(s, id);
  if (!c) return { ok: false, text: 'Unknown civilization.' };
  if (!spend(s, [{ resource: 'credits', amount: 200 }])) return { ok: false, text: 'Gift needs 200 credits.' };
  c.rel = Math.min(100, c.rel + 8);
  civPush(c, 'Accepted your gift convoy (+relations).');
  return { ok: true, text: `Gift delivered to ${c.name} (+8 relations).` };
}

export function embargoCiv(s: GameState, id: string): DiploResult {
  const c = civById(s, id);
  if (!c) return { ok: false, text: 'Unknown civilization.' };
  c.tradePact = false; c.ally = false; c.rel = Math.max(-100, c.rel - 15);
  c.economy = Math.max(5, Math.round(c.economy * 0.9));
  pushChronicle(s, `Embargo imposed on ${c.name}.`);
  civPush(c, 'Your embargo bites (−economy, −relations).');
  return { ok: true, text: `Embargo on ${c.name}: their economy contracts, relations sour.` };
}

export function declareWarOn(s: GameState, id: string): DiploResult {
  const c = civById(s, id);
  if (!c) return { ok: false, text: 'Unknown civilization.' };
  c.rival = true; c.tradePact = false; c.ally = false; c.rel = Math.max(-100, c.rel - 40);
  c.power = Math.round(c.power * 1.1);
  pushChronicle(s, `WAR declared on ${c.name}.`);
  civPush(c, 'You declared war. Their fleets mobilize.');
  return { ok: true, text: `War declared on ${c.name}. Their fleets mobilize (+power). Colonizing their worlds now means invasion battles.` };
}

/* ---------------- V13: Fleet formations, upgrades, fleet battles ---------------- */

export const FORMATIONS: Record<string, { name: string; fleetMult: number; defenseMult: number; desc: string }> = {
  balanced: { name: 'Balanced Wall', fleetMult: 1, defenseMult: 1, desc: 'No modifiers.' },
  assault: { name: 'Assault Lance', fleetMult: 1.2, defenseMult: 0.9, desc: '+20% fleet power, −10% planetary defense.' },
  guardian: { name: 'Guardian Shell', fleetMult: 0.9, defenseMult: 1.15, desc: '−10% fleet power, +15% planetary defense.' },
  pincer: { name: 'Pincer Maneuver', fleetMult: 1.1, defenseMult: 0.85, desc: '+10% fleet power — but only with ≥2 ship classes flying together; a single-class fleet drops to −15%.' },
  screen: { name: 'Scout Screen', fleetMult: 0.92, defenseMult: 1.08, desc: '−8% fleet power, +8% defense. Each scout adds +1.5% fleet power (max +15%).' },
};

export function shipUpgradeCost(level: number): Cost[] {
  return [{ resource: 'credits', amount: 60 * (level + 1) }, { resource: 'titanium', amount: 15 * (level + 1) }];
}

export function upgradeShip(s: GameState, shipId: string): DiploResult {
  const owned = s.ships[shipId] ?? 0;
  if (owned <= 0) return { ok: false, text: 'You own no ships of that class to upgrade.' };
  const lvl = s.fleetUpgrades[shipId] ?? 0;
  if (lvl >= 5) return { ok: false, text: `${shipDef(shipId).name} is fully upgraded (Lv5).` };
  const cost = shipUpgradeCost(lvl);
  if (!canAfford(s, cost)) return { ok: false, text: `Upgrade needs ${cost.map((c) => `${c.amount} ${RESOURCE_META[c.resource].name}`).join(' + ')}.` };
  spend(s, cost);
  s.fleetUpgrades[shipId] = lvl + 1;
  return { ok: true, text: `${shipDef(shipId).name} upgraded to Lv${lvl + 1} (+8% power per level).` };
}

/** Abstract fleet engagement: odds from real fleet power vs enemy power (seeded). */
export function fleetBattle(s: GameState, enemyPower: number, rng: () => number): { win: boolean; playerPower: number; chance: number } {
  const pp = fleetPower(s);
  const chance = Math.max(0.05, Math.min(0.95, pp / Math.max(1, pp + enemyPower)));
  return { win: rng() < chance, playerPower: pp, chance };
}

/**
 * Colonize a civ-owned world = invasion (V15 conquest loop). On win the
 * colony is founded and ownership flips; on loss nothing is spent.
 */
export function resolveInvasion(s: GameState, planetId: string, rng: () => number): { win: boolean; text: string } {
  const p = PLANETS.find((x) => x.id === planetId) ?? s.proceduralPlanets.find((x) => x.id === planetId);
  const ownerId = s.planetOwners[planetId];
  const civ = ownerId ? civById(s, ownerId) : undefined;
  if (!p || !civ) return { win: false, text: 'No opposing fleet to invade.' };
  if (fleetPower(s) < p.difficulty * 25) return { win: false, text: `Fleet too weak: need power ≥ ${p.difficulty * 25} to force a landing on ${p.name}.` };
  if (!canAfford(s, p.colonizeCost)) return { win: false, text: 'Cannot afford the colonization cost.' };
  spendReadiness(s, 8);
  const { win } = fleetBattle(s, civ.power * 0.7, rng);
  civ.rel = Math.max(-100, civ.rel - (win ? 25 : 5));
  if (!win) {
    pushChronicle(s, `Invasion of ${p.name} repelled by ${civ.name}.`);
    civPush(civ, `Repelled your landing on ${p.name}.`);
    return { win: false, text: `Invasion repelled by ${civ.name}'s fleet — ${p.name} remains theirs.` };
  }
  spend(s, p.colonizeCost);
  s.colonies.push(planetId);
  s.planetOwners[planetId] = 'player';
  civ.territory = Math.max(0, Object.values(s.planetOwners).filter((o) => o === civ.id).length);
  s.stats.coloniesFounded += 1;
  if (!s.exploredPlanets.includes(planetId)) s.exploredPlanets.push(planetId);
  pushChronicle(s, `${p.name} taken from ${civ.name} by fleet invasion.`);
  civPush(civ, `Lost ${p.name} to your invasion fleets.`);
  return { win: true, text: `Invasion succeeds! ${p.name} is yours — ${civ.name} will not forget (−25 relations).` };
}

/** Galactic News Network (V16-lite): composed from real state (chronicle, civ histories, market). */
export function galacticNews(s: GameState, now = Date.now()): string[] {
  const out: string[] = [];
  for (const c of s.chronicle.slice(0, 3)) out.push(`📜 ${c}`);
  const movers = [...s.galCivs].sort((a, b) => b.power - a.power);
  if (movers[0]) out.push(`🌌 Strongest power: ${movers[0].name} (pwr ${movers[0].power}, ${movers[0].stance.toLowerCase()}).`);
  for (const c of s.galCivs) if (c.history[0]) out.push(`🛰️ ${c.name}: ${c.history[0]}`);
  const hot = (Object.keys(TRADE_RATES) as (keyof Resources)[]).map((r) => ({ r, m: marketMultiplier(r, now) })).sort((a, b) => b.m - a.m)[0];
  if (hot) out.push(`📈 Market watch: ${RESOURCE_META[hot.r].name} is hot today (×${hot.m.toFixed(2)} trade value).`);
  return out.slice(0, 8);
}

/* ---------------- V16-lite: procedural planets via deep scan ---------------- */

const PROC_A = ['Zhar', 'Vel', 'Kor', 'Tha', 'Mi', 'Ora', 'Bel', 'Qua', 'Xan', 'Ith', 'Sol', 'Nyx'];
const PROC_B = ['mara', 'thune', 'xis', 'dor', 'pheon', 'gara', 'lo', 'syr', 'vane', 'oth'];
const PROC_KINDS: { kind: string; specialty: ResourceId; population: string }[] = [
  { kind: 'Crystal World', specialty: 'crystals', population: 'Geode singers' },
  { kind: 'Void Shard', specialty: 'darkEnergy', population: 'Silent watchers' },
  { kind: 'Garden Moon', specialty: 'energy', population: 'Photosynthetic clans' },
  { kind: 'Forge Planet', specialty: 'titanium', population: 'Smelt guilds' },
  { kind: 'Archive World', specialty: 'rareMatter', population: 'Librarian monks' },
];
const PROC_HAZARDS = ['Ion storms', 'Seismic unrest', 'None detected', 'Magnetic anomaly', 'Spore winds', 'Temporal static'];

export function generateProceduralPlanet(seed: number): ProceduralPlanet {
  const rng = mulberry32(seed);
  const kind = PROC_KINDS[Math.floor(rng() * PROC_KINDS.length) % PROC_KINDS.length];
  const difficulty = 2 + Math.floor(rng() * 8);
  const realm = REALMS[Math.floor(rng() * REALMS.length) % REALMS.length];
  return {
    id: `proc-${seed}`,
    name: `${PROC_A[Math.floor(rng() * PROC_A.length) % PROC_A.length]}${PROC_B[Math.floor(rng() * PROC_B.length) % PROC_B.length]}-${100 + Math.floor(rng() * 900)}`,
    kind: kind.kind,
    desc: `A ${kind.kind.toLowerCase()} beyond the mapped lanes, tucked into ${realm.name}.`,
    realmId: realm.id,
    specialty: kind.specialty,
    difficulty,
    population: kind.population,
    hazard: PROC_HAZARDS[Math.floor(rng() * PROC_HAZARDS.length) % PROC_HAZARDS.length],
    history: `Uncharted until your deep scan (seed ${seed}). Salvage rights contested by nobody — yet.`,
    colonizeCost: [{ resource: 'credits', amount: 250 + difficulty * 90 }, { resource: 'titanium', amount: 80 + difficulty * 30 }],
    exploreReward: [{ resource: kind.specialty, amount: 25 + difficulty * 6 }],
  };
}

export function deepScanCost(s: GameState): number {
  const cmd = commanderDef(s.mainCommander ?? '');
  return cmd && cmd.spec === 'exploration' ? 84 : 120;
}
export function deepScanPlanet(s: GameState, now = Date.now()): { ok: boolean; text: string; planet?: ProceduralPlanet } {
  const scanCost = deepScanCost(s);
  if (!canAfford(s, [{ resource: 'energy', amount: scanCost }])) return { ok: false, text: `Deep scan needs ${scanCost} energy.` };
  if (s.proceduralPlanets.length >= 12) return { ok: false, text: 'Chart is full (12 procedural worlds) — the array is saturated.' };
  spend(s, [{ resource: 'energy', amount: scanCost }]);
  const seed = (Math.floor(now / 60000) * 2654435761 + s.proceduralPlanets.length * 40503 + 11) >>> 0;
  const planet = generateProceduralPlanet(seed);
  s.proceduralPlanets.push(planet);
  pushJournal(s, { planetId: planet.id, kind: 'Deep Scan', text: `Charted ${planet.name} (${planet.kind}) in ${realmDef(planet.realmId).name}. Hazard: ${planet.hazard}.` });
  pushChronicle(s, `Deep scan charts ${planet.name}.`);
  return { ok: true, text: `Deep scan found ${planet.name} — a ${planet.kind} (${planet.hazard}).`, planet };
}


// ---------------------------------------------------------------------------
// V15 — Galactic Conquest (endgame): territorial dominance tiers with real
// rewards, claimed via the `projects` record (no new save fields needed).
// ---------------------------------------------------------------------------
export interface ConquestTier { id: string; name: string; need: number; reward: Cost[]; blurb: string; }
export const CONQUEST_TIERS: ConquestTier[] = [
  { id: 'foothold', name: 'Foothold', need: 2, reward: [{ resource: 'credits', amount: 500 }], blurb: 'Two worlds fly your banner. The galaxy takes notice.' },
  { id: 'regional', name: 'Regional Power', need: 5, reward: [{ resource: 'titanium', amount: 400 }, { resource: 'fragments', amount: 6 }], blurb: 'A regional power — rivals now court or fear you.' },
  { id: 'dominator', name: 'Dominator', need: 9, reward: [{ resource: 'rareMatter', amount: 120 }, { resource: 'darkEnergy', amount: 12 }], blurb: 'Nine worlds. Your fleets are the law here.' },
  { id: 'unifier', name: 'Galactic Unifier', need: 14, reward: [{ resource: 'credits', amount: 5000 }, { resource: 'fragments', amount: 25 }], blurb: 'Fourteen worlds united. The Conquest is complete — the multiverse is yours to shape.' },
];
export interface ConquestStatus { owned: number; total: number; pct: number; claimed: string[]; next?: ConquestTier; }
export function conquestStatus(s: GameState): ConquestStatus {
  const owned = s.colonies.length;
  const total = PLANETS.length + s.proceduralPlanets.length;
  const claimed = CONQUEST_TIERS.filter((t) => s.projects['conquest:' + t.id] === 1).map((t) => t.id);
  const next = CONQUEST_TIERS.find((t) => s.projects['conquest:' + t.id] !== 1);
  return { owned, total, pct: total > 0 ? Math.round((owned / total) * 100) : 0, claimed, next };
}
export function claimConquestTier(s: GameState, tierId: string): { ok: boolean; text: string } {
  const tier = CONQUEST_TIERS.find((t) => t.id === tierId);
  if (!tier) return { ok: false, text: '⚠️ Unknown conquest tier.' };
  if (s.projects['conquest:' + tier.id] === 1) return { ok: false, text: `⚠️ ${tier.name} already claimed.` };
  if (s.colonies.length < tier.need)
    return { ok: false, text: `⚠️ ${tier.name} requires ${tier.need} colonies — you hold ${s.colonies.length}. Expand!` };
  s.projects['conquest:' + tier.id] = 1;
  applyRewards(s, tier.reward);
  const got = tier.reward.map((c) => `+${c.amount} ${c.resource}`).join(', ');
  pushChronicle(s, `Conquest milestone: ${tier.name} (${tier.need} worlds).`);
  return { ok: true, text: `🏆 ${tier.name}! ${got}` };
}

// ---------------------------------------------------------------------------
// V13 — Advanced Fleet Command: commanders, logistics/readiness, fleet
// groups, missions, synergies, allied support, battle history.
// ---------------------------------------------------------------------------
export function commanderLevelOf(s: GameState, id: string): number {
  const xp = s.commanders[id]?.xp ?? 0;
  return Math.min(10, 1 + Math.floor(xp / 60));
}
export function recruitCommander(s: GameState, id: string): DiploResult {
  const def = commanderDef(id);
  if (!def) return { ok: false, text: 'No such commander.' };
  if (s.commanders[id]) return { ok: false, text: `${def.name} already serves in your fleet.` };
  if (!canAfford(s, COMMANDER_RECRUIT_COST)) return { ok: false, text: `Recruiting ${def.name} costs ${COMMANDER_RECRUIT_COST.map((c) => c.amount + ' ' + c.resource).join(', ')}.` };
  spend(s, COMMANDER_RECRUIT_COST);
  s.commanders[id] = { level: 1, xp: 0 };
  return { ok: true, text: `${def.icon} ${def.name} (${def.title}) joins your officer corps!` };
}
export function assignCommander(s: GameState, id: string): DiploResult {
  if (id && !s.commanders[id]) return { ok: false, text: 'Recruit that commander first.' };
  s.mainCommander = id;
  for (const g of s.fleetGroups) if (g.commanderId === id && id) g.commanderId = '';
  const def = commanderDef(id);
  return { ok: true, text: id ? `${def?.icon ?? ''} ${def?.name} now commands the main fleet.` : 'Main fleet command vacated.' };
}
export function assignGroupCommander(s: GameState, groupId: string, id: string): DiploResult {
  const g = s.fleetGroups.find((x) => x.id === groupId);
  if (!g) return { ok: false, text: 'No such detachment.' };
  if (id) {
    if (!s.commanders[id]) return { ok: false, text: 'Recruit that commander first.' };
    if (s.mainCommander === id) s.mainCommander = '';
    for (const o of s.fleetGroups) if (o.commanderId === id) o.commanderId = '';
  }
  g.commanderId = id;
  const def = commanderDef(id);
  return { ok: true, text: id ? `${def?.icon ?? ''} ${def?.name} commands ${g.name}.` : `${g.name} has no commander.` };
}
/** Award XP to a commander; returns level-up notes. Level derives from XP (cap 10). */
export function awardCommanderXp(s: GameState, id: string, amount: number): string[] {
  if (!id || !s.commanders[id]) return [];
  const before = commanderLevelOf(s, id);
  s.commanders[id].xp += amount;
  s.commanders[id].level = commanderLevelOf(s, id);
  const after = s.commanders[id].level;
  return after > before ? [`${commanderDef(id)?.name} reached level ${after}!`] : [];
}
export function commanderFleetMultFor(s: GameState, commanderId: string, formation: string): number {
  const def = commanderDef(commanderId ?? '');
  if (!def || !s.commanders[commanderId]) return 1;
  const lvl = commanderLevelOf(s, commanderId);
  let m = 1;
  if (def.spec === 'veteran') m += 0.06 + lvl * 0.005;
  if (def.spec === 'assault') { m += lvl * 0.01; if (formation === 'assault') m += 0.12; }
  if (def.spec === 'exploration') m += lvl * 0.005;
  return m;
}
export function commanderDefenseMult(s: GameState): number {
  const def = commanderDef(s.mainCommander ?? '');
  if (!def || !s.commanders[s.mainCommander]) return 1;
  const lvl = commanderLevelOf(s, s.mainCommander);
  let m = 1;
  if (def.spec === 'guardian') { m += lvl * 0.01; if (s.formation === 'guardian') m += 0.12; }
  return m;
}
export function logisticsDiscount(s: GameState): number {
  const def = commanderDef(s.mainCommander ?? '');
  if (!def || def.spec !== 'logistics' || !s.commanders[s.mainCommander]) return 0;
  return Math.min(0.4, 0.3 + commanderLevelOf(s, s.mainCommander) * 0.01);
}
export function readinessMult(s: GameState): number {
  const r = Math.min(100, Math.max(0, s.fleetReadiness ?? 100));
  return 0.55 + 0.45 * (r / 100);
}
export function spendReadiness(s: GameState, amount: number): void {
  s.fleetReadiness = Math.min(100, Math.max(0, (s.fleetReadiness ?? 100) - amount));
}
export function totalShips(s: GameState): number {
  let n = Object.values(s.ships).reduce((a, b) => a + b, 0);
  for (const g of s.fleetGroups) n += Object.values(g.ships).reduce((a, b) => a + b, 0);
  return n;
}
export function fleetUpkeepPerSecond(s: GameState): number {
  return Math.round(totalShips(s) * 0.004 * (1 - logisticsDiscount(s)) * 10000) / 10000;
}
export function maintainFleetCost(s: GameState): Cost[] {
  const missing = 100 - (s.fleetReadiness ?? 100);
  const n = Math.max(1, totalShips(s));
  const disc = 1 - logisticsDiscount(s) * 1.33; // logistics also cuts maintenance ~40% at full discount
  const credits = Math.round(missing * n * 0.35 * Math.max(0.5, disc));
  const titanium = Math.round(missing * n * 0.06 * Math.max(0.5, disc));
  return [{ resource: 'credits', amount: credits }, { resource: 'titanium', amount: titanium }];
}
export function maintainFleet(s: GameState): DiploResult {
  if ((s.fleetReadiness ?? 100) >= 100) return { ok: false, text: 'Fleet readiness is already at 100%.' };
  const cost = maintainFleetCost(s);
  if (!canAfford(s, cost)) return { ok: false, text: `Maintenance costs ${cost.map((c) => c.amount + ' ' + c.resource).join(', ')} — cannot afford.` };
  spend(s, cost);
  s.fleetReadiness = 100;
  return { ok: true, text: `🔧 Fleet fully serviced — readiness 100%.` };
}
export function shipKinds(ships: Record<string, number>): number {
  return Object.entries(ships).filter(([, n]) => n > 0).length;
}
/** Combined-arms synergy: mixed fleets fight above their paper strength. */
export function fleetSynergyMult(ships: Record<string, number>): number {
  let m = 1;
  if (shipKinds(ships) >= 3) m *= 1.05;
  if ((ships['carrier'] ?? 0) > 0 && (ships['fighter'] ?? 0) > 0) m *= 1.08;
  if ((ships['battleship'] ?? 0) > 0 && (ships['hauler'] ?? 0) > 0) m *= 1.03;
  return m;
}
export function formationFleetMult(s: GameState, ships: Record<string, number>): number {
  const f = FORMATIONS[s.formation] ?? FORMATIONS.balanced;
  let m = f.fleetMult;
  if (s.formation === 'pincer') m = shipKinds(ships) >= 2 ? 1.1 : 0.85;
  if (s.formation === 'screen') m = 0.92 + Math.min(0.15, (ships['scout'] ?? 0) * 0.015);
  return m;
}
export function formationDefenseMult(s: GameState, ships: Record<string, number>): number {
  const f = FORMATIONS[s.formation] ?? FORMATIONS.balanced;
  let m = f.defenseMult;
  if (s.formation === 'pincer') m = shipKinds(ships) >= 2 ? 0.85 : 0.75;
  void ships;
  return m;
}
export function groupFormationFleetMult(group: FleetGroup, ships: Record<string, number>): number {
  const f = FORMATIONS[group.formation] ?? FORMATIONS.balanced;
  if (group.formation === 'pincer') return shipKinds(ships) >= 2 ? 1.1 : 0.85;
  if (group.formation === 'screen') return 0.92 + Math.min(0.15, (ships['scout'] ?? 0) * 0.015);
  return f.fleetMult;
}
export function groupPower(s: GameState, group: FleetGroup): number {
  let p = 0;
  for (const [id, n] of Object.entries(group.ships)) p += shipDef(id).power * n * (1 + (s.fleetUpgrades[id] ?? 0) * 0.08);
  const mult = 1 + (s.tech['fleet-1'] ?? 0) * 0.10 + (s.tech['fleet-2'] ?? 0) * 0.20;
  return Math.round(p * mult * groupFormationFleetMult(group, group.ships) * commanderFleetMultFor(s, group.commanderId, group.formation) * fleetSynergyMult(group.ships) * readinessMult(s));
}
/** Defensive-pact allies lend aux fleets beyond your borders (NPC allies, not real players). */
export function alliedSupportPower(s: GameState): number {
  let p = 0;
  for (const c of s.galCivs) if (c.ally && c.rel >= 30) p += c.power * 0.2;
  return Math.round(p);
}
export function raiderPower(s: GameState, rng: () => number): number {
  const base = 90 + s.colonies.length * 30 + Math.min(300, Math.floor((s.galDay ?? 0) % 1000) * 0.2);
  return Math.round(base * (0.75 + rng() * 0.5));
}
export function recordBattle(s: GameState, kind: string, enemy: string, playerPower: number, enemyPower: number, win: boolean, summary: string): void {
  const entry: BattleHistoryEntry = { date: new Date().toISOString().slice(0, 10), kind, enemy, playerPower, enemyPower, win, summary };
  s.battleHistory = [entry, ...s.battleHistory].slice(0, 30);
}
const GROUP_NAMES = ['Detachment Alpha', 'Detachment Bravo', 'Detachment Charlie'];
export function createFleetGroup(s: GameState): DiploResult {
  if (s.fleetGroups.length >= 3) return { ok: false, text: 'Fleet command staff supports at most 3 detachments.' };
  const n = s.fleetGroups.length + 1;
  const g: FleetGroup = { id: 'fg' + Date.now().toString(36) + n, name: GROUP_NAMES[n - 1] ?? ('Detachment ' + n), ships: {}, commanderId: '', formation: 'balanced', availableAt: 0 };
  s.fleetGroups.push(g);
  return { ok: true, text: `${g.name} formed — detach ships from the reserve below.` };
}
export function deleteFleetGroup(s: GameState, groupId: string): DiploResult {
  const i = s.fleetGroups.findIndex((g) => g.id === groupId);
  if (i < 0) return { ok: false, text: 'No such detachment.' };
  const g = s.fleetGroups[i];
  for (const [id, n] of Object.entries(g.ships)) s.ships[id] = (s.ships[id] ?? 0) + n;
  s.fleetGroups.splice(i, 1);
  return { ok: true, text: `${g.name} disbanded; its ships returned to the reserve.` };
}
export function detachShip(s: GameState, groupId: string, shipId: string, n: number): DiploResult {
  const g = s.fleetGroups.find((x) => x.id === groupId);
  if (!g) return { ok: false, text: 'No such detachment.' };
  const have = s.ships[shipId] ?? 0;
  const move = Math.min(Math.max(0, Math.floor(n)), have);
  if (move <= 0) return { ok: false, text: `No reserve ${shipDef(shipId).name} to detach.` };
  s.ships[shipId] = have - move;
  g.ships[shipId] = (g.ships[shipId] ?? 0) + move;
  return { ok: true, text: `Detached ${move}× ${shipDef(shipId).name} to ${g.name}.` };
}
export function returnShip(s: GameState, groupId: string, shipId: string, n: number): DiploResult {
  const g = s.fleetGroups.find((x) => x.id === groupId);
  if (!g) return { ok: false, text: 'No such detachment.' };
  const have = g.ships[shipId] ?? 0;
  const move = Math.min(Math.max(0, Math.floor(n)), have);
  if (move <= 0) return { ok: false, text: `${g.name} has no ${shipDef(shipId).name} to return.` };
  g.ships[shipId] = have - move;
  s.ships[shipId] = (s.ships[shipId] ?? 0) + move;
  return { ok: true, text: `Returned ${move}× ${shipDef(shipId).name} to the reserve.` };
}
export function setGroupFormation(s: GameState, groupId: string, formation: string): DiploResult {
  const g = s.fleetGroups.find((x) => x.id === groupId);
  if (!g || !FORMATIONS[formation]) return { ok: false, text: 'Invalid detachment or formation.' };
  g.formation = formation;
  return { ok: true, text: `${g.name} adopts ${FORMATIONS[formation].name}.` };
}
export type MissionKind = 'escort' | 'intercept' | 'expedition';
export interface MissionResult { ok: boolean; text: string; win: boolean; playerPower: number; enemyPower: number; }
export function runFleetMission(s: GameState, groupId: string, kind: MissionKind, rng: () => number, now = Date.now()): MissionResult {
  const fail = (text: string): MissionResult => ({ ok: false, text, win: false, playerPower: 0, enemyPower: 0 });
  const g = s.fleetGroups.find((x) => x.id === groupId);
  if (!g) return fail('No such detachment.');
  if (now < g.availableAt) return fail(`${g.name} is still completing its previous mission.`);
  if (Object.values(g.ships).reduce((a, b) => a + b, 0) <= 0) return fail(`${g.name} has no ships — detach some from the reserve.`);
  if ((s.fleetReadiness ?? 100) < 15) return fail('Fleet readiness below 15% — service the fleet first (Fleet tab → Maintain).');
  const cmd = commanderDef(g.commanderId ?? '');
  const cmdLevel = g.commanderId && s.commanders[g.commanderId] ? commanderLevelOf(s, g.commanderId) : 0;
  let playerPower = groupPower(s, g);
  let enemyPower = 0;
  let enemyName = 'Raiders';
  let cooldownMin = 3;
  let readinessCost = 5;
  if (kind === 'escort') {
    const partner = s.galCivs.filter((c) => c.tradePact).sort((a, b) => b.economy - a.economy)[0];
    if (!partner) return fail('Escort missions need a trade pact — sign one in the Alliance tab first.');
    enemyName = 'Pirate convoy hunters';
    enemyPower = Math.round(raiderPower(s, rng) * 0.65);
    playerPower += Math.round(alliedSupportPower(s) * 0.5);
    cooldownMin = 3; readinessCost = 4;
    void partner;
  } else if (kind === 'intercept') {
    enemyName = 'Raider strike wing';
    enemyPower = raiderPower(s, rng);
    const scouts = g.ships['scout'] ?? 0;
    let bonus = 0;
    if (cmd?.spec === 'interception') bonus = 0.15 + cmdLevel * 0.01 + (scouts > 0 ? 0.15 : 0);
    else if (scouts > 0) bonus = 0.08;
    playerPower = Math.round(playerPower * (1 + bonus));
    playerPower += Math.round(alliedSupportPower(s) * 0.5);
    cooldownMin = 4; readinessCost = 6;
  } else {
    if (!canAfford(s, [{ resource: 'energy', amount: 40 }])) return fail('Expedition needs 40⚡ of fuel energy.');
    spend(s, [{ resource: 'energy', amount: 40 }]);
    enemyName = 'Anomalous guardian constructs';
    enemyPower = Math.round(raiderPower(s, rng) * 0.5);
    playerPower += Math.round(alliedSupportPower(s) * 0.25);
    cooldownMin = 6; readinessCost = 5;
  }
  const chance = Math.max(0.05, Math.min(0.95, playerPower / Math.max(1, playerPower + enemyPower)));
  const win = rng() < chance;
  spendReadiness(s, readinessCost);
  g.availableAt = now + cooldownMin * 60000;
  const xpTarget = g.commanderId || s.mainCommander;
  const lvlUps = awardCommanderXp(s, xpTarget, win ? 10 : 4);
  const kindName = kind === 'escort' ? 'Escort convoy' : kind === 'intercept' ? 'Interception' : 'Deep expedition';
  if (!win) {
    const summary = `${g.name} lost the engagement (${playerPower} vs ${enemyPower}).`;
    recordBattle(s, kindName, enemyName, playerPower, enemyPower, false, summary);
    pushJournal(s, { planetId: g.id, kind: 'Mission', text: `${kindName} failed: ${summary}` });
    return { ok: true, win: false, playerPower, enemyPower, text: `💥 ${g.name} — ${kindName} FAILED vs ${enemyName} (${playerPower} vs ${enemyPower}, odds ${Math.round(chance * 100)}%). Readiness −${readinessCost}%. ${lvlUps.join(' ')}` };
  }
  let reward: Cost[] = [];
  if (kind === 'escort') {
    const partner = s.galCivs.filter((c) => c.tradePact).sort((a, b) => b.economy - a.economy)[0]!;
    const haulerBonus = (g.ships['hauler'] ?? 0) > 0 ? 1.4 : 1;
    reward = [{ resource: 'credits', amount: Math.round((260 + partner.economy * 2.2) * haulerBonus) }];
  } else if (kind === 'intercept') {
    reward = [{ resource: 'credits', amount: 200 }, { resource: 'fragments', amount: 4 }];
  } else {
    const scale = Math.min(3, 0.6 + playerPower / 600);
    const expBonus = cmd?.spec === 'exploration' ? 1.25 + cmdLevel * 0.02 : 1;
    reward = [
      { resource: 'rareMatter', amount: Math.max(8, Math.round(22 * scale * expBonus)) },
      { resource: 'crystals', amount: Math.max(10, Math.round(30 * scale * expBonus)) },
      { resource: 'fragments', amount: Math.max(1, Math.round(2 * scale * expBonus)) },
    ];
  }
  applyRewards(s, reward);
  const got = reward.map((c) => `+${c.amount} ${c.resource}`).join(', ');
  const summary = `${g.name} won (${playerPower} vs ${enemyPower}): ${got}.`;
  recordBattle(s, kindName, enemyName, playerPower, enemyPower, true, summary);
  pushJournal(s, { planetId: g.id, kind: 'Mission', text: `${kindName} success: ${summary}` });
  if (kind !== 'expedition') pushChronicle(s, `${kindName} by ${g.name} succeeded.`);
  return { ok: true, win: true, playerPower, enemyPower, text: `✅ ${g.name} — ${kindName} VICTORY vs ${enemyName} (${playerPower} vs ${enemyPower}, odds ${Math.round(chance * 100)}%). ${got}. ${lvlUps.join(' ')}` };
}


// ---------------------------------------------------------------------------
// V15 — Ancient Entity Saga: "Veshkaar, the Drowned Harmonic".
// Five chapters: objective → guardian boss (real simulateBattle) → branching
// decision with mechanical consequences → ending by harmony tally.
// State lives in GameState.saga and persists across ascensions (like nemesis).
// ---------------------------------------------------------------------------
export function sagaObjectiveValue(s: GameState, kind: string): number {
  switch (kind) {
    case 'explored': return s.stats.planetsExplored ?? 0;
    case 'colonies': return s.colonies.length;
    case 'artifacts': return s.artifacts.length;
    case 'bossRush': return s.bossRushStage ?? 0;
    case 'conquest': return CONQUEST_TIERS.filter((t) => s.projects['conquest:' + t.id] === 1).length;
    default: return 0;
  }
}
export function sagaObjectiveStatus(s: GameState): { done: boolean; current: number; target: number; label: string; chapterTitle: string } {
  const ch = SAGA_CHAPTERS[Math.min(s.saga?.chapter ?? 0, SAGA_CHAPTERS.length - 1)];
  const current = sagaObjectiveValue(s, ch.objective.kind);
  return { done: current >= ch.objective.target, current, target: ch.objective.target, label: ch.objective.label, chapterTitle: ch.title };
}
export function sagaBossTeam(s: GameState, chapterIdx: number, rng: () => number): CombatUnit[] {
  const ch = SAGA_CHAPTERS[chapterIdx];
  const boss = sagaBossDef(ch.bossId)!;
  const scale = 1 + chapterIdx * 0.12;
  const power = boss.power * scale;
  const mk = (name: string, emoji: string, mult: number, spd: number, skillName: string, color: string, cls = 'Mage'): CombatUnit => {
    const hp = Math.round(power * mult * 3.4);
    return { name, emoji, color, hp, maxHp: hp, atk: Math.round(power * mult * 0.17), def: Math.round(power * mult * 0.07), spd, skillName, heroClass: cls, side: 'enemy' };
  };
  const leader = mk(boss.name, boss.emoji, 1, 14, boss.skillName, boss.color);
  if (chapterIdx === SAGA_CHAPTERS.length - 1) leader.passiveKind = 'vengeful'; // Phase II: the Final Cadence bites back
  void s; void rng;
  if (chapterIdx === SAGA_CHAPTERS.length - 1) leader.heroClass = 'Cosmic Entity';
  return [leader, ...boss.adds.map((a, i) => mk(a.name, a.emoji, a.mult, 10 + i * 2, 'Harmonic Assault', boss.color, 'Warrior'))];
}
export function sagaBossReward(chapterIdx: number, win: boolean): Cost[] {
  if (!win) return [{ resource: 'fragments', amount: 1 }];
  return [
    { resource: 'fragments', amount: 6 + chapterIdx * 3 },
    { resource: 'darkEnergy', amount: 2 + chapterIdx * 2 },
    { resource: 'credits', amount: 300 + chapterIdx * 200 },
  ];
}
export function beginSagaBoss(s: GameState): DiploResult {
  const saga = s.saga;
  if (!saga || saga.stage === 'done') return { ok: false, text: 'The saga has ended.' };
  if (saga.stage === 'decision') return { ok: false, text: 'A decision awaits before the next chapter.' };
  const st = sagaObjectiveStatus(s);
  if (!st.done) return { ok: false, text: `Objective incomplete: ${st.label} (${st.current}/${st.target}).` };
  saga.stage = 'boss';
  return { ok: true, text: `Facing ${sagaBossDef(SAGA_CHAPTERS[saga.chapter].bossId)?.name}…` };
}
/** Call after a saga boss VICTORY (the battle itself is resolved by simulateBattle in App). */
export function sagaBossWon(s: GameState): DiploResult {
  const saga = s.saga;
  const ch = SAGA_CHAPTERS[saga.chapter];
  const boss = sagaBossDef(ch.bossId)!;
  if (!saga.bossesDefeated.includes(boss.id)) saga.bossesDefeated.push(boss.id);
  const reward = sagaBossReward(saga.chapter, true);
  applyRewards(s, reward);
  saga.stage = 'decision';
  const got = reward.map((c) => `+${c.amount} ${c.resource}`).join(', ');
  pushJournal(s, { planetId: 'saga-' + ch.id, kind: 'Saga Boss', text: `${boss.name} defeated at ${ch.title}. ${got}.` });
  pushChronicle(s, `Saga: ${boss.name} defeated (${ch.title}).`);
  return { ok: true, text: `${boss.emoji} ${boss.name} falls silent. ${got}. A choice now shapes the galaxy…` };
}
export function sagaBossLost(s: GameState): void {
  applyRewards(s, sagaBossReward(s.saga?.chapter ?? 0, false));
}
/** Sum of harmony points over decisions made so far. */
export function sagaHarmonyScore(s: GameState): number {
  let score = 0;
  for (const ch of SAGA_CHAPTERS) {
    const chosen = s.saga.decisions[ch.id];
    if (!chosen || !ch.decision) continue;
    const opt = ch.decision.options.find((o) => o.id === chosen);
    if (opt) score += opt.harmony;
  }
  return score;
}
export function sagaEndingForScore(score: number): string {
  return score >= 2 ? 'requiem' : score <= -2 ? 'throne' : 'drift';
}
export const SAGA_ENDINGS: Record<string, { name: string; text: string; reward: Cost[] }> = {
  requiem: { name: '🎶 The Requiem Ending', text: 'Every voice joins, then rests. Veshkaar dissolves into a sunrise heard across six realms — and the civilizations of the galaxy remember, forever, that their new neighbor once chose to harmonize.', reward: [{ resource: 'credits', amount: 3000 }, { resource: 'fragments', amount: 15 }] },
  throne: { name: '👑 The Throne Ending', text: 'The choir does not stop. It changes key. Every verse across the multiverse now carries your name, and the silence — when it comes — will come at your word.', reward: [{ resource: 'darkEnergy', amount: 80 }, { resource: 'rareMatter', amount: 120 }] },
  drift: { name: '🌌 The Drift Ending', text: 'No victor, no requiem. The note fades into the ordinary dark. The multiverse resumes — changed in ways no chronicler can quite name, which is itself a kind of victory.', reward: [{ resource: 'fragments', amount: 25 }, { resource: 'crystals', amount: 200 }] },
};
/** Apply a branching decision. Consequences are permanent and recorded in the World Memory. */
export function makeSagaDecision(s: GameState, optionId: string): DiploResult {
  const saga = s.saga;
  if (!saga || saga.stage !== 'decision') return { ok: false, text: 'No saga decision is pending.' };
  const ch = SAGA_CHAPTERS[saga.chapter];
  if (!ch.decision) return { ok: false, text: 'This chapter holds no decision.' };
  const opt = ch.decision.options.find((o) => o.id === optionId);
  if (!opt) return { ok: false, text: 'Unknown choice.' };
  const fx = opt.effects;
  if (fx.sacrificeColony && s.colonies.length <= 1)
    return { ok: false, text: 'That sacrifice requires at least 2 colonies — you cannot offer your only world.' };
  saga.decisions[ch.id] = opt.id;
  // resource effects (positive grants; a negative credit cost is paid if affordable)
  const grants: Cost[] = [];
  (Object.entries(fx) as [string, unknown][]).forEach(([k, v]) => {
    if (typeof v === 'number' && ['credits', 'darkEnergy', 'fragments', 'rareMatter', 'titanium', 'crystals', 'energy'].includes(k)) {
      if (v > 0) grants.push({ resource: k as Cost['resource'], amount: v });
      else if (k === 'credits' && v < 0) s.resources.credits = Math.max(0, s.resources.credits + v);
    }
  });
  if (grants.length) applyRewards(s, grants);
  if (fx.relAll) for (const c of s.galCivs) c.rel = Math.max(-100, Math.min(100, c.rel + fx.relAll));
  if (fx.civRel) { const c = civById(s, fx.civRel[0]); if (c) c.rel = Math.max(-100, Math.min(100, c.rel + fx.civRel[1])); }
  if (fx.nemesisMult) s.nemesis.power = Math.max(30, Math.min(4000, Math.round(s.nemesis.power * fx.nemesisMult)));
  if (fx.sacrificeColony) {
    const lost = s.colonies.pop();
    if (lost) { delete s.planetOwners[lost]; pushChronicle(s, `Saga sacrifice: the colony world ${lost} offered itself to the silence.`); }
  }
  pushChronicle(s, `Saga decision (${ch.title}): ${opt.label}.`);
  const isLast = saga.chapter >= SAGA_CHAPTERS.length - 1;
  if (!isLast) {
    saga.chapter++;
    saga.stage = 'objective';
    return { ok: true, text: `✅ ${opt.label} — the galaxy remembers. Next: ${SAGA_CHAPTERS[saga.chapter].title}.` };
  }
  // Final chapter → ending by harmony tally
  const ending = sagaEndingForScore(sagaHarmonyScore(s));
  saga.ending = ending;
  saga.stage = 'done';
  const endDef = SAGA_ENDINGS[ending];
  applyRewards(s, endDef.reward);
  if (!s.artifacts.some((a) => a.artifactId === 'veshkaar-choir')) {
    s.artifacts.push({ artifactId: 'veshkaar-choir', level: 1, equippedTo: null });
    s.stats.artifactsFound++;
  }
  const got = endDef.reward.map((c) => `+${c.amount} ${c.resource}`).join(', ');
  pushChronicle(s, `SAGA COMPLETE — ${endDef.name}: ${endDef.text}`);
  pushJournal(s, { planetId: 'saga-ending', kind: 'Saga Ending', text: `${endDef.name}. ${got}. The Choir of the Drowned Harmonic is yours.` });
  return { ok: true, text: `${endDef.name} — ${endDef.text} ${got}. 🎶 Choir of the Drowned Harmonic gained!` };
}


// ---------------------------------------------------------------------------
// V16 — Planetary Development: tiers, population, happiness, specialization,
// defenses, surveys, trade routes, local events. Planet traits (specialty,
// difficulty, hazard, kind) drive real production/defense/strategy effects.
// ---------------------------------------------------------------------------
export const DEV_TIERS = [
  { name: 'Outpost', housing: 120, jobs: 40 },
  { name: 'Settlement', housing: 400, jobs: 150 },
  { name: 'Colony', housing: 1200, jobs: 450 },
  { name: 'Metropolis', housing: 4000, jobs: 1500 },
  { name: 'Capital World', housing: 12000, jobs: 5000 },
];
export const DEV_UPGRADE_COSTS: Cost[][] = [
  [{ resource: 'credits', amount: 300 }, { resource: 'titanium', amount: 120 }],
  [{ resource: 'credits', amount: 900 }, { resource: 'crystals', amount: 150 }],
  [{ resource: 'credits', amount: 2400 }, { resource: 'titanium', amount: 500 }, { resource: 'crystals', amount: 300 }],
  [{ resource: 'credits', amount: 6000 }, { resource: 'rareMatter', amount: 200 }, { resource: 'crystals', amount: 600 }],
];
export const RESOURCE_SPECS = ['credits', 'energy', 'titanium', 'crystals', 'rareMatter', 'darkEnergy', 'fragments'] as const;
export function planetDefAny(s: GameState, pid: string): (typeof PLANETS)[number] | ProceduralPlanet | undefined {
  return PLANETS.find((x) => x.id === pid) ?? s.proceduralPlanets.find((x) => x.id === pid);
}
export function planetDevOf(s: GameState, pid: string): PlanetDev {
  if (!s.planetDev) s.planetDev = {};
  let dev = s.planetDev[pid];
  if (!dev) {
    dev = { tier: 0, specialization: 'balanced', population: 40, happiness: 70, defense: 0, surveyed: false, tradeRoute: '' };
    s.planetDev[pid] = dev;
  }
  return dev;
}
export function hazardPenalty(s: GameState, pid: string): number {
  const p = planetDefAny(s, pid);
  if (!p) return 0;
  const hz = (p as ProceduralPlanet).hazard as string | undefined;
  if (hz) {
    if (hz === 'None detected') return 0;
    if (hz.includes('Seismic')) return 15;
    if (hz.includes('Temporal')) return 20;
    return 10;
  }
  return p.difficulty >= 8 ? 10 : p.difficulty >= 6 ? 5 : 0;
}
export function colonyHappinessMult(dev: PlanetDev): number {
  return 0.55 + (Math.min(100, Math.max(0, dev.happiness)) / 100) * 0.6;
}
export function colonyProduction(s: GameState): Partial<Resources> {
  const out: Partial<Resources> = {};
  const add = (r: keyof Resources, v: number) => { out[r] = (out[r] ?? 0) + v; };
  for (const pid of s.colonies) {
    const p = planetDefAny(s, pid);
    if (!p) continue;
    const dev = planetDevOf(s, pid);
    const tierMult = 1 + dev.tier * 0.5;
    const surveyMult = dev.surveyed ? 1.25 : 1;
    const happy = colonyHappinessMult(dev);
    const base = (0.16 + p.difficulty * 0.02) * tierMult * surveyMult * happy;
    const spec = dev.specialization;
    if (spec === 'fortress') {
      add(p.specialty, base * 0.8);
    } else if (spec !== 'balanced' && (RESOURCE_SPECS as readonly string[]).includes(spec)) {
      add(spec as keyof Resources, base * 2.2);
    } else {
      add(p.specialty, base);
    }
    add('credits', 0.25 * (1 + dev.tier * 0.4) * happy * (spec === 'balanced' || spec === 'fortress' ? 1 : 0.7));
    if (dev.tradeRoute) {
      const civ = civById(s, dev.tradeRoute);
      if (civ && civ.tradePact) add('credits', civ.economy * 0.002 * (1 + dev.tier * 0.3) * happy * (civ.realmId !== p.realmId ? 1.5 : 1)); // V17 interdimensional freight premium
    }
  }
  return out;
}
export function colonyDefensePower(s: GameState): number {
  let total = 0;
  for (const pid of s.colonies) {
    const dev = planetDevOf(s, pid);
    if (dev.defense <= 0) continue;
    total += dev.defense * 25 * (1 + dev.tier * 0.25) * (dev.specialization === 'fortress' ? 1.5 : 1);
  }
  return Math.round(total);
}
export function devTierName(tier: number): string {
  return DEV_TIERS[Math.min(4, Math.max(0, tier))].name;
}
export function upgradePlanet(s: GameState, pid: string): DiploResult {
  if (!s.colonies.includes(pid)) return { ok: false, text: 'That world is not your colony.' };
  const dev = planetDevOf(s, pid);
  if (dev.tier >= 4) return { ok: false, text: `${planetDefAny(s, pid)?.name} is already a Capital World.` };
  const cost = DEV_UPGRADE_COSTS[dev.tier];
  if (!canAfford(s, cost)) return { ok: false, text: `Upgrade to ${devTierName(dev.tier + 1)} needs ${cost.map((c) => `${c.amount} ${RESOURCE_META[c.resource].name}`).join(', ')}.` };
  spend(s, cost);
  dev.tier++;
  dev.happiness = Math.min(100, dev.happiness + 3);
  const p = planetDefAny(s, pid);
  pushJournal(s, { planetId: pid, kind: 'Development', text: `${p?.name} developed into a ${devTierName(dev.tier)}.` });
  return { ok: true, text: `🏙️ ${p?.name} is now a ${devTierName(dev.tier)} (housing ${DEV_TIERS[dev.tier].housing}, jobs ${DEV_TIERS[dev.tier].jobs}).` };
}
export function setPlanetSpecialization(s: GameState, pid: string, spec: string): DiploResult {
  if (!s.colonies.includes(pid)) return { ok: false, text: 'That world is not your colony.' };
  const dev = planetDevOf(s, pid);
  if (dev.tier < 1 && spec !== 'balanced') return { ok: false, text: 'Specialization requires at least a Settlement (tier 1) — upgrade first.' };
  if (spec !== 'balanced' && spec !== 'fortress' && !(RESOURCE_SPECS as readonly string[]).includes(spec))
    return { ok: false, text: 'Unknown specialization.' };
  dev.specialization = spec;
  const p = planetDefAny(s, pid);
  const label = spec === 'balanced' ? 'balanced development' : spec === 'fortress' ? 'fortress world' : `${spec} extraction focus`;
  return { ok: true, text: `🎯 ${p?.name} specializes in ${label}.` };
}
export const PLANET_SURVEY_COST: Cost[] = [{ resource: 'energy', amount: 60 }, { resource: 'credits', amount: 150 }];
export function planetDefenseCost(dev: PlanetDev): Cost[] {
  return [{ resource: 'titanium', amount: 180 + dev.defense * 150 }, { resource: 'crystals', amount: 60 + dev.defense * 60 }];
}
export function buildPlanetDefense(s: GameState, pid: string): DiploResult {
  if (!s.colonies.includes(pid)) return { ok: false, text: 'That world is not your colony.' };
  const dev = planetDevOf(s, pid);
  if (dev.defense >= 3) return { ok: false, text: 'Defense grid already at maximum (Lv3).' };
  const cost = planetDefenseCost(dev);
  if (!canAfford(s, cost)) return { ok: false, text: `Defense upgrade needs ${cost.map((c) => `${c.amount} ${RESOURCE_META[c.resource].name}`).join(', ')}.` };
  spend(s, cost);
  dev.defense++;
  return { ok: true, text: `🛡️ ${planetDefAny(s, pid)?.name} defense grid Lv${dev.defense} (+${Math.round(25 * (1 + dev.tier * 0.25) * (dev.specialization === 'fortress' ? 1.5 : 1))} defense per level).` };
}
export function surveyPlanet(s: GameState, pid: string): DiploResult {
  if (!s.colonies.includes(pid)) return { ok: false, text: 'Survey your own colonies only.' };
  const dev = planetDevOf(s, pid);
  if (dev.surveyed) return { ok: false, text: 'Already surveyed.' };
  const cost = PLANET_SURVEY_COST;
  if (!canAfford(s, cost)) return { ok: false, text: `Planetary survey needs ${cost.map((c) => `${c.amount} ${RESOURCE_META[c.resource].name}`).join(', ')}.` };
  spend(s, cost);
  dev.surveyed = true;
  const p = planetDefAny(s, pid);
  pushJournal(s, { planetId: pid, kind: 'Survey', text: `Full planetary survey of ${p?.name} complete (+25% production).` });
  return { ok: true, text: `🔭 ${p?.name} surveyed — production +25% permanently.` };
}
export function setTradeRoute(s: GameState, pid: string, civId: string): DiploResult {
  if (!s.colonies.includes(pid)) return { ok: false, text: 'Trade routes run from your colonies.' };
  const dev = planetDevOf(s, pid);
  if (!civId) { dev.tradeRoute = ''; return { ok: true, text: 'Trade route cancelled.' }; }
  const civ = civById(s, civId);
  if (!civ) return { ok: false, text: 'Unknown civilization.' };
  if (!civ.tradePact) return { ok: false, text: `A route to ${civ.name} needs a trade pact first (Alliance tab).` };
  dev.tradeRoute = civId;
  return { ok: true, text: `🚢 Trade route established: ${planetDefAny(s, pid)?.name} ⇄ ${civ.name} (credits scale with their economy).` };
}
/** Hourly population growth + happiness drift for every colony. */
export function colonyTickHourly(s: GameState, hours: number): void {
  if (hours <= 0) return;
  for (const pid of s.colonies) {
    const dev = planetDevOf(s, pid);
    const housing = DEV_TIERS[dev.tier].housing;
    const jobs = DEV_TIERS[dev.tier].jobs;
    const growth = Math.max(0, (housing - dev.population)) * 0.012 * hours * (dev.happiness > 35 ? 1 : 0.3);
    dev.population = Math.min(housing, dev.population + growth);
    const employment = dev.population > 0 ? Math.min(1, jobs / dev.population) : 1;
    const surplus = housing > 0 ? Math.max(0, 1 - dev.population / housing) : 0;
    const target = Math.max(5, Math.min(100 - hazardPenalty(s, pid), 45 + surplus * 25 + employment * 25 - hazardPenalty(s, pid)));
    dev.happiness += Math.max(-2 * hours, Math.min(2 * hours, target - dev.happiness));
  }
}
const COLONY_EVENTS: { match: string[]; text: string; happiness: number; kind: 'boom' | 'calm' | 'crisis' }[] = [
  { match: ['Seismic'], text: 'tectonic tremors rattle the {p} highlands — engineers shore up districts', happiness: -10, kind: 'crisis' },
  { match: ['Ion', 'Magnetic'], text: 'ion storms fry surface relays over {p}; crews work through the static', happiness: -8, kind: 'crisis' },
  { match: ['Spore'], text: 'spore winds drift over {p}; medics order a week of masks and patience', happiness: -6, kind: 'crisis' },
  { match: ['Temporal'], text: 'temporal static on {p} makes calendars stutter; nobody agrees what day it is', happiness: -5, kind: 'crisis' },
  { match: ['', 'None'], text: 'a trade boom lifts {p}: new manufactories, full docks, longer tables', happiness: 8, kind: 'boom' },
];
/** Daily local events per colony — deterministic by (colony, galactic day). */
export function colonyDailyEvent(s: GameState, galDay: number): void {
  for (const pid of s.colonies) {
    const p = planetDefAny(s, pid);
    if (!p) continue;
    let seed = galDay * 2654435761;
    for (let i = 0; i < pid.length; i++) seed = (seed ^ pid.charCodeAt(i) * 40503) >>> 0;
    const rng = mulberry32(seed);
    if (rng() >= 0.07) continue;
    const hz = (p as ProceduralPlanet).hazard ?? '';
    const ev = COLONY_EVENTS.find((e) => e.match.some((m) => m && hz.includes(m))) ?? COLONY_EVENTS[COLONY_EVENTS.length - 1];
    const dev = planetDevOf(s, pid);
    dev.happiness = Math.max(0, Math.min(100, dev.happiness + ev.happiness));
    const text = ev.text.replace('{p}', p.name);
    if (ev.kind === 'crisis') pushJournal(s, { planetId: pid, kind: 'Colony Crisis', text });
    else pushJournal(s, { planetId: pid, kind: 'Colony Boom', text });
  }
}


// ---------------------------------------------------------------------------
// V17 — Galactic politics & people: council elections, disasters, the secret
// Veilchoir civilization, and hero loyalty.
// ---------------------------------------------------------------------------
export function councilChairOf(s: GameState): string {
  return s.councilChair ?? '';
}
/** Every 30 galactic days the powers elect a Council Chair. Deterministic score from real state. */
export function runGalacticElection(s: GameState, day: number): string {
  const playerScore = Math.round(empirePower(s) * 0.5 + s.galCivs.reduce((a, c) => a + Math.max(0, c.rel) * 3, 0) + s.galCivs.filter((c) => c.tradePact).length * 150);
  let bestId = 'player';
  let bestScore = playerScore;
  let bestName = 'your empire';
  for (const civ of s.galCivs) {
    const score = Math.round(civ.power * 1.2 + (civ.ally ? 250 : 0) - (civ.rival ? 300 : 0));
    if (score > bestScore) { bestScore = score; bestId = civ.id; bestName = civ.name; }
  }
  s.councilChair = bestId;
  s.lastElectionDay = day;
  if (bestId === 'player') {
    for (const c of s.galCivs) c.rel = Math.min(100, c.rel + 2);
    pushChronicle(s, `GALACTIC ELECTION (day ${day}): your empire chairs the Galactic Council — trade pacts pay +50%.`);
  } else {
    const civ = civById(s, bestId);
    if (civ) {
      civ.economy = Math.min(500, Math.round(civ.economy * 1.08));
      if (civ.tradePact) civ.rel = Math.min(100, civ.rel + 3);
      civPush(civ, `Elected Chair of the Galactic Council (day ${day}).`);
    }
    pushChronicle(s, `GALACTIC ELECTION (day ${day}): ${bestName} chairs the Galactic Council.`);
  }
  return bestId;
}
const DISASTER_KINDS = ['Nebula storm', 'Comet strike', 'Radiation flare', 'Harmonic surge'];
/** Rare galactic disasters strike one colony; defense grids mitigate damage. Deterministic by day. */
export function disasterRoll(s: GameState, day: number): void {
  if (s.colonies.length === 0) return;
  const rng = mulberry32(day * 97 + 12345);
  if (rng() >= 0.04) return;
  const pid = s.colonies[Math.floor(rng() * s.colonies.length) % s.colonies.length];
  const p = planetDefAny(s, pid);
  if (!p) return;
  const dev = planetDevOf(s, pid);
  const severity = 0.5 + rng() * 0.8;
  const mitigation = Math.max(0.2, 1 - dev.defense * 0.2);
  const happyLoss = Math.round(16 * severity * mitigation);
  const popLoss = Math.round(dev.population * 0.1 * severity * mitigation);
  dev.happiness = Math.max(0, dev.happiness - happyLoss);
  dev.population = Math.max(0, dev.population - popLoss);
  const kind = DISASTER_KINDS[Math.floor(rng() * DISASTER_KINDS.length) % DISASTER_KINDS.length];
  const text = `${kind} strikes ${p.name}: happiness −${happyLoss}${dev.defense > 0 ? ` (defense grids absorbed much of it)` : ' — no defense grid to soften it'}.`;
  pushJournal(s, { planetId: pid, kind: 'Galactic Disaster', text });
  pushChronicle(s, `Disaster: ${kind} hit ${p.name} (−${happyLoss} happiness).`);
}
/** The Veilchoir Concord: a secret civilization revealed by deep colonization or saga completion. */
export function revealSecretCiv(s: GameState): boolean {
  if (s.galCivs.some((c) => c.id === SECRET_CIV_ID)) return false;
  if (!(s.colonies.length >= 8 || s.saga?.stage === 'done')) return false;
  const def = CIV_DEFS.find((d) => d.id === SECRET_CIV_ID)!;
  const civ: GalCiv = { ...def, territory: 0, tradePact: false, ally: false, rival: false, history: ['Deep scans traced a civilization no chart admits to. The Veilchoir Concord has answered — in harmony.'] };
  civ.territory = Object.values(s.planetOwners).filter((o) => o === civ.id).length;
  s.galCivs.push(civ);
  pushChronicle(s, `SECRET CIVILIZATION REVEALED: ${civ.name} emerges from the Sunder deep.`);
  pushJournal(s, { planetId: 'veilchoir', kind: 'Secret Civilization', text: `${civ.name} revealed after ${s.colonies.length} colonies charted the darkness. They seek quiet channels, not conquest — for now.` });
  return true;
}
export function heroLoyaltyOf(s: GameState, uid: string): number {
  const v = s.heroLoyalty?.[uid] ?? 50;
  return Math.min(100, Math.max(0, Number.isFinite(v) ? v : 50));
}
export function adjustHeroLoyalty(s: GameState, delta: number, teamOnly = false): void {
  if (!s.heroLoyalty) s.heroLoyalty = {};
  const uids = teamOnly ? s.team : s.heroes.map((h) => h.uid);
  for (const uid of uids) s.heroLoyalty[uid] = Math.min(100, Math.max(0, heroLoyaltyOf(s, uid) + delta));
}
/** Deployed heroes grow loyal; benched heroes' loyalty drifts back toward neutral (50). */
export function loyaltyTickHourly(s: GameState, hours: number): void {
  if (hours <= 0 || !s.heroes.length) return;
  if (!s.heroLoyalty) s.heroLoyalty = {};
  const team = new Set(s.team);
  for (const h of s.heroes) {
    let cur = heroLoyaltyOf(s, h.uid);
    if (team.has(h.uid)) cur = Math.min(100, cur + 0.15 * hours * (0.8 + personalityOf(heroDef(h.heroId)).loyalty / 250));
    else if (cur > 50) cur = Math.max(50, cur - 0.04 * hours);
    else if (cur < 50) cur = Math.min(50, cur + 0.04 * hours);
    s.heroLoyalty[h.uid] = cur;
  }
}


// ---------------------------------------------------------------------------
// Hero sprint — ranks, favorites, next-level preview, FUSION system.
// Fusion creates a NEW hero form and RETAINS both parent heroes.
// ---------------------------------------------------------------------------
export const HERO_LEVEL_CAP = 100;
export function heroRankOf(h: OwnedHero): string {
  const score = h.level + h.stars * 12 + h.skillLevel * 2;
  if (score >= 130) return '👑 Mythic';
  if (score >= 95) return '💎 Diamond';
  if (score >= 70) return '🔷 Platinum';
  if (score >= 45) return '🥇 Gold';
  if (score >= 25) return '🥈 Silver';
  return '🥉 Bronze';
}
export function toggleFavorite(s: GameState, uid: string): boolean {
  if (!s.favHeroes) s.favHeroes = [];
  const i = s.favHeroes.indexOf(uid);
  if (i >= 0) { s.favHeroes.splice(i, 1); return false; }
  s.favHeroes.push(uid);
  return true;
}
export function isFavorite(s: GameState, uid: string): boolean {
  return (s.favHeroes ?? []).includes(uid);
}
/** Exact before/after stats for the next level (what the upgrade preview shows). */
export function nextLevelPreview(s: GameState, uid: string): { cur: ReturnType<typeof heroStats>; next: ReturnType<typeof heroStats>; xpHave: number; xpNeeded: number; atCap: boolean } | null {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return null;
  const cur = heroStats(s, h);
  const atCap = h.level >= HERO_LEVEL_CAP;
  const next = atCap ? cur : heroStats(s, { ...h, level: h.level + 1 });
  return { cur, next, xpHave: h.xp, xpNeeded: xpForLevel(h.level), atCap };
}
export interface FusionResult { ok: boolean; text: string; hero?: OwnedHero }
export function fusionOf(s: GameState, recipeId: string) {
  return FUSIONS.find((f) => f.id === recipeId);
}
export function fusionStatus(s: GameState, recipeId: string): { recipe?: FusionDefT; owned: OwnedHero[]; ready: boolean; alreadyFused: boolean; reason: string } {
  const recipe = FUSIONS.find((f) => f.id === recipeId);
  if (!recipe) return { owned: [], ready: false, alreadyFused: false, reason: 'Unknown fusion.' };
  const owned = recipe.parents.map((pid) => s.heroes.find((h) => h.heroId === pid)).filter(Boolean) as OwnedHero[];
  const alreadyFused = s.heroes.some((h) => h.heroId === recipe.def.id);
  if (alreadyFused) return { recipe, owned, ready: false, alreadyFused, reason: `Fusion already achieved: ${recipe.def.name}.` };
  if (owned.length < 2) return { recipe, owned, ready: false, alreadyFused, reason: `Requires both ${heroDef(recipe.parents[0]).name} and ${heroDef(recipe.parents[1]).name}.` };
  if (owned.some((h) => h.level < recipe.minLevel)) return { recipe, owned, ready: false, alreadyFused, reason: `Both parents must be at least level ${recipe.minLevel}.` };
  if (!canAfford(s, recipe.cost)) return { recipe, owned, ready: false, alreadyFused, reason: 'Cannot afford the fusion cost.' };
  return { recipe, owned, ready: true, alreadyFused, reason: 'Compatible — fusion ready.' };
}
type FusionDefT = (typeof FUSIONS)[number];
export function fuseHeroes(s: GameState, recipeId: string): FusionResult {
  const st = fusionStatus(s, recipeId);
  const recipe = st.recipe;
  if (!recipe) return { ok: false, text: 'Unknown fusion recipe.' };
  if (!st.ready) return { ok: false, text: `⚠️ Fusion blocked: ${st.reason}` };
  spend(s, recipe.cost);
  const level = Math.min(...st.owned.map((h) => h.level));
  const hero: OwnedHero = { uid: 'fusion-' + recipe.id, heroId: recipe.def.id, level, xp: 0, stars: 4, artifactId: null, skillLevel: 2 };
  s.heroes.push(hero);
  for (const p of st.owned) p.fusionCount = (p.fusionCount ?? 0) + 1;
  const parentNames = st.owned.map((h) => heroDef(h.heroId).name).join(' + ');
  pushJournal(s, { planetId: 'fusion-lab', kind: 'Hero Fusion', text: `${recipe.def.name} forged from ${parentNames} (both retained). Fusion level ${level}, ★4.` });
  pushChronicle(s, `Fusion achieved: ${recipe.def.name} (${parentNames}).`);
  return { ok: true, text: `🧬 FUSION! ${recipe.def.emoji} ${recipe.def.name} — ${recipe.def.title} (${recipe.def.rarity}) joins your roster at level ${level}. Both originals remain in your collection.`, hero };
}


// ---------------------------------------------------------------------------
// Infinite Multiverse M1 — DNA, Personality Engine, Variants/Echoes, counters.
// ---------------------------------------------------------------------------
export const DNA_DIMS = ['Technology', 'Magic', 'Cosmic', 'Mutation', 'Reality', 'Time', 'Energy', 'Shadow', 'Nature', 'Quantum'] as const;
export const PERSONALITY_DIMS = ['courage', 'intelligence', 'loyalty', 'ambition', 'aggression', 'discipline', 'compassion', 'curiosity'] as const;
export type PersonalityDim = (typeof PERSONALITY_DIMS)[number];
function hashStr(s: string): number { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return Math.abs(h); }
export function dnaOf(def: HeroDef): string[] {
  if (def.dna && def.dna.length >= 2) return def.dna;
  const primary = 'Quantum';
  const secondary = DNA_DIMS[hashStr(def.id) % DNA_DIMS.length];
  return [primary, secondary === primary ? 'Magic' : secondary];
}
/** Deterministic personality profile per hero (id-seeded, class-biased). */
export function personalityOf(def: HeroDef): Record<PersonalityDim, number> {
  const biases: Partial<Record<PersonalityDim, number>> = {};
  const add = (d: PersonalityDim, v: number) => { biases[d] = (biases[d] ?? 0) + v; };
  switch (def.heroClass) {
    case 'Warrior': add('courage', 18); add('aggression', 12); break;
    case 'Mage': add('intelligence', 20); add('curiosity', 12); break;
    case 'Support': add('compassion', 25); add('loyalty', 12); break;
    case 'Assassin': add('aggression', 15); add('courage', 6); add('discipline', -5); break;
    case 'Engineer': add('intelligence', 16); add('discipline', 12); break;
    case 'Commander': add('discipline', 16); add('loyalty', 10); add('ambition', 6); break;
    case 'Defender': add('loyalty', 16); add('discipline', 12); add('compassion', 6); break;
    case 'Cosmic Entity': add('curiosity', 22); add('intelligence', 10); add('compassion', -8); break;
    default: break;
  }
  if (def.rarity === 'Cosmic' || def.rarity === 'Mythic') { add('ambition', 8); add('curiosity', 6); }
  const out = {} as Record<PersonalityDim, number>;
  for (const dim of PERSONALITY_DIMS) {
    out[dim] = Math.min(98, Math.max(5, 25 + (hashStr(def.id + ':' + dim) % 60) + (biases[dim] ?? 0)));
  }
  return out;
}
/** Class counter ring: each class beats the next (+15% damage), loses to the previous (−10%). */
export const CLASS_RING = ['Warrior', 'Mage', 'Commander', 'Assassin', 'Engineer', 'Support'] as const;
export function classAdvantage(atkClass?: string, defClass?: string): number {
  if (!atkClass || !defClass) return 1;
  const ia = (CLASS_RING as readonly string[]).indexOf(atkClass);
  const ib = (CLASS_RING as readonly string[]).indexOf(defClass);
  if (ia < 0 || ib < 0 || ia === ib) return 1;
  if (ib === (ia + 1) % CLASS_RING.length) return 1.15;
  if (ia === (ib + 1) % CLASS_RING.length) return 0.9;
  return 1;
}
export const REALM_CLASS: Record<string, string> = {
  verdance: 'Warrior', rimefall: 'Mage', cindermaw: 'Assassin', sunder: 'Engineer', pelagia: 'Support', orrery: 'Commander',
};
/** Dimensional Echo rescue: alternate-timeline variant of a hero you own. */
export function rescueVariant(s: GameState, variantId: string, rng: () => number): { ok: boolean; text: string; win: boolean } {
  const v = VARIANTS.find((x) => x.id === variantId);
  if (!v) return { ok: false, text: 'No such echo.', win: false };
  if (s.heroes.some((h) => h.heroId === v.def.id)) return { ok: false, text: `Echo already rescued: ${v.def.name}.`, win: false };
  const base = s.heroes.find((h) => h.heroId === v.baseHeroId);
  if (!base) return { ok: false, text: `Rescue requires the base hero — ${heroDef(v.baseHeroId).name} is not in your collection.`, win: false };
  if (!canAfford(s, v.cost)) return { ok: false, text: `Echo rescue needs ${v.cost.map((c) => `${c.amount} ${RESOURCE_META[c.resource].name}`).join(', ')}.` , win: false };
  spend(s, v.cost);
  const roll = rng();
  if (roll >= v.chance) {
    pushJournal(s, { planetId: 'echo-lab', kind: 'Echo Rescue', text: `The echo of ${v.def.name} faded before contact (rolled ${Math.round(roll * 100)} vs ${Math.round(v.chance * 100)}% chance). The Rift keeps its secrets — this time.` });
    return { ok: true, text: `🌀 The echo faded… ${v.def.name} slipped back across the Rift (chance was ${Math.round(v.chance * 100)}%). Resources spent; try again when the timeline stabilizes.`, win: false };
  }
  const hero: OwnedHero = { uid: 'variant-' + v.id, heroId: v.def.id, level: base.level, xp: 0, stars: base.stars, artifactId: null, skillLevel: base.skillLevel };
  s.heroes.push(hero);
  pushJournal(s, { planetId: 'echo-lab', kind: 'Echo Rescue', text: `${v.def.name} rescued from the ${v.def.universe ?? 'alternate timeline'}. ${v.echoText}` });
  pushChronicle(s, `Echo rescued: ${v.def.name} (${v.def.title}) joins the roster.`);
  return { ok: true, text: `🌀 ECHO RESCUED! ${v.def.emoji} ${v.def.name} — ${v.def.title} (${v.def.rarity}) arrives at level ${base.level}, inheriting ${heroDef(v.baseHeroId).name}'s bond of timelines.`, win: true };
}
export function variantStatus(s: GameState, variantId: string): { ready: boolean; owned: boolean; hasBase: boolean; reason: string } {
  const v = VARIANTS.find((x) => x.id === variantId);
  if (!v) return { ready: false, owned: false, hasBase: false, reason: 'Unknown echo.' };
  const owned = s.heroes.some((h) => h.heroId === v.def.id);
  const hasBase = s.heroes.some((h) => h.heroId === v.baseHeroId);
  if (owned) return { ready: false, owned, hasBase, reason: 'Already rescued.' };
  if (!hasBase) return { ready: false, owned, hasBase, reason: `Requires ${heroDef(v.baseHeroId).name} in your collection.` };
  if (!canAfford(s, v.cost)) return { ready: false, owned, hasBase, reason: 'Cannot afford the rescue cost.' };
  return { ready: true, owned, hasBase, reason: 'Echo stable — rescue window open.' };
}


// ---------------------------------------------------------------------------
// Infinite Multiverse M2 — Mastery, Talent Trees, Awakening.
// All modifiers flow through heroStatMods; fresh heroes are exactly neutral
// (rank 1 / no talents / unawakened) so prior balance and saves are preserved.
// ---------------------------------------------------------------------------
export const MASTERY_THRESHOLDS = [0, 30, 80, 150, 250, 400, 600, 850, 1150, 1500];
export const MASTERY_TITLES = ['Recruit', 'Fighter', 'Veteran', 'Adept', 'Specialist', 'Champion', 'Warlord', 'Grandmaster', 'Mythic', 'Living Legend'];
export function masteryRankOf(h: OwnedHero): number {
  const xp = h.masteryXp ?? 0;
  let rank = 1;
  for (let i = 0; i < MASTERY_THRESHOLDS.length; i++) if (xp >= MASTERY_THRESHOLDS[i]) rank = i + 1;
  return Math.min(10, rank);
}
export function masteryTitle(h: OwnedHero): string {
  return MASTERY_TITLES[masteryRankOf(h) - 1];
}
export function awardMasteryXp(s: GameState, amount: number, teamOnly = true): void {
  const uids = teamOnly ? s.team : s.heroes.map((h) => h.uid);
  for (const uid of uids) {
    const h = s.heroes.find((x) => x.uid === uid);
    if (h) h.masteryXp = (h.masteryXp ?? 0) + amount;
  }
}
export function heroStatMods(s: GameState, h: OwnedHero): { hp: number; atk: number; def: number; spd: number } {
  const mods = { hp: 1, atk: 1, def: 1, spd: 1 };
  const rankMult = 1 + (masteryRankOf(h) - 1) * 0.015;
  mods.hp *= rankMult; mods.atk *= rankMult; mods.def *= rankMult; mods.spd *= rankMult;
  for (const tid of h.talents ?? []) {
    const t = talentById(tid);
    if (t) mods[t.stat] *= 1 + t.pct / 100;
  }
  if (h.awakened) {
    const aw = awakeningById(h.awakened);
    if (aw) { mods.atk *= 1 + aw.atkPct / 100; mods.hp *= 1 + aw.hpPct / 100; }
  }
  // M4 equipment plugs in here (equipmentMods merged below once items exist).
  const eq = equipmentModsFor(s, h);
  mods.hp *= eq.hp; mods.atk *= eq.atk; mods.def *= eq.def; mods.spd *= eq.spd;
  return mods;
}
export function chooseTalent(s: GameState, uid: string, talentId: string): DiploResult {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return { ok: false, text: 'Hero not found.' };
  const t = talentById(talentId);
  if (!t) return { ok: false, text: 'Unknown talent.' };
  const def = heroDef(h.heroId);
  if (t.cls !== def.heroClass) return { ok: false, text: `${t.name} is a ${t.cls} talent — ${def.name} is ${def.heroClass}.` };
  const selected = h.talents ?? (h.talents = []);
  if (selected.includes(talentId)) return { ok: false, text: `${t.name} already chosen.` };
  const pathTalent = selected.map((id) => talentById(id)).find(Boolean)!;
  const currentPath = pathTalent?.path;
  if (currentPath && currentPath !== t.path) return { ok: false, text: `Path locked to ${currentPath} — respecialize first (clearing talents costs credits).` };
  if (t.tier > 1) {
    const prev = TALENTS.find((x) => x.cls === t.cls && x.path === t.path && x.tier === t.tier - 1);
    if (!prev || !selected.includes(prev.id)) return { ok: false, text: `${t.name} requires the tier ${t.tier - 1} talent (${prev?.name ?? '?'}).` };
  }
  selected.push(talentId);
  return { ok: true, text: `🎯 ${def.name} learns ${t.name} (${t.path} ${t.tier}/3): ${t.desc}.` };
}
export function talentRespecCost(h: OwnedHero): Cost[] {
  return [{ resource: 'credits', amount: 600 + h.level * 10 }];
}
export function respecTalents(s: GameState, uid: string): DiploResult {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return { ok: false, text: 'Hero not found.' };
  if (!h.talents?.length) return { ok: false, text: 'No talents chosen yet.' };
  const cost = talentRespecCost(h);
  if (!canAfford(s, cost)) return { ok: false, text: `Respecialization costs ${cost[0].amount}⬢.` };
  spend(s, cost);
  h.talents = [];
  return { ok: true, text: `🔄 ${heroDef(h.heroId).name} respecializes — talent path cleared for a new direction.` };
}
export function awakeningOptionsFor(def: HeroDef): AwakeningDefT[] {
  const ids = [...new Set(dnaOf(def).map((d) => AWAKENING_BY_DNA[d]).filter(Boolean))];
  return ids.map((id) => awakeningById(id)).filter(Boolean) as AwakeningDefT[];
}
type AwakeningDefT = (typeof AWAKENINGS)[number];
export function awakeningStatus(s: GameState, h: OwnedHero, pathId: string): { ready: boolean; reason: string } {
  const aw = awakeningById(pathId);
  if (!aw) return { ready: false, reason: 'Unknown awakening.' };
  if (h.awakened) return { ready: false, reason: `Already awakened: ${awakeningById(h.awakened)?.name}.` };
  if (!awakeningOptionsFor(heroDef(h.heroId)).some((o) => o.id === pathId)) return { ready: false, reason: 'This awakening is not written in the hero\'s DNA.' };
  if (h.level < 25) return { ready: false, reason: `Requires level 25 (now ${h.level}).` };
  if (masteryRankOf(h) < 3 && (s.heroQuests?.[h.uid] ?? 0) < 3) return { ready: false, reason: `Requires Mastery rank 3+ or a completed personal quest (now rank ${masteryRankOf(h)} — fight/train this hero, or finish their quest chapters).` };
  if (!canAfford(s, aw.cost)) return { ready: false, reason: `Needs ${aw.cost.map((c) => `${c.amount} ${c.resource}`).join(', ')}.` };
  return { ready: true, reason: 'Ready to awaken.' };
}
export function awakenHero(s: GameState, uid: string, pathId: string): DiploResult {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return { ok: false, text: 'Hero not found.' };
  const st = awakeningStatus(s, h, pathId);
  if (!st.ready) return { ok: false, text: `⚠️ Awakening blocked: ${st.reason}` };
  const aw = awakeningById(pathId)!;
  spend(s, aw.cost);
  h.awakened = pathId;
  const def = heroDef(h.heroId);
  pushJournal(s, { planetId: 'awakening-lab', kind: 'Hero Awakening', text: `${def.name} awakens via ${aw.name}: ATK +${aw.atkPct}%, HP +${aw.hpPct}% permanently.` });
  pushChronicle(s, `AWAKENING: ${def.name} undergoes the ${aw.name}.`);
  return { ok: true, text: `✨ ${def.name} AWAKENS — ${aw.name}! ${aw.desc} Title earned: ${def.name} ✦ ${aw.name.replace(' Awakening', '')}.` };
}


// ---------------------------------------------------------------------------
// Infinite Multiverse M2 (cont.) — Legendary Equipment + legacy/bond hooks.
// ---------------------------------------------------------------------------
export const EQUIP_MAX_LEVEL = 5;
export function equipmentModsFor(s: GameState, h: OwnedHero): { hp: number; atk: number; def: number; spd: number } {
  const mods = { hp: 1, atk: 1, def: 1, spd: 1 };
  const def = heroDef(h.heroId);
  const equipped = (s.equipment ?? []).filter((i) => i.equippedTo === h.uid);
  const setCounts: Record<string, number> = {};
  for (const item of equipped) {
    const d = equipmentById(item.itemDefId);
    if (!d) continue;
    const fit = !d.cls || d.cls === def.heroClass ? 1 : 0.5;
    const lvlMult = 1 + (item.level - 1) * 0.25;
    mods.atk *= 1 + ((d.bonus.atk ?? 0) / 100) * lvlMult * fit;
    mods.hp *= 1 + ((d.bonus.hp ?? 0) / 100) * lvlMult * fit;
    mods.def *= 1 + ((d.bonus.def ?? 0) / 100) * lvlMult * fit;
    mods.spd *= 1 + ((d.bonus.spd ?? 0) / 100) * lvlMult * fit;
    if (d.setId) setCounts[d.setId] = (setCounts[d.setId] ?? 0) + 1;
  }
  for (const [setId, count] of Object.entries(setCounts)) {
    if (count >= 2) {
      const b = EQUIPMENT_SETS[setId]?.bonus;
      if (b) {
        mods.atk *= 1 + (b.atk ?? 0) / 100;
        mods.hp *= 1 + (b.hp ?? 0) / 100;
        mods.def *= 1 + (b.def ?? 0) / 100;
        mods.spd *= 1 + (b.spd ?? 0) / 100;
      }
    }
  }
  return mods;
}
export function rollEquipmentItem(rarity: string, rng: () => number): OwnedItem {
  const pool = EQUIPMENT.filter((e) => e.rarity === rarity);
  const pick = pool[Math.floor(rng() * pool.length)] ?? EQUIPMENT[0];
  return { uid: `eq-${Date.now().toString(36)}-${Math.floor(rng() * 1e9).toString(36)}`, itemDefId: pick.id, level: 1, equippedTo: null };
}
export const FORGE_TIERS: { id: string; name: string; cost: Cost[]; bands: { rarity: string; pct: number }[] }[] = [
  { id: 'salvage', name: 'Salvage Forge', cost: [{ resource: 'credits', amount: 400 }, { resource: 'titanium', amount: 200 }], bands: [{ rarity: 'Common', pct: 70 }, { rarity: 'Rare', pct: 30 }] },
  { id: 'rift', name: 'Rift Forge', cost: [{ resource: 'credits', amount: 1500 }, { resource: 'rareMatter', amount: 60 }, { resource: 'darkEnergy', amount: 15 }], bands: [{ rarity: 'Rare', pct: 40 }, { rarity: 'Epic', pct: 45 }, { rarity: 'Legendary', pct: 15 }] },
  { id: 'cosmos', name: 'Cosmic Forge', cost: [{ resource: 'darkEnergy', amount: 60 }, { resource: 'fragments', amount: 120 }, { resource: 'rareMatter', amount: 200 }], bands: [{ rarity: 'Epic', pct: 45 }, { rarity: 'Legendary', pct: 40 }, { rarity: 'Cosmic', pct: 15 }] },
];
export function forgeEquipment(s: GameState, tierId: string, rng: () => number): DiploResult {
  const tier = FORGE_TIERS.find((f) => f.id === tierId);
  if (!tier) return { ok: false, text: 'Unknown forge.' };
  if (!canAfford(s, tier.cost)) return { ok: false, text: `${tier.name} needs ${tier.cost.map((c) => `${c.amount} ${c.resource}`).join(', ')}.` };
  spend(s, tier.cost);
  const roll = rng() * 100;
  let rarity = tier.bands[tier.bands.length - 1].rarity;
  let acc = 0;
  for (const b of tier.bands) { acc += b.pct; if (roll < acc) { rarity = b.rarity; break; } }
  const item = rollEquipmentItem(rarity, rng);
  s.equipment.push(item);
  const d = equipmentById(item.itemDefId)!;
  return { ok: true, text: `${tier.name} complete: ${d.icon} ${d.name} (${d.rarity} ${d.slot})! Equip it from a hero's profile.` };
}
export function equipItem(s: GameState, itemUid: string, heroUid: string): DiploResult {
  const item = (s.equipment ?? []).find((i) => i.uid === itemUid);
  if (!item) return { ok: false, text: 'Equipment not found.' };
  const hero = s.heroes.find((x) => x.uid === heroUid);
  if (!hero) return { ok: false, text: 'Hero not found.' };
  const d = equipmentById(item.itemDefId)!;
  const occupant = (s.equipment ?? []).find((i) => i.equippedTo === heroUid && equipmentById(i.itemDefId)?.slot === d.slot);
  if (occupant) occupant.equippedTo = null;
  item.equippedTo = heroUid;
  const hdef = heroDef(hero.heroId);
  const fitNote = d.cls && d.cls !== hdef.heroClass ? ` (note: ${d.cls} piece — ${hdef.name} gets 50% effect)` : '';
  return { ok: true, text: `${d.icon} ${d.name} equipped to ${hdef.name}.${fitNote}` };
}
export function unequipItem(s: GameState, itemUid: string): DiploResult {
  const item = (s.equipment ?? []).find((i) => i.uid === itemUid);
  if (!item) return { ok: false, text: 'Equipment not found.' };
  item.equippedTo = null;
  return { ok: true, text: `${equipmentById(item.itemDefId)?.name ?? 'Item'} unequipped.` };
}
export function equipmentUpgradeCost(item: OwnedItem): Cost[] {
  return [{ resource: 'credits', amount: 500 * item.level }, { resource: 'rareMatter', amount: 20 * item.level }];
}
export function upgradeEquipment(s: GameState, itemUid: string): DiploResult {
  const item = (s.equipment ?? []).find((i) => i.uid === itemUid);
  if (!item) return { ok: false, text: 'Equipment not found.' };
  if (item.level >= EQUIP_MAX_LEVEL) return { ok: false, text: 'Already at max level 5.' };
  const cost = equipmentUpgradeCost(item);
  if (!canAfford(s, cost)) return { ok: false, text: `Upgrade needs ${cost.map((c) => `${c.amount} ${c.resource}`).join(', ')}.` };
  spend(s, cost);
  item.level += 1;
  const d = equipmentById(item.itemDefId)!;
  return { ok: true, text: `⬆️ ${d.name} upgraded to level ${item.level} — bonuses +25%.` };
}
export function bondKey(a: string, b: string): string {
  return [a, b].sort().join('::');
}
export function awardBondXpForBattle(s: GameState, victory: boolean): void {
  const team = s.team.filter((uid) => s.heroes.some((h) => h.uid === uid));
  const amount = victory ? 10 : 5;
  s.bondXp = s.bondXp ?? {};
  for (let i = 0; i < team.length; i++) {
    for (let j = i + 1; j < team.length; j++) {
      const k = bondKey(team[i], team[j]);
      s.bondXp[k] = (s.bondXp[k] ?? 0) + amount;
    }
  }
}
/** Shared post-battle bookkeeping for every hero battle: legacy tallies,
 *  mastery growth, bond XP, and a transparent 22% equipment drop on wins. */
export function applyHeroBattleLegacy(s: GameState, victory: boolean, rng: () => number, opts?: { boss?: boolean }): string {
  const notes: string[] = [];
  for (const uid of s.team) {
    const h = s.heroes.find((x) => x.uid === uid);
    if (!h) continue;
    const before = masteryRankOf(h);
    h.battles = (h.battles ?? 0) + 1;
    if (victory) h.wins = (h.wins ?? 0) + 1;
    if (victory && opts?.boss) h.bossKills = (h.bossKills ?? 0) + 1;
    h.masteryXp = (h.masteryXp ?? 0) + (victory ? 12 : 6);
    const after = masteryRankOf(h);
    if (after > before) notes.push(`🎖️ ${heroDef(h.heroId).name} reached Mastery rank ${after} — ${masteryTitle(h)}!`);
  }
  awardBondXpForBattle(s, victory);
  if (victory && rng() < 0.22) {
    const bands = ['Common', 'Common', 'Rare', 'Rare', 'Epic'] as const;
    const rarity = bands[Math.floor(rng() * bands.length)];
    const item = rollEquipmentItem(rarity, rng);
    s.equipment = s.equipment ?? [];
    s.equipment.push(item);
    const d = equipmentById(item.itemDefId)!;
    notes.push(`🎒 Battle forgery recovered: ${d.icon} ${d.name} (${d.rarity}).`);
  }
  return notes.join(' ');
}


// ---------------------------------------------------------------------------
// Infinite Multiverse M3 — Bond evolution, combo attacks, hero nemeses, legacy.
// ---------------------------------------------------------------------------
export type BondKind = 'Strangers' | 'Friendship' | 'Rivalry' | 'Mentorship' | 'Trust' | 'Conflict';
export interface BondRelation { xp: number; tier: string; kind: BondKind; mentorUid?: string; menteeUid?: string; }
export function bondRelation(s: GameState, uidA: string, uidB: string): BondRelation {
  const xp = s.bondXp?.[bondKey(uidA, uidB)] ?? 0;
  const ha = s.heroes.find((h) => h.uid === uidA);
  const hb = s.heroes.find((h) => h.uid === uidB);
  const tier = xp >= 400 ? 'Legendary Partnership' : xp >= 250 ? 'Sworn' : xp >= 120 ? 'Bonded' : xp >= 60 ? 'Comrades' : xp >= 20 ? 'Acquaintances' : 'Strangers';
  if (!ha || !hb || xp < 20) return { xp, tier: 'Strangers', kind: 'Strangers' };
  const pa = personalityOf(heroDef(ha.heroId));
  const pb = personalityOf(heroDef(hb.heroId));
  if (pa.aggression + pb.aggression >= 135 && (pa.discipline + pb.discipline) / 2 < 45 && xp < 200) {
    return { xp, tier, kind: 'Conflict' };
  }
  const levelDiff = Math.abs(ha.level - hb.level);
  const rankDiff = Math.abs(masteryRankOf(ha) - masteryRankOf(hb));
  if (levelDiff >= 12 || rankDiff >= 4) {
    const mentor = masteryRankOf(ha) * 100 + ha.level >= masteryRankOf(hb) * 100 + hb.level ? ha : hb;
    const mentee = mentor === ha ? hb : ha;
    return { xp, tier, kind: 'Mentorship', mentorUid: mentor.uid, menteeUid: mentee.uid };
  }
  if (pa.aggression >= 68 && pb.aggression >= 68) return { xp, tier, kind: 'Rivalry' };
  if (pa.loyalty + pb.loyalty >= 130 && xp >= 120) return { xp, tier, kind: 'Trust' };
  return { xp, tier, kind: 'Friendship' };
}
export function comboNameFor(classA: string, classB: string): string {
  const pair = [classA, classB].sort().join('+');
  const table: Record<string, string> = {
    'Mage+Warrior': 'Starfall Union',
    'Warrior+Warrior': 'Twin Tempest',
    'Mage+Mage': 'Double Eclipse',
    'Assassin+Warrior': 'Blade & Bulwark',
    'Engineer+Engineer': 'Overload Duet',
    'Assassin+Mage': 'Umbral Starfire',
    'Commander+Warrior': 'Iron Concord',
  };
  if (table[pair]) return table[pair];
  if (classA === 'Support' || classB === 'Support') return 'Guardian\'s Grace';
  if (classA === 'Cosmic Entity' || classB === 'Cosmic Entity') return 'Reality Chord';
  if (classA === 'Commander' || classB === 'Commander') return 'Perfect Formation';
  if (classA === classB) return 'Twin Resonance';
  return 'Dimensional Duet';
}
export function bestBondsFor(s: GameState, uid: string, limit = 3): { otherUid: string; otherName: string; rel: BondRelation }[] {
  const out: { otherUid: string; otherName: string; rel: BondRelation }[] = [];
  for (const h of s.heroes) {
    if (h.uid === uid) continue;
    const rel = bondRelation(s, uid, h.uid);
    if (rel.xp > 0) out.push({ otherUid: h.uid, otherName: heroDef(h.heroId).name, rel });
  }
  return out.sort((a, b) => b.rel.xp - a.rel.xp).slice(0, limit);
}
const HERO_NEMESIS_NAMES = ['The Pale Warden', 'Captain Null', 'Mother Static', 'The Gilded Hollow', 'Saint Ruin', 'The Ninth Echo', 'Vex Marrow', 'The Quiet Auditor', 'Lady Umbra', 'The Iron Confessor'];
const HERO_NEMESIS_EMOJI = ['👤', '🎭', '🕳️', '🪞', '⚰️', '🔔', '🦂', '🧮', '🌑', '⛓️'];
export function heroNemesisFor(s: GameState, uid: string): HeroNemesisTrack | null {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return null;
  s.heroNemesis = s.heroNemesis ?? {};
  const existing = s.heroNemesis[uid];
  if (existing) return existing;
  const idx = hashStr(h.heroId + ':nemesis') % HERO_NEMESIS_NAMES.length;
  const track: HeroNemesisTrack = { name: HERO_NEMESIS_NAMES[idx], emoji: HERO_NEMESIS_EMOJI[idx], battles: 0, wins: 0, losses: 0, intensity: 30, defeated: false };
  s.heroNemesis[uid] = track;
  return track;
}
export function heroNemesisTeam(s: GameState, uid: string, rng: () => number): CombatUnit[] {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return [];
  const track = heroNemesisFor(s, uid)!;
  const power = heroPower(s, h);
  const adapted = track.battles >= 3 && !track.defeated;
  const scale = (0.8 + track.intensity / 250) * (adapted ? 1.1 : 1);
  const ringIdx = (CLASS_RING as readonly string[]).indexOf(heroDef(h.heroId).heroClass);
  const nemesisClass: string = ringIdx >= 0 ? CLASS_RING[(ringIdx + 1) % CLASS_RING.length] : 'Assassin';
  const mk = (name: string, emoji: string, mult: number, spd: number): CombatUnit => {
    const hp = Math.max(50, Math.round(power * scale * mult * 3.0));
    return { name, emoji, color: '#a855f7', hp, maxHp: hp, atk: Math.max(5, Math.round(power * scale * mult * 0.16)), def: Math.max(2, Math.round(power * scale * mult * 0.07)), spd, skillName: 'Personal Vendetta', heroClass: nemesisClass, side: 'enemy' };
  };
  return [
    mk(track.name, track.emoji, 1, 9 + rng() * 4),
    mk(`${track.name}'s Echo`, '👥', 0.6, 12 + rng() * 4),
  ];
}
export function recordHeroNemesisBattle(s: GameState, uid: string, win: boolean): string {
  const h = s.heroes.find((x) => x.uid === uid);
  const track = heroNemesisFor(s, uid);
  if (!h || !track) return 'Nemesis unresolved.';
  const def = heroDef(h.heroId);
  track.battles += 1;
  if (win) track.wins += 1; else track.losses += 1;
  track.intensity = Math.max(10, Math.min(100, track.intensity + (win ? -12 : 10)));
  const notes: string[] = [];
  if (track.battles === 3 && !track.defeated) notes.push(`${track.name} has studied ${def.name} — it adapts (+10% power from now on).`);
  if (win && track.wins >= 3 && !track.defeated) {
    track.defeated = true;
    const reward: Cost[] = [{ resource: 'credits', amount: 800 + h.level * 15 }, { resource: 'darkEnergy', amount: 25 }, { resource: 'fragments', amount: 60 }];
    for (const c of reward) s.resources[c.resource] += c.amount;
    pushJournal(s, { planetId: 'nemesis', kind: 'Nemesis Defeated', text: `${def.name} finally defeats ${track.name} after ${track.battles} battles. Reward claimed.` });
    pushChronicle(s, `NEMESIS FALLEN: ${track.name} defeated by ${def.name}.`);
    notes.push(`🏆 ${track.name} defeated! Reward: ${reward.map((c) => `${c.amount} ${c.resource}`).join(', ')}.`);
  } else if (track.defeated) {
    notes.push(`${track.name} returns as a redeemed echo — a training rematch.`);
  }
  return notes.join(' ');
}
export function legacyScore(s: GameState, h: OwnedHero): number {
  const nemesisWins = s.heroNemesis?.[h.uid]?.wins ?? 0;
  return Math.round(
    (h.battles ?? 0) + (h.wins ?? 0) * 2 + (h.bossKills ?? 0) * 25 + nemesisWins * 30
    + (h.masteryXp ?? 0) * 0.05 + (h.awakened ? 100 : 0) + (h.fusionCount ?? 0) * 40 + (h.talents?.length ?? 0) * 10,
  );
}
export function hallOfFame(s: GameState, limit = 10): { hero: OwnedHero; score: number }[] {
  return s.heroes
    .map((hero) => ({ hero, score: legacyScore(s, hero) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}


// ---------------------------------------------------------------------------
// Infinite Multiverse M4 — Training Academy, personal quests, Hero Council,
// duels & the Champion Tournament (local simulation, real combat engine).
// ---------------------------------------------------------------------------
export function runAcademyTraining(s: GameState, uid: string, activityId: string, now = Date.now()): DiploResult {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return { ok: false, text: 'Hero not found.' };
  const act = ACADEMY.find((a) => a.id === activityId);
  if (!act) return { ok: false, text: 'Unknown training activity.' };
  const last = h.lastTrainAt ?? 0;
  const readyAt = last + act.cooldownSec * 1000;
  if (now < readyAt) return { ok: false, text: `${heroDef(h.heroId).name} is still recovering — ${act.name} ready in ${Math.ceil((readyAt - now) / 1000)}s.` };
  if (!canAfford(s, act.cost)) return { ok: false, text: `${act.name} needs ${act.cost.map((c) => `${c.amount} ${c.resource}`).join(', ')}.` };
  let mentor: OwnedHero | undefined;
  if (act.needsMentor) {
    mentor = s.heroes.filter((x) => x.uid !== uid && x.level > h.level).sort((x, y) => y.level - x.level)[0];
    if (!mentor) return { ok: false, text: 'Mentorship needs a higher-level teammate in your roster.' };
  }
  spend(s, act.cost);
  h.lastTrainAt = now;
  const before = masteryRankOf(h);
  h.masteryXp = (h.masteryXp ?? 0) + act.masteryXp;
  grantHeroXp(s, h, act.heroXp);
  const notes: string[] = [`${act.icon} ${heroDef(h.heroId).name} completes ${act.name}: +${act.masteryXp} mastery XP, +${act.heroXp} hero XP.`];
  if (masteryRankOf(h) > before) notes.push(`🎖️ Mastery rank ${masteryRankOf(h)} — ${masteryTitle(h)}!`);
  if (act.bondTeamXp) {
    s.bondXp = s.bondXp ?? {};
    for (const other of s.team) {
      if (other === uid) continue;
      const k = bondKey(uid, other);
      s.bondXp[k] = (s.bondXp[k] ?? 0) + act.bondTeamXp;
    }
    notes.push(`🤝 Team bonds +${act.bondTeamXp} XP.`);
  }
  if (mentor) {
    mentor.masteryXp = (mentor.masteryXp ?? 0) + 8;
    s.bondXp = s.bondXp ?? {};
    const k = bondKey(uid, mentor.uid);
    s.bondXp[k] = (s.bondXp[k] ?? 0) + 12;
    notes.push(`🧑🏫 Mentored by ${heroDef(mentor.heroId).name} (+12 bond XP, mentor +8 mastery XP).`);
  }
  return { ok: true, text: notes.join(' ') };
}
export function questChapterFor(s: GameState, uid: string): { index: number; title: string; text: string; reqLevel: number; reqMastery: number; enemyMult: number } | null {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return null;
  const idx = s.heroQuests?.[uid] ?? 0;
  if (idx >= QUEST_CHAPTER_TITLES.length) return null;
  const tpl = QUEST_CHAPTER_TITLES[idx];
  return {
    index: idx,
    title: tpl.title,
    text: tpl.text.replace('{name}', heroDef(h.heroId).name),
    reqLevel: [5, 15, 25][idx],
    reqMastery: [1, 2, 3][idx],
    enemyMult: [0.7, 0.95, 1.25][idx],
  };
}
export function questTeamFor(s: GameState, uid: string, rng: () => number): CombatUnit[] {
  const h = s.heroes.find((x) => x.uid === uid);
  const ch = questChapterFor(s, uid);
  if (!h || !ch) return [];
  const power = heroPower(s, h) * ch.enemyMult;
  const ringIdx = (CLASS_RING as readonly string[]).indexOf(heroDef(h.heroId).heroClass);
  const cls: string = ringIdx >= 0 ? CLASS_RING[(ringIdx + 1) % CLASS_RING.length] : 'Warrior';
  const mk = (name: string, emoji: string, mult: number, spd: number): CombatUnit => {
    const hp = Math.max(60, Math.round(power * mult * 3.0));
    return { name, emoji, color: '#f59e0b', hp, maxHp: hp, atk: Math.max(5, Math.round(power * mult * 0.16)), def: Math.max(2, Math.round(power * mult * 0.07)), spd, skillName: 'Quest Assault', heroClass: cls, side: 'enemy' };
  };
  return [mk(`${ch.title} — Guardian`, '🛡️', 1, 10 + rng() * 3), mk('Rift Echo', '👥', 0.6, 12 + rng() * 3)];
}
export function recordQuestBattle(s: GameState, uid: string, win: boolean, choice: 'might' | 'insight'): string {
  const h = s.heroes.find((x) => x.uid === uid);
  const ch = questChapterFor(s, uid);
  if (!h || !ch) return 'Quest chapter unavailable.';
  const def = heroDef(h.heroId);
  if (!win) return `Defeat in “${ch.title}” — the chapter remains. Grow stronger and retry.`;
  s.heroQuests = s.heroQuests ?? {};
  s.heroQuests[uid] = ch.index + 1;
  h.questsDone = ch.index + 1;
  const notes: string[] = [`📖 “${ch.title}” complete (${ch.index + 1}/3).`];
  if (choice === 'might') {
    h.masteryXp = (h.masteryXp ?? 0) + 40;
    notes.push(`Choice — Might: +40 mastery XP.`);
  } else {
    applyRewards(s, [{ resource: 'fragments', amount: 50 }, { resource: 'darkEnergy', amount: 10 }]);
    notes.push(`Choice — Insight: +50 fragments, +10 dark energy.`);
  }
  if (ch.index === QUEST_CHAPTER_TITLES.length - 1) {
    h.masteryXp = (h.masteryXp ?? 0) + 60;
    pushJournal(s, { planetId: 'personal-quest', kind: 'Quest Complete', text: `${def.name} completes their personal quest — the name in the Rift is answered. Awakening gate opened.` });
    pushChronicle(s, `QUEST COMPLETE: ${def.name} finishes their personal saga.`);
    notes.push(`🏆 Personal quest complete! +60 mastery XP — ${def.name} may now awaken even below Mastery rank 3.`);
  }
  return notes.join(' ');
}
export function councilFit(roleId: string, def: HeroDef): number {
  const p = personalityOf(def);
  let score = 0;
  const clsBonus = (classes: string[], v: number) => (classes.includes(def.heroClass) ? v : 0);
  switch (roleId) {
    case 'strategist': score = p.intelligence * 0.5 + p.discipline * 0.3 + p.aggression * 0.2 + clsBonus(['Commander', 'Warrior'], 15); break;
    case 'science': score = p.intelligence * 0.7 + p.curiosity * 0.3 + clsBonus(['Engineer', 'Mage'], 15); break;
    case 'intel': score = p.intelligence * 0.4 + p.aggression * 0.3 + p.curiosity * 0.3 + clsBonus(['Assassin'], 15); break;
    case 'guardian': score = p.discipline * 0.5 + p.loyalty * 0.3 + p.courage * 0.2 + clsBonus(['Warrior', 'Defender'], 15); break;
    case 'diplomat': score = p.compassion * 0.5 + p.intelligence * 0.3 + p.loyalty * 0.2 + clsBonus(['Support', 'Commander'], 15); break;
    case 'exploration': score = p.curiosity * 0.5 + p.courage * 0.3 + p.ambition * 0.2; break;
    default: score = 50;
  }
  return Math.max(5, Math.min(100, Math.round(score)));
}
export function councilBonusScale(s: GameState, roleId: string): number {
  const uid = s.council?.[roleId];
  if (!uid) return 0;
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return 0;
  return councilFit(roleId, heroDef(h.heroId)) / 100;
}
export function appointCouncil(s: GameState, roleId: string, uid: string): DiploResult {
  const role = COUNCIL_ROLES.find((r) => r.id === roleId);
  const h = s.heroes.find((x) => x.uid === uid);
  if (!role || !h) return { ok: false, text: 'Unknown role or hero.' };
  s.council = s.council ?? {};
  for (const k of Object.keys(s.council)) if (s.council[k] === uid) delete s.council[k];
  s.council[roleId] = uid;
  const fit = councilFit(roleId, heroDef(h.heroId));
  return { ok: true, text: `${role.icon} ${heroDef(h.heroId).name} appointed ${role.name} (fit ${fit}/100). Bonus: ${role.bonusText}.` };
}
export function councilDecision(s: GameState, roleId: string, choiceIdx: number, rng: () => number, now = Date.now()): DiploResult {
  const role = COUNCIL_ROLES.find((r) => r.id === roleId);
  if (!role || !s.council?.[roleId]) return { ok: false, text: 'Appoint a hero to this council seat first.' };
  s.councilCd = s.councilCd ?? {};
  const readyAt = (s.councilCd[roleId] ?? 0) + 60000;
  if (now < readyAt) return { ok: false, text: `The ${role.name} needs ${Math.ceil((readyAt - now) / 1000)}s to prepare the next decision.` };
  s.councilCd[roleId] = now;
  const chair = heroDef(s.heroes.find((x) => x.uid === s.council[roleId])?.heroId ?? 'rowan');
  const c = choiceIdx === 1 ? 1 : 0;
  let text = '';
  const give = (arr: Cost[]) => applyRewards(s, arr);
  switch (roleId) {
    case 'strategist':
      if (c === 0) { s.fleetReadiness = Math.min(100, (s.fleetReadiness ?? 0) + 25); text = `Desperation drills ordered by ${chair.name}: fleet readiness +25.`; }
      else { give([{ resource: 'credits', amount: 800 }]); text = `${chair.name} levies war taxes: +800⬢.`; }
      break;
    case 'science':
      if (c === 0 && s.researchQueue) { const left = s.researchQueue.endsAt - now; s.researchQueue.endsAt = now + Math.max(1000, Math.round(left * 0.7)); text = `${chair.name} rushes a breakthrough: research 30% closer to done.`; }
      else if (c === 0) { give([{ resource: 'crystals', amount: 80 }]); text = `${chair.name} dives the archives: +80💎.`; }
      else { give([{ resource: 'crystals', amount: 150 }]); text = `${chair.name} publishes the findings: +150💎.`; }
      break;
    case 'intel':
      if (c === 0) { give([{ resource: 'darkEnergy', amount: 20 }]); text = `Deep cover nets dark energy: +20🌑.`; }
      else if (rng() < 0.7) { give([{ resource: 'rareMatter', amount: 80 }]); text = `Cache raid succeeds: +80🧬.`; }
      else text = `The cache raid is rolled up — nothing gained, nobody lost.`;
      break;
    case 'guardian':
      if (c === 0) { give([{ resource: 'titanium', amount: 300 }]); text = `${chair.name} requisitions plating: +300🧱.`; }
      else { give([{ resource: 'credits', amount: 500 }]); text = `Show of force reassures the markets: +500⬢.`; }
      break;
    case 'diplomat':
      if (c === 0) { give([{ resource: 'credits', amount: 700 }]); text = `Trade summit concludes: +700⬢.`; }
      else { give([{ resource: 'fragments', amount: 40 }]); text = `Gift exchange with Concord envoys: +40✦.`; }
      break;
    case 'exploration':
      if (c === 0) { give([{ resource: 'darkEnergy', amount: 15 }]); text = `New jump lanes charted: +15🌑.`; }
      else { give([{ resource: 'titanium', amount: 250 }, { resource: 'crystals', amount: 100 }]); text = `Salvage sweep: +250🧱, +100💎.`; }
      break;
    default: text = 'The council deliberates.';
  }
  pushJournal(s, { planetId: 'hero-council', kind: 'Council Decision', text: `${role.name} (${chair.name}): ${text}` });
  return { ok: true, text: `🏛️ ${text}` };
}
export function duelTeamFor(s: GameState, uid: string, rng: () => number): CombatUnit[] {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return [];
  const def = heroDef(h.heroId);
  const st = heroStats(s, h);
  const scale = 0.95 + Math.min(h.duelWins ?? 0, 10) * 0.04;
  const ringIdx = (CLASS_RING as readonly string[]).indexOf(def.heroClass);
  const cls: string = ringIdx >= 0 ? CLASS_RING[(ringIdx + 1) % CLASS_RING.length] : 'Warrior';
  const hp = Math.max(60, Math.round(st.hp * scale));
  void rng;
  const kit = kitOf(h.heroId);
  const unlocks = kitUnlocksFor(h);
  return [{ name: `${def.name} (Mirror)`, emoji: '🪞', color: '#38bdf8', hp, maxHp: hp, atk: Math.max(5, Math.round(st.atk * scale)), def: Math.max(2, Math.round(st.def * scale)), spd: Math.max(1, Math.round(st.spd * scale)), skillName: def.skillName, heroClass: cls, passiveKind: def.passiveKind ?? kit?.passiveKind, side: 'enemy', kit, kitS2: kit ? unlocks.s2 : undefined, kitS3: kit ? unlocks.s3 : undefined, kitUlt: kit ? unlocks.ult : undefined, ultEmpowered: kit ? !!h.awakened : undefined, energy: kit ? 15 : undefined, shield: kit ? 0 : undefined, dna: dnaOf(def) }];
}
export function recordDuel(s: GameState, uid: string, win: boolean): string {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return 'Hero not found.';
  const def = heroDef(h.heroId);
  h.masteryXp = (h.masteryXp ?? 0) + (win ? 16 : 8);
  if (win) {
    h.duelWins = (h.duelWins ?? 0) + 1;
    applyRewards(s, [{ resource: 'credits', amount: 250 }]);
    return `🤺 Duel won by ${def.name}! +16 mastery XP, +250⬢. Mirror grows stronger (wins: ${h.duelWins}).`;
  }
  return `Duel lost — ${def.name} learns more from defeat: +8 mastery XP.`;
}
export function enterTournament(s: GameState, uid: string): DiploResult {
  const h = s.heroes.find((x) => x.uid === uid);
  if (!h) return { ok: false, text: 'Hero not found.' };
  if ((s.tourneyStage ?? 0) > 0) return { ok: false, text: 'A tournament is already running — finish it first.' };
  if (h.level < 15) return { ok: false, text: 'Tournament entry requires hero level 15+.' };
  const cost: Cost[] = [{ resource: 'credits', amount: 1000 }];
  if (!canAfford(s, cost)) return { ok: false, text: 'Entry fee: 1000⬢.' };
  spend(s, cost);
  s.tourneyStage = 1;
  s.tourneyHero = uid;
  return { ok: true, text: `🏆 ${heroDef(h.heroId).name} enters the Champion Tournament (local simulation bracket). Round 1 ready — win 3 rounds for the crown.` };
}
export function tournamentTeamFor(s: GameState, rng: () => number): CombatUnit[] {
  const h = s.heroes.find((x) => x.uid === (s.tourneyHero ?? ''));
  const stage = s.tourneyStage ?? 0;
  if (!h || stage < 1) return [];
  const power = heroPower(s, h) * [0, 0.85, 1.1, 1.4][Math.min(3, stage)];
  const count = stage === 3 ? 3 : 2;
  const names = ['Bracket Brawler', 'Rift Contender', 'The Gatekeeper', 'Champion\'s Shadow', 'Crown Warden'];
  const out: CombatUnit[] = [];
  for (let i = 0; i < count; i++) {
    const mult = i === 0 ? 1 : 0.62;
    const hp = Math.max(60, Math.round(power * mult * 3.0));
    out.push({ name: names[(stage * 2 + i) % names.length], emoji: i === 0 ? '🏆' : '⚔️', color: '#f59e0b', hp, maxHp: hp, atk: Math.max(5, Math.round(power * mult * 0.16)), def: Math.max(2, Math.round(power * mult * 0.07)), spd: Math.round(9 + rng() * 6), skillName: 'Tournament Bout', heroClass: CLASS_RING[(stage + i) % CLASS_RING.length], side: 'enemy' });
  }
  return out;
}
export function recordTournamentBattle(s: GameState, win: boolean): string {
  const h = s.heroes.find((x) => x.uid === (s.tourneyHero ?? ''));
  if (!h || (s.tourneyStage ?? 0) < 1) return 'No tournament running.';
  const def = heroDef(h.heroId);
  if (!win) return `Defeat in round ${s.tourneyStage} — the round is retained. Re-enter the bout when ready.`;
  if (s.tourneyStage >= 3) {
    const reward: Cost[] = [{ resource: 'credits', amount: 3000 }, { resource: 'darkEnergy', amount: 80 }, { resource: 'fragments', amount: 150 }];
    applyRewards(s, reward);
    h.masteryXp = (h.masteryXp ?? 0) + 50;
    pushChronicle(s, `TOURNAMENT CHAMPION: ${def.name} wins the Champion Tournament.`);
    pushJournal(s, { planetId: 'tournament', kind: 'Tournament Won', text: `${def.name} takes the crown: +3000⬢, +80🌑, +150✦, +50 mastery XP.` });
    s.tourneyStage = 0;
    s.tourneyHero = '';
    return `🏆 CHAMPION! ${def.name} wins the tournament: +3000⬢, +80 dark energy, +150 fragments, +50 mastery XP.`;
  }
  s.tourneyStage += 1;
  return `Round won! ${def.name} advances to round ${s.tourneyStage} of 3.`;
}

export { ARTIFACTS, BUILDINGS, HEROES, LEGEND_HEROES, PLANETS, REALMS, SHIPS, TECHS };
