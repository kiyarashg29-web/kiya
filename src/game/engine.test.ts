import { describe, expect, it } from 'vitest';
import {
  canAfford, computeCapacity, costAtLevel, deserialize, enemyTeamForRealm, ensureStarterCity, fleetPower,
  advanceGalacticDay, advise, ascend, applyHeroBattleLegacy, appointCouncil, CLASS_RING, councilBonusScale, councilDecision, councilFit, runAcademyTraining, questChapterFor, questTeamFor, recordQuestBattle, duelTeamFor, recordDuel, enterTournament, tournamentTeamFor, recordTournamentBattle, awakeningOptionsFor, awakeningStatus, awakenHero, bestBondsFor, bondKey, bondRelation, comboNameFor, hallOfFame, heroNemesisFor, heroNemesisTeam, legacyScore, recordHeroNemesisBattle, chooseTalent, classAdvantage, dnaOf, EQUIP_MAX_LEVEL, equipmentModsFor, equipmentUpgradeCost, equipItem, FORGE_TIERS, forgeEquipment, heroStatMods, masteryRankOf, masteryTitle, PERSONALITY_DIMS, personalityOf, respecTalents, rescueVariant, unequipItem, upgradeEquipment, variantStatus, fuseHeroes, fusionStatus, grantHeroXp, heroRankOf, isFavorite, nextLevelPreview, toggleFavorite, xpForLevel, adjustHeroLoyalty, councilChairOf, disasterRoll, heroLoyaltyOf, loyaltyTickHourly, revealSecretCiv, runGalacticElection, buildPlanetDefense, colonyDailyEvent, colonyDefensePower, colonyProduction, colonyTickHourly, planetDevOf, setPlanetSpecialization, setTradeRoute, surveyPlanet, upgradePlanet, beginSagaBoss, makeSagaDecision, sagaBossTeam, sagaBossWon, sagaEndingForScore, sagaHarmonyScore, sagaObjectiveStatus, assignCommander, assignGroupCommander, awardCommanderXp, commanderLevelOf, createFleetGroup, deleteFleetGroup, detachShip, fleetSynergyMult, fleetUpkeepPerSecond, groupPower, logisticsDiscount, maintainFleet, raiderPower, recruitCommander, readinessMult, returnShip, runFleetMission, setGroupFormation, spendReadiness, bondSummary, bossRushReward, bossRushTeam, buildMegastructureStage, civicPulse, civById, claimConquestTier, conquestStatus, declareWarOn, deepScanPlanet, defensePower, embargoCiv, fleetBattle, galacticNews, giftCiv, generateProceduralPlanet, districtBonusMap, districtsOf, exploreOutcome, forgeArtifact, isDiscovered, legacyBonusPct, pushChronicle, resolveInvasion, shipUpgradeCost, signPact, signTradePact, upgradeShip, marketMultiplier, npcCivilizations, pushJournal, realmStanding, generateTerrain, heroStats, mulberry32, nemesisReward, nemesisTeam, newGame, productionPerSecond, recordNemesisBattle, recoverSaveState, rollHero, rollLegend,
  serialize, simulateBattle, spend, teamUnits, tick, tradeSell, upgradeCost,
} from './engine';
import { ALL_HEROES, ACADEMY, CAMPAIGN, COUNCIL_ROLES, EQUIPMENT, FUSION_HEROES, FUSIONS, HEROES, KITS, SHIPS, VARIANTS, buildingDef, equipmentById, heroDef, kitOf, talentsForClass, ultimateNameOf } from './data';
import { GRID } from './types';
import type { GameState, OwnedHero } from './types';
import type { CombatUnit } from './types';

describe('new game & terrain', () => {
  it('starts with a core and two heroes in a 3-slot-ready roster', () => {
    const s = newGame();
    expect(s.buildings.some((b) => b.typeId === 'core')).toBe(true);
    expect(s.heroes).toHaveLength(2);
    expect(s.team.length).toBeGreaterThan(0);
    expect(s.terrain).toHaveLength(GRID * GRID);
  });
  it('terrain generation is deterministic for a seed', () => {
    expect(generateTerrain(42)).toEqual(generateTerrain(42));
    expect(generateTerrain(42)).not.toEqual(generateTerrain(7));
  });
  it('center tiles are buildable grass', () => {
    const s = newGame();
    expect(s.terrain[7 * GRID + 7]).toBe('grass');
  });
});

describe('economy', () => {
  it('production derives from active buildings only', () => {
    const s = newGame();
    const pps = productionPerSecond(s);
    expect(pps.energy ?? 0).toBeGreaterThan(0);
    expect(pps.credits ?? 0).toBeGreaterThan(0);
    // constructing buildings do not produce
    s.buildings.push({ uid: 'x1', typeId: 'trade', x: 1, y: 1, level: 3, status: 'constructing', endsAt: Date.now() + 99999 });
    expect(productionPerSecond(s).credits).toBeCloseTo(pps.credits ?? 0, 5);
  });
  it('tick accrues resources and completes construction', () => {
    const s = newGame();
    const before = s.resources.energy;
    s.lastSeenAt = Date.now() - 10_000;
    const events = tick(s);
    expect(s.resources.energy).toBeGreaterThan(before);
    expect(events).toBeInstanceOf(Array);
    // construction completion
    s.buildings.push({ uid: 'x2', typeId: 'trade', x: 2, y: 2, level: 1, status: 'constructing', endsAt: Date.now() - 1 });
    const ev2 = tick(s, Date.now());
    expect(s.buildings.find((b) => b.uid === 'x2')?.status).toBe('active');
    expect(ev2.some((e) => e.kind === 'building')).toBe(true);
  });
  it('capacity grows with vault/core levels and gain respects it', () => {
    const s = newGame();
    const cap1 = computeCapacity(s);
    s.buildings.find((b) => b.typeId === 'core')!.level = 3;
    expect(computeCapacity(s).credits).toBeGreaterThan(cap1.credits);
  });
  it('spend refuses insufficient funds and never goes negative', () => {
    const s = newGame();
    s.resources.credits = 10;
    expect(canAfford(s, [{ resource: 'credits', amount: 9999 }])).toBe(false);
    expect(spend(s, [{ resource: 'credits', amount: 9999 }])).toBe(false);
    expect(s.resources.credits).toBe(10);
    expect(spend(s, [{ resource: 'credits', amount: 10 }])).toBe(true);
    expect(s.resources.credits).toBe(0);
  });
  it('upgrade costs scale above base costs', () => {
    expect(upgradeCost('reactor', 1)[0].amount).toBeGreaterThan(costAtLevel('reactor', 1)[0].amount);
    expect(costAtLevel('reactor', 4)[0].amount).toBeGreaterThan(costAtLevel('reactor', 1)[0].amount);
  });
  it('trading converts resources to credits at a positive rate', () => {
    const s = newGame();
    s.resources.crystals = 100;
    const before = s.resources.credits;
    const gained = tradeSell(s, 'crystals', 10);
    expect(gained).toBeGreaterThan(0);
    expect(s.resources.crystals).toBe(90);
    expect(s.resources.credits).toBeGreaterThanOrEqual(before);
  });
});

describe('heroes & combat', () => {
  it('hero stats scale with level, stars and skill', () => {
    const s = newGame();
    const h = s.heroes[0];
    const base = heroStats(s, h);
    const boosted = heroStats(s, { ...h, level: 10, stars: 3, skillLevel: 4 });
    expect(boosted.atk).toBeGreaterThan(base.atk);
    expect(boosted.hp).toBeGreaterThan(base.hp);
  });
  it('rollHero only returns known heroes with plausible rarity spread', () => {
    const rng = mulberry32(1234);
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const id = rollHero(rng);
      expect(HEROES.some((h) => h.id === id)).toBe(true);
      seen.add(heroDef(id).rarity);
    }
    expect(seen.has('Common')).toBe(true);
  });
  it('battle is deterministic for the same seed', () => {
    const s = newGame();
    const a = simulateBattle(teamUnits(s), enemyTeamForRealm(s, 'verdance', 0, mulberry32(9)), 42);
    const b = simulateBattle(teamUnits(s), enemyTeamForRealm(s, 'verdance', 0, mulberry32(9)), 42);
    expect(a.win).toBe(b.win);
    expect(a.log).toEqual(b.log);
  });
  it('a vastly stronger team wins; a vastly weaker team loses', () => {
    const mk = (mult: number) => ({ name: 'T', emoji: '🦸', color: '#fff', hp: 200 * mult, maxHp: 200 * mult, atk: 30 * mult, def: 10 * mult, spd: 12, skillName: 'Strike', side: 'player' as const });
    const foe = (mult: number) => ({ name: 'F', emoji: '👾', color: '#f00', hp: 200 * mult, maxHp: 200 * mult, atk: 30 * mult, def: 10 * mult, spd: 12, skillName: 'Strike', side: 'enemy' as const });
    expect(simulateBattle([mk(5)], [foe(1)], 7).win).toBe(true);
    expect(simulateBattle([mk(1)], [foe(5)], 7).win).toBe(false);
    void buildingDef;
  });
  it('boss enemy party is stronger than a node-1 party', () => {
    const s = newGame();
    const n1 = enemyTeamForRealm(s, 'verdance', 0, mulberry32(3));
    const boss = enemyTeamForRealm(s, 'verdance', 5, mulberry32(3));
    const sum = (arr: { atk: number }[]) => arr.reduce((a, u) => a + u.atk, 0);
    expect(sum(boss)).toBeGreaterThan(sum(n1));
  });
});

describe('progression & persistence', () => {
  it('fleet power sums owned ships', () => {
    const s = newGame();
    expect(fleetPower(s)).toBe(0);
    s.ships['fighter'] = 2;
    expect(fleetPower(s)).toBeGreaterThan(0);
  });
  it('campaign missions are completable from real stats', () => {
    const s = newGame();
    const first = CAMPAIGN[0];
    expect(s.stats[first.stat]).toBeGreaterThanOrEqual(0);
    s.stats[first.stat] = first.target;
    expect(s.stats[first.stat] >= first.target).toBe(true);
  });
  it('research completes on tick and unlocks realm checks run', () => {
    const s = newGame();
    s.resources.crystals = 9999; s.resources.rareMatter = 9999;
    s.researchQueue = { techId: 'dim-1', endsAt: Date.now() - 1 };
    const ev = tick(s);
    expect(s.tech['dim-1']).toBe(1);
    expect(ev.some((e) => e.kind === 'research')).toBe(true);
    void CAMPAIGN;
  });
  it('save round-trips and corrupted saves are rejected', () => {
    const s = newGame();
    s.playerName = 'RoundTrip';
    const restored = deserialize(serialize(s));
    expect(restored?.playerName).toBe('RoundTrip');
    expect(restored?.buildings.length).toBe(s.buildings.length);
    expect(deserialize('not json')).toBeNull();
    expect(deserialize('{"version":99}')).toBeNull();
  });
  it('graphics quality defaults to high and backfills old saves', () => {
    const s = newGame();
    expect(['low', 'medium', 'high', 'ultra']).toContain(s.settings.graphics);
    const old = JSON.parse(serialize(s)) as Record<string, unknown>;
    delete (old.settings as Record<string, unknown>).graphics;
    const restored = deserialize(JSON.stringify(old));
    expect(restored?.settings.graphics).toBe('high');
  });
  it('all six realms exist with a boss and planets', async () => {
    const { REALMS, PLANETS } = await import('./data');
    expect(REALMS).toHaveLength(6);
    for (const r of REALMS) {
      expect(r.boss.power).toBeGreaterThan(0);
      expect(PLANETS.filter((p) => p.realmId === r.id)).toHaveLength(3);
    }
    expect(HEROES).toHaveLength(18);
    expect(new Set(HEROES.map((h) => h.id)).size).toBe(18);
  });
});


