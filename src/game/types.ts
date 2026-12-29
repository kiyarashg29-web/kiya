export type ResourceId =
  | 'energy' | 'credits' | 'titanium' | 'crystals' | 'rareMatter' | 'darkEnergy' | 'fragments';

export type Resources = Record<ResourceId, number>;

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic' | 'Cosmic';

export interface Cost {
  resource: ResourceId;
  amount: number;
}

export interface BuildingDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  color: string;
  baseCost: Cost[];
  buildSeconds: number;
  maxLevel: number;
  /** per-level production added each second while active */
  production?: Partial<Record<ResourceId, number>>;
  /** storage capacity added per level */
  capacity?: Partial<Record<ResourceId, number>>;
  housing?: number;
  defense?: number;
  bonusText: string;
}

export interface PlacedBuilding {
  uid: string;
  typeId: string;
  x: number;
  y: number;
  level: number;
  status: 'constructing' | 'active';
  endsAt: number; // timestamp ms, 0 when active
  /** v27: target level while an upgrade is in progress. The building stays
   *  operational at its current `level` until construction completes. */
  pendingLevel?: number;
}

export type TerrainKind = 'grass' | 'forest' | 'mountain' | 'crystal' | 'ruin' | 'water' | 'volcano' | 'snow' | 'alien';

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  rarity: Rarity;
  heroClass: string;
  dna?: string[]; // Multiverse DNA: [primary, secondary] power dimensions
  color: string;
  emoji: string;
  backstory: string;
  skillName: string;
  skillText: string;
  base: { hp: number; atk: number; def: number; spd: number };
  synergyTag: string;
  /** Legends-roster extensions (original 'Legends of the Multiverse' heroes). */
  universe?: string;
  faction?: string;
  element?: string;
  role?: string;
  personality?: string;
  passiveName?: string;
  passiveText?: string;
  passiveKind?: string;
  ultimateName?: string;
  ultimateText?: string;
  /** Short original battle quip shown occasionally when using skills. */
  quip?: string;
}

export interface FusionDef { id: string; parents: [string, string]; minLevel: number; cost: Cost[]; blurb: string; def: HeroDef; }

