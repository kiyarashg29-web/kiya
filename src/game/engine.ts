import {
  ARTIFACTS, BUILDINGS, HEROES, LEGEND_HEROES, PLANETS, RARITY_WEIGHT, REALMS, SHIPS, TECHS,
  artifactDef, buildingDef, heroDef, planetDef, realmDef, shipDef, techDef,
} from './data';
import type {
  BattleResult, CombatUnit, Cost, GameState, OwnedHero, Resources, TerrainKind, ResourceId, HeroBond, NemesisState, PlacedBuilding } from './types';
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
    if (b.status !== 'active') continue;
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
    s.resources[r] = respectCapacity ? Math.min(cap[r], s.resources[r] + v) : s.resources[r] + v;
    s.stats.resourcesCollected += Math.round(v);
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

/** Production per second, fully derived from live state (buildings + tech + colonies + artifacts + ships). */
export function productionPerSecond(s: GameState): Partial<Resources> {
  const out: Partial<Resources> = {};
  const add = (r: keyof Resources, v: number) => { out[r] = (out[r] ?? 0) + v; };
  const dMult = districtBonusMap(s);
  for (const b of s.buildings) {
    if (b.status !== 'active') continue;
    const def = buildingDef(b.typeId);
    if (def.production) (Object.entries(def.production) as [keyof Resources, number][]).forEach(([r, v]) => add(r, v * b.level * (dMult.get(b.uid) ?? 1)));
  }
  // Tech effects
  add('energy', (s.tech['energy-1'] ?? 0) * 0.25 + (s.tech['energy-2'] ?? 0) * 0.8);
  add('credits', (s.tech['eco-1'] ?? 0) * 0.6);
  add('darkEnergy', (s.tech['dim-2'] ?? 0) * 0.12);
  // Colonies: each founded colony yields a small specialty trickle.
  for (const pid of s.colonies) {
    const p = planetDef(pid);
    add(p.specialty, 0.16 + p.difficulty * 0.02);
    add('credits', 0.25);
  }
  // Embassy / alliance flavor is in buildings; haulers trickle credits.
  add('credits', (s.ships['hauler'] ?? 0) * 0.08);
  // Global multipliers
  const eco2 = 1 + (s.tech['eco-2'] ?? 0) * 0.20;
  const art = 1 + artifactBonuses(s).resource / 100;
  const civic = civicPulse(s).productionMult;
  (Object.keys(out) as (keyof Resources)[]).forEach((r) => { out[r] = (out[r] ?? 0) * eco2 * art * civic; });
  return out;
}

/* -------------------------------- Power ---------------------------------- */

export function defensePower(s: GameState): number {
  const dMult = districtBonusMap(s);
  let p = 0;
  for (const b of s.buildings) {
    if (b.status !== 'active') continue;
    p += (buildingDef(b.typeId).defense ?? 0) * b.level * (dMult.get(b.uid) ?? 1);
  }
  return Math.round(p * (1 + (s.tech['def-1'] ?? 0) * 0.10 + (s.tech['def-2'] ?? 0) * 0.25));
}