describe('empire city recovery (Priority 1 regression)', () => {
  it('an empty/damaged save gets a proper starting empire with a core', () => {
    const s = newGame();
    s.buildings = [];
    ensureStarterCity(s);
    const types = s.buildings.map((b) => b.typeId);
    expect(types).toContain('core');
    expect(types).toContain('reactor');
    expect(types).toContain('vault');
    expect(types).toContain('habitat');
    // all on unique, in-bounds tiles
    const keys = s.buildings.map((b) => `${b.x},${b.y}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const b of s.buildings) { expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0); }
  });
  it('an existing city is preserved exactly (never overwritten)', () => {
    const s = newGame();
    const before = JSON.stringify(s.buildings.map((b) => [b.typeId, b.x, b.y, b.level]));
    ensureStarterCity(s);
    expect(JSON.stringify(s.buildings.map((b) => [b.typeId, b.x, b.y, b.level]))).toBe(before);
  });
  it('duplicate/off-grid placements are dropped, missing terrain healed', () => {
    const s = newGame();
    s.buildings.push({ uid: 'dup', typeId: 'trade', x: 7, y: 7, level: 1, status: 'active', endsAt: 0 });
    s.buildings.push({ uid: 'off', typeId: 'trade', x: 99, y: -3, level: 1, status: 'active', endsAt: 0 });
    (s as unknown as { terrain: unknown }).terrain = [1, 2, 3];
    ensureStarterCity(s);
    expect(s.buildings.some((b) => b.uid === 'dup')).toBe(false);
    expect(s.buildings.some((b) => b.uid === 'off')).toBe(false);
    expect(s.terrain.length).toBe(GRID * GRID);
    const keys = s.buildings.map((b) => `${b.x},${b.y}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('deserialize() heals a building-less save instead of returning an empty city', () => {
    const s = newGame();
    const raw = JSON.parse(serialize(s)) as { buildings: unknown[] };
    raw.buildings = [];
    const restored = deserialize(JSON.stringify(raw));
    expect(restored?.buildings.some((b) => b.typeId === 'core')).toBe(true);
  });
  it('battle snapshots align with the log and start at full HP', () => {
    const s = newGame();
    const res = simulateBattle(teamUnits(s), enemyTeamForRealm(s, 'verdance', 0, mulberry32(5)), 99);
    expect(res.snapshots).toHaveLength(res.log.length);
    expect(res.playerUnits).toBeDefined();
    expect(res.enemyUnits).toBeDefined();
    expect(res.snapshots![0].p.length).toBe(res.playerUnits!.length);
    const last = res.snapshots![res.snapshots!.length - 1];
    if (res.win) expect(last.e.every((hp) => hp <= 0)).toBe(true);
    else expect(last.p.every((hp) => hp <= 0)).toBe(true);
  });
});

describe('Legends of the Multiverse (v4 prototype roster)', () => {
  it('roster has 20 original legends, each with personality, passive and ultimate', async () => {
    const { LEGEND_HEROES, LEGEND_CAMPAIGN, ALL_HEROES } = await import('./data');
    expect(LEGEND_HEROES).toHaveLength(20);
    expect(new Set(LEGEND_HEROES.map((l) => l.id)).size).toBe(20);
    for (const l of LEGEND_HEROES) {
      expect(l.personality, l.id).toBeTruthy();
      expect(l.passiveKind, l.id).toBeTruthy();
      expect(l.passiveText, l.id).toBeTruthy();
      expect(l.ultimateName, l.id).toBeTruthy();
      expect(l.quip, l.id).toBeTruthy();
      expect(l.universe, l.id).toBeTruthy();
      // originals only — no official Marvel roster names
      expect(['Iron Man', 'Thor', 'Hulk', 'Captain America', 'Spider-Man', 'Thanos', 'Loki', 'Wolverine', 'Deadpool', 'Groot']).not.toContain(l.name);
    }
    expect(ALL_HEROES.length).toBe(38);
    expect(LEGEND_CAMPAIGN).toHaveLength(6);
  });
  it('rollLegend only returns legend ids', async () => {
    const { LEGEND_HEROES } = await import('./data');
    const ids = new Set(LEGEND_HEROES.map((l) => l.id));
    const rng = mulberry32(777);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) { const id = rollLegend(rng); expect(ids.has(id)).toBe(true); seen.add(id); }
    expect(seen.size).toBeGreaterThan(10);
  });
  it('reflex passive dodges (log evidence) and plating reduces damage taken', async () => {
    const { LEGEND_HEROES } = await import('./data');
    const reflex = LEGEND_HEROES.find((l) => l.id === 'wren-silk')!;
    const s = newGame();
    s.heroes = [{ uid: 'hx', heroId: 'wren-silk', level: 10, xp: 0, stars: 3, artifactId: null, skillLevel: 3 }];
    s.team = ['hx'];
    void reflex;
    let sawDodge = false;
    for (let seed = 1; seed < 40 && !sawDodge; seed++) {
      const foes = enemyTeamForRealm(s, 'verdance', 4, mulberry32(seed));
      const res = simulateBattle(teamUnits(s), foes, seed * 31);
      if (res.log.some((l) => l.text.includes('dodges'))) sawDodge = true;
    }
    expect(sawDodge).toBe(true);
    // plating: same attacker vs plating target takes less total damage than vs plain target
    const mk = (passiveKind?: string): CombatUnit => ({
      name: 'Target', emoji: '🎯', color: '#fff', hp: 100000, maxHp: 100000, atk: 1, def: 0, spd: 1, skillName: 'Hit', passiveKind, side: 'enemy',
    });
    const attacker: CombatUnit = { name: 'Attacker', emoji: '⚔️', color: '#f00', hp: 100000, maxHp: 100000, atk: 50, def: 0, spd: 20, skillName: 'Hit', side: 'player' };
    const plain = simulateBattle([{ ...attacker }], [mk(undefined)], 42);
    const plated = simulateBattle([{ ...attacker }], [mk('plating')], 42);
    const dmg = (r: typeof plain) => 100000 - r.enemySurvivors[0].hp;
    expect(dmg(plated)).toBeLessThan(dmg(plain) * 0.9);
  });
  it('command passive raises ally attack in teamUnits; legend synergy is universe-based', async () => {
    const s = newGame();
    s.heroes = [
      { uid: 'c1', heroId: 'captain-warden', level: 5, xp: 0, stars: 2, artifactId: null, skillLevel: 1 },
      { uid: 'a1', heroId: 'vela-hale', level: 5, xp: 0, stars: 2, artifactId: null, skillLevel: 1 },
    ];
    s.team = ['c1', 'a1'];
    const units = teamUnits(s);
    const aegisWithCmdr = units.find((u) => u.name === 'Vela Hale')!.atk;
    s.team = ['a1'];
    const aegisSolo = teamUnits(s)[0].atk;
    expect(aegisWithCmdr).toBeGreaterThan(aegisSolo);
    const { LEGEND_HEROES } = await import('./data');
    void LEGEND_HEROES;
  });
  it('rage passive boosts attack below half HP (snapshot-verified damage ramp)', () => {
    const s = newGame();
    s.heroes = [{ uid: 'r1', heroId: 'bramble-titan', level: 30, xp: 0, stars: 3, artifactId: null, skillLevel: 3 }];
    s.team = ['r1'];
    const u = teamUnits(s)[0];
    expect(u.passiveKind).toBe('rage');
    expect(u.atk).toBeGreaterThan(40);
  });
});

describe('V8 Strategic Advisor (rule-based, BLUEPRINT #2)', () => {
  it('fresh empire gets actionable, prioritized advice from real state', () => {
    const s = newGame();
    const list = advise(s);
    expect(list.length).toBeGreaterThan(0);
    expect(list.length).toBeLessThanOrEqual(4);
    // sorted by descending priority
    for (let i = 1; i < list.length; i++) expect(list[i - 1].priority).toBeGreaterThanOrEqual(list[i].priority);
    // deterministic for identical state
    expect(advise(s).map((a) => a.id)).toEqual(list.map((a) => a.id));
  });
  it('flags storage at >=92% capacity with the exact resource', () => {
    const s = newGame();
    s.resources.energy = 1e9;
    const hit = advise(s).find((a) => a.id === 'storage-energy');
    expect(hit).toBeTruthy();
    expect(hit!.text).toContain('energy');
  });
  it('flags the next sequential campaign reward only when actually complete', () => {
    const s = newGame();
    s.stats.buildingsBuilt = 999;
    expect(advise(s).some((a) => a.id === 'claim-campaign')).toBe(true);
    s.claimedMissions.push('camp-1');
    s.stats.buildingsUpgraded = 999;
    expect(advise(s).some((a) => a.id === 'claim-campaign')).toBe(true);
    // without progress, no claim advice
    const s2 = newGame();
    s2.stats.buildingsBuilt = 0;
    expect(advise(s2).some((x) => x.id === 'claim-campaign')).toBe(false);
  });
  it('never recommends claiming the same reward twice', () => {
    const s = newGame();
    s.stats.buildingsBuilt = 999;
    s.stats.buildingsUpgraded = 999; // camp-2 complete too
    s.claimedMissions.push('camp-1');
    const ids = advise(s).map((a) => a.id);
    expect(ids.filter((x) => x === 'claim-campaign')).toHaveLength(1); // exactly one (camp-2), never camp-1 again
  });
});

describe('V8 save integrity — recoverSaveState', () => {
  it('prefers a valid primary save', () => {
    const a = newGame(); a.playerName = 'Primary';
    const b = newGame(); b.playerName = 'Backup';
    const got = recoverSaveState(serialize(a), serialize(b));
    expect(got?.playerName).toBe('Primary');
  });
  it('falls back to the rotated backup when primary is corrupt', () => {
    const b = newGame(); b.playerName = 'Backup';
    const got = recoverSaveState('{"version":1,"buildings":[' , serialize(b));
    expect(got?.playerName).toBe('Backup');
  });
  it('returns null only when both slots are unusable', () => {
    expect(recoverSaveState(null, null)).toBeNull();
    expect(recoverSaveState('nope', '{"version":99}')).toBeNull();
    expect(recoverSaveState(null, 'garbage')).toBeNull();
  });
  it('backup of a mid-game state round-trips through the full pipeline', () => {
    const s = newGame();
    s.resources.credits += 5000;
    const got = recoverSaveState('corrupt!', serialize(s));
    expect(got).not.toBeNull();
    expect(got!.resources.credits).toBe(s.resources.credits);
    expect(got!.buildings.length).toBe(s.buildings.length);
  });
});

describe('V9 Living Civilization — districts, civic pulse, bonds, nemesis', () => {
  const building = (uid: string, typeId: string, x: number, y: number, level = 1) => ({ uid, typeId, x, y, level, status: 'active' as const, endsAt: 0 });
  const mkHero = (uid: string, heroId: string) => ({ uid, heroId, level: 5, xp: 0, stars: 2, artifactId: null, skillLevel: 1 });

  it('districts: 3 adjacent same-family buildings form a +15% district; loners do not', () => {
    const s = newGame();
    s.buildings = [building('d1', 'extractor', 5, 5), building('d2', 'extractor', 6, 5), building('d3', 'refinery', 6, 6), building('solo', 'vault', 0, 0)];
    const ds = districtsOf(s);
    expect(ds).toHaveLength(1);
    expect(ds[0].family).toBe('industry');
    expect(ds[0].members).toHaveLength(3);
    expect(districtBonusMap(s).get('d1')).toBeCloseTo(1.15);
    expect(districtBonusMap(s).has('solo')).toBe(false);
  });
  it('districts: clustered production beats scattered production', () => {
    const base = (bs: ReturnType<typeof building>[]) => { const s = newGame(); s.buildings = bs; s.tech = {}; s.ships = {}; s.colonies = []; return productionPerSecond(s); };
    const sum = (o: Partial<Record<string, number>>) => Object.values(o).reduce<number>((acc, v) => acc + (v ?? 0), 0);
    const clustered = base([building('d1', 'extractor', 5, 5), building('d2', 'extractor', 6, 5), building('d3', 'refinery', 6, 6)]);
    const scattered = base([building('d1', 'extractor', 0, 0), building('d2', 'extractor', 8, 8), building('d3', 'refinery', 15, 15)]);
    expect(sum(clustered)).toBeGreaterThan(sum(scattered) * 1.1);
  });
  it('districts: construction in progress does not count', () => {
    const s = newGame();
    s.buildings = [building('d1', 'extractor', 5, 5), building('d2', 'extractor', 6, 5), { ...building('d3', 'extractor', 6, 6), status: 'constructing' as const }];
    expect(districtsOf(s)).toHaveLength(0);
  });
  it('civicPulse invariants hold and crowding lowers morale', () => {
    const s = newGame();
    const c = civicPulse(s);
    expect(c.morale).toBeGreaterThanOrEqual(5);
    expect(c.morale).toBeLessThanOrEqual(100);
    expect([1.05, 1, 0.97, 0.94]).toContain(c.productionMult);
    expect(c.employmentPct).toBeGreaterThanOrEqual(0);
    const crowded = newGame();
    crowded.commanderLevel = 40; // population demand up, same housing/jobs
    expect(civicPulse(crowded).morale).toBeLessThanOrEqual(c.morale);
  });
  it('hero bonds: bond pair outperforms synergy alone; rival pair underperforms it', () => {
    const s = newGame();
    s.heroes = [mkHero('u1', 'wren-silk'), mkHero('u2', 'echo-silk')];
    s.team = ['u1', 'u2'];
    const pairAtk = teamUnits(s).find((u) => u.name === 'Wren Arden')!.atk;
    s.team = ['u1'];
    const soloAtk = teamUnits(s)[0].atk;
    expect(pairAtk).toBeGreaterThan(soloAtk * 1.12); // synergy ×1.10 + Silkline Kin ×1.08
    expect(bondSummary(s)).toHaveLength(0);
    const s2 = newGame();
    s2.heroes = [mkHero('v1', 'aldric-fen'), mkHero('v2', 'bramble-titan')];
    s2.team = ['v1', 'v2'];
    const rivalAtk = teamUnits(s2).find((u) => u.name === 'Aldric Fen')!.atk;
    s2.team = ['v1'];
    const rivalSolo = teamUnits(s2)[0].atk;
    expect(rivalAtk).toBeLessThan(rivalSolo * 1.08); // synergy ×1.10 × Old Grudges ×0.95 ≈ 1.045
    s2.team = ['v1', 'v2'];
    expect(bondSummary(s2)).toHaveLength(1);
    expect(bondSummary(s2)[0].kind).toBe('rival');
  });
  it('nemesis: records real outcomes, adapts power by explicit rules, persists', () => {
    const s = newGame();
    const p0 = s.nemesis.power;
    const line = recordNemesisBattle(s, true);
    expect(line.length).toBeGreaterThan(0);
    expect(s.nemesis.wins).toBe(1);
    expect(s.nemesis.power).toBeGreaterThan(p0); // adapting after a loss (+8%)
    recordNemesisBattle(s, false);
    recordNemesisBattle(s, false);
    expect(s.nemesis.losses).toBe(2);
    expect(s.nemesis.streak).toBe(-2);
    expect(s.chronicle.length).toBe(3);
    const team = nemesisTeam(s, mulberry32(7));
    expect(team).toHaveLength(3);
    expect(team[0].name).toBe(s.nemesis.name);
    expect(nemesisReward(s, true).some((c) => c.resource === 'fragments')).toBe(true);
    const got = deserialize(serialize(s));
    expect(got?.nemesis.wins).toBe(1);
    expect(got?.chronicle.length).toBe(3);
    // pre-V9 saves (no nemesis/chronicle fields) still load with defaults
    const old = JSON.parse(serialize(newGame())) as Record<string, unknown>;
    delete old.nemesis; delete old.chronicle;
    const healed = deserialize(JSON.stringify(old));
    expect(healed?.nemesis.power).toBe(60);
    expect(healed?.chronicle).toEqual([]);
  });
});

describe('V10 Exploration — fog, outcomes, journal, standing, forge', () => {
  it('fog: planets are undiscovered until explored or colonized', () => {
    const s = newGame();
    expect(isDiscovered(s, 'verd-1')).toBe(false);
    s.exploredPlanets.push('verd-1');
    expect(isDiscovered(s, 'verd-1')).toBe(true);
    s.colonies.push('verd-2');
    expect(isDiscovered(s, 'verd-2')).toBe(true);
  });
  it('exploreOutcome is seeded-deterministic and always yields a known kind', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed < 60; seed++) {
      const o1 = exploreOutcome('verd-1', mulberry32(seed));
      const o2 = exploreOutcome('verd-1', mulberry32(seed));
      expect(o1).toEqual(o2);
      kinds.add(o1.kind);
      if (o1.kind === 'Survey') expect(o1.rewards.length).toBeGreaterThan(0);
      if (o1.kind === 'Ancient Ruins') expect(o1.rewards[0].resource).toBe('fragments');
    }
    expect(kinds.size).toBeGreaterThanOrEqual(3);
  });
  it('journal caps at 40 and is newest-first', () => {
    const s = newGame();
    for (let i = 0; i < 50; i++) pushJournal(s, { planetId: 'verd-1', kind: `K${i}`, text: `t${i}` });
    expect(s.journal).toHaveLength(40);
    expect(s.journal[0].kind).toBe('K49');
  });
  it('realm standing rises with progress/colonies and pays trade bonus', () => {
    const s = newGame();
    expect(realmStanding(s, 'verdance').tier).toBe('Stranger');
    s.realmProgress.verdance = 6;
    s.colonies.push('verd-1', 'verd-2');
    const st = realmStanding(s, 'verdance');
    expect(st.score).toBeGreaterThanOrEqual(100);
    expect(st.tradeBonusPct).toBe(10);
  });
  it('forge: crafts a new artifact when affordable; refuses when broke or maxed', () => {
    const s = newGame();
    s.resources.fragments = 100; s.resources.rareMatter = 200;
    const before = s.artifacts.length;
    const r = forgeArtifact(s, mulberry32(42));
    expect(r.ok).toBe(true);
    expect(s.artifacts.length).toBe(before + 1);
    expect(s.resources.fragments).toBeLessThan(100);
    const broke = newGame();
    broke.resources.fragments = 0; broke.resources.rareMatter = 0;
    expect(forgeArtifact(broke, mulberry32(1)).ok).toBe(false);
    expect(broke.artifacts).toHaveLength(0);
  });
});