export interface OwnedHero {
  uid: string;
  heroId: string;
  level: number;
  xp: number;
  stars: number; // evolution 1..5
  artifactId: string | null;
  skillLevel: number;
  // Infinite Multiverse extensions (all optional; old saves default sensibly)
  masteryXp?: number;
  talents?: string[];
  awakened?: string; // awakening path id, e.g. 'cosmic'
  battles?: number;
  wins?: number;
  lastTrainAt?: number;
  bossKills?: number;
  fusionCount?: number;
  duelWins?: number;
  questsDone?: number;
}
export interface HeroNemesisTrack { name: string; emoji: string; battles: number; wins: number; losses: number; intensity: number; defeated: boolean; }
// ---- Supreme combat kits (v25): every character's full 10-slot kit ----
export type SecondaryKind = 'execute' | 'mark' | 'shred' | 'leech' | 'double-strike' | 'barrage' | 'shield-ally' | 'weaken' | 'siphon-energy' | 'guaranteed-crit';
export type Special2Kind = 'aoe' | 'heal-all' | 'shield-all' | 'debuff-all' | 'poison' | 'single-nuke' | 'strip-shield';
export type Special3Kind = 'burst' | 'rain' | 'drain' | 'guardian' | 'haste-energy' | 'execute-burst' | 'repair';
export type UltimateKind = 'nova-all' | 'apex-single' | 'storm-hits' | 'heal-nova' | 'doom-dot' | 'barrage-guard';
export type DefensiveKind = 'barrier' | 'second-wind' | 'phase' | 'counter' | 'aegis' | 'venom-ward';
export type SignatureKind = 'opener-nuke' | 'ambush' | 'ward-opener' | 'mark-opener';
export type MechanicKind = 'momentum' | 'executioner' | 'bulwark-regen' | 'glass-cannon' | 'swift' | 'leech-kill' | 'thorns' | 'vampire' | 'aegis-aura' | 'combo-master' | 'berserker' | 'sniper' | 'ignite' | 'shadowbane' | 'def-strip' | 'death-phase' | 'overcharge';
export type Special1Kind = 'heavy' | 'pierce' | 'drain' | 'mend' | 'mend-all' | 'mend-cleanse' | 'cleave' | 'execute' | 'scaling' | 'reckless' | 'rally' | 'rally-strike' | 'mark' | 'shield-self' | 'shield-all' | 'haste-ally' | 'revive' | 'decimate-heal' | 'repair' | 'aoe';
export interface KitForm { name: string; emoji: string; trigger: 'start' | 'lowhp'; atkPct: number; hpPct: number; defPct: number; spdPct: number; }
export interface KitDef {
  heroId: string;
  basicName: string;
  secondary: { name: string; kind: SecondaryKind };
  special1Kind: Special1Kind;
  special2: { name: string; kind: Special2Kind };
  special3: { name: string; kind: Special3Kind };
  defensive: { name: string; kind: DefensiveKind };
  signature: { name: string; kind: SignatureKind };
  mechanic: MechanicKind;
  ultimate?: { name?: string; kind: UltimateKind };
  passiveKind?: string;
  forms: KitForm[];
}
export interface AcademyActivity { id: string; name: string; icon: string; cost: Cost[]; cooldownSec: number; masteryXp: number; heroXp: number; bondTeamXp?: number; needsMentor?: boolean; desc: string; }
export interface CouncilRoleDef { id: string; name: string; icon: string; desc: string; bonusText: string; }
export interface OwnedItem { uid: string; itemDefId: string; level: number; equippedTo: string | null; }
export interface VariantDef { id: string; baseHeroId: string; chance: number; cost: Cost[]; echoText: string; def: HeroDef; }
export interface TalentDef { id: string; name: string; cls: string; path: string; tier: number; stat: 'atk' | 'hp' | 'def' | 'spd'; pct: number; desc: string; }
export interface AwakeningDef { id: string; name: string; dna: string; atkPct: number; hpPct: number; desc: string; cost: Cost[]; }
export type EquipSlot = 'weapon' | 'armor' | 'relic' | 'accessory' | 'core' | 'artifact';
export interface EquipmentDef { id: string; name: string; slot: EquipSlot; rarity: Rarity; icon: string; cls?: string; setId?: string; bonus: Partial<Record<'atk' | 'hp' | 'def' | 'spd', number>>; desc: string; }

export interface ArtifactDef {
  id: string;
  name: string;
  rarity: Rarity;
  icon: string;
  desc: string;
  bonusText: string;
  combatBonus: number; // % damage dealt
  resourceBonus: number; // % production
  combineWith?: string;
}

export interface OwnedArtifact {
  artifactId: string;
  level: number;
  equippedTo: string | null; // hero uid
}

export interface TechDef {
  id: string;
  name: string;
  category: string;
  desc: string;
  icon: string;
  cost: Cost[];
  seconds: number;
  maxLevel: number;
  requires?: string;
  effectText: string;
}

export type ShipKind =
  | 'Scout' | 'Fighter' | 'Cruiser' | 'Battleship' | 'Carrier' | 'Exploration Vessel' | 'Resource Ship' | 'Dimensional Ship';

export interface ShipDef {
  id: string;
  name: string;
  kind: ShipKind;
  desc: string;
  icon: string;
  cost: Cost[];
  seconds: number;
  power: number;
  role: string;
}

export interface RealmDef {
  id: string;
  name: string;
  tagline: string;
  desc: string;
  icon: string;
  sky: [string, string];
  ground: string;
  accent: string;
  specialty: ResourceId;
  unlockText: string;
  unlock: (s: GameState) => boolean;
  enemies: { name: string; emoji: string; power: number }[];
  boss: { name: string; emoji: string; power: number };
}

export interface PlanetDef {
  id: string;
  realmId: string;
  name: string;
  kind: string;
  desc: string;
  specialty: ResourceId;
  difficulty: number; // 1..10
  colonizeCost: Cost[];
  exploreReward: Cost[];
  population: string;
}

export interface MissionDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
  kind: 'campaign' | 'daily' | 'empire' | 'hero' | 'research' | 'combat' | 'exploration';
  stat: StatKey;
  target: number;
  rewards: Cost[];
  xp: number;
  chapter?: number;
}