export function fleetPower(s: GameState): number {
  let p = 0;
  for (const [id, n] of Object.entries(s.ships)) p += shipDef(id).power * n;
  const mult = 1 + (s.tech['fleet-1'] ?? 0) * 0.10 + (s.tech['fleet-2'] ?? 0) * 0.20;
  const hasFleetcmd = s.buildings.some((b) => b.typeId === 'fleetcmd' && b.status === 'active');
  return Math.round(p * mult * (hasFleetcmd ? 1.15 : 1));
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
  for (const b of s.buildings) if (b.typeId === 'habitat' && b.status === 'active') n += (buildingDef('habitat').housing ?? 0) * b.level;
  return n;
}
export function population(s: GameState): number {
  // Citizens arrive over time; derived from housing use + commander level.
  return Math.min(housingCapacity(s), 4 + s.commanderLevel * 2 + s.buildings.filter((b) => b.status === 'active').length * 2);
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
    heroes: [makeHero('h-kael', 'kael'), makeHero('h-sister', 'sister')],
    team: ['h-kael', 'h-sister'],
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
    stats: { buildingsBuilt: 4, buildingsUpgraded: 0, heroesRecruited: 2, battlesWon: 0, battlesFought: 0, researchDone: 0, shipsBuilt: 0, planetsExplored: 0, coloniesFounded: 0, artifactsFound: 0, resourcesCollected: 0, heroLevels: 0, alliancePoints: 0 },
    dailyKey: todayKey(),
    dailyClaimBaseline: { buildingsBuilt: 4, buildingsUpgraded: 0, heroesRecruited: 2, battlesWon: 0, battlesFought: 0, researchDone: 0, shipsBuilt: 0, planetsExplored: 0, coloniesFounded: 0, artifactsFound: 0, resourcesCollected: 0, heroLevels: 0, alliancePoints: 0 },
    eventClaimedKey: '',
    alliance: null,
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

  for (const b of s.buildings) {
    if (b.status === 'constructing' && b.endsAt > 0 && b.endsAt <= now) {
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
  const m = lvlMult * starMult;
  const skillMult = 1 + (h.skillLevel - 1) * 0.06; // skill training genuinely raises output
  return {
    hp: Math.round(def.base.hp * m * skillMult * (combatBonus > 1 ? 1 + (combatBonus - 1) * 0.5 : 1)),
    atk: Math.round(def.base.atk * m * combatBonus * skillMult),
    def: Math.round(def.base.def * m * (1 + (combatBonus - 1) * 0.4)),
    spd: Math.round(def.base.spd * (1 + (h.level - 1) * 0.02)),
  };
}

export function grantHeroXp(s: GameState, h: OwnedHero, xp: number): boolean {
  let leveled = false;
  h.xp += xp;
  while (h.xp >= xpForLevel(h.level) && h.level < 60) {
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

function toUnit(s: GameState, h: OwnedHero): CombatUnit {
  const def = heroDef(h.heroId);
  const st = heroStats(s, h);
  return { name: def.name, emoji: def.emoji, color: def.color, hp: st.hp, maxHp: st.hp, atk: st.atk, def: st.def, spd: st.spd, skillName: def.skillName, passiveKind: def.passiveKind, quip: def.quip, side: 'player', heroUid: h.uid };
}

export function teamUnits(s: GameState): CombatUnit[] {
  const syn = synergyBonus(s);
  const hasCommander = s.team.some((uid) => {
    const h = s.heroes.find((x) => x.uid === uid);
    return h && heroDef(h.heroId).passiveKind === 'command';
  });
  return s.team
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
    units.push({ name: e.name, emoji: e.emoji, color: realm.accent, hp, maxHp: hp, atk, def, spd, skillName: 'Realm Assault', side: 'enemy' });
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
  const alive = (arr: CombatUnit[]) => arr.filter((u) => u.hp > 0);
  while (alive(P).length && alive(E).length && round < 30) {
    round += 1;
    // aura-regen passives (e.g. Lotus): every living ally mends each round
    if (alive(P).some((u) => u.passiveKind === 'aura-regen')) {
      for (const u of alive(P)) u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.03));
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
      // reflex / illusory dodge
      if (target.passiveKind === 'reflex' && rng() < 0.3) {
        pushLog(round, `${target.emoji} ${target.name} dodges the attack — not even close.`);
        continue;
      }
      // dynamic attack: rage below half HP, vengeful stacking per fallen ally
      let atkVal = unit.atk;
      if (unit.passiveKind === 'rage' && unit.hp < unit.maxHp * 0.5) atkVal = Math.round(atkVal * 1.5);
      const teamAll = unit.side === 'player' ? P : E;
      const fallenAllies = teamAll.filter((u) => u.hp <= 0).length;
      if (unit.passiveKind === 'vengeful' && fallenAllies > 0) atkVal = Math.round(atkVal * (1 + fallenAllies * 0.25));
      const platingMult = target.passiveKind === 'plating' ? 0.75 : 1;
      const quipSuffix = () => (unit.quip && rng() < 0.3 ? ` "${unit.quip}"` : '');
      let dealt = 0;
      if (useSkill) {
        const dmg = Math.max(1, Math.round((atkVal * 1.8 - target.def * 0.5) * (0.9 + rng() * 0.3) * platingMult));
        target.hp -= dmg; dealt = dmg;
        pushLog(round,  `${unit.emoji} ${unit.name} unleashes ${unit.skillName} on ${target.name} for ${dmg} damage!${quipSuffix()}`);
      } else {
        const critCh = 0.12 + (unit.passiveKind === 'precise' ? 0.25 : 0);
        const crit = rng() < critCh;
        const dmg = Math.max(1, Math.round((atkVal - target.def * 0.65) * (0.85 + rng() * 0.35) * (crit ? 1.6 : 1) * platingMult));
        target.hp -= dmg; dealt = dmg;
        pushLog(round,  `${unit.emoji} ${unit.name} strikes ${target.name} for ${dmg}${crit ? ' CRITICAL!' : ''}.${quipSuffix()}`);
      }
      // lifesteal / siphon passives
      if (dealt > 0 && unit.hp > 0) {
        if (unit.passiveKind === 'drain') unit.hp = Math.min(unit.maxHp, unit.hp + Math.round(dealt * 0.25));
        if (unit.passiveKind === 'siphon' && useSkill) unit.hp = Math.min(unit.maxHp, unit.hp + Math.round(dealt * 0.3));
      }
      if (target.hp <= 0) pushLog(round,  `💀 ${target.name} has fallen!`);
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
  const p = planetDef(planetId);
  const m = explorationMultiplier(s);
  return p.exploreReward.map((x) => ({ resource: x.resource, amount: Math.round(x.amount * m) }));
}

/* ------------------------------- Trading --------------------------------- */

export const TRADE_RATES: Record<string, number> = { energy: 0.5, credits: 1, titanium: 2, crystals: 4, rareMatter: 12, darkEnergy: 20, fragments: 8 };
/** Sell `amount` of a resource for credits at fixed published rates. Deterministic & honest. */
export function tradeSell(s: GameState, resource: keyof Resources, amount: number): number {
  if (resource === 'credits') return 0;
  const have = Math.floor(s.resources[resource]);
  const n = Math.min(have, Math.floor(amount));
  if (n <= 0) return 0;
  const rate = TRADE_RATES[resource] ?? 1;
  s.resources[resource] -= n;
  const credits = Math.round(n * rate);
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
      { uid: 'h-kael', heroId: 'kael', level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 },
      { uid: 'h-sister', heroId: 'sister', level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 },
    ];
    s.team = ['h-kael', 'h-sister'];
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

export function deserialize(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.buildings) || !parsed.resources) return null;
    // Fill any fields added later so old saves keep loading.
    const fresh = newGame();
    const merged: GameState = { ...fresh, ...parsed, settings: { ...fresh.settings, ...(parsed.settings ?? {}) }, stats: { ...fresh.stats, ...(parsed.stats ?? {}) } };
    return ensureStarterCity(merged);
  } catch { return null; }
}

import { BONDS, CAMPAIGN, DAILY_POOL, DYNAMIC_EVENTS, RESOURCE_META } from './data';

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
  const active = s.buildings.filter((b) => b.status === 'active');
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
  for (const b of s.buildings) if (b.status === 'active') jobs += 2 + b.level * 2;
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

export { ARTIFACTS, BUILDINGS, HEROES, LEGEND_HEROES, PLANETS, REALMS, SHIPS, TECHS };