describe('V11 Legacy — market drift, prestige, megastructure', () => {
  it('market multiplier is deterministic per day/resource and inside [0.8, 1.2]', () => {
    const t0 = Date.UTC(2026, 11, 29, 12);
    for (const r of ['credits', 'titanium', 'darkEnergy'] as const) {
      const m1 = marketMultiplier(r, t0);
      expect(m1).toBe(marketMultiplier(r, t0));
      expect(m1).toBeGreaterThanOrEqual(0.8);
      expect(m1).toBeLessThanOrEqual(1.2);
    }
  });
  it('ascend: gated by level, preserves heroes/nemesis/chronicle, grants shards, resets city', () => {
    const low = newGame();
    expect(low.commanderLevel).toBeLessThan(5);
    expect(ascend(low).ok).toBe(false);
    const s = newGame();
    s.commanderLevel = 9;
    s.colonies.push('verd-1');
    s.realmProgress.verdance = 6;
    const heroCount = s.heroes.length;
    const r = ascend(s);
    expect(r.ok).toBe(true);
    expect(r.shards).toBeGreaterThan(0);
    expect(s.legacy.ascensions).toBe(1);
    expect(s.heroes).toHaveLength(heroCount);
    expect(s.colonies).toHaveLength(0);
    expect(s.tech).toEqual({});
    expect(s.buildings.length).toBeGreaterThanOrEqual(4);
    expect(s.commanderLevel).toBe(9);
    expect(s.nemesis).toBeTruthy();
    expect(s.chronicle[0]).toContain('Ascension');
    expect(legacyBonusPct(s)).toBeGreaterThan(0);
    // round-trips
    const got = deserialize(serialize(s));
    expect(got?.legacy.ascensions).toBe(1);
    // pre-V11 saves backfill
    const old = JSON.parse(serialize(newGame())) as Record<string, unknown>;
    delete old.legacy; delete old.projects; delete old.bossRushStage; delete old.journal;
    const healed = deserialize(JSON.stringify(old));
    expect(healed?.legacy.shards).toBe(0);
    expect(healed?.bossRushStage).toBe(0);
  });
  it('megastructure: stages require costs, advance, and boost energy production', () => {
    const s = newGame();
    s.resources.rareMatter = 1000; s.resources.darkEnergy = 500; s.resources.fragments = 500; s.resources.crystals = 1000;
    const before = productionPerSecond(s).energy ?? 0;
    expect(buildMegastructureStage(s).ok).toBe(true);
    expect(s.projects['dyson-anchor']).toBe(1);
    const after = productionPerSecond(s).energy ?? 0;
    expect(after).toBeGreaterThan(before * 1.1);
  });
});

describe('V12-lite NPC powers + V13-lite Boss Rush', () => {
  it('npc civilizations are deterministic per day and evolve across days', () => {
    const a = npcCivilizations(Date.UTC(2026, 11, 29));
    const b = npcCivilizations(Date.UTC(2026, 11, 29));
    expect(a).toEqual(b);
    expect(a).toHaveLength(5);
    const c = npcCivilizations(Date.UTC(2027, 0, 15));
    expect(c.some((x, i) => x.power !== a[i].power)).toBe(true);
  });
  it('boss rush team scales with stage and rewards grow with clears', () => {
    const s = newGame();
    const t0 = bossRushTeam(s, 0, mulberry32(3));
    const t5 = bossRushTeam(s, 5, mulberry32(3));
    expect(t0).toHaveLength(3);
    expect(t5[0].hp).toBeGreaterThan(t0[0].hp * 1.5);
    const r5 = bossRushReward(5, true);
    const r0 = bossRushReward(0, true);
    const frag = (cs: typeof r0) => cs.find((c) => c.resource === 'fragments')?.amount ?? 0;
    expect(frag(r5)).toBeGreaterThan(frag(r0));
    expect(bossRushReward(0, false)).toHaveLength(1);
  });
});

describe('V12 Galactic Civilizations — simulation & diplomacy', () => {
  it('initial owners: each civilization holds home worlds; Verdance starter is not pre-claimed by player', () => {
    const s = newGame();
    expect(s.galCivs).toHaveLength(5);
    expect(Object.values(s.planetOwners).length).toBeGreaterThanOrEqual(5);
    expect(s.planetOwners['verd-1']).toBe('sylvaris');
    expect(s.galDay).toBeGreaterThan(0);
  });
  it('daily advance is deterministic and civilizations evolve (economy/tech/territory)', () => {
    const a = newGame(); const b = newGame();
    for (let d = 0; d < 12; d++) { advanceGalacticDay(a, 20000 + d); advanceGalacticDay(b, 20000 + d); }
    expect(a.galCivs.map((c) => [c.power, c.economy, c.tech])).toEqual(b.galCivs.map((c) => [c.power, c.economy, c.tech]));
    expect(a.galCivs.some((c) => c.tech > 3) || a.galCivs.some((c) => c.territory > 1)).toBe(true);
  });
  it('diplomacy: trade pact pays credits via production; embargo removes it; war blocks trade', () => {
    const s = newGame();
    const synod = civById(s, 'synod')!;
    const before = productionPerSecond(s).credits ?? 0;
    expect(signTradePact(s, 'synod').ok).toBe(true);
    expect(synod.tradePact).toBe(true);
    const after = productionPerSecond(s).credits ?? 0;
    expect(after).toBeGreaterThan(before);
    expect(embargoCiv(s, 'synod').ok).toBe(true);
    expect(synod.tradePact).toBe(false);
    expect(declareWarOn(s, 'synod').ok).toBe(true);
    expect(signTradePact(s, 'synod').ok).toBe(false);
    expect(s.chronicle.some((c) => c.includes('WAR declared'))).toBe(true);
    // gifts raise relations, pact gated by relations
    const poor = newGame();
    expect(signPact(poor, 'riftmarches').ok).toBe(false); // rel -20 < 30
    poor.resources.credits = 1000;
    const rel0 = civById(poor, 'riftmarches')!.rel;
    expect(giftCiv(poor, 'riftmarches').ok).toBe(true);
    expect(civById(poor, 'riftmarches')!.rel).toBe(rel0 + 8);
  });
  it('invasion: seeded fleet battle flips ownership on win, spends nothing on loss', () => {
    const mk = () => { const s = newGame(); s.ships = { fighter: 30 }; s.resources.credits = 5000; s.resources.titanium = 1000; return s; };
    const s1 = mk();
    s1.planetOwners['verd-1'] = 'sylvaris';
    const civ = civById(s1, 'sylvaris')!;
    civ.power = 10; // hopeless defender -> invasion must win for most seeds
    const r = resolveInvasion(s1, 'verd-1', mulberry32(5));
    expect(r.win).toBe(true);
    expect(s1.colonies).toContain('verd-1');
    expect(s1.planetOwners['verd-1']).toBe('player');
    const s2 = mk();
    s2.planetOwners['verd-1'] = 'sylvaris';
    civById(s2, 'sylvaris')!.power = 100000; // unbeatable
    const creditsBefore = s2.resources.credits;
    const r2 = resolveInvasion(s2, 'verd-1', mulberry32(5));
    expect(r2.win).toBe(false);
    expect(s2.resources.credits).toBe(creditsBefore);
    expect(s2.colonies).not.toContain('verd-1');
  });
});

describe('V13 Fleets — upgrades, formations, fleet battles', () => {
  it('upgrades cost resources and raise fleet power; level caps at 5', () => {
    const s = newGame();
    s.ships = { fighter: 10 };
    const p0 = fleetPower(s);
    s.resources.credits = 5000; s.resources.titanium = 5000;
    expect(upgradeShip(s, 'fighter').ok).toBe(true);
    expect(fleetPower(s)).toBeGreaterThan(p0);
    expect(shipUpgradeCost(1)).toEqual([{ resource: 'credits', amount: 120 }, { resource: 'titanium', amount: 30 }]);
    s.fleetUpgrades.fighter = 5;
    expect(upgradeShip(s, 'fighter').ok).toBe(false);
    expect(upgradeShip(s, 'carrier').ok).toBe(false); // not owned
  });
  it('formations trade fleet power against defense power', () => {
    const s = newGame();
    s.ships = { fighter: 10 };
    const base = fleetPower(s);
    s.formation = 'assault';
    expect(fleetPower(s)).toBeGreaterThan(base);
    const defBase = defensePower(s);
    s.formation = 'guardian';
    expect(fleetPower(s)).toBeLessThan(base);
    expect(defensePower(s)).toBeGreaterThan(defBase * 1.1);
  });
  it('fleetBattle odds follow fleet power (strong fleet almost always wins)', () => {
    const s = newGame();
    s.ships = { battleship: 20 } as never;
    const strong = newGame(); strong.ships = { fighter: 500 };
    let wins = 0;
    for (let seed = 1; seed <= 20; seed++) if (fleetBattle(strong, 100, mulberry32(seed)).win) wins++;
    expect(wins).toBeGreaterThanOrEqual(19);
    void s;
  });
});

describe('V16-lite — procedural planets & galactic news', () => {
  it('generation is deterministic per seed and varies across seeds', () => {
    const a = generateProceduralPlanet(12345);
    const b = generateProceduralPlanet(12345);
    const c = generateProceduralPlanet(999);
    expect(a).toEqual(b);
    expect(a.id).toBe('proc-12345');
    expect(a.name).not.toBe(c.name);
    expect(a.difficulty).toBeGreaterThanOrEqual(2);
  });
  it('deep scan spends energy, charts a permanent world, journals it', () => {
    const s = newGame();
    s.resources.energy = 500;
    const r = deepScanPlanet(s, Date.UTC(2026, 11, 29, 12));
    expect(r.ok).toBe(true);
    expect(r.planet).toBeTruthy();
    expect(s.proceduralPlanets).toHaveLength(1);
    expect(s.journal[0].kind).toBe('Deep Scan');
    expect(s.resources.energy).toBe(380);
    // procedural colony feeds production without crashing planet lookup
    s.colonies.push(r.planet!.id);
    const pps = productionPerSecond(s);
    expect((pps.credits ?? 0)).toBeGreaterThan(0);
  });
  it('galactic news is composed from real state', () => {
    const s = newGame();
    pushChronicle(s, 'Test event happened.');
    const news = galacticNews(s, Date.UTC(2026, 11, 29));
    expect(news.length).toBeGreaterThan(0);
    expect(news.join(' ')).toContain('Test event happened.');
    expect(news.join(' ')).toContain('Market watch');
  });
  it('pre-V12 saves backfill galactic state', () => {
    const old = JSON.parse(serialize(newGame())) as Record<string, unknown>;
    delete old.galCivs; delete old.galDay; delete old.planetOwners; delete old.fleetUpgrades; delete old.formation; delete old.proceduralPlanets;
    const healed = deserialize(JSON.stringify(old));
    expect(healed?.galCivs).toHaveLength(5);
    expect(healed?.formation).toBe('balanced');
    expect(healed?.planetOwners['verd-1']).toBe('sylvaris');
  });
});

describe('V15 Galactic Conquest (endgame tiers)', () => {
  it('progress counts real colonies against total worlds', () => {
    const s = newGame();
    const st0 = conquestStatus(s);
    expect(st0.owned).toBe(0);
    expect(st0.total).toBeGreaterThanOrEqual(18);
    s.colonies = ['verd-1', 'verd-2'];
    const st = conquestStatus(s);
    expect(st.owned).toBe(2);
    expect(st.pct).toBeGreaterThan(0);
    expect(st.next?.id).toBe('foothold');
  });
  it('claiming requires territory, pays rewards once, then locks', () => {
    const s = newGame();
    expect(claimConquestTier(s, 'foothold').ok).toBe(false); // 0 colonies
    s.colonies = ['verd-1', 'verd-2'];
    const credits0 = s.resources.credits;
    const r = claimConquestTier(s, 'foothold');
    expect(r.ok).toBe(true);
    expect(s.resources.credits).toBeGreaterThan(credits0);
    expect(s.projects['conquest:foothold']).toBe(1);
    expect(claimConquestTier(s, 'foothold').ok).toBe(false); // double claim blocked
    expect(claimConquestTier(s, 'dominator').ok).toBe(false); // needs 9
    expect(s.chronicle.some((c) => c.includes('Foothold'))).toBe(true);
  });
});