export type StatKey =
  | 'buildingsBuilt' | 'buildingsUpgraded' | 'heroesRecruited' | 'battlesWon' | 'battlesFought'
  | 'researchDone' | 'shipsBuilt' | 'planetsExplored' | 'coloniesFounded' | 'artifactsFound'
  | 'resourcesCollected' | 'heroLevels' | 'alliancePoints';

export type Stats = Record<StatKey, number>;

export interface CombatUnit {
  name: string;
  emoji: string;
  color: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  skillName: string;
  passiveKind?: string;
  quip?: string;
  heroClass?: string; // for class-counter damage in simulateBattle
  side: 'player' | 'enemy';
  heroUid?: string;
  comboWith?: string; // heroUid of combo partner (Infinite Multiverse M3)
  comboName?: string;
  // Supreme combat kit runtime state (v25) — absent on kit-less units (legacy behavior)
  kit?: KitDef;
  kitS2?: boolean; kitS3?: boolean; kitUlt?: boolean; ultEmpowered?: boolean;
  energy?: number; shield?: number;
  vulnRounds?: number; weakRounds?: number; dotAmt?: number; dotRounds?: number;
  dodgeBuff?: number; counterFlag?: number; buffRounds?: number; buffPct?: number;
  usedSignature?: boolean; usedDefensive?: boolean; usedUlt?: boolean; usedRevive?: boolean;
  formActive?: boolean; formName?: string; deathCheated?: boolean; mechStacks?: number; atkCount?: number;
  dna?: string[];
}

export interface BattleLogLine { round: number; text: string; }

export interface BattleResult {
  win: boolean;
  rounds: number;
  log: BattleLogLine[];
  playerSurvivors: CombatUnit[];
  enemySurvivors: CombatUnit[];
  xpGained: number;
  /** Full rosters at battle start (for animated HP bars in the battle view). */
  playerUnits?: CombatUnit[];
  enemyUnits?: CombatUnit[];
  /** HP after each log line, aligned with `log` — drives the live health bars. */
  snapshots?: { p: number[]; e: number[] }[];
}

export type CommanderSpec = 'assault' | 'guardian' | 'logistics' | 'exploration' | 'interception' | 'veteran';
export interface CommanderDef { id: string; name: string; title: string; spec: CommanderSpec; icon: string; desc: string; }
export interface FleetGroup { id: string; name: string; ships: Record<string, number>; commanderId: string; formation: string; availableAt: number; }
export interface BattleHistoryEntry { date: string; kind: string; enemy: string; playerPower: number; enemyPower: number; win: boolean; summary: string; }

export interface SagaState { chapter: number; stage: 'objective' | 'boss' | 'decision' | 'done'; decisions: Record<string, string>; bossesDefeated: string[]; ending: string; }
export interface SagaBossDef { id: string; name: string; emoji: string; color: string; power: number; skillName: string; desc: string; adds: { name: string; emoji: string; mult: number }[]; }
export interface SagaEffects { credits?: number; darkEnergy?: number; fragments?: number; rareMatter?: number; titanium?: number; crystals?: number; energy?: number; relAll?: number; civRel?: [string, number]; nemesisMult?: number; sacrificeColony?: boolean; }
export interface SagaOptionDef { id: string; label: string; harmony: number; blurb: string; effectText: string; effects: SagaEffects; }
export interface SagaChapterDef { id: string; title: string; lore: string; objective: { kind: 'explored' | 'colonies' | 'artifacts' | 'bossRush' | 'conquest'; target: number; label: string }; bossId: string; decision?: { prompt: string; options: SagaOptionDef[] }; }

export interface PlanetDev { tier: number; specialization: string; population: number; happiness: number; defense: number; surveyed: boolean; tradeRoute: string; }