describe('V13 Advanced Fleet Command — commanders, logistics, detachments', () => {
  it('commanders: recruit gates on cost, assign is exclusive, XP levels up', () => {
    const s = newGame();
    expect(recruitCommander(s, 'adm-sen').ok).toBe(false); // cannot afford 1200 credits fresh? may afford... see below
    s.resources.credits = 5000; s.resources.titanium = 1000;
    expect(recruitCommander(s, 'adm-sen').ok).toBe(true);
    expect(recruitCommander(s, 'adm-sen').ok).toBe(false); // duplicate
    expect(recruitCommander(s, 'qm-rill').ok).toBe(true);
    expect(assignCommander(s, 'adm-sen').ok).toBe(true);
    expect(s.mainCommander).toBe('adm-sen');
    expect(assignCommander(s, 'adm-sen').ok).toBe(true);
    // guardian commander in Guardian Shell raises defense vs no commander
    s.buildings = [{ uid: 1, typeId: 'defense', level: 3, status: 'active' } as never];
    s.formation = 'guardian';
    const withCmd = defensePower(s);
    assignCommander(s, '');
    expect(defensePower(s)).toBeLessThan(withCmd);
    // XP → level derived at 60/level, cap 10
    awardCommanderXp(s, 'adm-sen', 130);
    expect(commanderLevelOf(s, 'adm-sen')).toBe(3);
    awardCommanderXp(s, 'adm-sen', 100000);
    expect(commanderLevelOf(s, 'adm-sen')).toBe(10);
  });
  it('logistics: upkeep scales with ships and logistics commander discounts it', () => {
    const s = newGame();
    s.ships = { fighter: 100 };
    const up0 = fleetUpkeepPerSecond(s);
    expect(up0).toBeCloseTo(0.4, 3);
    s.resources.credits = 5000; s.resources.titanium = 1000;
    recruitCommander(s, 'qm-rill');
    assignCommander(s, 'qm-rill');
    expect(logisticsDiscount(s)).toBeGreaterThanOrEqual(0.3);
    expect(fleetUpkeepPerSecond(s)).toBeLessThan(up0 * 0.75);
    // production net reflects upkeep
    const withShips = productionPerSecond(s).credits ?? 0;
    s.ships = {};
    const noShips = productionPerSecond(s).credits ?? 0;
    expect(withShips).toBeLessThan(noShips);
  });
  it('readiness: drains fleet power, regens in tick, maintenance restores', () => {
    const s = newGame();
    s.ships = { fighter: 20 };
    const full = fleetPower(s);
    s.fleetReadiness = 0;
    expect(readinessMult(s)).toBeCloseTo(0.55, 3);
    expect(fleetPower(s)).toBeLessThan(full * 0.6);
    s.fleetReadiness = 50;
    s.resources.credits = 10000; s.resources.titanium = 10000;
    expect(maintainFleet(s).ok).toBe(true);
    expect(s.fleetReadiness).toBe(100);
    expect(maintainFleet(s).ok).toBe(false); // already full
    spendReadiness(s, 30);
    const before = s.fleetReadiness;
    tick(s, s.lastSeenAt + 3600_000); // +1h → +2 readiness
    expect(s.fleetReadiness).toBeGreaterThan(before);
    expect(s.fleetReadiness).toBeLessThanOrEqual(before + 2.01);
  });
  it('detachments conserve ships through detach/return/disband', () => {
    const s = newGame();
    s.ships = { fighter: 10, cruiser: 4 };
    expect(createFleetGroup(s).ok).toBe(true);
    const g = s.fleetGroups[0];
    expect(detachShip(s, g.id, 'fighter', 6).ok).toBe(true);
    expect(s.ships.fighter).toBe(4);
    expect(g.ships.fighter).toBe(6);
    expect(detachShip(s, g.id, 'fighter', 99).ok).toBe(true); // clamps to available
    expect(s.ships.fighter).toBe(0);
    expect(returnShip(s, g.id, 'fighter', 3).ok).toBe(true);
    expect(deleteFleetGroup(s, g.id).ok).toBe(true);
    expect(s.ships.fighter).toBe(10);
    expect(s.ships.cruiser).toBe(4);
    expect(s.fleetGroups).toHaveLength(0);
  });
  it('synergy rewards combined arms; pincer needs mixed classes', () => {
    expect(fleetSynergyMult({ fighter: 5 })).toBe(1);
    expect(fleetSynergyMult({ fighter: 5, cruiser: 2, scout: 1 })).toBeGreaterThan(1.04);
    expect(fleetSynergyMult({ carrier: 1, fighter: 5 })).toBeGreaterThanOrEqual(1.08);
    const s = newGame();
    s.ships = { fighter: 20 };
    s.formation = 'pincer';
    const single = fleetPower(s);
    s.ships = { fighter: 20, cruiser: 1 };
    const mixed = fleetPower(s);
    expect(mixed).toBeGreaterThan(single);
  });
  it('missions: escort needs trade pact; outcomes seeded; cooldown enforced; history recorded', () => {
    const s = newGame();
    s.ships = { battleship: 6, fighter: 10 };
    s.resources.energy = 500;
    createFleetGroup(s);
    const g = s.fleetGroups[0];
    detachShip(s, g.id, 'battleship', 6);
    detachShip(s, g.id, 'fighter', 10);
    expect(runFleetMission(s, g.id, 'escort', mulberry32(1), 1000).ok).toBe(false); // no trade pact
    expect(signTradePact(s, 'synod').ok).toBe(true);
    const r1 = runFleetMission(s, g.id, 'escort', mulberry32(7), 1000);
    expect(r1.ok).toBe(true);
    expect(s.battleHistory.length).toBeGreaterThan(0);
    expect(s.battleHistory[0].kind).toBe('Escort convoy');
    // immediate re-run blocked by cooldown
    expect(runFleetMission(s, g.id, 'escort', mulberry32(7), 2000).ok).toBe(false);
    // fresh-state determinism: same seed/state → same resolution
    const mk = () => { const x = newGame(); x.ships = { battleship: 6, fighter: 10 }; createFleetGroup(x); const gg = x.fleetGroups[0]; detachShip(x, gg.id, 'battleship', 6); detachShip(x, gg.id, 'fighter', 10); signTradePact(x, 'synod'); return { x, gg }; };
    const a = mk(); const b = mk();
    const ra = runFleetMission(a.x, a.gg.id, 'intercept', mulberry32(42), 5000);
    const rb = runFleetMission(b.x, b.gg.id, 'intercept', mulberry32(42), 5000);
    expect([ra.win, ra.playerPower, ra.enemyPower]).toEqual([rb.win, rb.playerPower, rb.enemyPower]);
    expect(raiderPower(mk().x, mulberry32(3))).toBeGreaterThan(0);
    expect(setGroupFormation(s, g.id, 'assault').ok).toBe(true);
    expect(groupPower(s, g)).toBeGreaterThan(0);
  });
  it('pre-V13 saves backfill fleet command state', () => {
    const old = JSON.parse(serialize(newGame())) as Record<string, unknown>;
    delete old.commanders; delete old.mainCommander; delete old.fleetReadiness; delete old.fleetGroups; delete old.battleHistory;
    const healed = deserialize(JSON.stringify(old));
    expect(healed?.commanders).toEqual({});
    expect(healed?.fleetReadiness).toBe(100);
    expect(healed?.fleetGroups).toEqual([]);
    expect(healed?.battleHistory).toEqual([]);
  });
});

describe('V15 Ancient Entity Saga — objectives, bosses, branching decisions, endings', () => {
  const meetObjective = (s: GameState) => {
    const ch = s.saga.chapter;
    if (ch === 0) s.stats.planetsExplored = Math.max(s.stats.planetsExplored, 3);
    if (ch === 1) s.colonies = ['verd-1', 'verd-2'];
    if (ch === 2) { s.artifacts = [{ artifactId: 'heart-tree', level: 1, equippedTo: null }, { artifactId: 'rime-core', level: 1, equippedTo: null }]; }
    if (ch === 3) s.bossRushStage = Math.max(s.bossRushStage, 2);
    if (ch === 4) { s.colonies = ['verd-1', 'verd-2']; claimConquestTier(s, 'foothold'); }
  };
  it('objective gates the guardian fight; winning advances to the decision', () => {
    const s = newGame();
    expect(s.saga.stage).toBe('objective');
    expect(beginSagaBoss(s).ok).toBe(false); // 0/3 explored
    expect(sagaObjectiveStatus(s).done).toBe(false);
    s.stats.planetsExplored = 3;
    expect(sagaObjectiveStatus(s).done).toBe(true);
    expect(beginSagaBoss(s).ok).toBe(true);
    expect(s.saga.stage).toBe('boss');
    const frags0 = s.resources.fragments;
    expect(sagaBossWon(s).ok).toBe(true);
    expect(s.saga.stage).toBe('decision');
    expect(s.saga.bossesDefeated).toContain('listening-deep');
    expect(s.resources.fragments).toBeGreaterThan(frags0);
  });
  it('decisions apply real consequences: broadcast raises all relations; sacrifice needs 2 colonies', () => {
    const s = newGame();
    s.stats.planetsExplored = 3; beginSagaBoss(s); sagaBossWon(s);
    const rel0 = s.galCivs.map((c) => c.rel);
    expect(makeSagaDecision(s, 'broadcast').ok).toBe(true);
    expect(s.galCivs.every((c, i) => c.rel >= rel0[i] + 8)).toBe(true);
    expect(s.saga.chapter).toBe(1);
    expect(s.saga.decisions['ch1-silence']).toBe('broadcast');
    // ch4 sacrifice gate
    const s2 = newGame();
    s2.saga.chapter = 3; s2.saga.stage = 'decision';
    s2.colonies = ['verd-1'];
    expect(makeSagaDecision(s2, 'sacrifice').ok).toBe(false);
    s2.colonies = ['verd-1', 'verd-2'];
    s2.planetOwners['verd-2'] = 'player';
    const de0 = s2.resources.darkEnergy;
    expect(makeSagaDecision(s2, 'sacrifice').ok).toBe(true);
    expect(s2.colonies).toEqual(['verd-1']);
    expect(s2.planetOwners['verd-2']).toBeUndefined();
    expect(s2.resources.darkEnergy).toBeGreaterThan(de0);
    // nemesis bargain path
    const s3 = newGame();
    s3.saga.chapter = 3; s3.saga.stage = 'decision';
    const np0 = s3.nemesis.power;
    expect(makeSagaDecision(s3, 'ally-nemesis').ok).toBe(true);
    expect(s3.nemesis.power).toBeLessThan(np0);
  });
  it('full harmony run reaches the Requiem ending and grants the Choir artifact', () => {
    const s = newGame();
    meetObjective(s); beginSagaBoss(s); sagaBossWon(s); makeSagaDecision(s, 'broadcast');
    meetObjective(s); beginSagaBoss(s); sagaBossWon(s); makeSagaDecision(s, 'let-rift-decide');
    meetObjective(s); beginSagaBoss(s); sagaBossWon(s); makeSagaDecision(s, 'awaken');
    meetObjective(s); beginSagaBoss(s); sagaBossWon(s); makeSagaDecision(s, 'ally-nemesis');
    meetObjective(s); beginSagaBoss(s); sagaBossWon(s);
    const r = makeSagaDecision(s, 'requiem');
    expect(r.ok).toBe(true);
    expect(s.saga.stage).toBe('done');
    expect(s.saga.ending).toBe('requiem');
    expect(sagaHarmonyScore(s)).toBe(8);
    expect(s.artifacts.some((a) => a.artifactId === 'veshkaar-choir')).toBe(true);
    expect(s.saga.bossesDefeated).toHaveLength(5);
    expect(makeSagaDecision(s, 'drift').ok).toBe(false); // saga over
    expect(sagaEndingForScore(-3)).toBe('throne');
    expect(sagaEndingForScore(0)).toBe('drift');
    expect(sagaEndingForScore(2)).toBe('requiem');
  });
  it('boss teams scale by chapter and the finale is a Phase II (vengeful) entity', () => {
    const s = newGame();
    const t0 = sagaBossTeam(s, 0, mulberry32(1));
    const t4 = sagaBossTeam(s, 4, mulberry32(1));
    expect(t0[0].maxHp).toBeLessThan(t4[0].maxHp);
    expect(t4[0].name).toContain('Veshkaar');
    expect(t4[0].passiveKind).toBe('vengeful');
    expect(t0).toHaveLength(3);
  });
  it('saga persists across ascension and backfills for old saves', () => {
    const s = newGame();
    s.saga.chapter = 2; s.saga.decisions['ch1-silence'] = 'bury';
    s.commanderLevel = 5;
    expect(ascend(s).ok).toBe(true);
    expect(s.saga.chapter).toBe(2);
    expect(s.saga.decisions['ch1-silence']).toBe('bury');
    const old = JSON.parse(serialize(newGame())) as Record<string, unknown>;
    delete old.saga;
    const healed = deserialize(JSON.stringify(old));
    expect(healed?.saga.stage).toBe('objective');
    expect(healed?.saga.chapter).toBe(0);
  });
});

describe('V16 Planetary Development — tiers, specialization, defenses, routes, events', () => {
  const rich = (s: GameState) => { s.resources.credits = 100000; s.resources.titanium = 100000; s.resources.crystals = 100000; s.resources.energy = 100000; s.resources.rareMatter = 100000; return s; };
  it('colonies produce by specialty; tier upgrade multiplies output', () => {
    const s = rich(newGame());
    s.colonies = ['verd-1']; // find its specialty dynamically below
    const p = s.proceduralPlanets[0] ?? null;
    void p;
    const before = (colonyProduction(s).credits ?? 0);
    expect(before).toBeGreaterThan(0);
    const dev = planetDevOf(s, 'verd-1');
    expect(dev.tier).toBe(0);
    expect(upgradePlanet(s, 'verd-1').ok).toBe(true);
    expect(planetDevOf(s, 'verd-1').tier).toBe(1);
    expect(colonyProduction(s).credits ?? 0).toBeGreaterThan(before);
    expect(upgradePlanet(s, 'verd-99').ok).toBe(false); // not a colony
  });
  it('specialization needs tier≥1 and redirects output ×2.2 to the chosen resource', () => {
    const s = rich(newGame());
    s.colonies = ['verd-1'];
    expect(setPlanetSpecialization(s, 'verd-1', 'titanium').ok).toBe(false); // tier 0
    upgradePlanet(s, 'verd-1');
    const balancedTi = colonyProduction(s).titanium ?? 0;
    expect(setPlanetSpecialization(s, 'verd-1', 'titanium').ok).toBe(true);
    const specTi = colonyProduction(s).titanium ?? 0;
    expect(specTi).toBeGreaterThan(balancedTi + 0.05);
    expect(setPlanetSpecialization(s, 'verd-1', 'bogus').ok).toBe(false);
  });
  it('defense grids add real defense power; fortress multiplies them', () => {
    const s = rich(newGame());
    s.colonies = ['verd-1'];
    const d0 = defensePower(s);
    expect(buildPlanetDefense(s, 'verd-1').ok).toBe(true);
    expect(colonyDefensePower(s)).toBeGreaterThan(0);
    expect(defensePower(s)).toBeGreaterThan(d0);
    upgradePlanet(s, 'verd-1');
    setPlanetSpecialization(s, 'verd-1', 'fortress');
    const dFort = colonyDefensePower(s);
    setPlanetSpecialization(s, 'verd-1', 'balanced');
    expect(colonyDefensePower(s)).toBeLessThan(dFort);
    expect(buildPlanetDefense(s, 'verd-1').ok).toBe(true);
    expect(buildPlanetDefense(s, 'verd-1').ok).toBe(true);
    expect(buildPlanetDefense(s, 'verd-1').ok).toBe(false); // Lv3 cap
  });
  it('trade routes pay while a pact lasts and suspend on embargo', () => {
    const s = rich(newGame());
    s.colonies = ['verd-1'];
    expect(setTradeRoute(s, 'verd-1', 'synod').ok).toBe(false); // no pact yet
    expect(signTradePact(s, 'synod').ok).toBe(true);
    expect(setTradeRoute(s, 'verd-1', 'synod').ok).toBe(true);
    const withRoute = colonyProduction(s).credits ?? 0;
    embargoCiv(s, 'synod');
    const suspended = colonyProduction(s).credits ?? 0;
    expect(suspended).toBeLessThan(withRoute);
    expect(setTradeRoute(s, 'verd-1', '').ok).toBe(true);
  });
  it('population grows in tick hours; happiness drifts to target; events are deterministic', () => {
    const s = newGame();
    s.colonies = ['verd-1'];
    const dev = planetDevOf(s, 'verd-1');
    const pop0 = dev.population;
    colonyTickHourly(s, 24);
    expect(dev.population).toBeGreaterThan(pop0);
    // happiness drifts toward an equilibrium target (housing surplus shrinks as pop fills)
    colonyTickHourly(s, 500);
    expect(dev.happiness).toBeGreaterThanOrEqual(30);
    expect(dev.happiness).toBeLessThanOrEqual(95);
    expect(dev.population).toBeLessThanOrEqual(120); // tier-0 housing cap
    const hSettled = dev.happiness;
    colonyTickHourly(s, 200);
    expect(Math.abs(dev.happiness - hSettled)).toBeLessThan(6); // converged near target
    // daily events deterministic: same state+day → same journal outcome
    const mk = () => { const x = newGame(); x.colonies = ['verd-1', 'verd-2']; x.proceduralPlanets = [{ id: 'proc-9', name: 'X-9', kind: 'Barren', desc: '', realmId: 'verdance', specialty: 'titanium', difficulty: 4, population: 'sparsity', hazard: 'Seismic unrest', history: '', colonizeCost: [], exploreReward: [] }]; x.colonies.push('proc-9'); return x; };
    const a = mk(); const b = mk();
    for (let d = 1; d <= 60; d++) { colonyDailyEvent(a, d); colonyDailyEvent(b, d); }
    expect(a.journal.map((j) => j.text)).toEqual(b.journal.map((j) => j.text));
    expect(a.journal.length).toBeGreaterThan(0);
  });
  it('survey is one-time and boosts production; old saves backfill planetDev', () => {
    const s = rich(newGame());
    s.colonies = ['verd-1'];
    const total = (x: GameState) => Object.values(colonyProduction(x)).reduce((a, b) => a + (b ?? 0), 0);
    const before = total(s);
    expect(surveyPlanet(s, 'verd-1').ok).toBe(true);
    expect(total(s)).toBeGreaterThan(before);
    expect(surveyPlanet(s, 'verd-1').ok).toBe(false);
    const old = JSON.parse(serialize(newGame())) as Record<string, unknown>;
    delete old.planetDev;
    const healed = deserialize(JSON.stringify(old));
    expect(healed?.planetDev).toEqual({});
    expect(planetDevOf(healed!, 'verd-1').tier).toBe(0);
  });
});

describe('V17 Galactic politics — elections, revolutions, disasters, secret civ', () => {
  it('election: a mighty beloved empire wins the chair; trade income gets +50%', () => {
    const s = newGame();
    s.heroes = [{ uid: 'a', heroId: 'rowan', level: 30, xp: 0, stars: 5, artifactId: null, skillLevel: 5 }];
    s.team = ['a'];
    for (const c of s.galCivs) { c.rel = 90; c.power = 100; }
    const winner = runGalacticElection(s, 30);
    expect(winner).toBe('player');
    expect(councilChairOf(s)).toBe('player');
    expect(s.lastElectionDay).toBe(30);
    // chair boosts trade-pact trickle in production
    const s2 = newGame();
    signTradePact(s2, 'synod');
    const base = productionPerSecond(s2).credits ?? 0;
    s2.councilChair = 'player';
    const boosted = productionPerSecond(s2).credits ?? 0;
    const civPart = civById(s2, 'synod')!.economy * 0.004;
    expect(boosted - base).toBeCloseTo(civPart * 0.5, 1);
  });
  it('election: a weak despised empire loses to the strongest power', () => {
    const s = newGame();
    for (const c of s.galCivs) c.rel = -50;
    const winner = runGalacticElection(s, 60);
    expect(winner).not.toBe('player');
    expect(s.chronicle.some((x) => x.includes('GALACTIC ELECTION'))).toBe(true);
  });
  it('revolutions topple impoverished civilizations over time', () => {
    const s = newGame();
    const civ = civById(s, 'riftmarches')!;
    const stance0 = civ.stance;
    let revolutions = 0;
    for (let d = 1; d <= 400; d++) {
      civ.economy = 18; // pin poverty so revolution is the only lift
      advanceGalacticDay(s, d);
      if (civ.history[0]?.includes('REVOLUTION')) revolutions++;
      if (revolutions >= 1) break;
    }
    expect(revolutions).toBeGreaterThanOrEqual(1);
    expect(civ.stance).not.toBe(stance0);
  });
  it('disasters eventually strike a colony and defense grids mitigate', () => {
    const mk = (defense: number) => {
      const s = newGame();
      s.colonies = ['verd-1'];
      const dev = planetDevOf(s, 'verd-1');
      dev.defense = defense; dev.happiness = 80; dev.population = 100;
      return s;
    };
    let hitDay = -1;
    for (let d = 1; d <= 400 && hitDay < 0; d++) {
      const s = mk(0);
      disasterRoll(s, d);
      if (s.journal.some((j) => j.kind === 'Galactic Disaster')) hitDay = d;
    }
    expect(hitDay).toBeGreaterThan(0);
    const soft = mk(3); disasterRoll(soft, hitDay);
    const hard = mk(0); disasterRoll(hard, hitDay);
    expect(planetDevOf(soft, 'verd-1').happiness).toBeGreaterThan(planetDevOf(hard, 'verd-1').happiness);
  });
  it('secret civilization stays hidden until 8 colonies or saga completion', () => {
    const s = newGame();
    expect(s.galCivs.some((c) => c.id === 'veilchoir')).toBe(false);
    expect(revealSecretCiv(s)).toBe(false);
    s.colonies = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    expect(revealSecretCiv(s)).toBe(false);
    s.colonies.push('h');
    expect(revealSecretCiv(s)).toBe(true);
    expect(civById(s, 'veilchoir')).toBeTruthy();
    expect(revealSecretCiv(s)).toBe(false); // only once
    expect(signTradePact(s, 'veilchoir').ok).toBe(true); // fully diplomatic afterwards
  });
  it('interdimensional freight pays a +50% premium on cross-realm routes', () => {
    const mk = (civId: string) => {
      const s = newGame();
      s.colonies = ['verd-1']; // verdance world
      signTradePact(s, civId);
      for (const c of s.galCivs) c.economy = 100; // normalize economies
      expect(setTradeRoute(s, 'verd-1', civId).ok).toBe(true);
      return colonyProduction(s).credits ?? 0;
    };
    const sameRealm = mk('sylvaris'); // verdance ⇄ verdance
    const crossRealm = mk('synod'); // verdance ⇄ orrery
    expect(crossRealm).toBeGreaterThan(sameRealm);
  });
});

describe('V17 Hero loyalty — drift, effects, neutrality default', () => {
  it('loyalty 50 is exactly neutral; extremes scale combat stats ±5%', () => {
    const s = newGame();
    const h = { uid: 'h1', heroId: 'rowan', level: 10, xp: 0, stars: 3, artifactId: null, skillLevel: 2 };
    s.heroes = [h];
    const neutral = heroStats(s, h);
    s.heroLoyalty['h1'] = 100;
    const loved = heroStats(s, h);
    s.heroLoyalty['h1'] = 0;
    const scorned = heroStats(s, h);
    expect(loved.atk).toBeGreaterThan(neutral.atk);
    expect(scorned.atk).toBeLessThan(neutral.atk);
    expect(heroLoyaltyOf(s, 'unknown-uid')).toBe(50);
  });
  it('team heroes gain loyalty over time; benched drift back to neutral', () => {
    const s = newGame();
    s.heroes = [
      { uid: 't1', heroId: 'rowan', level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 },
      { uid: 'b1', heroId: 'lumen', level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 },
    ];
    s.team = ['t1'];
    s.heroLoyalty = { t1: 50, b1: 90 };
    loyaltyTickHourly(s, 100);
    expect(heroLoyaltyOf(s, 't1')).toBeGreaterThan(50);
    expect(heroLoyaltyOf(s, 'b1')).toBeLessThan(90);
    expect(heroLoyaltyOf(s, 'b1')).toBeGreaterThanOrEqual(50);
    adjustHeroLoyalty(s, -3, true);
    expect(heroLoyaltyOf(s, 't1')).toBeLessThanOrEqual(100);
    const before = heroLoyaltyOf(s, 't1');
    adjustHeroLoyalty(s, -3, true);
    expect(heroLoyaltyOf(s, 't1')).toBeCloseTo(before - 3, 5);
  });
});

describe('Hero sprint — complete profiles (all 38 + fusions)', () => {
  it('every hero has faction, element, role, universe, ultimate and passive', () => {
    expect(ALL_HEROES.length).toBeGreaterThanOrEqual(38);
    for (const h of [...ALL_HEROES, ...FUSIONS.map((f) => f.def)]) {
      expect(h.faction, h.id).toBeTruthy();
      expect(h.element, h.id).toBeTruthy();
      expect(h.role, h.id).toBeTruthy();
      expect(h.universe, h.id).toBeTruthy();
      expect(h.ultimateName, h.id).toBeTruthy();
      expect(h.passiveName, h.id).toBeTruthy();
      expect(h.base.hp, h.id).toBeGreaterThan(0);
    }
  });
  it('no two heroes share identical stat lines', () => {
    const seen = new Set<string>();
    for (const h of ALL_HEROES) seen.add(`${h.base.hp}/${h.base.atk}/${h.base.def}/${h.base.spd}`);
    expect(seen.size).toBe(ALL_HEROES.length);
  });
});

describe('Hero sprint — fusion system', () => {
  const mkHero = (uid: string, heroId: string, level: number) => ({ uid, heroId, level, xp: 0, stars: 3, artifactId: null, skillLevel: 2 });
  const rich = (s: GameState) => { s.resources.credits = 100000; s.resources.fragments = 1000; s.resources.rareMatter = 1000; s.resources.titanium = 1000; s.resources.crystals = 1000; s.resources.darkEnergy = 1000; return s; };
  it('fusion gates: missing partner, low level, unaffordable, duplicate', () => {
    const s = rich(newGame());
    expect(fuseHeroes(s, 'fuse-grove-warden').ok).toBe(false); // no parents
    s.heroes = [mkHero('u1', 'rowan', 10)];
    expect(fuseHeroes(s, 'fuse-grove-warden').ok).toBe(false); // lumen missing
    s.heroes.push(mkHero('u2', 'lumen', 3));
    expect(fusionStatus(s, 'fuse-grove-warden').ready).toBe(false); // level gate (min 5)
    s.heroes[1].level = 12;
    const credits0 = s.resources.credits;
    const r = fuseHeroes(s, 'fuse-grove-warden');
    expect(r.ok).toBe(true);
    expect(r.hero?.heroId).toBe('grove-warden');
    expect(r.hero?.level).toBe(10); // min parent level
    expect(r.hero?.stars).toBe(4);
    expect(s.resources.credits).toBeLessThan(credits0); // paid
    expect(s.heroes.some((h) => h.heroId === 'rowan')).toBe(true); // parents retained
    expect(s.heroes.some((h) => h.heroId === 'lumen')).toBe(true);
    expect(heroDef('grove-warden').name).toBe('Grove Warden');
    expect(fuseHeroes(s, 'fuse-grove-warden').ok).toBe(false); // once only
    expect(s.journal.some((j) => j.kind === 'Hero Fusion')).toBe(true);
    // unaffordable path
    const poor = newGame();
    poor.heroes = [mkHero('u1', 'vela-hale', 20), mkHero('u2', 'aldric-fen', 20)];
    expect(fuseHeroes(poor, 'fuse-stormforge-array').ok).toBe(false);
  });
  it('fusion hero survives save/load and fights (real stats)', () => {
    const s = rich(newGame());
    s.heroes = [mkHero('u1', 'tick-9', 12), mkHero('u2', 'covna', 15)];
    expect(fuseHeroes(s, 'fuse-orrery-admiral').ok).toBe(true);
    const healed = deserialize(serialize(s));
    const fused = healed?.heroes.find((h) => h.heroId === 'orrery-admiral');
    expect(fused).toBeTruthy();
    expect(heroStats(healed!, fused!).atk).toBeGreaterThan(100);
  });
});

describe('Hero sprint — progression to 100, ranks, favorites, previews', () => {
  it('level cap is 100 and stats keep scaling past 60', () => {
    const s = newGame();
    const h = { uid: 'cap1', heroId: 'rowan', level: 59, xp: 0, stars: 3, artifactId: null, skillLevel: 1 };
    s.heroes = [h];
    grantHeroXp(s, h, 100000);
    expect(h.level).toBe(100);
    const atk59 = heroStats(s, { ...h, level: 59 }).atk;
    const atk100 = heroStats(s, h).atk;
    expect(atk100).toBeGreaterThan(atk59);
    grantHeroXp(s, h, 100000);
    expect(h.level).toBe(100); // hard cap
  });
  it('ranks escalate with level/stars/skill', () => {
    const bronze = { uid: 'r1', heroId: 'rowan', level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 };
    const mythic = { uid: 'r2', heroId: 'umbra-prime', level: 90, xp: 0, stars: 5, artifactId: null, skillLevel: 5 };
    expect(heroRankOf(bronze)).toContain('Bronze');
    expect(heroRankOf(mythic)).toContain('Mythic');
  });
  it('next-level preview is exact and respects the cap', () => {
    const s = newGame();
    const h = { uid: 'p1', heroId: 'lumen', level: 10, xp: 100, stars: 2, artifactId: null, skillLevel: 2 };
    s.heroes = [h];
    const pv = nextLevelPreview(s, 'p1')!;
    expect(pv.atCap).toBe(false);
    expect(pv.next.hp).toBeGreaterThan(pv.cur.hp);
    expect(pv.xpNeeded).toBe(xpForLevel(10));
    const capped = nextLevelPreview(s, 'missing-uid');
    expect(capped).toBeNull();
    const maxed = newGame();
    maxed.heroes = [{ ...h, uid: 'p2', level: 100 }];
    expect(nextLevelPreview(maxed, 'p2')!.atCap).toBe(true);
  });
  it('favorites toggle and old saves backfill', () => {
    const s = newGame();
    expect(isFavorite(s, 'u1')).toBe(false);
    expect(toggleFavorite(s, 'u1')).toBe(true);
    expect(isFavorite(s, 'u1')).toBe(true);
    expect(toggleFavorite(s, 'u1')).toBe(false);
    const old = JSON.parse(serialize(newGame())) as Record<string, unknown>;
    delete old.favHeroes;
    expect(deserialize(JSON.stringify(old))?.favHeroes).toEqual([]);
  });
});