export interface GameState {
  version: number;
  playerName: string;
  commanderLevel: number;
  commanderXp: number;
  resources: Resources;
  capacityBonus: Resources; // computed cache mirrored for UI; engine recomputes authoritatively
  buildings: PlacedBuilding[];
  terrain: TerrainKind[]; // GRID*GRID row-major
  heroes: OwnedHero[];
  team: string[]; // hero uids, max 3
  artifacts: OwnedArtifact[];
  tech: Record<string, number>; // tech id -> level
  researchQueue: { techId: string; endsAt: number } | null;
  ships: Record<string, number>; // ship id -> count
  shipyardQueue: { shipId: string; endsAt: number } | null;
  unlockedRealms: string[];
  colonies: string[]; // planet ids
  exploredPlanets: string[];
  realmProgress: Record<string, number>; // realm id -> campaign node cleared count
  claimedMissions: string[];
  stats: Stats;
  dailyKey: string; // yyyy-mm-dd for daily reset
  dailyClaimBaseline: Stats; // snapshot at day start so dailies measure today's delta
  eventClaimedKey: string;
  nemesis: NemesisState;
  chronicle: string[]; // World Memory: newest-first key events (capped)
  journal: JournalEntry[]; // exploration discoveries, newest-first (capped)
  galCivs: GalCiv[]; // V12 NPC civilization simulation (local, deterministic)
  galDay: number; // last simulated galactic day index
  planetOwners: Record<string, string>; // planetId -> civId | 'player'
  fleetUpgrades: Record<string, number>; // shipId -> upgrade level 0..5
  formation: string; // 'balanced' | 'assault' | 'guardian' | 'pincer' | 'screen'
  commanders: Record<string, { level: number; xp: number }>; // recruited commanders -> progression
  mainCommander: string; // commander id commanding the reserve/main fleet ('' = none)
  fleetReadiness: number; // 0..100 — operational readiness; drains in operations, regens over time
  fleetGroups: FleetGroup[]; // detached squadrons on missions (V13)
  battleHistory: BattleHistoryEntry[]; // newest-first (capped 30)
  proceduralPlanets: ProceduralPlanet[]; // deep-scan discoveries (V16)
  legacy: { shards: number; ascensions: number };
  projects: Record<string, number>; // megastructure id -> completed stages
  bossRushStage: number;
  saga: SagaState; // V15 Ancient Entity Saga progression (persists across ascensions)
  planetDev: Record<string, PlanetDev>; // V16 per-colony development (lazy defaults for older colonies)
  heroLoyalty: Record<string, number>; // V17 hero uid -> loyalty 0..100 (default 50)
  favHeroes: string[]; // hero sprint: favorited hero uids
  bondXp: Record<string, number>; // pairKey heroIdA|heroIdB -> relationship XP (M3)
  council: Record<string, string>; // role -> heroUid (M4)
  heroQuests: Record<string, number>; // heroId -> personal quest chapter reached (M4)
  equipment: OwnedItem[]; // legendary equipment inventory (M4)
  heroNemesis: Record<string, HeroNemesisTrack>; // per-hero nemesis tracks (M3)
  councilCd: Record<string, number>; // council decision cooldowns (M4)
  tourneyStage: number; // personal tournament round 0=idle, 1..3 (M4)
  tourneyHero: string; // uid entered in the tournament (M4)
  councilChair: string; // V17 Galactic Council chair: 'player' | civId | '' (none yet)
  lastElectionDay: number;
  alliance: { name: string; level: number; points: number } | null;
  onboarding?: { done: boolean }; // v27 empire onboarding (absent on old saves -> treated as not done)
  lastSeenAt: number;
  createdAt: number;
  settings: { sound: boolean; music: boolean; animations: boolean; graphics: GraphicsQuality; volumeSfx: number; volumeMusic: number };
  nextUid: number;
}

export const GRID = 16;
export interface GalCiv {
  id: string; name: string; stance: string; realmId: string;
  power: number; economy: number; tech: number; territory: number;
  rel: number; tradePact: boolean; ally: boolean; rival: boolean;
  history: string[];
}

export interface ProceduralPlanet {
  id: string; name: string; kind: string; desc: string; realmId: string;
  specialty: ResourceId; difficulty: number; population: string;
  hazard: string; history: string; colonizeCost: Cost[]; exploreReward: Cost[];
}

export interface JournalEntry { planetId: string; date: string; kind: string; text: string }

export interface NemesisState {
  name: string; title: string; power: number;
  wins: number; losses: number; streak: number;
  lastResult: 'win' | 'loss' | null;
}

export interface HeroBond {
  a: string; b: string; kind: 'bond' | 'rival';
  name: string; text: string; atkPct: number; hpPct: number;
}

export const SAVE_KEY = 'multiverse-war-save-v1';
export const SAVE_BACKUP_KEY = 'multiverse-war-save-v1-backup'; // previous known-good save (rotated on each persist)