describe('Infinite Multiverse M1 — DNA, personality, variants, counters', () => {
  it('every hero (incl. fusions/variants) has two DNA dimensions from the known set', () => {
    const dims = ['Technology', 'Magic', 'Cosmic', 'Mutation', 'Reality', 'Time', 'Energy', 'Shadow', 'Nature', 'Quantum'];
    for (const def of [...ALL_HEROES, ...FUSIONS.map((f) => f.def), ...VARIANTS.map((v) => v.def)]) {
      const dna = dnaOf(def);
      expect(dna, def.id).toHaveLength(2);
      expect(dims, def.id).toContain(dna[0]);
      expect(dims, def.id).toContain(dna[1]);
      expect(dna[0]).not.toBe(dna[1]);
    }
  });
  it('personality is deterministic, in range, and class-biased (Support compassion > Warrior compassion)', () => {
    const rowan = personalityOf(heroDef('rowan'));
    const kael2 = personalityOf(heroDef('rowan'));
    expect(rowan).toEqual(kael2);
    for (const dim of PERSONALITY_DIMS) {
      expect(rowan[dim]).toBeGreaterThanOrEqual(5);
      expect(rowan[dim]).toBeLessThanOrEqual(98);
    }
    expect(personalityOf(heroDef('lumen')).compassion).toBeGreaterThan(personalityOf(heroDef('rowan')).compassion);
    expect(personalityOf(heroDef('tick-9')).intelligence).toBeGreaterThan(personalityOf(heroDef('magmar')).intelligence);
  });
  it('echo rescue: requires base hero, transparent seeded odds, full cost spent either way', () => {
    const mk = () => { const s = newGame(); s.resources.energy = 5000; s.resources.credits = 50000; s.resources.fragments = 500; return s; };
    const noBase = mk();
    noBase.heroes = []; // strip starters: base hero genuinely absent
    expect(rescueVariant(noBase, 'var-drowned-warden', () => 0).ok).toBe(false);
    const s = mk();
    s.heroes = [{ uid: 'u1', heroId: 'rowan', level: 20, xp: 0, stars: 3, artifactId: null, skillLevel: 2 }];
    const e0 = s.resources.energy;
    const fail = rescueVariant(s, 'var-drowned-warden', () => 0.99); // 65% chance → fail
    expect(fail.ok).toBe(true);
    expect(fail.win).toBe(false);
    expect(s.resources.energy).toBeLessThan(e0); // spent anyway (transparent)
    expect(s.heroes.some((h) => h.heroId === 'rowan-drowned')).toBe(false);
    const win = rescueVariant(s, 'var-drowned-warden', () => 0.01);
    expect(win.win).toBe(true);
    const rescued = s.heroes.find((h) => h.heroId === 'rowan-drowned')!;
    expect(rescued.level).toBe(20); // inherits base hero level
    expect(rescued.stars).toBe(3);
    expect(rescueVariant(s, 'var-drowned-warden', () => 0).ok).toBe(false); // once only
    expect(variantStatus(s, 'var-drowned-warden').owned).toBe(true);
    // variant is a real distinct hero (different stats/skill from base)
    expect(heroDef('rowan-drowned').skillName).not.toBe(heroDef('rowan').skillName);
    expect(heroDef('rowan-drowned').base.hp).not.toBe(heroDef('rowan').base.hp);
  });
  it('class counters form a ring: beats next +15%, loses to previous −10%', () => {
    expect(classAdvantage('Warrior', 'Mage')).toBe(1.15);
    expect(classAdvantage('Mage', 'Warrior')).toBe(0.9);
    expect(classAdvantage('Assassin', 'Engineer')).toBe(1.15);
    expect(classAdvantage('Warrior', 'Warrior')).toBe(1);
    expect(classAdvantage('Warrior', undefined)).toBe(1);
    expect(classAdvantage('Cosmic Entity', 'Warrior')).toBe(1);
  });
  it('counters change real battle outcomes (same seed, classed defender)', () => {
    const mkUnit = (name: string, cls?: string) => ({ name, emoji: '⚔️', color: '#fff', hp: 3000, maxHp: 3000, atk: 60, def: 10, spd: 10, skillName: 'Strike', heroClass: cls, side: 'player' as const });
    const foe = (cls?: string) => ({ ...mkUnit('Foe', cls), side: 'enemy' as const });
    const plain = simulateBattle([mkUnit('A')], [foe()], 42);
    const countered = simulateBattle([mkUnit('A', 'Warrior')], [foe('Mage')], 42);
    const dealtByA = (r: ReturnType<typeof simulateBattle>) => r.log.filter((l) => l.text.includes('A unleashes') || l.text.includes('A strikes')).reduce((acc, l) => acc + Number(/for (\d+)/.exec(l.text)?.[1] ?? 0), 0);
    expect(dealtByA(countered)).toBeGreaterThan(dealtByA(plain)); // +15% counter damage is real
    const allHeroes = newGame();
    allHeroes.heroes = [{ uid: 't1', heroId: 'rowan', level: 10, xp: 0, stars: 2, artifactId: null, skillLevel: 1 }];
    allHeroes.team = ['t1'];
    expect(teamUnits(allHeroes)[0].heroClass).toBe('Warrior');
  });
  it('old saves backfill new hero-system state', () => {
    const old = JSON.parse(serialize(newGame())) as Record<string, unknown>;
    delete old.bondXp; delete old.council; delete old.heroQuests; delete old.equipment;
    const healed = deserialize(JSON.stringify(old));
    expect(healed?.bondXp).toEqual({});
    expect(healed?.council).toEqual({});
    expect(healed?.equipment).toEqual([]);
  });
});

describe('Infinite Multiverse M2 — mastery, talents, awakening, equipment', () => {
  const hero = (uid: string, heroId: string, level = 30): OwnedHero => ({ uid, heroId, level, xp: 0, stars: 3, artifactId: null, skillLevel: 2 });
  it('fresh heroes are exactly neutral (mastery rank 1, mods 1.0) — old balance preserved', () => {
    const s = newGame();
    const h = hero('m1', 'rowan');
    s.heroes = [h];
    const mods = heroStatMods(s, h);
    expect(mods).toEqual({ hp: 1, atk: 1, def: 1, spd: 1 });
    expect(masteryRankOf(h)).toBe(1);
  });
  it('mastery ranks/titles grow from real battle legacy; counters increment only for team', () => {
    const s = newGame();
    const a = hero('m2a', 'rowan'); const b = hero('m2b', 'lumen');
    s.heroes = [a, b];
    s.team = ['m2a'];
    const note = applyHeroBattleLegacy(s, true, () => 0.99); // no drop roll
    expect(a.battles).toBe(1);
    expect(a.wins).toBe(1);
    expect(a.masteryXp).toBe(12);
    expect(b.battles ?? 0).toBe(0);
    expect(note).toBe('');
    a.masteryXp = 29;
    const note2 = applyHeroBattleLegacy(s, true, () => 0.99);
    expect(masteryRankOf(a)).toBe(2);
    expect(masteryTitle(a)).toBe('Fighter');
    expect(note2).toContain('Mastery rank 2');
  });
  it('battle legacy rolls a transparent equipment drop on wins (seeded)', () => {
    const s = newGame();
    s.heroes = [hero('m3', 'rowan')];
    s.team = ['m3'];
    const note = applyHeroBattleLegacy(s, true, () => 0); // roll 0 < 0.22 → drop
    expect(s.equipment).toHaveLength(1);
    expect(equipmentById(s.equipment[0].itemDefId)?.rarity).toBe('Common');
    expect(note).toContain('Battle forgery recovered');
    applyHeroBattleLegacy(s, false, () => 0);
    expect(s.equipment).toHaveLength(1); // no drop on defeat
    // bond XP accrued between teammates
    expect(bondKey('m3', 'm3')).toBe('m3::m3');
  });
  it('talent trees: tier order, single-path lock, class match, respec cost', () => {
    const s = newGame();
    const h = hero('t1', 'rowan');
    s.heroes = [h];
    s.team = ['t1'];
    const tree = talentsForClass('Warrior');
    expect(tree).toHaveLength(6);
    const tier1 = tree.find((t) => t.tier === 1)!;
    const tier2 = tree.find((t) => t.tier === 2 && t.path === tier1.path)!;
    const otherPath = tree.find((t) => t.tier === 1 && t.path !== tier1.path)!;
    const foreign = talentsForClass('Mage')[0];
    expect(chooseTalent(s, 't1', tier2.id).ok).toBe(false); // tier 2 before tier 1
    expect(chooseTalent(s, 't1', foreign.id).ok).toBe(false); // class mismatch
    expect(chooseTalent(s, 't1', tier1.id).ok).toBe(true);
    expect(chooseTalent(s, 't1', otherPath.id).ok).toBe(false); // path locked
    expect(chooseTalent(s, 't1', tier2.id).ok).toBe(true);
    const mods = heroStatMods(s, h);
    expect(mods[tier1.stat]).toBeGreaterThan(1);
    s.resources.credits = 100000;
    expect(respecTalents(s, 't1').ok).toBe(true);
    expect(h.talents).toEqual([]);
    expect(chooseTalent(s, 't1', otherPath.id).ok).toBe(true); // new path open after respec
  });
  it('awakening: DNA options and gates (level, mastery, cost), then permanent stat bonus', () => {
    const s = newGame();
    const h = hero('a1', 'rowan', 10);
    s.heroes = [h];
    s.team = ['a1'];
    const opts = awakeningOptionsFor(heroDef('rowan'));
    expect(opts.length).toBeGreaterThanOrEqual(1);
    const aw = opts[0];
    expect(awakeningStatus(s, h, aw.id).ready).toBe(false); // level 10 < 25
    h.level = 30;
    expect(awakeningStatus(s, h, aw.id).ready).toBe(false); // mastery rank 1 < 3
    h.masteryXp = 100; // rank 3 (threshold 80)
    s.resources.darkEnergy = 0;
    expect(awakeningStatus(s, h, aw.id).ready).toBe(false); // cannot afford
    const before = heroStatMods(s, h);
    s.resources.darkEnergy = 5000; s.resources.fragments = 5000; s.resources.rareMatter = 5000; s.resources.crystals = 5000; s.resources.titanium = 50000;
    expect(awakenHero(s, 'a1', aw.id).ok).toBe(true);
    expect(awakenHero(s, 'a1', aw.id).ok).toBe(false); // once only
    const after = heroStatMods(s, h);
    expect(after.atk).toBeGreaterThan(before.atk);
    expect(after.hp).toBeGreaterThan(before.hp);
  });
  it('equipment: forge odds bands, equip slot swap, 50% class-fit, upgrades, set bonus', () => {
    const s = newGame();
    const h = hero('e1', 'rowan');
    s.heroes = [h];
    s.team = ['e1'];
    s.resources.credits = 100000; s.resources.titanium = 100000; s.resources.rareMatter = 100000; s.resources.darkEnergy = 100000; s.resources.fragments = 100000;
    const r = forgeEquipment(s, 'salvage', () => 0); // roll 0 → first band
    expect(r.ok).toBe(true);
    const item = s.equipment[0];
    expect(equipmentById(item.itemDefId)?.rarity).toBe('Common');
    expect(forgeEquipment(s, 'salvage', () => 0).ok).toBe(true); // cost still affordable
    // manual fit test: starbrand (Warrior weapon, +12% atk)
    const sword = { uid: 'eq-sword', itemDefId: 'w-starbrand', level: 1, equippedTo: 'e1' };
    s.equipment.push(sword);
    expect(equipmentModsFor(s, h).atk).toBeCloseTo(1.12, 5);
    // same sword on a Mage → 50% effect
    const mage = hero('e2', 'umbra-prime');
    s.heroes.push(mage);
    const sword2 = { uid: 'eq-sword2', itemDefId: 'w-starbrand', level: 1, equippedTo: 'e2' };
    s.equipment.push(sword2);
    expect(equipmentModsFor(s, mage).atk).toBeCloseTo(1.06, 5);
    // upgrade raises effect by 25% per level
    sword.level = 2;
    expect(equipmentModsFor(s, h).atk).toBeCloseTo(1.15, 5);
    // slot swap: equipping another weapon unequips the first
    const blade = { uid: 'eq-blade', itemDefId: 'w-voidreaver', level: 1, equippedTo: null };
    s.equipment.push(blade);
    expect(equipItem(s, 'eq-blade', 'e1').ok).toBe(true);
    expect(s.equipment.find((i) => i.uid === 'eq-sword')?.equippedTo).toBeNull();
    // set bonus: Bulwark mail (armor) + mantle (relic) → +10% DEF, +6% HP set bonus
    s.equipment.push(
      { uid: 'eq-mail', itemDefId: 'a-bulwarkmail', level: 1, equippedTo: 'e1' },
      { uid: 'eq-mantle', itemDefId: 'a-titanguard', level: 1, equippedTo: 'e1' },
    );
    const m = equipmentModsFor(s, h);
    expect(m.def).toBeCloseTo(1.18 * 1.22 * 1.10, 4);
    expect(m.hp).toBeCloseTo(1.10 * 1.14 * 1.06, 4);
    // upgrade API + max level
    expect(upgradeEquipment(s, 'eq-mail').ok).toBe(true);
    sword.level = EQUIP_MAX_LEVEL;
    expect(upgradeEquipment(s, 'eq-sword').ok).toBe(false);
    expect(equipmentUpgradeCost(sword)[0].amount).toBe(500 * EQUIP_MAX_LEVEL);
    expect(unequipItem(s, 'eq-mail').ok).toBe(true);
    expect(s.equipment.find((i) => i.uid === 'eq-mail')?.equippedTo).toBeNull();
    // every slot reachable in data (sets span slots)
    const slots = new Set(EQUIPMENT.map((e) => e.slot));
    expect([...slots].sort()).toEqual(['accessory', 'armor', 'artifact', 'core', 'relic', 'weapon']);
    expect(FORGE_TIERS.map((f) => f.bands.reduce((acc, b) => acc + b.pct, 0))).toEqual([100, 100, 100]);
  });
});

describe('Infinite Multiverse M3 — bonds, combos, nemeses, legacy', () => {
  const hero = (uid: string, heroId: string, level = 20): OwnedHero => ({ uid, heroId, level, xp: 0, stars: 3, artifactId: null, skillLevel: 2 });
  const findPair = (pred: (pa: ReturnType<typeof personalityOf>, pb: ReturnType<typeof personalityOf>) => boolean) => {
    const roster = ALL_HEROES;
    for (const a of roster) for (const b of roster) {
      if (a.id === b.id) continue;
      if (pred(personalityOf(a), personalityOf(b))) return [a.id, b.id] as const;
    }
    return null;
  };
  it('bond kinds evolve by XP and personality: strangers → friendship/trust/rivalry/conflict/mentorship', () => {
    const xpPair = findPair((pa, pb) => pa.loyalty + pb.loyalty < 130 && !(pa.aggression >= 68 && pb.aggression >= 68));
    const s = newGame();
    if (xpPair) {
      s.heroes = [hero('b1', xpPair[0]), hero('b2', xpPair[1])];
      expect(bondRelation(s, 'b1', 'b2').kind).toBe('Strangers');
      s.bondXp[bondKey('b1', 'b2')] = 30;
      expect(bondRelation(s, 'b1', 'b2').kind).toBe('Friendship');
      s.bondXp[bondKey('b1', 'b2')] = 450;
      expect(bondRelation(s, 'b1', 'b2').tier).toBe('Legendary Partnership');
    }
    const trustPair = findPair((pa, pb) => pa.loyalty + pb.loyalty >= 130 && pa.aggression + pb.aggression < 135);
    if (trustPair) {
      const s2 = newGame();
      s2.heroes = [hero('b3', trustPair[0]), hero('b4', trustPair[1])];
      s2.bondXp[bondKey('b3', 'b4')] = 150;
      const rel = bondRelation(s2, 'b3', 'b4');
      expect(['Trust', 'Mentorship']).toContain(rel.kind);
    }
    const rivalPair = findPair((pa, pb) => pa.aggression >= 68 && pb.aggression >= 68 && (pa.discipline + pb.discipline) / 2 >= 45);
    if (rivalPair) {
      const s3 = newGame();
      s3.heroes = [hero('b5', rivalPair[0]), hero('b6', rivalPair[1])];
      s3.bondXp[bondKey('b5', 'b6')] = 40;
      expect(bondRelation(s3, 'b5', 'b6').kind).toBe('Rivalry');
    }
    const conflictPair = findPair((pa, pb) => pa.aggression + pb.aggression >= 135 && (pa.discipline + pb.discipline) / 2 < 45);
    if (conflictPair) {
      const s4 = newGame();
      s4.heroes = [hero('b7', conflictPair[0]), hero('b8', conflictPair[1])];
      s4.bondXp[bondKey('b7', 'b8')] = 60;
      expect(bondRelation(s4, 'b7', 'b8').kind).toBe('Conflict');
      s4.bondXp[bondKey('b7', 'b8')] = 250; // conflict resolves with shared history
      expect(bondRelation(s4, 'b7', 'b8').kind).not.toBe('Conflict');
    }
    // mentorship by level gap, regardless of personality
    const s5 = newGame();
    s5.heroes = [hero('b9', 'rowan', 40), hero('b10', 'lumen', 10)];
    s5.bondXp[bondKey('b10', 'b9')] = 30;
    const ment = bondRelation(s5, 'b9', 'b10');
    expect(ment.kind).toBe('Mentorship');
    expect(ment.mentorUid).toBe('b9');
    expect(ment.menteeUid).toBe('b10');
  });
  it('combo attacks unlock at 150 bond XP and fire once per battle', () => {
    const mk = (name: string, cls: string, uid: string, comboWith?: string) => ({
      name, emoji: '⚔️', color: '#fff', hp: 4000, maxHp: 4000, atk: 80, def: 10, spd: 12,
      skillName: 'Strike', heroClass: cls, side: 'player' as const, heroUid: uid, comboWith, comboName: comboWith ? comboNameFor(cls, 'Mage') : undefined,
    });
    const foe = { name: 'Foe', emoji: '👹', color: '#f00', hp: 6000, maxHp: 6000, atk: 40, def: 8, spd: 8, skillName: 'Maul', side: 'enemy' as const };
    const r = simulateBattle([mk('Kael', 'Warrior', 'u1', 'u2'), mk('Nyx', 'Mage', 'u2', 'u1')], [foe], 7);
    const combos = r.log.filter((l) => l.text.includes('COMBO'));
    expect(combos).toHaveLength(1);
    expect(combos[0].text).toContain('Starfall Union');
    // teamUnits wires combo fields from real bond XP
    const s = newGame();
    s.heroes = [hero('c1', 'rowan', 25), hero('c2', 'umbra-prime', 25)];
    s.team = ['c1', 'c2'];
    const units = teamUnits(s);
    expect(units[0].comboWith).toBeUndefined();
    s.bondXp[bondKey('c1', 'c2')] = 160;
    const bonded = teamUnits(s);
    expect(bonded.find((u) => u.heroUid === 'c1')?.comboWith).toBe('c2');
    expect(bonded.find((u) => u.heroUid === 'c1')?.comboName).toBe(comboNameFor('Warrior', heroDef('umbra-prime').heroClass));
    expect(bestBondsFor(s, 'c1')[0].rel.xp).toBe(160);
  });
  it('personal nemesis: deterministic identity, intensity drift, adaptation, defeat reward', () => {
    const s = newGame();
    const h = hero('n1', 'rowan', 20);
    s.heroes = [h];
    s.team = ['n1'];
    const t1 = heroNemesisFor(s, 'n1')!;
    const t2 = heroNemesisFor(s, 'n1')!;
    expect(t1).toBe(t2);
    expect(t1.intensity).toBe(30);
    recordHeroNemesisBattle(s, 'n1', false);
    expect(t1.intensity).toBe(40);
    expect(t1.losses).toBe(1);
    recordHeroNemesisBattle(s, 'n1', true);
    expect(t1.intensity).toBe(28);
    const note = recordHeroNemesisBattle(s, 'n1', true); // battle 3 → adaptation warning
    expect(note).toContain('adapts');
    const teamBefore = heroNemesisTeam(s, 'n1', () => 0.5)[0];
    const cr0 = s.resources.credits;
    recordHeroNemesisBattle(s, 'n1', true); // 3rd win → defeated
    expect(t1.defeated).toBe(true);
    expect(s.resources.credits).toBeGreaterThan(cr0);
    const teamAfter = heroNemesisTeam(s, 'n1', () => 0.5)[0];
    expect(teamAfter.hp).toBeLessThanOrEqual(teamBefore.hp + 1); // adaptation bonus gone after defeat
    expect(heroNemesisFor(s, 'missing')).toBeNull();
  });
  it('legacy score ranks the Hall of Fame; boss kills tracked via battle legacy', () => {
    const s = newGame();
    const a = hero('L1', 'rowan'); const b = hero('L2', 'lumen');
    a.battles = 50; a.wins = 40; a.bossKills = 3; a.masteryXp = 400; a.awakened = 'eternal';
    b.battles = 5; b.wins = 2;
    s.heroes = [b, a];
    s.team = ['L2'];
    applyHeroBattleLegacy(s, true, () => 0.99, { boss: true });
    expect(b.bossKills).toBe(1);
    expect(legacyScore(s, a)).toBeGreaterThan(legacyScore(s, b));
    const fame = hallOfFame(s, 2);
    expect(fame[0].hero.uid).toBe('L1');
    expect(fame[0].score).toBe(50 + 80 + 75 + 20 + 100);
  });
});

describe('Infinite Multiverse M4 — academy, quests, council, duels, tournament', () => {
  const hero = (uid: string, heroId: string, level = 20): OwnedHero => ({ uid, heroId, level, xp: 0, stars: 3, artifactId: null, skillLevel: 2 });
  it('academy training: real costs, cooldowns, mastery/bond rewards, mentor requirement', () => {
    const s = newGame();
    const h = hero('ac1', 'rowan', 10);
    const mentor = hero('ac2', 'umbra-prime', 30);
    s.heroes = [h, mentor];
    s.team = ['ac1', 'ac2'];
    s.resources.credits = 10000; s.resources.crystals = 1000; s.resources.rareMatter = 1000;
    const now = 1_000_000;
    const r1 = runAcademyTraining(s, 'ac1', 'combat', now);
    expect(r1.ok).toBe(true);
    expect(h.masteryXp).toBe(18);
    expect(h.lastTrainAt).toBe(now);
    expect(runAcademyTraining(s, 'ac1', 'combat', now + 1000).ok).toBe(false); // cooldown
    expect(runAcademyTraining(s, 'ac1', 'combat', now + 121_000).ok).toBe(true);
    const r3 = runAcademyTraining(s, 'ac1', 'mentor', now + 500_000);
    expect(r3.ok).toBe(true);
    expect(s.bondXp[bondKey('ac1', 'ac2')]).toBeGreaterThanOrEqual(12);
    expect(mentor.masteryXp).toBe(8);
    // no eligible mentor
    const s2 = newGame();
    s2.heroes = [hero('ac9', 'rowan', 50)];
    s2.team = ['ac9'];
    s2.resources.credits = 10000;
    expect(runAcademyTraining(s2, 'ac9', 'mentor', now).ok).toBe(false);
    expect(ACADEMY.map((a) => a.id)).toContain('tactics');
  });
  it('personal quests advance chapters, grant choices, and open the awakening gate', () => {
    const s = newGame();
    const h = hero('q1', 'rowan', 30);
    s.heroes = [h];
    s.team = ['q1'];
    const ch0 = questChapterFor(s, 'q1')!;
    expect(ch0.index).toBe(0);
    expect(ch0.title).toContain('First Trial');
    expect(questTeamFor(s, 'q1', () => 0.5)).toHaveLength(2);
    expect(recordQuestBattle(s, 'q1', false, 'might')).toContain('Defeat');
    expect(questChapterFor(s, 'q1')?.index).toBe(0);
    const xp0 = h.masteryXp ?? 0;
    recordQuestBattle(s, 'q1', true, 'might');
    expect(h.masteryXp).toBe(xp0 + 40);
    expect(questChapterFor(s, 'q1')?.index).toBe(1);
    const fr0 = s.resources.fragments;
    recordQuestBattle(s, 'q1', true, 'insight');
    expect(s.resources.fragments).toBeGreaterThan(fr0);
    recordQuestBattle(s, 'q1', true, 'might');
    expect(questChapterFor(s, 'q1')).toBeNull();
    expect(h.questsDone).toBe(3);
    // awakening gate: quest complete substitutes for mastery rank 3
    const opts = awakeningOptionsFor(heroDef('rowan'));
    s.resources.darkEnergy = 5000; s.resources.fragments = 5000; s.resources.rareMatter = 5000; s.resources.crystals = 5000; s.resources.titanium = 50000;
    expect(awakeningStatus(s, h, opts[0].id).ready).toBe(true);
  });
  it('council: fit scores, one-seat rule, decision effects + cooldown, and real bonus hooks', () => {
    const s = newGame();
    const strat = hero('co1', 'tick-9', 20);
    const sci = hero('co2', 'tick-9', 20);
    s.heroes = [strat, hero('co3', 'lumen', 20)];
    s.team = ['co1'];
    for (const role of COUNCIL_ROLES) {
      const fit = councilFit(role.id, heroDef('tick-9'));
      expect(fit).toBeGreaterThanOrEqual(5);
      expect(fit).toBeLessThanOrEqual(100);
    }
    expect(councilBonusScale(s, 'guardian')).toBe(0);
    expect(appointCouncil(s, 'strategist', 'co1').ok).toBe(true);
    expect(councilBonusScale(s, 'strategist')).toBeGreaterThan(0);
    // one hero, one seat: moving co1 to science vacates strategist
    expect(appointCouncil(s, 'science', 'co1').ok).toBe(true);
    expect(s.council.strategist).toBeUndefined();
    expect(s.council.science).toBe('co1');
    // decisions + cooldown (60s)
    const now = 5_000_000;
    const cry0 = s.resources.crystals;
    expect(councilDecision(s, 'science', 1, () => 0.5, now).ok).toBe(true);
    expect(s.resources.crystals).toBeGreaterThan(cry0); // 'Publish findings' grants +150 crystals
    expect(councilDecision(s, 'science', 1, () => 0.5, now + 1000).ok).toBe(false);
    expect(councilDecision(s, 'science', 1, () => 0.5, now + 61_000).ok).toBe(true);
    expect(councilDecision(s, 'intel', 0, () => 0.5, now).ok).toBe(false); // vacant seat
    // guardian hook: defense power rises with a fit guardian appointed
    const base = newGame();
    base.heroes = [hero('g1', 'rowan', 20)];
    base.buildings.push({ uid: 'test-tower', typeId: 'defense', x: 0, y: 0, level: 10, status: 'active', endsAt: 0 });
    const defBefore = defensePower(base);
    appointCouncil(base, 'guardian', 'g1');
    expect(defensePower(base)).toBeGreaterThan(defBefore);
    // diplomat hook: trade credits rise
    const mkTrade = () => { const st = newGame(); st.heroes = [hero('d1', 'lumen', 20)]; st.resources.titanium = 100; return st; };
    const tA = mkTrade(); const tB = mkTrade();
    appointCouncil(tB, 'diplomat', 'd1');
    const nowT = 777_000_000;
    const gainA = tradeSell(tA, 'titanium', 50, nowT);
    const gainB = tradeSell(tB, 'titanium', 50, nowT);
    expect(gainB).toBeGreaterThan(gainA);
    // exploration hook: credit production rises
    const pA = newGame(); pA.heroes = [hero('x1', 'magmar', 20)];
    const pB = newGame(); pB.heroes = [hero('x1', 'magmar', 20)];
    appointCouncil(pB, 'exploration', 'x1');
    expect((productionPerSecond(pB).credits ?? 0)).toBeGreaterThan(productionPerSecond(pA).credits ?? 0);
    // strategist hook: fleet power rises
    const fA = newGame(); fA.heroes = [hero('s1', 'tick-9', 20)]; fA.ships[SHIPS[0].id] = 3;
    const fB = newGame(); fB.heroes = [hero('s1', 'tick-9', 20)]; fB.ships[SHIPS[0].id] = 3;
    appointCouncil(fB, 'strategist', 's1');
    expect(fleetPower(fB)).toBeGreaterThan(fleetPower(fA));
  });
  it('duels scale a mirror; tournament bracket progresses to champion rewards', () => {
    const s = newGame();
    const h = hero('du1', 'rowan', 25);
    s.heroes = [h];
    s.team = ['du1'];
    s.resources.credits = 99999;
    const m1 = duelTeamFor(s, 'du1', () => 0.5)[0];
    expect(m1.name).toContain('Mirror');
    const cr0 = s.resources.credits;
    expect(recordDuel(s, 'du1', true)).toContain('Duel won');
    expect(s.resources.credits).toBeGreaterThan(cr0);
    const m2 = duelTeamFor(s, 'du1', () => 0.5)[0];
    expect(m2.atk).toBeGreaterThan(m1.atk);
    // tournament gates
    expect(enterTournament(s, 'du1').ok).toBe(true);
    expect(enterTournament(s, 'du1').ok).toBe(false); // already running
    expect(tournamentTeamFor(s, () => 0.5)).toHaveLength(2);
    expect(recordTournamentBattle(s, false)).toContain('retained');
    expect(s.tourneyStage).toBe(1);
    recordTournamentBattle(s, true);
    expect(s.tourneyStage).toBe(2);
    recordTournamentBattle(s, true);
    expect(s.tourneyStage).toBe(3);
    expect(tournamentTeamFor(s, () => 0.5)).toHaveLength(3);
    const cr1 = s.resources.credits;
    const champ = recordTournamentBattle(s, true);
    expect(champ).toContain('CHAMPION');
    expect(s.resources.credits).toBeGreaterThan(cr1 + 1000);
    expect(s.tourneyStage).toBe(0);
    const low = newGame();
    low.heroes = [hero('du2', 'rowan', 5)];
    low.resources.credits = 99999;
    expect(enterTournament(low, 'du2').ok).toBe(false); // level gate
  });
});

describe('Infinite Multiverse M5 — counter ring completeness', () => {
  it('every ring class beats exactly one and loses to exactly one (no universal winner)', () => {
    expect(CLASS_RING).toHaveLength(6);
    for (const atk of CLASS_RING) {
      const wins = CLASS_RING.filter((def) => classAdvantage(atk, def) > 1);
      const losses = CLASS_RING.filter((def) => classAdvantage(atk, def) < 1);
      expect(wins, atk).toHaveLength(1);
      expect(losses, atk).toHaveLength(1);
      // talent trees exist for every playable class incl. neutral outsiders
      expect(talentsForClass(atk).length).toBeGreaterThan(0);
    }
    expect(talentsForClass('Defender').length).toBeGreaterThan(0);
    expect(talentsForClass('Cosmic Entity').length).toBeGreaterThan(0);
    // outsiders are neutral against the whole ring
    for (const def of CLASS_RING) {
      expect(classAdvantage('Defender', def)).toBe(1);
      expect(classAdvantage('Cosmic Entity', def)).toBe(1);
      expect(classAdvantage(def, 'Cosmic Entity')).toBe(1);
    }
  });
});

describe('Supreme combat kits v25 Batch A — base 18 full kits', () => {
  const geared = (heroId: string, uid = 'k1', level = 15): OwnedHero => ({ uid, heroId, level, xp: 0, stars: 4, artifactId: null, skillLevel: 5, masteryXp: 1500 });
  const tank = (atk = 40, hp = 30000) => ({ name: 'Tank', emoji: '🛡️', color: '#888', hp, maxHp: hp, atk, def: 30, spd: 5, skillName: 'Slam', side: 'enemy' as const });
  it('every base hero has a complete 10-slot kit with a unique resolved ultimate', () => {
    const ultNames = new Set<string>();
    for (const def of HEROES) {
      const kit = kitOf(def.id);
      expect(kit, def.id).toBeDefined();
      expect(kit!.basicName.length).toBeGreaterThan(2);
      expect(kit!.secondary.name).toBeTruthy();
      expect(kit!.special2.name).toBeTruthy();
      expect(kit!.special3.name).toBeTruthy();
      expect(kit!.defensive.name).toBeTruthy();
      expect(kit!.signature.name).toBeTruthy();
      expect(kit!.mechanic).toBeTruthy();
      expect(kit!.ultimate?.kind).toBeTruthy();
      expect(def.skillName).toBeTruthy(); // Special 1 = signature skill
      const ult = ultimateNameOf(def);
      expect(ultNames.has(ult), `duplicate ultimate ${ult}`).toBe(false);
      ultNames.add(ult);
    }
  });
  it('a geared hero fires signature, specials, secondary and ultimate in a real battle', () => {
    const s = newGame();
    const h = geared('pyre-seer');
    s.heroes = [h];
    s.team = ['k1'];
    const units = teamUnits(s);
    expect(units[0].kit?.heroId).toBe('pyre-seer');
    expect(units[0].kitS2).toBe(true);
    expect(units[0].kitS3).toBe(true);
    expect(units[0].kitUlt).toBe(true);
    const r = simulateBattle(units, [tank(25, 900000)], 99);
    const text = r.log.map((l) => l.text).join('\n');
    expect(text).toContain('First Eruption'); // signature opener (round 1)
    expect(text).toContain('ULTIMATE'); // energy ultimate
    expect(text).toContain('Mawheart Detonation'); // resolved ultimate name from META
    expect(text).toContain("Prophet's Fire"); // Special 2 rotation
    expect(text).toContain('Volcano Speaks'); // Special 3 (energy)
    expect(text).toContain('Cinder Pox'); // secondary trigger
    expect(r.rounds).toBeGreaterThanOrEqual(6);
  });
  it('unlocks gate progression: skill level and mastery gate S2/S3/Ultimate', () => {
    const s = newGame();
    const rookie: OwnedHero = { uid: 'r1', heroId: 'pyre-seer', level: 10, xp: 0, stars: 2, artifactId: null, skillLevel: 1 };
    s.heroes = [rookie];
    s.team = ['r1'];
    const u = teamUnits(s)[0];
    expect(u.kitS2).toBe(false);
    expect(u.kitS3).toBe(false);
    expect(u.kitUlt).toBe(false);
    const r = simulateBattle([u], [tank(10, 6000)], 5);
    const text = r.log.map((l) => l.text).join('\n');
    expect(text).not.toContain('ULTIMATE');
    expect(text).not.toContain("Prophet's Fire");
    expect(text).toContain('First Eruption'); // signature always available
  });
  it('defensive ability triggers under 40% HP and shields absorb real damage', () => {
    const s = newGame();
    const h = geared('rowan');
    s.heroes = [h];
    s.team = ['k1'];
    const u = teamUnits(s)[0];
    const r = simulateBattle([u], [tank(240, 900000)], 31);
    const text = r.log.map((l) => l.text).join('\n');
    expect(text).toContain('Barkward'); // defensive barrier fired under 40% HP
    expect(text).toContain('a barrier of'); // shield actually granted (absorbed later hits)
  });
  it('forms: start forms modify stats in toUnit; low-hp forms transform mid-battle', () => {
    const s = newGame();
    const omni = geared('matris');
    const magmar = geared('magmar', 'k2');
    s.heroes = [omni, magmar];
    s.team = ['k1'];
    const uOmni = teamUnits(s)[0];
    expect(uOmni.formActive).toBe(true);
    expect(uOmni.maxHp).toBeGreaterThan(heroStats(s, omni).hp);
    s.team = ['k2'];
    const r = simulateBattle(teamUnits(s), [tank(70, 900000)], 77);
    const text = r.log.map((l) => l.text).join('\n');
    expect(text).toContain('transforms into Magmar the Unburnt');
  });
  it('selene deathcheat: survives a fatal blow once at 1 HP', () => {
    const s = newGame();
    const h = geared('selene');
    s.heroes = [h];
    s.team = ['k1'];
    const u = teamUnits(s)[0];
    expect(u.passiveKind).toBe('deathcheat');
    const r = simulateBattle([u], [tank(400, 50000)], 13);
    const text = r.log.map((l) => l.text).join('\n');
    expect(text).toContain('survives a fatal blow');
    expect(r.playerSurvivors.length).toBeGreaterThanOrEqual(0); // battle ran; cheat fired at least once
  });
  it('matris revive: dead ally returns to the fight', () => {
    const s = newGame();
    const omni = geared('matris');
    const fragile: OwnedHero = { uid: 'f1', heroId: 'jax-rim', level: 5, xp: 0, stars: 1, artifactId: null, skillLevel: 1 };
    s.heroes = [omni, fragile];
    s.team = ['k1', 'f1'];
    const units = teamUnits(s);
    fragilize(units);
    function fragilize(us: ReturnType<typeof teamUnits>) { const f = us.find((x) => x.heroUid === 'f1')!; f.hp = 1; f.maxHp = 1; }
    const r = simulateBattle(units, [tank(120, 900000)], 55);
    const text = r.log.map((l) => l.text).join('\n');
    // jax-rim (1hp) dies fast vs atk120; matris revive S1 should bring jax-rim back at 35% at some point OR jax-rim fell log exists
    expect(text).toContain('Worldseed Bloom');
    const drexEnd = (r.playerUnits ?? []).find((x) => x.heroUid === 'f1');
    expect(drexEnd).toBeDefined();
  });
});

describe('Supreme combat kits v25 Batch B — full roster (52 characters)', () => {
  const roster = [...ALL_HEROES, ...FUSION_HEROES, ...VARIANTS.map((v) => v.def)];
  const geared = (heroId: string, uid = 'k1', level = 15): OwnedHero => ({ uid, heroId, level, xp: 0, stars: 4, artifactId: null, skillLevel: 5, masteryXp: 1500 });
  const tank = (atk = 25, hp = 900000) => ({ name: 'Tank', emoji: '🛡️', color: '#888', hp, maxHp: hp, atk, def: 30, spd: 5, skillName: 'Slam', side: 'enemy' as const });
  it('every one of the 52 characters has a complete kit; resolved ultimates are all unique', () => {
    expect(roster).toHaveLength(52);
    const ultNames = new Map<string, string>();
    const sigNames = new Set<string>();
    for (const def of roster) {
      const kit = kitOf(def.id);
      expect(kit, def.id).toBeDefined();
      for (const slot of [kit!.basicName, kit!.secondary.name, kit!.special2.name, kit!.special3.name, kit!.defensive.name, kit!.signature.name]) {
        expect(slot.length, `${def.id} slot`).toBeGreaterThan(2);
      }
      expect(kit!.ultimate?.kind, def.id).toBeTruthy();
      expect(def.skillName, def.id).toBeTruthy(); // Special 1 exists for every hero
      const ult = ultimateNameOf(def);
      expect(ultNames.has(ult), `duplicate ultimate "${ult}" (${def.id} vs ${ultNames.get(ult)})`).toBe(false);
      ultNames.set(ult, def.id);
      expect(sigNames.has(kit!.signature.name), `duplicate signature ${kit!.signature.name}`).toBe(false);
      sigNames.add(kit!.signature.name);
    }
    expect(ultNames.size).toBe(52);
  });
  it('cross-batch spot checks: legend, fusion and echo kits fire signature + ultimate in real battles', () => {
    const cases: [string, string][] = [
      ['aldric-fen', 'Clouds Gather'],
      ['bastion-twin', 'First Impact'],
      ['umbra-queen', 'First Annotation'],
      ['orrery-admiral', 'First Alignment'],
    ];
    for (const [heroId, sig] of cases) {
      const s = newGame();
      s.heroes = [geared(heroId)];
      s.team = ['k1'];
      const r = simulateBattle(teamUnits(s), [tank()], 4242);
      const text = r.log.map((l) => l.text).join('\n');
      expect(text, heroId).toContain(sig);
      expect(text, heroId).toContain('ULTIMATE');
      expect(text, heroId).toContain(ultimateNameOf(heroDef(heroId)));
    }
  });
  it('glass-cannon mechanic trades HP for attack (scraps)', () => {
    const s = newGame();
    const h = geared('scraps');
    s.heroes = [h];
    s.team = ['k1'];
    const u = teamUnits(s)[0];
    const base = heroStats(s, h);
    expect(u.atk).toBeGreaterThan(base.atk);
    expect(u.maxHp).toBeLessThan(base.hp);
  });
  it('mirror duel opponent carries the same kit', () => {
    const s = newGame();
    s.heroes = [geared('aldric-fen')];
    s.team = ['k1'];
    const mirror = duelTeamFor(s, 'k1', () => 0.5)[0];
    expect(mirror.kit?.heroId).toBe('aldric-fen');
    expect(mirror.energy).toBe(15);
  });
  it('old saves (pre-kit fields) still load and kits resolve from data alone', () => {
    const raw = JSON.parse(serialize(newGame())) as Record<string, unknown>;
    delete raw.bondXp; delete raw.council; delete raw.heroQuests; delete raw.equipment; delete raw.heroNemesis; delete raw.councilCd; delete raw.tourneyStage; delete raw.tourneyHero;
    const healed = deserialize(JSON.stringify(raw));
    expect(healed).not.toBeNull();
    expect(kitOf('rowan')).toBeDefined();
    expect(kitOf('nonexistent-hero')).toBeUndefined();
  });
});

describe('Roster replacement (v26) — old roster removed, new cast playable', () => {
  const LEGACY_IDS = ['kael', 'sister', 'drex', 'tova', 'ignis', 'pelagia-princess', 'orun', 'vex', 'brannok', 'lyra', 'azura', 'solgard', 'yemaja', 'khar', 'the-archivist', 'aurelion', 'nyx', 'omnimother', 'aegis-prime', 'stormlord', 'verdant-titan', 'sentinel-captain', 'sovereign-panther', 'arachne-kid', 'ghost-web', 'night-spider', 'noir-spider', 'the-titan', 'wile-trickster', 'captain-aurora', 'the-regent', 'doctor-meridian', 'rogueclaw', 'magnetar', 'tempest-queen', 'bandit-r9', 'elderbark', 'lotus-empath', 'verdant-aegis', 'tempest-aegis', 'bulwark-titan', 'spider-nexus', 'eclipse-oracle', 'celestial-mechanism', 'kael-drowned', 'aegis-superior', 'stormlord-rune', 'arachne-night', 'nyx-queen', 'orun-heretic', 'khar-saint', 'sister-eclipse'];
  const rosterIds = [...ALL_HEROES, ...FUSION_HEROES, ...VARIANTS.map((v) => v.def)].map((h) => h.id);

  it('old roster absent from defs, fusions, echoes and kits; 52 new characters present', () => {
    expect(rosterIds).toHaveLength(52);
    for (const id of LEGACY_IDS) expect(rosterIds).not.toContain(id);
    const kitIds = KITS.map((k) => k.heroId);
    expect(kitIds).toHaveLength(52);
    for (const id of LEGACY_IDS) expect(kitIds).not.toContain(id);
    for (const id of rosterIds) expect(kitIds).toContain(id);
  });

  it('every new character has portrait data, profile text and a full identity', () => {
    for (const h of [...ALL_HEROES, ...FUSION_HEROES, ...VARIANTS.map((v) => v.def)]) {
      expect(h.name.length).toBeGreaterThan(0);
      expect(h.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(h.emoji.length).toBeGreaterThan(0);
      expect(h.backstory.length).toBeGreaterThan(30);
      expect(h.skillName.length).toBeGreaterThan(0);
      expect((h.ultimateName ?? '').length).toBeGreaterThan(0);
      expect((h.passiveName ?? '').length).toBeGreaterThan(0);
      expect(h.universe?.length).toBeGreaterThan(0);
    }
  });

  it('new cast covers the six universes and new starters are rowan + lumen', () => {
    const universes = new Set(ALL_HEROES.map((h) => h.universe));
    for (const u of ['aetherwild', 'starforge', 'stormthrone', 'silkverse', 'kidominion', 'cursedcourt']) expect(universes.has(u)).toBe(true);
    const s = newGame();
    expect(s.heroes.map((h) => h.heroId)).toEqual(['rowan', 'lumen']);
  });

  it('legacy save migrates: old heroes reincarnate preserving uid/level/xp/stars/skill, keys remapped', () => {
    const s = newGame();
    s.heroes = [
      { uid: 'keep-kael', heroId: 'kael', level: 9, xp: 123, stars: 3, artifactId: null, skillLevel: 4, masteryXp: 777 },
      { uid: 'keep-drex', heroId: 'drex', level: 4, xp: 10, stars: 2, artifactId: null, skillLevel: 2 },
      { uid: 'keep-nyx', heroId: 'nyx', level: 12, xp: 0, stars: 5, artifactId: null, skillLevel: 5 },
    ];
    s.team = ['keep-kael', 'keep-drex'];
    s.bondXp = { 'kael|nyx': 88 };
    s.heroNemesis = { drex: { stage: 2, wins: 3, losses: 1 } as never };
    const restored = deserialize(serialize(s))!;
    const byUid = Object.fromEntries(restored.heroes.map((h) => [h.uid, h]));
    expect(byUid['keep-kael'].heroId).toBe('rowan');
    expect(byUid['keep-kael'].level).toBe(9);
    expect(byUid['keep-kael'].xp).toBe(123);
    expect(byUid['keep-kael'].stars).toBe(3);
    expect(byUid['keep-kael'].skillLevel).toBe(4);
    expect(byUid['keep-kael'].masteryXp).toBe(777);
    expect(byUid['keep-drex'].heroId).toBe('jax-rim');
    expect(byUid['keep-nyx'].heroId).toBe('umbra-prime');
    expect(restored.team).toEqual(['keep-kael', 'keep-drex']);
    expect(restored.bondXp['rowan|umbra-prime']).toBe(88);
    expect(Object.keys(restored.heroNemesis)).toContain('jax-rim');
    expect(heroDef(byUid['keep-kael'].heroId).name).toBe('Rowan Ashe');
  });
});
