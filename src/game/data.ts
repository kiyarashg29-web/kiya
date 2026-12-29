import type {
  AcademyActivity, ArtifactDef, AwakeningDef, BuildingDef, CommanderDef, CouncilRoleDef, EquipmentDef, FusionDef, HeroDef, KitDef, KitForm, MissionDef, PlanetDef, RealmDef, SagaBossDef, SagaChapterDef, ShipDef, TalentDef, VariantDef, StatKey, Stats, TechDef, HeroBond, Cost } from './types';

export const RESOURCE_META: Record<string, { name: string; icon: string; color: string }> = {
  energy: { name: 'Energy', icon: '⚡', color: '#facc15' },
  credits: { name: 'Credits', icon: '⬢', color: '#4ade80' },
  titanium: { name: 'Titanium', icon: '▲', color: '#94a3b8' },
  crystals: { name: 'Crystals', icon: '◆', color: '#22d3ee' },
  rareMatter: { name: 'Rare Matter', icon: '✦', color: '#c084fc' },
  darkEnergy: { name: 'Dark Energy', icon: '●', color: '#818cf8' },
  fragments: { name: 'Ancient Fragments', icon: '✧', color: '#fbbf24' },
};

const c = (resource: BuildingDef['baseCost'][number]['resource'], amount: number) => ({ resource, amount });

export const BUILDINGS: BuildingDef[] = [
  { id: 'core', name: 'Empire Core', desc: 'The beating heart of your civilization. Raises storage and unlocks stronger tiers of everything.', icon: '🏛️', color: '#38bdf8', maxLevel: 10, buildSeconds: 30, baseCost: [c('credits', 0)], production: { credits: 0.6 }, capacity: { energy: 400, credits: 400, titanium: 300, crystals: 200 }, defense: 10, bonusText: '+storage, +credits' },
  { id: 'reactor', name: 'Energy Reactor', desc: 'Fuses exotic particles into raw power for your cities, ships and portals.', icon: '⚛️', color: '#facc15', maxLevel: 10, buildSeconds: 12, baseCost: [c('credits', 60), c('titanium', 20)], production: { energy: 1.2 }, capacity: { energy: 250 }, bonusText: '+Energy /s' },
  { id: 'extractor', name: 'Resource Extractor', desc: 'Deep-core drills harvest titanium veins across the continent.', icon: '⛏️', color: '#94a3b8', maxLevel: 10, buildSeconds: 12, baseCost: [c('credits', 80), c('energy', 40)], production: { titanium: 0.7 }, bonusText: '+Titanium /s' },
  { id: 'crystal', name: 'Crystal Collector', desc: 'Harmonic arrays resonate with crystal fields and coax out pure shards.', icon: '🔮', color: '#22d3ee', maxLevel: 10, buildSeconds: 14, baseCost: [c('titanium', 60), c('energy', 60)], production: { crystals: 0.45 }, capacity: { crystals: 150 }, bonusText: '+Crystals /s' },
  { id: 'refinery', name: 'Titanium Refinery', desc: 'Void-forge smelting turns raw ore into starship-grade titanium alloys.', icon: '🏭', color: '#a8a29e', maxLevel: 10, buildSeconds: 16, baseCost: [c('credits', 150), c('titanium', 120)], production: { credits: 0.9, titanium: 0.25 }, bonusText: '+Credits & Titanium /s' },
  { id: 'vault', name: 'Resource Vault', desc: 'Anti-gravity vaults keep your treasury safe across dimensions.', icon: '🗄️', color: '#fbbf24', maxLevel: 10, buildSeconds: 12, baseCost: [c('titanium', 80), c('credits', 100)], capacity: { credits: 600, titanium: 400, crystals: 300, rareMatter: 120 }, bonusText: '+All storage' },
  { id: 'habitat', name: 'Habitat', desc: 'Arcology homes for citizens, engineers and crew. More homes, faster growth.', icon: '🏡', color: '#4ade80', maxLevel: 10, buildSeconds: 10, baseCost: [c('credits', 70), c('energy', 30)], housing: 12, production: { credits: 0.35 }, bonusText: '+12 housing, +Credits' },
  { id: 'lab', name: 'Research Laboratory', desc: 'Scientists here unravel dimensional physics, one hypothesis at a time.', icon: '🧪', color: '#a78bfa', maxLevel: 10, buildSeconds: 18, baseCost: [c('credits', 200), c('crystals', 60)], production: { rareMatter: 0.08 }, bonusText: 'Required for advanced tech · +Rare Matter' },
  { id: 'barracks', name: 'Barracks', desc: 'Trains citadel guards and expeditionary soldiers who defend your worlds.', icon: '🛡️', color: '#f87171', maxLevel: 10, buildSeconds: 14, baseCost: [c('credits', 120), c('titanium', 80)], defense: 25, bonusText: '+Defense power' },
  { id: 'defense', name: 'Defense Tower', desc: 'Lance turrets track hostiles from orbit to ground with surgical precision.', icon: '🗼', color: '#fb923c', maxLevel: 10, buildSeconds: 14, baseCost: [c('titanium', 140), c('energy', 100)], defense: 45, bonusText: '+Defense power' },
  { id: 'shield', name: 'Shield Generator', desc: 'A planetary bubble that absorbs dimensional storms and orbital fire.', icon: '🔵', color: '#60a5fa', maxLevel: 10, buildSeconds: 20, baseCost: [c('energy', 250), c('crystals', 120)], defense: 60, production: { energy: 0.3 }, bonusText: '+Defense, +Energy' },
  { id: 'spaceport', name: 'Spaceport', desc: 'Launch pads, dry-docks and customs for your growing starfleet.', icon: '🚀', color: '#e2e8f0', maxLevel: 10, buildSeconds: 22, baseCost: [c('titanium', 250), c('credits', 300)], bonusText: 'Required to build ships' },
  { id: 'portal', name: 'Interdimensional Portal', desc: 'A stable wormhole gate. Every realm beyond begins here.', icon: '🌀', color: '#c084fc', maxLevel: 10, buildSeconds: 26, baseCost: [c('crystals', 200), c('rareMatter', 40), c('energy', 300)], bonusText: 'Unlocks Rimefall · +realm access' },
  { id: 'trade', name: 'Trading Center', desc: 'Brokers, AI merchants and smugglers turn surplus into pure profit.', icon: '⚖️', color: '#34d399', maxLevel: 10, buildSeconds: 15, baseCost: [c('credits', 180), c('titanium', 60)], production: { credits: 1.4 }, bonusText: '+Credits /s' },
  { id: 'academy', name: 'Hero Academy', desc: 'Where legends train. Required to evolve heroes beyond 2 stars.', icon: '🎓', color: '#f472b6', maxLevel: 10, buildSeconds: 20, baseCost: [c('credits', 250), c('crystals', 100)], bonusText: 'Hero evolution · +hero XP rate' },
  { id: 'fleetcmd', name: 'Fleet Command Center', desc: 'Holo-tables chart every ship, sector and invasion corridor.', icon: '🛰️', color: '#38bdf8', maxLevel: 10, buildSeconds: 24, baseCost: [c('credits', 400), c('titanium', 300), c('energy', 200)], bonusText: 'Fleet power bonus' },
  { id: 'embassy', name: 'Embassy', desc: 'Diplomats weave alliances with free cities across the multiverse.', icon: '🏰', color: '#fde68a', maxLevel: 10, buildSeconds: 18, baseCost: [c('credits', 220), c('crystals', 50)], production: { credits: 0.5 }, bonusText: 'Alliance level · +Credits' },
  { id: 'observatory', name: 'Artifact Observatory', desc: 'Telescopes that stare between realities, hunting lost relics.', icon: '🔭', color: '#93c5fd', maxLevel: 10, buildSeconds: 24, baseCost: [c('crystals', 180), c('rareMatter', 30)], production: { fragments: 0.05 }, bonusText: '+Fragments /s, artifact finds' },
];

export const buildingDef = (id: string) => BUILDINGS.find((b) => b.id === id)!;

export interface HeroTemplate {
  id: string; name: string; title: string; rarity: HeroDef['rarity']; heroClass: string;
  color: string; emoji: string; backstory: string; skillName: string; skillText: string;
  base: HeroDef['base']; synergyTag: string;
}
const H = (h: HeroTemplate): HeroDef => h;

export const HEROES: HeroDef[] = [
  H({ id: 'kael', name: 'Kael Thorn', title: 'Last Warden of Verdance', rarity: 'Common', heroClass: 'Warrior', color: '#4ade80', emoji: '⚔️', backstory: 'A moss-armored knight who defended the World-Tree gates for a century before the Sunder came.', skillName: 'Verdant Slash', skillText: 'Heavy strike restoring 10% HP.', base: { hp: 150, atk: 16, def: 8, spd: 9 }, synergyTag: 'verdance' }),
  H({ id: 'sister', name: 'Sister Mira', title: 'Lantern Keeper', rarity: 'Common', heroClass: 'Support', color: '#fde68a', emoji: '🏮', backstory: 'She carries a lantern lit from the first star ever seen, and it has never once gone out.', skillName: 'Mending Light', skillText: 'Heals the weakest ally.', base: { hp: 110, atk: 10, def: 6, spd: 12 }, synergyTag: 'verdance' }),
  H({ id: 'drex', name: 'Drex Vale', title: 'Rim Scout', rarity: 'Uncommon', heroClass: 'Assassin', color: '#94a3b8', emoji: '🗡️', backstory: 'A smuggler who mapped uncharted rifts in a patched-together pod and lived to brag about it.', skillName: 'Rift Stab', skillText: 'Strike ignoring half defense.', base: { hp: 115, atk: 22, def: 5, spd: 16 }, synergyTag: 'orrery' }),
  H({ id: 'tova', name: 'Tova Rime', title: 'Frostward Captain', rarity: 'Uncommon', heroClass: 'Defender', color: '#7dd3fc', emoji: '❄️', backstory: 'Third-generation guard of Rimefall’s ice walls on the longest night of the year, every year.', skillName: 'Glacier Guard', skillText: 'Taunts enemies and gains shield HP.', base: { hp: 210, atk: 13, def: 15, spd: 8 }, synergyTag: 'rimefall' }),
  H({ id: 'ignis', name: 'Ignis Cor', title: 'Ember Prophet', rarity: 'Rare', heroClass: 'Mage', color: '#fb923c', emoji: '🔥', backstory: 'He heard the volcano of Cindermaw speak his name and has translated fire ever since.', skillName: 'Pyre Nova', skillText: 'Big damage to all enemies.', base: { hp: 130, atk: 28, def: 7, spd: 11 }, synergyTag: 'cindermaw' }),
  H({ id: 'pelagia-princess', name: 'Nerys Pel', title: 'Tide Princess', rarity: 'Rare', heroClass: 'Support', color: '#2dd4bf', emoji: '🌊', backstory: 'Heir to Pelagia’s coral throne who traded a crown for a harpoon and a cause.', skillName: 'Tidal Mend', skillText: 'Heals all allies.', base: { hp: 135, atk: 15, def: 9, spd: 13 }, synergyTag: 'pelagia' }),
  H({ id: 'orun', name: 'Orun-9', title: 'Clockwork Saint', rarity: 'Rare', heroClass: 'Engineer', color: '#fbbf24', emoji: '⚙️', backstory: 'Built by the Orrery monks, reprogrammed by curiosity. Now repairs gods and toasters alike.', skillName: 'Overclock', skillText: 'Ally attacks twice this round.', base: { hp: 160, atk: 17, def: 12, spd: 14 }, synergyTag: 'orrery' }),
  H({ id: 'vex', name: 'Vex Sunder', title: 'Ruin Diver', rarity: 'Epic', heroClass: 'Assassin', color: '#c084fc', emoji: '🌑', backstory: 'She loots dead realities for a living and every relic she sells tells a civilization’s last story.', skillName: 'Entropy Cut', skillText: 'Massive damage, lower defense.', base: { hp: 170, atk: 38, def: 9, spd: 18 }, synergyTag: 'sunder' }),
  H({ id: 'brannok', name: 'Commander Brannok', title: 'Iron Duumvir', rarity: 'Epic', heroClass: 'Commander', color: '#f87171', emoji: '🎖️', backstory: 'Survived the fall of three capitals and still arrives on time, polished boots first.', skillName: 'Rally Banner', skillText: 'All allies +ATK for 2 rounds.', base: { hp: 260, atk: 24, def: 18, spd: 10 }, synergyTag: 'command' }),
  H({ id: 'lyra', name: 'Lyra Void', title: 'Starless Oracle', rarity: 'Epic', heroClass: 'Mage', color: '#818cf8', emoji: '🔮', backstory: 'Blind since birth, sighted across dimensions. She predicts invasions the way sailors read clouds.', skillName: 'Void Sight', skillText: 'Reveals weakness: enemy takes +30% damage.', base: { hp: 150, atk: 34, def: 8, spd: 13 }, synergyTag: 'sunder' }),
  H({ id: 'azura', name: 'Azura Prime', title: 'First Commander of Orrery', rarity: 'Legendary', heroClass: 'Commander', color: '#38bdf8', emoji: '👑', backstory: 'The first mortal to sail the Orrery’s celestial rings and return with a fleet — and opinions.', skillName: 'Orrery Decree', skillText: 'Team-wide buff + strike.', base: { hp: 320, atk: 36, def: 22, spd: 14 }, synergyTag: 'orrery' }),
  H({ id: 'solgard', name: 'Solgard', title: 'Dawnbreaker', rarity: 'Legendary', heroClass: 'Warrior', color: '#facc15', emoji: '☀️', backstory: 'A knight of Pelagia who carries a piece of her drowned sun in a glass gauntlet.', skillName: 'Dawnbreaker', skillText: 'Kill blow strike + self heal.', base: { hp: 340, atk: 42, def: 20, spd: 12 }, synergyTag: 'pelagia' }),
  H({ id: 'yemaja', name: 'Yemaja Deep', title: 'Mother of Currents', rarity: 'Legendary', heroClass: 'Support', color: '#2dd4bf', emoji: '🐚', backstory: 'An ancient tide-spirit who remembers every ocean that ever drowned a world.', skillName: 'World Tide', skillText: 'Huge heal + cleanse.', base: { hp: 280, atk: 20, def: 16, spd: 15 }, synergyTag: 'pelagia' }),
  H({ id: 'khar', name: 'Khar-Maw', title: 'The Unburnt', rarity: 'Mythic', heroClass: 'Warrior', color: '#ef4444', emoji: '🌋', backstory: 'Forged in Cindermaw’s heart, he considers lava a personality trait and mountains a warm-up.', skillName: 'Heart of the Maw', skillText: 'Enormous strike, burns attacker.', base: { hp: 520, atk: 62, def: 30, spd: 13 }, synergyTag: 'cindermaw' }),
  H({ id: 'the-archivist', name: 'The Archivist', title: 'Keeper of Dead Names', rarity: 'Mythic', heroClass: 'Mage', color: '#a78bfa', emoji: '📚', backstory: 'It has catalogued every civilization that ever fell in Sunder — including ones that haven’t yet.', skillName: 'Final Page', skillText: 'Damage scales with rounds elapsed.', base: { hp: 360, atk: 58, def: 14, spd: 16 }, synergyTag: 'sunder' }),
  H({ id: 'aurelion', name: 'Aurelion', title: 'Throne of First Light', rarity: 'Mythic', heroClass: 'Defender', color: '#fde68a', emoji: '✨', backstory: 'A living constellation who swore to guard the last unbroken realm with his whole sky.', skillName: 'Constellation Wall', skillText: 'Team shield + counterstrike.', base: { hp: 640, atk: 40, def: 44, spd: 10 }, synergyTag: 'verdance' }),
  H({ id: 'nyx', name: 'Nyx-Prime', title: 'Between-Star Entity', rarity: 'Cosmic', heroClass: 'Cosmic Entity', color: '#e879f9', emoji: '🌌', backstory: 'Not born, not built — assembled accidentally when six portals sneezed at once. Still deciding what to be.', skillName: 'Reality Unravel', skillText: 'Decimates one enemy, heals team.', base: { hp: 700, atk: 80, def: 28, spd: 20 }, synergyTag: 'cosmic' }),
  H({ id: 'omnimother', name: 'Omnimother', title: 'Seed of All Realms', rarity: 'Cosmic', heroClass: 'Support', color: '#f0abfc', emoji: '🌸', backstory: 'Every Verdance World-Tree dreams of her. She dreams of gardens large enough for everyone.', skillName: 'Genesis Bloom', skillText: 'Full-team revive burst + damage.', base: { hp: 600, atk: 55, def: 32, spd: 17 }, synergyTag: 'cosmic' }),
];
export const heroDef = (id: string) => ALL_HEROES.find((h) => h.id === id) ?? FUSIONS.find((f) => f.def.id === id)?.def ?? VARIANTS.find((v) => v.def.id === id)!.def;
export const RARITY_WEIGHT: Record<string, number> = { Common: 42, Uncommon: 26, Rare: 17, Epic: 9, Legendary: 4, Mythic: 1.5, Cosmic: 0.5 };
export const RARITY_COLOR: Record<string, string> = { Common: '#9ca3af', Uncommon: '#4ade80', Rare: '#38bdf8', Epic: '#c084fc', Legendary: '#f59e0b', Mythic: '#ef4444', Cosmic: '#e879f9' };

export const ARTIFACTS: ArtifactDef[] = [
  { id: 'heart-tree', name: 'Heart of the World-Tree', rarity: 'Epic', icon: '🌳', desc: 'A seed that grows toward healthier realities.', bonusText: '+20% production', combatBonus: 5, resourceBonus: 20 },
  { id: 'rime-core', name: 'Eternal Rime Core', rarity: 'Rare', icon: '❄️', desc: 'Ice that never melts, powered by a captured winter.', bonusText: '+15% defense stats', combatBonus: 12, resourceBonus: 0 },
  { id: 'maw-ember', name: 'Ember of the Maw', rarity: 'Rare', icon: '🔥', desc: 'A coal from Cindermaw’s first eruption.', bonusText: '+15% damage', combatBonus: 15, resourceBonus: 0 },
  { id: 'sunder-key', name: 'Key to the Sunder', rarity: 'Epic', icon: '🗝️', desc: 'Opens doors that used to be whole worlds.', bonusText: '+12% damage, +10% production', combatBonus: 12, resourceBonus: 10 },
  { id: 'tide-crown', name: 'Crown of Drowned Kings', rarity: 'Legendary', icon: '👑', desc: 'Pelagia’s crown, heavy with every tide that ever bowed.', bonusText: '+25% damage, +15% production', combatBonus: 25, resourceBonus: 15 },
  { id: 'orrery-heart', name: 'Orrery Heart', rarity: 'Legendary', icon: '🪐', desc: 'A miniature star system that ticks like a clock.', bonusText: '+20% damage, +25% production', combatBonus: 20, resourceBonus: 25, combineWith: 'rime-core' },
  { id: 'void-lens', name: 'The Void Lens', rarity: 'Mythic', icon: '👁️', desc: 'See the cracks between realities before they see you.', bonusText: '+35% damage', combatBonus: 35, resourceBonus: 5 },
  { id: 'first-star', name: 'Chunk of the First Star', rarity: 'Mythic', icon: '⭐', desc: 'Older than light. Warmer than hope.', bonusText: '+30% production, +15% damage', combatBonus: 15, resourceBonus: 30 },
  { id: 'seed-omega', name: 'Seed Omega', rarity: 'Cosmic', icon: '🌌', desc: 'Plant it and a garden universe grows. Probably.', bonusText: '+50% all bonuses', combatBonus: 40, resourceBonus: 50 },
  { id: 'veshkaar-choir', name: 'Choir of the Drowned Harmonic', rarity: 'Cosmic', icon: '🎶', desc: 'The last note of Veshkaar, kept humming in a reliquary of dark glass. Worlds ended listening to it; yours learned to harmonize.', bonusText: '+25% damage, +15% production', combatBonus: 25, resourceBonus: 15 },
  { id: 'iron-ledger', name: 'Ledger of the Iron Duumvir', rarity: 'Uncommon', icon: '📖', desc: 'Every expense accounted. Every debt remembered.', bonusText: '+10% production', combatBonus: 0, resourceBonus: 10 },
  { id: 'lantern', name: 'Sister Mira’s Lantern', rarity: 'Uncommon', icon: '🏮', desc: 'It has never gone out. Neither has she.', bonusText: '+8% HP in combat', combatBonus: 8, resourceBonus: 5 },
  { id: 'rift-compass', name: 'Rift Compass', rarity: 'Rare', icon: '🧭', desc: 'Points at treasure, trouble, and occasionally itself.', bonusText: '+12% production', combatBonus: 4, resourceBonus: 12 },
];
export const artifactDef = (id: string) => ARTIFACTS.find((a) => a.id === id)!;

export const TECHS: TechDef[] = [
  { id: 'energy-1', name: 'Efficient Plasma Cells', category: 'Energy', icon: '🔋', desc: 'Plasma cells that sip instead of gulp.', cost: [c('credits', 150), c('energy', 100)], seconds: 45, maxLevel: 5, effectText: '+15% Energy production / level' },
  { id: 'energy-2', name: 'Zero-Point Tap', category: 'Energy', icon: '⚛️', desc: 'Draw power from vacuum fluctuation itself.', cost: [c('crystals', 150), c('rareMatter', 30)], seconds: 120, maxLevel: 3, requires: 'energy-1', effectText: '+40% Energy / level' },
  { id: 'mil-1', name: 'Rifled Lance Doctrine', category: 'Military', icon: '🎯', desc: 'Standardized drills for every legion.', cost: [c('credits', 200), c('titanium', 100)], seconds: 60, maxLevel: 5, effectText: '+8% hero damage / level' },
  { id: 'mil-2', name: 'Siege Calculus', category: 'Military', icon: '♟️', desc: 'War-gaming so thorough the enemy loses twice.', cost: [c('titanium', 300), c('crystals', 120)], seconds: 150, maxLevel: 3, requires: 'mil-1', effectText: '+14% hero damage / level' },
  { id: 'eco-1', name: 'Automated Markets', category: 'Economy', icon: '🤖', desc: 'Trading bots that never sleep, haggle, or panic.', cost: [c('credits', 250)], seconds: 50, maxLevel: 5, effectText: '+12% Credits / level' },
  { id: 'eco-2', name: 'Matter Duplication', category: 'Economy', icon: '✂️', desc: 'Legal loophole in thermodynamics, exploited politely.', cost: [c('rareMatter', 60), c('crystals', 200)], seconds: 180, maxLevel: 3, requires: 'eco-1', effectText: '+20% all production / level' },
  { id: 'exp-1', name: 'Deep Rift Charts', category: 'Exploration', icon: '🗺️', desc: 'Maps of places that move when unobserved.', cost: [c('crystals', 100), c('credits', 200)], seconds: 60, maxLevel: 5, effectText: '+15% exploration rewards / level' },
  { id: 'exp-2', name: 'Anomaly Sniffers', category: 'Exploration', icon: '👃', desc: 'Probes that follow the smell of destiny and loot.', cost: [c('rareMatter', 40), c('energy', 300)], seconds: 140, maxLevel: 3, requires: 'exp-1', effectText: '+25% exploration rewards / level' },
  { id: 'dim-1', name: 'Portal Stabilizers', category: 'Dimensional Technology', icon: '🌀', desc: 'Stops portals from tasting their travelers.', cost: [c('crystals', 250), c('rareMatter', 50)], seconds: 110, maxLevel: 3, effectText: 'Unlocks Pelagia (portal req. eased) +Dark Energy' },
  { id: 'dim-2', name: 'Reality Anchors', category: 'Dimensional Technology', icon: '⚓', desc: 'Anchor a dimension so it stops drifting away.', cost: [c('darkEnergy', 80), c('rareMatter', 80)], seconds: 240, maxLevel: 3, requires: 'dim-1', effectText: '+Dark Energy trickle, unlocks Orrery' },
  { id: 'fleet-1', name: 'Void Hull Plating', category: 'Fleet Technology', icon: '🚀', desc: 'Hull alloy that laughs at vacuum and micrometeorites.', cost: [c('titanium', 300), c('credits', 250)], seconds: 80, maxLevel: 5, effectText: '+10% fleet power / level' },
  { id: 'fleet-2', name: 'Jump-Lane Beacons', category: 'Fleet Technology', icon: '📡', desc: 'Lighthouses between stars for very impatient ships.', cost: [c('energy', 400), c('crystals', 150)], seconds: 160, maxLevel: 3, requires: 'fleet-1', effectText: '+20% fleet power / level' },
  { id: 'def-1', name: 'Reactive Shield Weave', category: 'Defense', icon: '🛡️', desc: 'Shields that learn from every hit they take.', cost: [c('energy', 200), c('titanium', 150)], seconds: 70, maxLevel: 5, effectText: '+10% defense power / level' },
  { id: 'def-2', name: 'Orbital Lance Grid', category: 'Defense', icon: '🛰️', desc: 'A constellation of polite, very large guns.', cost: [c('titanium', 400), c('darkEnergy', 40)], seconds: 180, maxLevel: 3, requires: 'def-1', effectText: '+25% defense / level' },
  { id: 'anc-1', name: 'Glyph Decryption', category: 'Ancient Technology', icon: '🗿', desc: 'Reading the multiverse’s oldest handwriting.', cost: [c('fragments', 30), c('rareMatter', 30)], seconds: 130, maxLevel: 5, effectText: '+8% artifact power / level' },
  { id: 'anc-2', name: 'Echo Engines', category: 'Ancient Technology', icon: '🔔', desc: 'Engines powered by sounds realities made when they were born.', cost: [c('fragments', 80), c('darkEnergy', 60)], seconds: 260, maxLevel: 3, requires: 'anc-1', effectText: '+20% everything / level' },
];
export const techDef = (id: string) => TECHS.find((t) => t.id === id)!;

export const SHIPS: ShipDef[] = [
  { id: 'scout', name: 'Wisp Scout', kind: 'Scout', icon: '🛸', desc: 'Fast, fragile, flirting with every anomaly it meets.', cost: [c('titanium', 60), c('energy', 40)], seconds: 15, power: 12, role: 'Exploration +5% rewards each' },
  { id: 'fighter', name: 'Lance Fighter', kind: 'Fighter', icon: '✈️', desc: 'A spear with a pilot’s seat welded on.', cost: [c('titanium', 120), c('credits', 100)], seconds: 25, power: 30, role: 'Frontline striker' },
  { id: 'cruiser', name: 'Aurora Cruiser', kind: 'Cruiser', icon: '🚢', desc: 'Named for the lights it makes when it wins.', cost: [c('titanium', 300), c('crystals', 80)], seconds: 45, power: 75, role: 'Balanced warship' },
  { id: 'battleship', name: 'Monolith Battleship', kind: 'Battleship', icon: '🛡️', desc: 'Less a ship, more a moving argument.', cost: [c('titanium', 700), c('rareMatter', 60)], seconds: 90, power: 190, role: 'Heavy bombardment' },
  { id: 'carrier', name: 'Hive Carrier', kind: 'Carrier', icon: '🐝', desc: 'Carries fighters, drones, and strong opinions.', cost: [c('titanium', 900), c('energy', 500), c('crystals', 150)], seconds: 120, power: 260, role: 'Launches fighter swarms' },
  { id: 'explorer', name: 'Cartographer Vessel', kind: 'Exploration Vessel', icon: '🧭', desc: 'Every wall is a chart; every chart is unfinished.', cost: [c('credits', 350), c('crystals', 120)], seconds: 60, power: 45, role: 'Exploration +15% rewards each' },
  { id: 'hauler', name: 'Mule Hauler', kind: 'Resource Ship', icon: '📦', desc: 'Slow, boxy, and richer than it looks.', cost: [c('titanium', 180), c('credits', 200)], seconds: 35, power: 18, role: '+Credits trickle per ship' },
  { id: 'dimensional', name: 'Paradox Ark', kind: 'Dimensional Ship', icon: '🌌', desc: 'Arrives before it departs. Insurance is confused.', cost: [c('rareMatter', 150), c('darkEnergy', 80), c('crystals', 400)], seconds: 180, power: 480, role: 'Reality-grade flagship' },
];
export const shipDef = (id: string) => SHIPS.find((s) => s.id === id)!;

export const COMMANDERS: CommanderDef[] = [
  { id: 'adm-voss', name: 'Kaelith Voss', title: 'Admiral of the Lance', spec: 'assault', icon: '🗡️', desc: 'Assault formations strike +12% harder under Voss. Gains +1% fleet power per level.' },
  { id: 'adm-sen', name: 'Mira Sen', title: 'Guardian Admiral', spec: 'guardian', icon: '🛡️', desc: 'Guardian Shell defense +12% under Sen. Gains +1% defense per level.' },
  { id: 'qm-rill', name: 'Tova Rill', title: 'Quartermaster-General', spec: 'logistics', icon: '📦', desc: 'Fleet upkeep −30%, readiness regenerates twice as fast, maintenance 40% cheaper. +1% upkeep saved per level.' },
  { id: 'adm-marchetti', name: 'Ilo Marchetti', title: 'Pathfinder Admiral', spec: 'exploration', icon: '🧭', desc: 'Deep scans cost 84⚡ instead of 120. Expedition mission rewards +25%. Scales +2% rewards per level.' },
  { id: 'adm-quinn', name: 'Sable Quinn', title: 'Interdiction Admiral', spec: 'interception', icon: '🎯', desc: 'Interception missions gain +15% power, doubled when scouts fly. +1% interception power per level.' },
  { id: 'adm-calloway', name: 'Rex Calloway', title: 'Fleet Veteran', spec: 'veteran', icon: '🎖️', desc: 'All fleets +6% power, any formation. +0.5% per level. A steady, unglamorous edge.' },
];
export const commanderDef = (id: string) => COMMANDERS.find((c) => c.id === id);
export const COMMANDER_RECRUIT_COST: Cost[] = [c('credits', 1200), c('titanium', 150)];

export const REALMS: RealmDef[] = [
  {
    id: 'verdance', name: 'VERDANCE', tagline: 'Ancient living civilization', desc: 'World-Trees the size of continents, cities grown like orchards, and a civilization that remembers being a forest.', icon: '🌳', sky: ['#052e16', '#14532d'], ground: '#166534', accent: '#4ade80', specialty: 'crystals',
    unlockText: 'Starting realm', unlock: () => true,
    enemies: [{ name: 'Thorn Revenant', emoji: '🌿', power: 40 }, { name: 'Sapling Tyrant', emoji: '🌱', power: 70 }, { name: 'Root Horror', emoji: '🪵', power: 120 }],
    boss: { name: 'The Elder Root', emoji: '🌲', power: 220 },
  },
  {
    id: 'rimefall', name: 'RIMEFALL', tagline: 'Frozen dimensional world', desc: 'An endless winter where auroras freeze mid-sky and cities huddle inside icebergs that drift between realms.', icon: '❄️', sky: ['#082f49', '#0c4a6e'], ground: '#7dd3fc', accent: '#7dd3fc', specialty: 'titanium',
    unlockText: 'Requires Interdimensional Portal', unlock: (s) => s.buildings.some((b) => b.typeId === 'portal' && b.status === 'active'),
    enemies: [{ name: 'Frost Revenant', emoji: '🥶', power: 110 }, { name: 'Aurora Whelp', emoji: '🌌', power: 150 }, { name: 'Glacier Tyrant', emoji: '🧊', power: 210 }],
    boss: { name: 'The Long Winter', emoji: '👑', power: 380 },
  },
  {
    id: 'cindermaw', name: 'CINDERMAW', tagline: 'Volcanic realm', desc: 'A world of magma seas and obsidian forges where blacksmiths pray to eruptions and everything is either lava or lunch.', icon: '🌋', sky: ['#450a0a', '#7f1d1d'], ground: '#991b1b', accent: '#fb923c', specialty: 'titanium',
    unlockText: 'Clear Verdance campaign (node 5) + commander level 3', unlock: (s) => (s.realmProgress['verdance'] ?? 0) >= 5 && s.commanderLevel >= 3,
    enemies: [{ name: 'Ember Imp', emoji: '👺', power: 180 }, { name: 'Magma Brute', emoji: '🌋', power: 250 }, { name: 'Ash Phoenix', emoji: '🦅', power: 340 }],
    boss: { name: 'Khar-Maw, the Unburnt', emoji: '🔥', power: 560 },
  },
  {
    id: 'sunder', name: 'SUNDER', tagline: 'Ruined reality', desc: 'A shattered dimension of floating ruins and unpaid echoes, where the Archivist catalogues endings for a living.', icon: '🌑', sky: ['#1e1b4b', '#312e81'], ground: '#4c1d95', accent: '#c084fc', specialty: 'fragments',
    unlockText: 'Clear Rimefall campaign (node 5) + Portal level 2', unlock: (s) => (s.realmProgress['rimefall'] ?? 0) >= 5 && (s.buildings.find((b) => b.typeId === 'portal')?.level ?? 0) >= 2,
    enemies: [{ name: 'Echo Wraith', emoji: '👻', power: 290 }, { name: 'Ruin Golem', emoji: '🗿', power: 390 }, { name: 'Name Thief', emoji: '🎭', power: 500 }],
    boss: { name: 'The Final Page', emoji: '📕', power: 820 },
  },
  {
    id: 'pelagia', name: 'PELAGIA', tagline: 'Oceanic civilization', desc: 'A world-ocean civilization riding living leviathans between coral arcologies, forever at war with the drowned.', icon: '🌊', sky: ['#042f2e', '#115e59'], ground: '#0f766e', accent: '#2dd4bf', specialty: 'rareMatter',
    unlockText: 'Research Portal Stabilizers + clear Cindermaw node 3', unlock: (s) => (s.tech['dim-1'] ?? 0) >= 1 && (s.realmProgress['cindermaw'] ?? 0) >= 3,
    enemies: [{ name: 'Drowned Revenant', emoji: '🧟', power: 430 }, { name: 'Leviathan Whelp', emoji: '🐙', power: 560 }, { name: 'Tide Tyrant', emoji: '🦑', power: 720 }],
    boss: { name: 'The Drowned King', emoji: '👑', power: 1150 },
  },
  {
    id: 'orrery', name: 'ORRERY', tagline: 'Mechanical celestial universe', desc: 'Rings within rings around a clockwork star. Robot monks maintain physics itself and welcome visitors who knock correctly.', icon: '🪐', sky: ['#172554', '#1e3a8a'], ground: '#854d0e', accent: '#fbbf24', specialty: 'darkEnergy',
    unlockText: 'Research Reality Anchors + clear Sunder node 5', unlock: (s) => (s.tech['dim-2'] ?? 0) >= 1 && (s.realmProgress['sunder'] ?? 0) >= 5,
    enemies: [{ name: 'Clockwork Sentinel', emoji: '🤖', power: 650 }, { name: 'Starlight Automaton', emoji: '⚙️', power: 830 }, { name: 'Gear Leviathan', emoji: '🛠️', power: 1050 }],
    boss: { name: 'The Grand Mechanism', emoji: '🌟', power: 1700 },
  },
];
export const realmDef = (id: string) => REALMS.find((r) => r.id === id)!;

export const PLANETS: PlanetDef[] = [
  { id: 'verd-1', realmId: 'verdance', name: 'Sylvaris', kind: 'Forest World', desc: 'Canopy cities in a single connected forest.', specialty: 'crystals', difficulty: 1, colonizeCost: [c('credits', 200), c('titanium', 100)], exploreReward: [c('credits', 120), c('crystals', 30)], population: 'Friendly arborfolk' },
  { id: 'verd-2', realmId: 'verdance', name: 'Thornreach', kind: 'Jungle World', desc: 'Everything is edible, including the jungle.', specialty: 'energy', difficulty: 3, colonizeCost: [c('credits', 350), c('energy', 150)], exploreReward: [c('energy', 120), c('credits', 150)], population: 'Thorn clans' },
  { id: 'verd-3', realmId: 'verdance', name: 'Oldroot Prime', kind: 'Arboreal Superworld', desc: 'One tree. One continent. Zero small talk.', specialty: 'rareMatter', difficulty: 5, colonizeCost: [c('crystals', 200), c('rareMatter', 40)], exploreReward: [c('rareMatter', 35), c('crystals', 80)], population: 'Root wardens' },
  { id: 'rime-1', realmId: 'rimefall', name: 'Hallowfrost', kind: 'Ice Shelf World', desc: 'Cities adrift on bergs that hum at night.', specialty: 'titanium', difficulty: 3, colonizeCost: [c('credits', 400), c('titanium', 200)], exploreReward: [c('titanium', 120), c('credits', 150)], population: 'Berg-dwellers' },
  { id: 'rime-2', realmId: 'rimefall', name: 'Aurora Deep', kind: 'Frozen Ocean', desc: 'The sky reflects here, and sometimes waves back.', specialty: 'crystals', difficulty: 5, colonizeCost: [c('titanium', 350), c('crystals', 150)], exploreReward: [c('crystals', 110), c('titanium', 100)], population: 'Ice fisher guilds' },
  { id: 'rime-3', realmId: 'rimefall', name: 'The Long Night', kind: 'Terminator World', desc: 'Half world in permanent dusk. Lantern laws apply.', specialty: 'darkEnergy', difficulty: 7, colonizeCost: [c('energy', 400), c('darkEnergy', 30)], exploreReward: [c('darkEnergy', 25), c('energy', 200)], population: 'Lantern cities' },
  { id: 'cind-1', realmId: 'cindermaw', name: 'Emberfall', kind: 'Volcanic Plain', desc: 'Real estate is cheap where the ground argues.', specialty: 'titanium', difficulty: 4, colonizeCost: [c('credits', 450), c('titanium', 250)], exploreReward: [c('titanium', 160), c('credits', 180)], population: 'Forge clans' },
  { id: 'cind-2', realmId: 'cindermaw', name: 'Obsidian Reach', kind: 'Glass Desert', desc: 'Sand sharp enough to file complaints.', specialty: 'crystals', difficulty: 6, colonizeCost: [c('titanium', 400), c('crystals', 200)], exploreReward: [c('crystals', 150), c('titanium', 150)], population: 'Glass scavengers' },
  { id: 'cind-3', realmId: 'cindermaw', name: 'The Maw', kind: 'Magma Ocean World', desc: 'Orbit is low and the rent is negotiable.', specialty: 'rareMatter', difficulty: 8, colonizeCost: [c('titanium', 600), c('rareMatter', 80)], exploreReward: [c('rareMatter', 60), c('titanium', 200)], population: 'Unburnt smiths' },
  { id: 'sund-1', realmId: 'sunder', name: 'Echo Minor', kind: 'Ruin Field', desc: 'Ruins of a planet that ruins other planets.', specialty: 'fragments', difficulty: 6, colonizeCost: [c('crystals', 300), c('fragments', 40)], exploreReward: [c('fragments', 30), c('crystals', 120)], population: 'Echo squatters' },
  { id: 'sund-2', realmId: 'sunder', name: 'Halfremembered', kind: 'Fractured World', desc: 'Half a planet, fully opinionated.', specialty: 'rareMatter', difficulty: 7, colonizeCost: [c('rareMatter', 70), c('energy', 400)], exploreReward: [c('rareMatter', 55), c('fragments', 25)], population: 'Memory cults' },
  { id: 'sund-3', realmId: 'sunder', name: 'The Last Archive', kind: 'Library Planet', desc: 'Every book ever written, including tomorrow’s.', specialty: 'darkEnergy', difficulty: 9, colonizeCost: [c('fragments', 90), c('darkEnergy', 60)], exploreReward: [c('darkEnergy', 50), c('fragments', 45)], population: 'Archivist order' },
  { id: 'pel-1', realmId: 'pelagia', name: 'Coral Throne', kind: 'Ocean Arcology', desc: 'A capital grown, not built, in warm shallow seas.', specialty: 'rareMatter', difficulty: 6, colonizeCost: [c('credits', 600), c('rareMatter', 60)], exploreReward: [c('rareMatter', 50), c('credits', 250)], population: 'Tide houses' },
  { id: 'pel-2', realmId: 'pelagia', name: 'Leviathan Rest', kind: 'Deep Ocean', desc: 'Please do not wake the geography.', specialty: 'crystals', difficulty: 8, colonizeCost: [c('crystals', 350), c('titanium', 400)], exploreReward: [c('crystals', 200), c('rareMatter', 40)], population: 'Leviathan riders' },
  { id: 'pel-3', realmId: 'pelagia', name: 'Drowned Crown', kind: 'Sunken Supercontinent', desc: 'The old capital. The current occupants object to visitors.', specialty: 'darkEnergy', difficulty: 10, colonizeCost: [c('darkEnergy', 90), c('rareMatter', 100)], exploreReward: [c('darkEnergy', 70), c('crystals', 180)], population: 'The Drowned' },
  { id: 'orr-1', realmId: 'orrery', name: 'First Ring', kind: 'Ring Habitat', desc: 'A ring around a star, tidied by monks with very long ladders.', specialty: 'energy', difficulty: 8, colonizeCost: [c('energy', 600), c('titanium', 500)], exploreReward: [c('energy', 350), c('credits', 300)], population: 'Clockwork monks' },
  { id: 'orr-2', realmId: 'orrery', name: 'Gearfall Station', kind: 'Mechanized World', desc: 'The whole planet is a machine that has opinions about maintenance.', specialty: 'titanium', difficulty: 9, colonizeCost: [c('titanium', 800), c('rareMatter', 120)], exploreReward: [c('titanium', 350), c('energy', 250)], population: 'Engineer-priests' },
  { id: 'orr-3', realmId: 'orrery', name: 'The Grand Mechanism', kind: 'Celestial Machine', desc: 'Physics, maintained on schedule. No refunds on gravity.', specialty: 'darkEnergy', difficulty: 10, colonizeCost: [c('rareMatter', 180), c('darkEnergy', 140)], exploreReward: [c('darkEnergy', 110), c('rareMatter', 90)], population: 'The Mechanism itself' },
];
export const planetDef = (id: string) => PLANETS.find((p) => p.id === id)!;

const m = (partial: Partial<MissionDef> & Pick<MissionDef, 'id' | 'title' | 'stat' | 'target'>): MissionDef => ({
  kind: 'campaign', desc: '', icon: '🎯', rewards: [], xp: 20, ...partial,
});

export const CAMPAIGN: MissionDef[] = [
  m({ id: 'camp-1', title: 'Ch.1 — A Spark Between Stars', desc: 'Commander, your core has lit its first light. Build one more structure to prove this settlement is real.', icon: '🏛️', chapter: 1, stat: 'buildingsBuilt', target: 3, rewards: [c('credits', 200), c('energy', 100)], xp: 40 }),
  m({ id: 'camp-2', title: 'Ch.1 — First Power', desc: 'Upgrade any building. Empires are built one rivet at a time.', icon: '⚡', chapter: 1, stat: 'buildingsUpgraded', target: 1, rewards: [c('titanium', 150)], xp: 40 }),
  m({ id: 'camp-3', title: 'Ch.2 — Voices in the Dark', desc: 'Recruit a hero from the Hero Academy pools. You won’t face the void alone.', icon: '🦸', chapter: 2, stat: 'heroesRecruited', target: 2, rewards: [c('crystals', 120), c('credits', 150)], xp: 60 }),
  m({ id: 'camp-4', title: 'Ch.2 — First Blood', desc: 'Win a battle in Verdance. The trees are watching; make them proud.', icon: '⚔️', chapter: 2, stat: 'battlesWon', target: 1, rewards: [c('credits', 250), c('titanium', 150)], xp: 60 }),
  m({ id: 'camp-5', title: 'Ch.3 — The Gate Opens', desc: 'Build the Interdimensional Portal and step sideways into infinity.', icon: '🌀', chapter: 3, stat: 'buildingsBuilt', target: 8, rewards: [c('crystals', 200), c('rareMatter', 25)], xp: 90 }),
  m({ id: 'camp-6', title: 'Ch.3 — Knowledge is Ammunition', desc: 'Complete any research. The multiverse rewards the curious.', icon: '🧪', chapter: 3, kind: 'research', stat: 'researchDone', target: 1, rewards: [c('rareMatter', 40), c('credits', 200)], xp: 90 }),
  m({ id: 'camp-7', title: 'Ch.4 — Cold Welcome', desc: 'Win 3 battles in any realm beyond Verdance.', icon: '❄️', chapter: 4, kind: 'combat', stat: 'battlesWon', target: 6, rewards: [c('titanium', 350), c('crystals', 150)], xp: 120 }),
  m({ id: 'camp-8', title: 'Ch.4 — Flags on Strange Shores', desc: 'Found a colony on any planet.', icon: '🚩', chapter: 4, kind: 'exploration', stat: 'coloniesFounded', target: 1, rewards: [c('credits', 500), c('energy', 300)], xp: 120 }),
  m({ id: 'camp-9', title: 'Ch.5 — Steel Between Stars', desc: 'Build 2 ships at your Spaceport.', icon: '🚀', chapter: 5, kind: 'empire', stat: 'shipsBuilt', target: 2, rewards: [c('titanium', 400), c('crystals', 200)], xp: 150 }),
  m({ id: 'camp-10', title: 'Ch.5 — Relics of the Fallen', desc: 'Discover an artifact through exploration or battle spoils.', icon: '🏺', chapter: 5, kind: 'exploration', stat: 'artifactsFound', target: 1, rewards: [c('fragments', 60), c('rareMatter', 50)], xp: 150 }),
  m({ id: 'camp-11', title: 'Ch.6 — The Sundering Deepens', desc: 'Win 12 battles total. Legends are audited by their victories.', icon: '🌑', chapter: 6, kind: 'combat', stat: 'battlesWon', target: 12, rewards: [c('darkEnergy', 40), c('credits', 600)], xp: 200 }),
  m({ id: 'camp-12', title: 'Finale — Zero to Legendary', desc: 'Research 5 technologies and claim your place among commanders of infinity.', icon: '👑', chapter: 7, kind: 'research', stat: 'researchDone', target: 5, rewards: [c('rareMatter', 120), c('darkEnergy', 60), c('fragments', 80)], xp: 300 }),
];

/** Daily missions are measured against a per-day baseline snapshot stored in state. */
export const DAILY_POOL: MissionDef[] = [
  m({ id: 'daily-build', title: 'Daily — Builder', desc: 'Build or upgrade structures today.', icon: '🔨', kind: 'daily', stat: 'buildingsBuilt', target: 1, rewards: [c('credits', 150)], xp: 25 }),
  m({ id: 'daily-upgrade', title: 'Daily — Upgrader', desc: 'Upgrade a building today.', icon: '⬆️', kind: 'daily', stat: 'buildingsUpgraded', target: 1, rewards: [c('titanium', 100)], xp: 25 }),
  m({ id: 'daily-battle', title: 'Daily — Skirmisher', desc: 'Win a battle today.', icon: '⚔️', kind: 'daily', stat: 'battlesWon', target: 2, rewards: [c('credits', 180), c('crystals', 40)], xp: 30 }),
  m({ id: 'daily-explore', title: 'Daily — Pathfinder', desc: 'Explore a planet today.', icon: '🧭', kind: 'daily', stat: 'planetsExplored', target: 1, rewards: [c('energy', 150), c('credits', 100)], xp: 30 }),
  m({ id: 'daily-research', title: 'Daily — Scholar', desc: 'Complete research today.', icon: '📚', kind: 'daily', stat: 'researchDone', target: 1, rewards: [c('rareMatter', 25)], xp: 30 }),
  m({ id: 'daily-recruit', title: 'Daily — Recruiter', desc: 'Recruit a hero today.', icon: '🦸', kind: 'daily', stat: 'heroesRecruited', target: 1, rewards: [c('credits', 200)], xp: 30 }),
  m({ id: 'daily-ship', title: 'Daily — Shipyard', desc: 'Build a ship today.', icon: '🚀', kind: 'daily', stat: 'shipsBuilt', target: 1, rewards: [c('titanium', 120)], xp: 30 }),
  m({ id: 'daily-level', title: 'Daily — Mentor', desc: 'Level up a hero today.', icon: '⭐', kind: 'daily', stat: 'heroLevels', target: 1, rewards: [c('credits', 160), c('energy', 80)], xp: 30 }),
];

export const emptyStats = (): Stats => ({
  buildingsBuilt: 0, buildingsUpgraded: 0, heroesRecruited: 0, battlesWon: 0, battlesFought: 0,
  researchDone: 0, shipsBuilt: 0, planetsExplored: 0, coloniesFounded: 0, artifactsFound: 0,
  resourcesCollected: 0, heroLevels: 0, alliancePoints: 0,
});

export interface SimCommander { name: string; title: string; base: number; growth: number; }
/** Clearly-labelled SIMULATED rivals for the local ranking (never presented as real players). */
export const SIMULATED_RIVALS: SimCommander[] = [
  { name: 'Commander Vex Halcyon', title: 'Sunder Privateer', base: 1200, growth: 0.16 },
  { name: 'Queen Nerys of Pelagia', title: 'Tide Sovereign', base: 2100, growth: 0.13 },
  { name: 'The Clockwork Saint', title: 'Monk of Orrery', base: 1500, growth: 0.14 },
  { name: 'Captain Yara Flint', title: 'Rift Smuggler Queen', base: 900, growth: 0.18 },
  { name: 'Lord Aurelion (sim)', title: 'Constellation Warden', base: 3400, growth: 0.11 },
  { name: 'Dr. Mira Solace', title: 'Void Physicist', base: 700, growth: 0.19 },
];

export const DYNAMIC_EVENTS = [
  { id: 'storm', name: 'Dimensional Storm', icon: '⛈️', desc: 'Rifts are tearing open across Verdance. Answer them with victories.', stat: 'battlesWon' as const, target: 5, reward: [c('crystals', 250), c('darkEnergy', 30)] },
  { id: 'surge', name: 'Resource Surge', icon: '💎', desc: 'A meteor of pure crystal broke over your worlds. Spend the windfall wisely.', stat: 'buildingsUpgraded' as const, target: 3, reward: [c('credits', 400), c('titanium', 250)] },
  { id: 'awakening', name: 'Ancient Portal Awakening', icon: '🌀', desc: 'Something ancient has noticed you. Explore planets to map its dreams.', stat: 'planetsExplored' as const, target: 3, reward: [c('rareMatter', 60), c('fragments', 40)] },
  { id: 'invasion', name: 'Cosmic Invasion Drill', icon: '👾', desc: 'Scouts report hostile signatures. Prove the invasion would be a mistake.', stat: 'battlesFought' as const, target: 4, reward: [c('titanium', 300), c('energy', 300)] },
  { id: 'discovery', name: 'Lost Civilization Discovery', icon: '🏺', desc: 'A forgotten people have re-emerged. Earn their trust through progress.', stat: 'researchDone' as const, target: 2, reward: [c('fragments', 70), c('crystals', 150)] },
];


export interface AchievementDef { id: string; name: string; desc: string; icon: string; stat: StatKey; target: number; xp: number; }
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'ach-first-build', name: 'Foundation', desc: 'Build 5 structures in your empire.', icon: '🏗️', stat: 'buildingsBuilt', target: 5, xp: 20 },
  { id: 'ach-upgrader', name: 'Master Builder', desc: 'Upgrade 5 buildings.', icon: '⬆️', stat: 'buildingsUpgraded', target: 5, xp: 25 },
  { id: 'ach-recruiter', name: 'Legend Collector', desc: 'Recruit 5 heroes.', icon: '🦸', stat: 'heroesRecruited', target: 5, xp: 30 },
  { id: 'ach-warrior', name: 'First Blood', desc: 'Win 5 battles.', icon: '⚔️', stat: 'battlesWon', target: 5, xp: 30 },
  { id: 'ach-veteran', name: 'Realm Conqueror', desc: 'Win 20 battles across the multiverse.', icon: '🏆', stat: 'battlesWon', target: 20, xp: 60 },
  { id: 'ach-scholar', name: 'Seeker of Knowledge', desc: 'Complete 4 research projects.', icon: '🧪', stat: 'researchDone', target: 4, xp: 40 },
  { id: 'ach-admiral', name: 'Star Admiral', desc: 'Build 4 starships.', icon: '🚀', stat: 'shipsBuilt', target: 4, xp: 40 },
  { id: 'ach-explorer', name: 'Pathfinder', desc: 'Explore 6 planets.', icon: '🧭', stat: 'planetsExplored', target: 6, xp: 35 },
  { id: 'ach-colonist', name: 'New Worlds', desc: 'Found 3 colonies.', icon: '🚩', stat: 'coloniesFounded', target: 3, xp: 50 },
  { id: 'ach-relic', name: 'Relic Hunter', desc: 'Discover 3 artifacts.', icon: '🏺', stat: 'artifactsFound', target: 3, xp: 50 },
  { id: 'ach-mentor', name: 'Mentor', desc: 'Level up heroes 10 times.', icon: '⭐', stat: 'heroLevels', target: 10, xp: 35 },
  { id: 'ach-ally', name: 'Pactbound', desc: 'Earn 300 alliance points.', icon: '🤝', stat: 'alliancePoints', target: 300, xp: 40 },
];

/* ===================== LEGENDS OF THE MULTIVERSE (v4) =====================
 * A dedicated prototype roster of ORIGINAL heroes inspired by classic
 * multiverse archetypes (armored inventor, storm lord, web-slinger,
 * sorcerer, trickster, titan strategist…). No official Marvel names,
 * artwork, logos or dialogue are used — every identity, backstory, quip
 * and ability below is original work created for Multiverse War.
 * If/When licensing is secured, swap artwork via HeroPortrait legend cases
 * and rename here — gameplay (passives/synergies/saves) is already wired.
 * ======================================================================== */
export const LEGEND_HEROES: HeroDef[] = [
  // ---- EARTHDEFENDERS ----
  { id: 'aegis-prime', name: 'Aegis Prime', title: 'The Starforged Inventor', rarity: 'Legendary', heroClass: 'Engineer', color: '#ef4444', emoji: '🤖', universe: 'Earthdefenders', personality: 'Confident · Sarcastic · Inventive', synergyTag: 'earthdefenders', backstory: 'A billionaire engineer who built a flying exosuit forged from a fallen star. He treats every apocalypse like a product launch — loudly.', skillName: 'Arc Barrage', skillText: 'Twin palm cannons hammer the weakest enemy.', ultimateName: 'Aegis Ascendant Array', ultimateText: 'Orbital suit-formation rains plasma over the whole enemy team.', passiveName: 'Advanced Armor Protocol', passiveText: 'Takes 25% less damage.', passiveKind: 'plating', quip: 'I built this suit in a cave of collapsed stars. Your move.', base: { hp: 300, atk: 40, def: 26, spd: 15 } },
  { id: 'stormlord', name: 'Thorin Stormlord', title: 'Heir of the Tempest Throne', rarity: 'Legendary', heroClass: 'Warrior', color: '#38bdf8', emoji: '⚡', universe: 'Earthdefenders', personality: 'Proud · Courageous · Boisterous', synergyTag: 'earthdefenders', backstory: 'Prince of a sky-city above the clouds, exiled once for arrogance, returned humbled with a storm-heart hammer and a weather-god temper.', skillName: 'Thunderfall Strike', skillText: 'Calls a lightning lance down on the weakest enemy.', ultimateName: 'Worldstorm Tempest', ultimateText: 'The whole sky empties: massive damage to all enemies.', passiveName: 'Stormcharged', passiveText: 'Uses his skill every 2nd round instead of every 3rd.', passiveKind: 'stormcharge', quip: 'You dare stand against the storm? It does not ask twice.', base: { hp: 360, atk: 46, def: 20, spd: 13 } },
  { id: 'verdant-titan', name: 'The Verdant Titan', title: 'The Gentle Eruption', rarity: 'Epic', heroClass: 'Warrior', color: '#22c55e', emoji: '💚', universe: 'Earthdefenders', personality: 'Short fuse · Big heart · Few words', synergyTag: 'earthdefenders', backstory: 'A gamma-touched scientist who becomes a mountain of muscle when angry — and apologizes to the furniture afterwards.', skillName: 'Seismic Smash', skillText: 'A ground-shaking blow that crushes the front line.', ultimateName: 'Worldbreaker Rampage', ultimateText: 'Below half health this becomes annihilation: colossal strike.', passiveName: 'Rage Mode', passiveText: '+50% attack while below 50% HP.', passiveKind: 'rage', quip: 'NOW TITAN ANGRY.', base: { hp: 480, atk: 44, def: 16, spd: 8 } },
  { id: 'sentinel-captain', name: 'Sentinel Captain', title: 'The First Shield', rarity: 'Epic', heroClass: 'Commander', color: '#60a5fa', emoji: '🛡️', universe: 'Earthdefenders', personality: 'Dutiful · Humble · Unbreakable', synergyTag: 'earthdefenders', backstory: 'A flimsy volunteer from the Great War who volunteered twice, became the first super-soldier, and still does push-ups under fire.', skillName: 'Starshield Throw', skillText: 'Hurls his vibranium-rimmed shield, striking true.', ultimateName: 'Last Stand Banner', ultimateText: 'Plant the shield: team gains resolve and strikes back en masse.', passiveName: 'Field Command', passiveText: 'All allies gain +15% attack while he stands.', passiveKind: 'command', quip: 'We hold the line — together.', base: { hp: 330, atk: 30, def: 30, spd: 11 } },
  { id: 'sovereign-panther', name: 'Sovereign Panther', title: 'King of the Vibrant Vale', rarity: 'Epic', heroClass: 'Defender', color: '#a78bfa', emoji: '🐆', universe: 'Earthdefenders', personality: 'Regal · Protective · Patient', synergyTag: 'earthdefenders', backstory: 'Monarch of a hidden valley rich in sound-absorbing ore, sworn to guard his people — and, lately, the whole multiverse.', skillName: 'Kinetic Claw Dance', skillText: 'Absorbs a blow, then answers with razor claws.', ultimateName: 'Royal Challenge', ultimateText: 'Duel of kings: devastating strike on the strongest foe.', passiveName: 'Panther Reflexes', passiveText: '30% chance to dodge incoming attacks.', passiveKind: 'reflex', quip: 'Vale-born. Vale-bound. Vale defended.', base: { hp: 310, atk: 36, def: 22, spd: 17 } },
  // ---- WEB-VERSE ----
  { id: 'arachne-kid', name: 'Kid Arachne', title: 'The Friendly Neighborhood', rarity: 'Epic', heroClass: 'Assassin', color: '#ef4444', emoji: '🕷️', universe: 'Web-Verse', personality: 'Witty · Anxious · Big-hearted', synergyTag: 'webverse', backstory: 'Bitten by a radioactive arachnid at a science fair, this Queens teenager now juggles homework, a part-time job, and saving strangers.', skillName: 'Web-Swing Strike', skillText: 'Swings in from above, sticky and smug.', ultimateName: 'The Grand Web Trap', ultimateText: 'Every strand in the city: the whole enemy team is caught.', passiveName: 'Spider Reflexes', passiveText: '30% chance to dodge incoming attacks.', passiveKind: 'reflex', quip: 'Okay okay okay — think fast, think fast— got it!', base: { hp: 210, atk: 38, def: 12, spd: 22 } },
  { id: 'ghost-web', name: 'Ghost-Web', title: 'The Stardust Drummer', rarity: 'Epic', heroClass: 'Assassin', color: '#f472b6', emoji: '🥁', universe: 'Web-Verse', personality: 'Cool · Impulsive · Loyal', synergyTag: 'webverse', backstory: 'A drummer from a universe where she fell through a portal instead of a spider bite — now she beats time itself into submission.', skillName: 'Rift-Sting Tempo', skillText: 'A dissonant drum-hit that shatters defenses.', ultimateName: 'Encore of Falling Stars', ultimateText: 'One last song: team-wide damage crescendo.', passiveName: 'Perfect Tempo', passiveText: '+25% critical chance.', passiveKind: 'precise', quip: 'One more chorus. Try to keep up.', base: { hp: 230, atk: 40, def: 13, spd: 21 } },
  { id: 'night-spider', name: 'Night-Spider 2099', title: 'The Last Vigilante', rarity: 'Legendary', heroClass: 'Warrior', color: '#2563eb', emoji: '🌃', universe: 'Web-Verse', personality: 'Brooding · Deterministic · Protective', synergyTag: 'webverse', backstory: 'In a neon future ruled by arcology corps, a geneticist was rewritten by a stolen spider-gene and decided the city would answer to him.', skillName: 'Future Talons', skillText: 'Retractable talons shred armor and pride alike.', ultimateName: 'Yearlight Ambush', ultimateText: 'He was behind you the whole battle: massive strike.', passiveName: 'Venomous Drain', passiveText: 'Heals for 25% of the damage he deals.', passiveKind: 'drain', quip: 'In this city, I am the last law.', base: { hp: 340, atk: 48, def: 20, spd: 18 } },
  { id: 'noir-spider', name: 'Noir Spider', title: 'The Depression Detective', rarity: 'Rare', heroClass: 'Assassin', color: '#94a3b8', emoji: '🕵️', universe: 'Web-Verse', personality: 'Grim · Wry · Honorable', synergyTag: 'webverse', backstory: 'A 1930s gumshoe bitten in a warehouse raid, who now solves crimes in silk and shadow while the radio plays swing.', skillName: 'Gumshoe Takedown', skillText: 'Case closed, knuckles first.', ultimateName: 'Midnight Lineup', ultimateText: 'Every suspect, one room, no exits: heavy team damage.', passiveName: 'Deadeye Instinct', passiveText: '+25% critical chance.', passiveKind: 'precise', quip: 'Every city has a fall. Mine just webs.', base: { hp: 240, atk: 36, def: 14, spd: 17 } },
  // ---- COSMIC COURT ----
  { id: 'the-titan', name: 'The Titan', title: 'The Inevitable Strategist', rarity: 'Mythic', heroClass: 'Cosmic Entity', color: '#c084fc', emoji: '💍', universe: 'Cosmic Court', personality: 'Dominant · Patient · Terrifyingly calm', synergyTag: 'cosmiccourt', backstory: 'Warlord-philosopher of a dying world who conquered half the universe seeking the six Stellar Sigils that could save it — by balance, at any cost.', skillName: 'Balance Tithe', skillText: 'Takes a perfect half: heavy damage, feeds his second heart.', ultimateName: 'The Inevitable Snap', ultimateText: 'Half of everything, decided in an instant. Cataclysmic strike.', passiveName: 'Second Heart', passiveText: 'Skills siphon 30% of damage dealt as healing.', passiveKind: 'siphon', quip: 'Perfectly balanced. As all things should be.', base: { hp: 620, atk: 62, def: 34, spd: 12 } },
  { id: 'wile-trickster', name: 'Wile, Prince of Mischief', title: 'The Pleasant Lie', rarity: 'Epic', heroClass: 'Mage', color: '#4ade80', emoji: '🎭', universe: 'Cosmic Court', personality: 'Deceptive · Manipulative · Delightfully theatrical', synergyTag: 'cosmiccourt', backstory: 'Adopted prince of the sky-throne who prefers illusions to inheritances and would rather be worshipped than obeyed.', skillName: 'Mirror Ambush', skillText: 'The enemy is struck by an illusion of themselves.', ultimateName: 'Crown of Knives', ultimateText: 'A dozen false Wiles, one real dagger: strike the strongest foe.', passiveName: 'Illusory Form', passiveText: '30% chance to phase through attacks.', passiveKind: 'reflex', quip: 'Oh, do go on. I adore a captive audience.', base: { hp: 260, atk: 38, def: 15, spd: 18 } },
  { id: 'captain-aurora', name: 'Captain Aurora', title: 'The Photon Vanguard', rarity: 'Legendary', heroClass: 'Warrior', color: '#fbbf24', emoji: '🌟', universe: 'Cosmic Court', personality: 'Fearless · Dry-humored · Relentless', synergyTag: 'cosmiccourt', backstory: 'A test pilot kissed by a crashing star-engine, who now flies at the speed of light and answers ultimatums with orbital bombardment.', skillName: 'Photon Crescent', skillText: 'A blade of condensed starlight, swung at Mach twenty.', ultimateName: 'Supernova Ascendant', ultimateText: 'She becomes the explosion: massive damage to all enemies.', passiveName: 'Binary Heart', passiveText: '+50% attack below 50% HP as her core overcharges.', passiveKind: 'rage', quip: 'No ceiling out here.', base: { hp: 380, atk: 52, def: 24, spd: 16 } },
  { id: 'the-regent', name: 'The Regent', title: 'The Iron Sorcerer-King', rarity: 'Mythic', heroClass: 'Mage', color: '#64748b', emoji: '👑', universe: 'Cosmic Court', personality: 'August · Calculating · Utterly certain', synergyTag: 'cosmiccourt', backstory: 'A masked monarch who mastered both rulership and sorcery, who regards rival empires as homework and the multiverse as an undermanaged province.', skillName: 'Gyre of Chains', skillText: 'Iron runes bind and burn the weakest enemy.', ultimateName: 'The Iron Decree', ultimateText: 'He decrees the fall of his enemies — and reality files the paperwork.', passiveName: 'Arcane Sovereignty', passiveText: '25% less damage taken; skills every 2nd round.', passiveKind: 'plating', quip: 'You may kneel when you are ready. Everyone does.', base: { hp: 540, atk: 58, def: 32, spd: 13 } },
  { id: 'doctor-meridian', name: 'Doctor Meridian', title: 'The Sorcerer of the Crossroads', rarity: 'Legendary', heroClass: 'Mage', color: '#fb923c', emoji: '🔮', universe: 'Cosmic Court', personality: 'Intelligent · Mysterious · Strategic', synergyTag: 'cosmiccourt', backstory: 'A neurosurgeon who healed hands, then dimensions. Guardian of the crossroads where all portals meet, collector of second chances.', skillName: 'Mystic Bolt', skillText: 'A disc of eldritch energy, aimed with surgical precision.', ultimateName: 'Dimensional Refuge', ultimateText: 'Opens a door out of the battle — and throws the enemy team through a worse one.', passiveName: 'Arcane Mastery', passiveText: 'Uses his skill every 2nd round instead of every 3rd.', passiveKind: 'arcane', quip: 'I surveyed a million doorways. Yours ends here.', base: { hp: 330, atk: 50, def: 20, spd: 14 } },
  // ---- MUTANTKIND ----
  { id: 'rogueclaw', name: 'Rogueclaw', title: 'The Best There Is', rarity: 'Epic', heroClass: 'Warrior', color: '#f59e0b', emoji: '🐺', universe: 'Mutantkind', personality: 'Gruff · Loyal · Permanently furious', synergyTag: 'mutantkind', backstory: 'A mutant brawler with retractable bone-claws and a healing factor that keeps resurrecting his bad decisions since 1879.', skillName: 'Adamant Slash', skillText: 'Three claws, zero hesitation.', ultimateName: 'Weapon-X Berserk', ultimateText: 'Regenerates through wounds and carves the enemy line apart.', passiveName: 'Healing Factor', passiveText: 'Regenerates 5% HP at the start of his turn.', passiveKind: 'regen', quip: 'Three claws. Zero apologies.', base: { hp: 420, atk: 42, def: 18, spd: 15 } },
  { id: 'magnetar', name: 'Magnetar', title: 'The Polarity Elder', rarity: 'Legendary', heroClass: 'Mage', color: '#ef4444', emoji: '🧲', universe: 'Mutantkind', personality: 'Solemn · Protective · Unforgiving', synergyTag: 'mutantkind', backstory: 'A survivor who can command every magnetic field on a planet and founded a sanctuary for his kind with the rubble of his past.', skillName: 'Polar Reversal', skillText: 'Ships, swords and bloodstreams — all of it answers him.', ultimateName: 'Event Reversal', ultimateText: 'Reverses the field: the enemy arsenal turns on itself.', passiveName: 'Magnetic Ward', passiveText: 'Draws enemy attacks (60% taunt) to his shielded form.', passiveKind: 'guardian', quip: 'Metal bends. Will should too.', base: { hp: 380, atk: 48, def: 26, spd: 12 } },
  { id: 'tempest-queen', name: 'Tempest Queen', title: 'The Sky-Born Regent', rarity: 'Epic', heroClass: 'Mage', color: '#e2e8f0', emoji: '⛈️', universe: 'Mutantkind', personality: 'Regal · Fierce · Merciful', synergyTag: 'mutantkind', backstory: 'Born under a storm so loud the midwife ducked, she now decides where lightning is allowed to land — everywhere, usually at her enemies.', skillName: 'Call the Lightning', skillText: 'The sky answers by name.', ultimateName: 'Monsoon Ascendant', ultimateText: 'A hurricane with a battle plan: heavy damage to all enemies.', passiveName: 'Mistress of Winds', passiveText: 'Uses her skill every 2nd round instead of every 3rd.', passiveKind: 'arcane', quip: 'The storm remembers every slight.', base: { hp: 320, atk: 47, def: 18, spd: 16 } },
  // ---- STARWARDENS ----
  { id: 'bandit-r9', name: 'Bandit R-9', title: 'The Arsenal Squirrel', rarity: 'Epic', heroClass: 'Engineer', color: '#d97706', emoji: '🦝', universe: 'Starwardens', personality: 'Sarcastic · Greedy · Brilliant with explosives', synergyTag: 'starwardens', backstory: 'A raccoon engineer who escaped a vivisection lab with a gun built from a toaster, a bounty empire, and strong feelings about trash.', skillName: 'Scrap Barrage', skillText: 'Everything in the junk pile, weaponized.', ultimateName: 'The Big Gun', ultimateText: 'He has one. It is very big. Enough said.', passiveName: 'Deadeye Rodent', passiveText: '+25% critical chance.', passiveKind: 'precise', quip: 'No thing at all. I built this from a toaster.', base: { hp: 250, atk: 42, def: 15, spd: 19 } },
  { id: 'elderbark', name: 'Elderbark', title: 'The Last Seedling of Xylem', rarity: 'Rare', heroClass: 'Defender', color: '#65a30d', emoji: '🌳', universe: 'Starwardens', personality: 'Gentle · Literal · Immense', synergyTag: 'starwardens', backstory: 'A sentient tree from a planet that forgets its dead, except he remembers everything — and says exactly five words about it.', skillName: 'Branchfall Grapple', skillText: 'Roots and branches close like a fist.', ultimateName: 'We Are Elderbark', ultimateText: 'The forest stands up: massive protective strike.', passiveName: 'Photosynthetic Hide', passiveText: 'Regenerates 5% HP at the start of his turn.', passiveKind: 'regen', quip: 'I am Elderbark.', base: { hp: 520, atk: 34, def: 30, spd: 7 } },
  { id: 'lotus-empath', name: 'Lotus', title: 'The Empath of the Void Garden', rarity: 'Rare', heroClass: 'Support', color: '#f9a8d4', emoji: '🪷', universe: 'Starwardens', personality: 'Serene · Curious · Quietly terrifying', synergyTag: 'starwardens', backstory: 'An empathic wanderer whose touch can heal a wound or unravel a warlord and their whole emotional support system.', skillName: 'Calming Touch', skillText: 'Heals the weakest ally and soothes the battlefield.', ultimateName: 'Garden of Still Senses', ultimateText: 'Every enemy drops its guard at once: team damage + mending.', passiveName: 'Garden Aura', passiveText: 'All allies regenerate 3% HP each round.', passiveKind: 'aura-regen', quip: 'I feel your anger. Shall we sit with it?', base: { hp: 260, atk: 26, def: 16, spd: 14 } },
];

export const ALL_HEROES: HeroDef[] = [...HEROES, ...LEGEND_HEROES];

// ---- Hero sprint: complete profiles (faction/element/role/ultimate/passive) ----
// Original Legends roster — every hero gets a faction, element, combat role,
// ultimate and passive. Base-18 gains full Legend-tier profile fields here.
const FACTION_BY_TAG: Record<string, string> = {
  verdance: 'Verdance Wardens', earthdefenders: 'Earthdefenders', webverse: 'Webverse Vigilantes',
  cosmiccourt: 'The Cosmic Court', mutantkind: 'Mutantkind', starwardens: 'Star Wardens',
  orrery: 'Machine Synod', pelagia: 'Tidecourt', sunder: 'Riftmarches Free Companies',
  cindermaw: 'Ashen Dominion', cosmic: 'The Outer Dark', command: 'High Command', rimefall: 'Frostwatch',
};
const ELEMENT_BY_ID: Record<string, string> = {
  kael: 'Nature', sister: 'Light', ignis: 'Fire', vex: 'Shadow', lyra: 'Void', azura: 'Starlight',
  solgard: 'Light', yemaja: 'Water', khar: 'Fire', aurelion: 'Light', nyx: 'Void', omnimother: 'Life',
  orun: 'Machine', brannok: 'Iron', tova: 'Earth', drex: 'Storm', 'the-archivist': 'Memory',
  'pelagia-princess': 'Water', 'aegis-prime': 'Machine', stormlord: 'Storm', 'verdant-titan': 'Earth',
  'sentinel-captain': 'Iron', 'sovereign-panther': 'Shadow', 'arachne-kid': 'Venom', 'ghost-web': 'Starlight',
  'night-spider': 'Venom', 'noir-spider': 'Shadow', magnetar: 'Magnetism', 'tempest-queen': 'Storm',
  rogueclaw: 'Feral', 'the-regent': 'Umbra', 'wile-trickster': 'Illusion', 'the-titan': 'Void',
  'captain-aurora': 'Light', 'doctor-meridian': 'Time', 'bandit-r9': 'Scrap', elderbark: 'Nature', 'lotus-empath': 'Mind',
};
const ROLE_BY_CLASS: Record<string, string> = {
  Warrior: 'Frontline Bruiser', Mage: 'Burst Caster', Support: 'Healer / Buffer', Assassin: 'Single-target Striker',
  Engineer: 'Tech Specialist', Commander: 'Team Anchor', Defender: 'Tank / Wall', 'Cosmic Entity': 'Reality Warper',
};
const META_BY_ID: Record<string, Partial<HeroDef>> = {
  kael: { ultimateName: "World-Tree's Last Stand", ultimateText: 'Roots spear upward through the battlefield, healing allies and crushing the front line.', passiveName: 'Mossbound', passiveText: 'Takes 15% less damage while standing in Verdance.' },
  sister: { ultimateName: 'Lantern of the First Star', ultimateText: 'A dawn-bright flare heals the whole team and sears the darkest foe.', passiveName: 'Never Goes Out', passiveText: 'Allies regenerate a little health each round she stands.' },
  drex: { ultimateName: 'Riftbreaker Cannonade', ultimateText: 'Unloads a full broadside from his shoulder rig at everything in front of him.', passiveName: 'Salvage Instinct', passiveText: 'Victories yield bonus credits when he is on the team.' },
  tova: { ultimateName: 'Cathedral of Gears', ultimateText: 'Deploys a walking fortress of shields and turrets that guards the team.', passiveName: 'Quartermaster', passiveText: 'Training her costs 20% fewer credits.' },
  ignis: { ultimateName: 'Mawheart Detonation', ultimateText: 'His core goes critical: enormous fire damage and a brief, glorious sun.', passiveName: 'Kindled Core', passiveText: 'Every 3rd attack ignites the target for bonus damage.' },
  'pelagia-princess': { ultimateName: 'Tidecaller Decree', ultimateText: 'The ocean itself votes: a tidal wave grants allies speed and sweeps enemies mid-action.', passiveName: 'Royal Tide', passiveText: 'Water-allied teams gain +spd in Pelagia realms.' },
  orun: { ultimateName: 'Clockwork Canonization', ultimateText: 'Saint-mode: every gear aligns, every shot lands true, all allies recharged.', passiveName: 'Perfect Mechanism', passiveText: 'Never misses; ignores 10% of enemy defense.' },
  vex: { ultimateName: 'Sunderstep Assassination', ultimateText: 'She was never there. The target simply... stops. Massive single-target strike.', passiveName: 'Ruin Diver', passiveText: 'Bonus damage to enemies below half health.' },
  brannok: { ultimateName: 'Iron Duumvir Barrage', ultimateText: 'Twin cannon platforms open fire in perfect, accounting-grade unison.', passiveName: 'Iron Ledger', passiveText: 'Gains attack each round he stays unbroken.' },
  lyra: { ultimateName: 'Starless Oracle Eclipse', ultimateText: 'She eats the light above the battlefield: all enemies act last next round.', passiveName: 'Prophecy Debt', passiveText: 'Sees the killing blow coming: survives a fatal hit once per battle at 1 HP.' },
  azura: { ultimateName: 'First Commander Ascendant', ultimateText: 'The Orrery itself salutes: orbital rings hammer every hostile.', passiveName: 'Starforged Will', passiveText: 'All allies gain +10% attack while she stands.' },
  solgard: { ultimateName: 'Dawnbreaker Verdict', ultimateText: 'A blade of sunrise splits the enemy line front to back.', passiveName: 'First Light', passiveText: 'Deals bonus damage to shadow/void creatures.' },
  yemaja: { ultimateName: 'Mother of Currents', ultimateText: 'Every river remembers her name: a healing flood that drowns the unworthy.', passiveName: 'Blessed Waters', passiveText: 'Heals allies additionally when using her skill.' },
  khar: { ultimateName: 'The Unburnt', ultimateText: 'He burns last and longest — a walking eruption that cannot be put out.', passiveName: 'Ember Crown', passiveText: 'Reflects fire damage; gains attack as health falls.' },
  'the-archivist': { ultimateName: 'Index of Dead Names', ultimateText: 'Reads the true names of the enemy: they weaken as the catalog closes.', passiveName: 'Keeper of Dead Names', passiveText: 'Enemies lose 8% defense whenever she uses her skill.' },
  aurelion: { ultimateName: 'Throne of First Light', ultimateText: 'Radiance absolute: blinds and smites the entire enemy team.', passiveName: 'Amber Serenity', passiveText: 'Allies take 10% less damage while he stands.' },
  nyx: { ultimateName: 'Between-Star Erasure', ultimateText: 'She deletes the space between the stars — and everything standing in it.', passiveName: 'Unwritten', passiveText: 'Chance to phase out of a killing blow entirely.' },
  omnimother: { ultimateName: 'Seed of All Realms', ultimateText: 'A garden universe blooms: full-party healing and a forest of thorns strikes back.', passiveName: 'Mother of Currents', passiveText: 'Revives the garden each round: small HoT on all allies.' },
};
const ELEMENT_BY_TAG_FALLBACK: Record<string, string> = {
  verdance: 'Nature', earthdefenders: 'Iron', webverse: 'Venom', cosmiccourt: 'Starlight',
  mutantkind: 'Feral', starwardens: 'Light', orrery: 'Machine', pelagia: 'Water',
  sunder: 'Rift', cindermaw: 'Fire', cosmic: 'Void', command: 'Iron', rimefall: 'Frost',
};
for (const h of ALL_HEROES) {
  const m = META_BY_ID[h.id] ?? {};
  if (m.universe) h.universe = m.universe;
  if (m.ultimateName) h.ultimateName = m.ultimateName;
  if (m.ultimateText) h.ultimateText = m.ultimateText;
  if (m.passiveName) h.passiveName = m.passiveName;
  if (m.passiveText) h.passiveText = m.passiveText;
  if (!h.universe) h.universe = ({ verdance: 'Verdance', earthdefenders: 'Earthdefenders', webverse: 'Webverse', cosmiccourt: 'Cosmic Court', mutantkind: 'Earth', starwardens: 'Starwardens', orrery: 'Orrery', pelagia: 'Pelagia', sunder: 'Sunder', cindermaw: 'Cindermaw', cosmic: 'The Outer Dark', command: 'High Command', rimefall: 'Rimefall' } as Record<string, string>)[h.synergyTag] ?? 'The Multiverse';
  if (!h.personality) h.personality = 'Steadfast';
  h.faction = FACTION_BY_TAG[h.synergyTag] ?? 'Unaligned';
  h.element = ELEMENT_BY_ID[h.id] ?? ELEMENT_BY_TAG_FALLBACK[h.synergyTag] ?? 'Aether';
  h.role = ROLE_BY_CLASS[h.heroClass] ?? 'Versatile';
  // Multiverse DNA: [primary, secondary] dimensions (drives fusion/awakening/equipment/counters)
  const DNA_BY_ELEMENT: Record<string, string> = {
    Fire: 'Energy', Storm: 'Energy', Iron: 'Technology', Machine: 'Technology', Scrap: 'Technology',
    Nature: 'Nature', Earth: 'Nature', Water: 'Nature', Light: 'Magic', Starlight: 'Cosmic',
    Shadow: 'Shadow', Umbra: 'Shadow', Void: 'Reality', Memory: 'Time', Time: 'Time',
    Venom: 'Mutation', Feral: 'Mutation', Illusion: 'Reality', Magnetism: 'Energy', Mind: 'Magic',
    Life: 'Nature', Frost: 'Energy', Rift: 'Quantum', Aether: 'Quantum',
  };
  const DNA_DIMS = ['Technology', 'Magic', 'Cosmic', 'Mutation', 'Reality', 'Time', 'Energy', 'Shadow', 'Nature', 'Quantum'];
  const primary = DNA_BY_ELEMENT[h.element ?? ''] ?? 'Quantum';
  let seedH = 7;
  for (let i = 0; i < h.id.length; i++) seedH = (Math.imul(seedH, 31) + h.id.charCodeAt(i)) | 0;
  const secondary = DNA_DIMS[Math.abs(seedH) % DNA_DIMS.length] === primary ? DNA_DIMS[(Math.abs(seedH) + 3) % DNA_DIMS.length] : DNA_DIMS[Math.abs(seedH) % DNA_DIMS.length];
  h.dna = [primary, secondary];
}

// ---- Hero sprint: FUSION system (original fan-made fusion forms) ----
// Fusion creates a NEW hero form; both parent heroes are RETAINED (the player
// chooses explicitly, with full preview, costs and consequences shown).
export const FUSIONS: FusionDef[] = [
  {
    id: 'fuse-verdant-aegis', parents: ['kael', 'sister'], minLevel: 5,
    cost: [{ resource: 'credits', amount: 1500 }, { resource: 'fragments', amount: 18 }, { resource: 'rareMatter', amount: 30 }],
    blurb: 'The moss-armor knight and the lantern keeper, fused: a warden whose lantern roots an entire grove into the battlefield.',
    def: {
      id: 'verdant-aegis', name: 'Verdant Aegis', title: 'The Lantern Warden', rarity: 'Epic', heroClass: 'Warrior', color: '#34d399', emoji: '🌿',
      universe: 'Verdance', faction: 'Verdance Wardens', element: 'Nature', role: 'Frontline Bruiser', personality: 'Serene · Rooted · Unyielding', synergyTag: 'verdance',
      backstory: 'When Kael fell defending the World-Tree gates, Sister Mira lit her lantern inside his armor. The armor stood back up — root, steel and light woven into one warden that has not sat down since.',
      skillName: 'Lanternfall Slash', skillText: 'A root-bound strike that heals the weakest ally for 10% of damage dealt.', ultimateName: "Warden's Grove", ultimateText: 'A grove erupts mid-battle: allies heal, enemies are rooted in place for a round.', passiveName: 'Rooted Light', passiveText: 'Takes 20% less damage; allies behind the warden take 10% less.', passiveKind: 'plating',
      quip: 'Stand behind the light. The roots will hold.', base: { hp: 380, atk: 38, def: 32, spd: 11 },
    },
  },
  {
    id: 'fuse-tempest-aegis', parents: ['aegis-prime', 'stormlord'], minLevel: 10,
    cost: [{ resource: 'credits', amount: 4000 }, { resource: 'rareMatter', amount: 120 }, { resource: 'darkEnergy', amount: 30 }],
    blurb: 'Starforged armor meets a storm-heart: a flying arsenal that charges its cannons with living lightning.',
    def: {
      id: 'tempest-aegis', name: 'Tempest Aegis', title: 'The Stormforged Arsenal', rarity: 'Legendary', heroClass: 'Engineer', color: '#38bdf8', emoji: '🌩️',
      universe: 'Earthdefenders', faction: 'Earthdefenders', element: 'Storm', role: 'Tech Specialist', personality: 'Brilliant · Boastful · Weatherproof', synergyTag: 'earthdefenders',
      backstory: 'Aegis Prime\'s foundry and Thorin Stormlord\'s hammer argued for three days about whose lightning was better. The fusion suit settled it by simply becoming both, and now refuses to land when it rains — which is always.',
      skillName: 'Thunderfall Barrage', skillText: 'Cannon-salvo calls lightning onto the weakest enemy, chaining to a second target.', ultimateName: 'Worldstorm Ascendant Array', ultimateText: 'Orbital cannons and the whole sky empty at once: massive damage to all enemies.', passiveName: 'Stormcharged Plating', passiveText: 'Uses her skill every 2nd round; takes 20% less damage.', passiveKind: 'stormcharge',
      quip: 'I built a suit that argues with weather. Weather lost.', base: { hp: 520, atk: 62, def: 44, spd: 16 },
    },
  },
  {
    id: 'fuse-bulwark-titan', parents: ['verdant-titan', 'sentinel-captain'], minLevel: 8,
    cost: [{ resource: 'credits', amount: 2500 }, { resource: 'titanium', amount: 300 }, { resource: 'fragments', amount: 25 }],
    blurb: 'A mountain that apologizes to furniture, fused with the soldier who volunteered twice: the line, personified.',
    def: {
      id: 'bulwark-titan', name: 'Bulwark Titan', title: 'The Unmoved Line', rarity: 'Epic', heroClass: 'Warrior', color: '#60a5fa', emoji: '🏔️',
      universe: 'Earthdefenders', faction: 'Earthdefenders', element: 'Earth', role: 'Tank / Wall', personality: 'Gentle · Dutiful · Immovable', synergyTag: 'earthdefenders',
      backstory: 'The Titan sat down in front of a collapsing dam and simply did not move. The Captain sat down next to him. The dam, out of options, held. Now they patrol together, one immovable object with two hearts.',
      skillName: 'Starshield Seismic Slam', skillText: 'Hurls a shield that lands like an earthquake on the front line.', ultimateName: 'Last Stand Rampart', ultimateText: 'Plants both feet and both shields: allies gain armor, he gains everything else.', passiveName: 'Rage Bulwark', passiveText: 'Takes 25% less damage; +40% attack below half health.', passiveKind: 'rage',
      quip: 'NOW TITAN HOLD LINE.', base: { hp: 640, atk: 52, def: 50, spd: 8 },
    },
  },
  {
    id: 'fuse-spider-nexus', parents: ['arachne-kid', 'ghost-web'], minLevel: 8,
    cost: [{ resource: 'credits', amount: 2000 }, { resource: 'fragments', amount: 22 }, { resource: 'crystals', amount: 150 }],
    blurb: 'Friendly neighborhood meets stardust drummer: a blur that is somehow in three places and apologizing in all of them.',
    def: {
      id: 'spider-nexus', name: 'Spider Nexus', title: 'The Everywhere Neighbor', rarity: 'Legendary', heroClass: 'Assassin', color: '#a855f7', emoji: '🕸️',
      universe: 'Webverse', faction: 'Webverse Vigilantes', element: 'Venom', role: 'Single-target Striker', personality: 'Quippy · Kind · Impossible to pin down', synergyTag: 'webverse',
      backstory: 'Kid Arachne\'s jokes and Ghost-Web\'s drumlines merged mid-swing. The result finishes villains\' sentences for them, webs the punchline, and is usually gone before the echo arrives.',
      skillName: 'Nexus Web-Strike', skillText: 'Strikes the weakest enemy from three angles; the third hit always crits.', ultimateName: 'Everywhere Finale', ultimateText: 'Every webline in the neighborhood sings at once: the whole enemy team is webbed and struck.', passiveName: 'Vengeful Neighbor', passiveText: 'Bonus damage after an ally falls; strikes twice when below half health.', passiveKind: 'vengeful',
      quip: 'Sorry! Coming through! (From behind you.)', base: { hp: 340, atk: 56, def: 24, spd: 22 },
    },
  },
  {
    id: 'fuse-eclipse-oracle', parents: ['nyx', 'lyra'], minLevel: 15,
    cost: [{ resource: 'credits', amount: 8000 }, { resource: 'darkEnergy', amount: 120 }, { resource: 'rareMatter', amount: 200 }],
    blurb: 'The between-star entity and the starless oracle: prophecy with a void where its future should be — occupied.',
    def: {
      id: 'eclipse-oracle', name: 'Eclipse Oracle', title: 'The Unwritten Prophecy', rarity: 'Cosmic', heroClass: 'Mage', color: '#818cf8', emoji: '🌑',
      universe: 'Cosmic Court', faction: 'The Outer Dark', element: 'Void', role: 'Reality Warper', personality: 'Serene · Terrifying · Oddly polite', synergyTag: 'cosmic',
      backstory: 'Lyra read a future with Nyx standing in it. Nyx read Lyra reading it. The two perspectives fused into an Oracle who now answers questions by erasing the parts of tomorrow nobody needed.',
      skillName: 'Eclipse Verdict', skillText: 'Deletes a stretch of battlefield: massive damage to the weakest enemy.', ultimateName: 'Between-Star Erasure', ultimateText: 'The space between stars closes over the enemy team: colossal damage to all.', passiveName: 'Stormcharged Void', passiveText: 'Uses her skill every 2nd round; phases out of one fatal hit per battle.', passiveKind: 'stormcharge',
      quip: 'I have seen your ending. I declined to keep it.', base: { hp: 480, atk: 72, def: 30, spd: 15 },
    },
  },
  {
    id: 'fuse-celestial-mechanism', parents: ['orun', 'azura'], minLevel: 12,
    cost: [{ resource: 'credits', amount: 5000 }, { resource: 'rareMatter', amount: 150 }, { resource: 'titanium', amount: 400 }],
    blurb: 'The Clockwork Saint and the First Commander: a mechanism that salutes, calibrates, and then wins with coordinates.',
    def: {
      id: 'celestial-mechanism', name: 'Celestial Mechanism', title: 'The Clockwork Admiral', rarity: 'Legendary', heroClass: 'Engineer', color: '#fbbf24', emoji: '🪐',
      universe: 'Orrery', faction: 'Machine Synod', element: 'Machine', role: 'Tech Specialist', personality: 'Precise · Devout · Deadpan', synergyTag: 'orrery',
      backstory: 'Orun-9 prayed to the gears. Azura commanded them. Fused, the Celestial Mechanism files battle plans in triplicate, salutes the enemy, and dismantles them in the order specified by liturgy.',
      skillName: 'Canonized Broadside', skillText: 'Orbital rings align and fire a liturgically perfect, unavoidable strike.', ultimateName: 'Orrery Ascendant', ultimateText: 'The whole mechanism salutes: every ally strikes true; every enemy is calibrated last.', passiveName: 'Field Command Protocol', passiveText: 'All allies gain +15% attack while she stands unbroken.', passiveKind: 'command',
      quip: 'YOUR DEFEAT HAS BEEN SCHEDULED. PLEASE STAND BY.', base: { hp: 460, atk: 58, def: 42, spd: 14 },
    },
  },
];
export const FUSION_HEROES: HeroDef[] = FUSIONS.map((f) => f.def);

// ---- Infinite Multiverse M1: timeline VARIANTS / Hero Echoes ----
// Alternate-timeline versions of existing heroes (original names/concepts).
// Rescued via Dimensional Echo missions: the base hero must be owned, cost is
// always spent, success chance is shown transparently in the UI.
// ---- Infinite Multiverse M2: talent trees (per class, 2 paths x 3 tiers) ----
export const TALENTS: TalentDef[] = (() => {
  const out: TalentDef[] = [];
  const mk = (cls: string, path: string, stat: TalentDef['stat'], names: [string, string, string]) => {
    const pcts = [4, 4, 6];
    names.forEach((name, i) => out.push({
      id: `${cls.toLowerCase()}-${path.toLowerCase().replace(/[^a-z]+/g, '-')}-${i + 1}`,
      name, cls, path, tier: i + 1, stat, pct: pcts[i],
      desc: `+${pcts[i]}% ${stat.toUpperCase()} (cumulative with lower tiers)`,
    }));
  };
  mk('Warrior', 'Stormbringer', 'atk', ['First Thunder', 'Rolling Tempest', 'Worldstorm Heart']);
  mk('Warrior', 'Guardian', 'def', ['Oathbound Shield', 'Aegis Stance', 'Bulwark Eternal']);
  mk('Mage', 'Mystic Arts', 'atk', ['Arcane Focus', 'Deepcasting', 'Archmage Ascendant']);
  mk('Mage', 'Time Weaver', 'spd', ['Second Tick', 'Thread the Moment', 'Eternity Step']);
  mk('Assassin', 'Shadow Operations', 'atk', ['Silent Edge', 'Umbral Ballet', 'Death Unwritten']);
  mk('Assassin', 'Executioner', 'spd', ['Quickening', 'Blur Doctrine', 'No Escape']);
  mk('Support', 'Wavecaller', 'hp', ['Tidal Grace', 'Mercy Current', 'Ocean\'s Embrace']);
  mk('Support', 'Preserver', 'def', ['Ward of Dawn', 'Sanctuary Doctrine', 'Unbroken Vigil']);
  mk('Engineer', 'Weapons Master', 'atk', ['Calibrated Arms', 'Overdrive Protocols', 'Arsenal Ascendant']);
  mk('Engineer', 'Field Engineer', 'def', ['Reinforced Plating', 'Reactive Armor', 'Fortress Logic']);
  mk('Commander', 'War Strategist', 'atk', ['Opening Gambit', 'Grand Strategy', 'Perfect Campaign']);
  mk('Commander', 'Bulwark Doctrine', 'def', ['Rally Standard', 'Iron Formation', 'Holdline Eternal']);
  mk('Defender', 'Aegis Wall', 'def', ['First Wall', 'Unyielding Line', 'Mountain\'s Answer']);
  mk('Defender', 'Retribution', 'hp', ['Scarred Resolve', 'Pain Tithe', 'Last Bastion']);
  mk('Cosmic Entity', 'Reality Shaper', 'atk', ['Nudge Probability', 'Rewrite Momentum', 'Author of Outcomes']);
  mk('Cosmic Entity', 'Eternal Watcher', 'hp', ['Starless Patience', 'Aeons Endure', 'The Final Witness']);
  return out;
})();
export const talentById = (id: string) => TALENTS.find((t) => t.id === id);
export const talentsForClass = (cls: string) => TALENTS.filter((t) => t.cls === cls);

// ---- Infinite Multiverse M2: awakenings (by DNA dimension) ----
export const AWAKENINGS: AwakeningDef[] = [
  { id: 'cosmic', name: 'Cosmic Awakening', dna: 'Cosmic', atkPct: 15, hpPct: 8, desc: 'Starfire answers. Attack +15%, HP +8%.', cost: [{ resource: 'darkEnergy', amount: 60 }, { resource: 'fragments', amount: 40 }, { resource: 'rareMatter', amount: 80 }] },
  { id: 'celestial', name: 'Celestial Awakening', dna: 'Magic', atkPct: 10, hpPct: 14, desc: 'The heavens agree to notice you. Attack +10%, HP +14%.', cost: [{ resource: 'darkEnergy', amount: 45 }, { resource: 'fragments', amount: 50 }, { resource: 'crystals', amount: 150 }] },
  { id: 'shadow', name: 'Shadow Awakening', dna: 'Shadow', atkPct: 18, hpPct: 4, desc: 'The dark keeps its favorite. Attack +18%, HP +4%.', cost: [{ resource: 'darkEnergy', amount: 70 }, { resource: 'fragments', amount: 35 }, { resource: 'rareMatter', amount: 60 }] },
  { id: 'time', name: 'Time Awakening', dna: 'Time', atkPct: 12, hpPct: 10, desc: 'Cause and effect ask permission. Attack +12%, HP +10%.', cost: [{ resource: 'darkEnergy', amount: 55 }, { resource: 'fragments', amount: 45 }, { resource: 'rareMatter', amount: 90 }] },
  { id: 'chaos', name: 'Chaos Awakening', dna: 'Reality', atkPct: 16, hpPct: 6, desc: 'Reality stops insisting. Attack +16%, HP +6%.', cost: [{ resource: 'darkEnergy', amount: 65 }, { resource: 'fragments', amount: 40 }, { resource: 'crystals', amount: 120 }] },
  { id: 'eternal', name: 'Eternal Awakening', dna: 'Nature', atkPct: 8, hpPct: 18, desc: 'Mountains take notes. Attack +8%, HP +18%.', cost: [{ resource: 'darkEnergy', amount: 40 }, { resource: 'fragments', amount: 55 }, { resource: 'titanium', amount: 400 }] },
  { id: 'dimensional', name: 'Dimensional Awakening', dna: 'Quantum', atkPct: 13, hpPct: 12, desc: 'Other timelines lean in. Attack +13%, HP +12%.', cost: [{ resource: 'darkEnergy', amount: 60 }, { resource: 'fragments', amount: 45 }, { resource: 'rareMatter', amount: 70 }] },
];
export const AWAKENING_BY_DNA: Record<string, string> = {
  Cosmic: 'cosmic', Energy: 'cosmic', Magic: 'celestial', Nature: 'eternal', Shadow: 'shadow',
  Time: 'time', Reality: 'chaos', Mutation: 'chaos', Quantum: 'dimensional', Technology: 'dimensional',
};
export const awakeningById = (id: string) => AWAKENINGS.find((a) => a.id === id);

// ---- Infinite Multiverse M2: legendary equipment (6 slots, sets, class fit) ----
export const EQUIPMENT: EquipmentDef[] = [
  { id: 'w-pitted', name: 'Pitted Warblade', slot: 'weapon', rarity: 'Common', icon: '🗡️', bonus: { atk: 6 }, desc: 'Honest steel, honestly worn.' },
  { id: 'w-starbrand', name: 'Starbrand Edge', slot: 'weapon', rarity: 'Rare', icon: '✨', cls: 'Warrior', bonus: { atk: 12 }, desc: 'Forged in a meteor shower, quenched in starlight.' },
  { id: 'w-voidreaver', name: 'Voidreaver', slot: 'weapon', rarity: 'Epic', icon: '🌒', bonus: { atk: 18, spd: 4 }, desc: 'It cuts the space between heartbeats.' },
  { id: 'w-cosmosfang', name: 'Cosmosfang', slot: 'weapon', rarity: 'Legendary', icon: '☄️', cls: 'Cosmic Entity', bonus: { atk: 25 }, desc: 'A fragment of the first supernova, still warm.' },
  { id: 'a-ironvest', name: 'Ironweave Vest', slot: 'armor', rarity: 'Common', icon: '🧥', bonus: { def: 6, hp: 4 }, desc: 'Basic issue, better than nothing.' },
  { id: 'a-aegis', name: 'Aegis Plate', slot: 'armor', rarity: 'Rare', icon: '🛡️', bonus: { def: 12, hp: 6 }, desc: 'Standard-issue for people who expect to be shot at.' },
  { id: 'a-bulwarkmail', name: 'Bulwark Mail', slot: 'armor', rarity: 'Epic', icon: '🏰', setId: 'bulwark', bonus: { def: 18, hp: 10 }, desc: 'Part of the Bulwark set.' },
  { id: 'a-titanguard', name: 'Titanguard Mantle', slot: 'relic', rarity: 'Legendary', icon: '🗿', setId: 'bulwark', bonus: { def: 22, hp: 14 }, desc: 'Part of the Bulwark set. Weighs as much as a promise.' },
  { id: 'r-hearth', name: 'Hearthstone Charm', slot: 'relic', rarity: 'Common', icon: '🔥', bonus: { hp: 8 }, desc: 'Warm to the touch. Probably fine.' },
  { id: 'r-tempest', name: 'Tempest Eye', slot: 'relic', rarity: 'Rare', icon: '👁️', bonus: { spd: 10, atk: 6 }, desc: 'It blinks when danger approaches. And sometimes for fun.' },
  { id: 'r-eclipse', name: 'Eclipse Orb', slot: 'relic', rarity: 'Epic', icon: '🌑', setId: 'eclipse', bonus: { atk: 12, spd: 8 }, desc: 'Part of the Eclipse set.' },
  { id: 'r-astralheart', name: 'Astral Heart Shard', slot: 'artifact', rarity: 'Legendary', icon: '💫', setId: 'eclipse', bonus: { hp: 16, def: 8 }, desc: 'Part of the Eclipse set. Pulses in 4/4 time.' },
  { id: 'c-wardband', name: 'Wardband', slot: 'accessory', rarity: 'Common', icon: '⌚', bonus: { def: 5 }, desc: 'A band inscribed with minor warding runes.' },
  { id: 'c-thinklink', name: 'Thinklink Crown', slot: 'accessory', rarity: 'Rare', icon: '🧠', cls: 'Engineer', bonus: { atk: 8, spd: 6 }, desc: 'Interfaces directly with Engineer neural architecture.' },
  { id: 'c-graceveil', name: 'Graceveil Shroud', slot: 'accessory', rarity: 'Epic', icon: '🧕', bonus: { hp: 12, def: 6 }, desc: 'Bestowed by whoever the veil reports to. Ominous.' },
  { id: 'c-oraclelens', name: 'Oracle Lens', slot: 'accessory', rarity: 'Legendary', icon: '🔮', cls: 'Mage', bonus: { atk: 14, spd: 10 }, desc: 'Shows three seconds of future. Use responsibly.' },
  { id: 'p-sparkcore', name: 'Spark Core', slot: 'core', rarity: 'Common', icon: '🔋', bonus: { atk: 5, spd: 3 }, desc: 'A power cell with ambition.' },
  { id: 'p-stormcore', name: 'Stormcore Dynamo', slot: 'core', rarity: 'Rare', icon: '⚡', setId: 'storm', bonus: { atk: 10, spd: 8 }, desc: 'Part of the Storm set. Hums at 220 Hz.' },
  { id: 'p-suncore', name: 'Suncore Fragment', slot: 'artifact', rarity: 'Epic', icon: '☀️', setId: 'storm', bonus: { atk: 16, hp: 8 }, desc: 'Part of the Storm set. Do not stare directly.' },
  { id: 'd-riftshard', name: 'Rift Shard', slot: 'artifact', rarity: 'Epic', icon: '💎', bonus: { atk: 10, def: 10 }, desc: 'A splinter of the breach between worlds.' },
  { id: 'd-worldseed', name: 'Worldseed Fragment', slot: 'artifact', rarity: 'Legendary', icon: '🌰', bonus: { hp: 18, atk: 10 }, desc: 'Contains one (1) embryonic universe. Handle with care.' },
  { id: 'd-omniheart', name: 'Omniheart Shard', slot: 'artifact', rarity: 'Cosmic', icon: '💠', bonus: { atk: 20, hp: 15, def: 10 }, desc: 'The last piece of something that was everything.' },
];
export const equipmentById = (id: string) => EQUIPMENT.find((e) => e.id === id);
export const EQUIPMENT_SETS: Record<string, { name: string; bonus: Partial<Record<'atk' | 'hp' | 'def' | 'spd', number>> }> = {
  bulwark: { name: 'Bulwark', bonus: { def: 10, hp: 6 } },
  eclipse: { name: 'Eclipse', bonus: { atk: 10, spd: 6 } },
  storm: { name: 'Storm', bonus: { atk: 10, spd: 8 } },
};

// ---- Infinite Multiverse M4: Training Academy, Hero Council, personal quests ----
export const ACADEMY: AcademyActivity[] = [
  { id: 'combat', name: 'Combat Training', icon: '⚔️', cost: [{ resource: 'credits', amount: 150 }], cooldownSec: 120, masteryXp: 18, heroXp: 30, desc: 'Sparring and live-fire drills. +18 mastery XP, +30 hero XP.' },
  { id: 'tactics', name: 'Tactical Simulations', icon: '♟️', cost: [{ resource: 'credits', amount: 300 }, { resource: 'crystals', amount: 40 }], cooldownSec: 240, masteryXp: 26, heroXp: 15, bondTeamXp: 6, desc: 'War-gaming the Rift. +26 mastery XP; whole team +6 bond XP.' },
  { id: 'ability', name: 'Ability Mastery Drills', icon: '🧪', cost: [{ resource: 'credits', amount: 250 }, { resource: 'rareMatter', amount: 25 }], cooldownSec: 300, masteryXp: 34, heroXp: 10, desc: 'Deep repetition of signature techniques. +34 mastery XP.' },
  { id: 'team', name: 'Team Exercises', icon: '🤝', cost: [{ resource: 'credits', amount: 200 }], cooldownSec: 240, masteryXp: 10, heroXp: 10, bondTeamXp: 14, desc: 'Formation work. Team +14 bond XP, +10 mastery XP for the trainee.' },
  { id: 'mentor', name: 'Mentorship Session', icon: '🧑🏫', cost: [{ resource: 'credits', amount: 180 }], cooldownSec: 300, masteryXp: 22, heroXp: 15, needsMentor: true, desc: 'A higher-level teammate coaches the trainee. +22 mastery XP, +12 bond XP with mentor.' },
];
export const COUNCIL_ROLES: CouncilRoleDef[] = [
  { id: 'strategist', name: 'War Strategist', icon: '♟️', desc: 'Plans campaigns and fleet doctrine.', bonusText: '+8% battle loot, +4% fleet power (scaled by fit)' },
  { id: 'science', name: 'Science Director', icon: '🔬', desc: 'Directs the laboratories.', bonusText: 'Research finishes up to 20% faster (scaled by fit)' },
  { id: 'intel', name: 'Intelligence Chief', icon: '🕵️', desc: 'Runs covert acquisition.', bonusText: 'Up to +10pts artifact find chance after battles' },
  { id: 'guardian', name: 'Guardian', icon: '🛡️', desc: 'Owns home-world defense.', bonusText: '+6% defense power (scaled by fit)' },
  { id: 'diplomat', name: 'Diplomat', icon: '🕊️', desc: 'Negotiates trade terms.', bonusText: 'Up to +15% credits from selling resources' },
  { id: 'exploration', name: 'Exploration Leader', icon: '🧭', desc: 'Charts new lanes.', bonusText: 'Up to +10% credit production' },
];
export const QUEST_CHAPTER_TITLES = [
  { title: 'The First Trial', text: 'A personal threat surfaces from {name}\'s past. Face it alone.' },
  { title: 'The Broken Oath', text: 'Allies question {name}\'s path. Prove the oath still holds.' },
  { title: 'The Name in the Rift', text: 'The thing that made {name} must finally answer for it.' },
];

// ---- Supreme combat kits v25 (Batch A: base 18) ----
// Every hero has a full 10-slot kit: named basic, triggered secondary, Special 1
// (signature skill), Special 2 (skillLevel 2+), Special 3 (energy 40, Mastery 3+),
// defensive trigger, passive (mechanical), Ultimate (energy 100, Mastery 2+ or
// awakened), signature opener, unique mechanic, and forms where identity implies.
const KF = (name: string, emoji: string, trigger: 'start' | 'lowhp', atkPct: number, hpPct: number, defPct: number, spdPct: number): KitForm => ({ name, emoji, trigger, atkPct, hpPct, defPct, spdPct });
export const KITS: KitDef[] = [
  { heroId: 'kael', basicName: 'Verdant Cleave', secondary: { name: 'Rootbind Cut', kind: 'mark' }, special1Kind: 'drain', special2: { name: 'Thornwave', kind: 'aoe' }, special3: { name: 'Heartwood Surge', kind: 'drain' }, defensive: { name: 'Barkward', kind: 'barrier' }, signature: { name: 'First Warden Stroke', kind: 'opener-nuke' }, mechanic: 'momentum', ultimate: { kind: 'heal-nova' }, passiveKind: 'plating', forms: [KF('Warden Unbound', '🌿', 'lowhp', 25, 0, 10, 10)] },
  { heroId: 'sister', basicName: 'Lantern Tap', secondary: { name: 'Dawnlight Flare', kind: 'shield-ally' }, special1Kind: 'mend', special2: { name: "Mercy's Lantern", kind: 'heal-all' }, special3: { name: 'Never-Out Ward', kind: 'guardian' }, defensive: { name: 'First-Star Refuge', kind: 'second-wind' }, signature: { name: 'The Lantern Rises', kind: 'ward-opener' }, mechanic: 'aegis-aura', ultimate: { kind: 'heal-nova' }, passiveKind: 'aura-regen', forms: [] },
  { heroId: 'drex', basicName: 'Rimshiv', secondary: { name: 'Pocket Rift', kind: 'double-strike' }, special1Kind: 'pierce', special2: { name: 'Cutpurse Nova', kind: 'aoe' }, special3: { name: 'Nowhere Man', kind: 'burst' }, defensive: { name: 'Slip Between', kind: 'phase' }, signature: { name: 'Ambush at the Rim', kind: 'ambush' }, mechanic: 'swift', ultimate: { kind: 'nova-all' }, forms: [] },
  { heroId: 'tova', basicName: 'Icewall Slam', secondary: { name: 'Chill Shard', kind: 'weaken' }, special1Kind: 'shield-self', special2: { name: 'Permafrost', kind: 'debuff-all' }, special3: { name: 'Last Night Wall', kind: 'guardian' }, defensive: { name: 'Rime Bulwark', kind: 'barrier' }, signature: { name: 'Wall Presented', kind: 'ward-opener' }, mechanic: 'bulwark-regen', ultimate: { kind: 'barrage-guard' }, passiveKind: 'guardian', forms: [KF('Rimefall Incarnate', '❄️', 'lowhp', 10, 20, 20, 0)] },
  { heroId: 'ignis', basicName: 'Ember Lash', secondary: { name: 'Cinder Pox', kind: 'mark' }, special1Kind: 'aoe', special2: { name: "Prophet's Fire", kind: 'poison' }, special3: { name: 'Volcano Speaks', kind: 'rain' }, defensive: { name: 'Ashen Cloak', kind: 'phase' }, signature: { name: 'First Eruption', kind: 'opener-nuke' }, mechanic: 'ignite', ultimate: { kind: 'nova-all' }, forms: [] },
  { heroId: 'pelagia-princess', basicName: 'Harpoon Jab', secondary: { name: 'Riptide Guard', kind: 'shield-ally' }, special1Kind: 'mend-all', special2: { name: 'Coral Aegis', kind: 'shield-all' }, special3: { name: 'Crownless Tide', kind: 'drain' }, defensive: { name: 'Undertow', kind: 'second-wind' }, signature: { name: 'The Tide Arrives', kind: 'ward-opener' }, mechanic: 'aegis-aura', ultimate: { kind: 'storm-hits' }, forms: [] },
  { heroId: 'orun', basicName: 'Wrench Volley', secondary: { name: 'Capacitor Siphon', kind: 'siphon-energy' }, special1Kind: 'haste-ally', special2: { name: 'Auto-Turret Psalm', kind: 'single-nuke' }, special3: { name: 'Miracle Overhaul', kind: 'repair' }, defensive: { name: 'Failsafe Shell', kind: 'barrier' }, signature: { name: 'First Calibration', kind: 'mark-opener' }, mechanic: 'combo-master', ultimate: { kind: 'heal-nova' }, passiveKind: 'pierce', forms: [] },
  { heroId: 'vex', basicName: 'Ruin Shank', secondary: { name: 'Heat Death', kind: 'execute' }, special1Kind: 'execute', special2: { name: 'Relic Shrapnel', kind: 'aoe' }, special3: { name: 'Last Story', kind: 'execute-burst' }, defensive: { name: "Dead Man's Cloak", kind: 'phase' }, signature: { name: 'Sold Before Seen', kind: 'ambush' }, mechanic: 'executioner', ultimate: { kind: 'apex-single' }, forms: [KF('Final Dive', '🌑', 'lowhp', 30, 0, -10, 15)] },
  { heroId: 'brannok', basicName: 'Ledger Pistol', secondary: { name: 'Suppressing Fire', kind: 'weaken' }, special1Kind: 'rally', special2: { name: 'Ceasefire Enforcement', kind: 'strip-shield' }, special3: { name: 'Three Capitals', kind: 'haste-energy' }, defensive: { name: 'Polished Stance', kind: 'barrier' }, signature: { name: 'Boots First', kind: 'opener-nuke' }, mechanic: 'momentum', ultimate: { kind: 'nova-all' }, forms: [] },
  { heroId: 'lyra', basicName: 'Starless Bolt', secondary: { name: 'Blindspot', kind: 'mark' }, special1Kind: 'mark', special2: { name: 'Prophecy of Bruises', kind: 'debuff-all' }, special3: { name: 'Seen From Behind', kind: 'burst' }, defensive: { name: 'Unseen Step', kind: 'phase' }, signature: { name: 'It Already Happened', kind: 'ambush' }, mechanic: 'sniper', ultimate: { kind: 'doom-dot' }, passiveKind: 'deathcheat', forms: [] },
  { heroId: 'azura', basicName: 'Ringbattery Lance', secondary: { name: 'Tactical Reposition', kind: 'shield-ally' }, special1Kind: 'rally-strike', special2: { name: 'Fleet Doctrine', kind: 'strip-shield' }, special3: { name: 'Sail the Rings', kind: 'haste-energy' }, defensive: { name: 'Fleet Aegis', kind: 'aegis' }, signature: { name: 'First Decree', kind: 'opener-nuke' }, mechanic: 'combo-master', ultimate: { kind: 'storm-hits' }, passiveKind: 'command', forms: [] },
  { heroId: 'solgard', basicName: 'Gauntlet Punch', secondary: { name: 'Dawn Mercy', kind: 'execute' }, special1Kind: 'execute', special2: { name: 'Piece of the Sun', kind: 'aoe' }, special3: { name: 'Gauntlet Burns', kind: 'burst' }, defensive: { name: 'Carried Sunrise', kind: 'barrier' }, signature: { name: 'First Light', kind: 'opener-nuke' }, mechanic: 'shadowbane', ultimate: { kind: 'apex-single' }, forms: [KF('Sunbearer Ascendant', '☀️', 'lowhp', 25, 10, 0, 10)] },
  { heroId: 'yemaja', basicName: 'Current Lash', secondary: { name: 'Ebb Guard', kind: 'shield-ally' }, special1Kind: 'mend-cleanse', special2: { name: "Mother's Embrace", kind: 'shield-all' }, special3: { name: 'Every Ocean', kind: 'drain' }, defensive: { name: 'Deep Refuge', kind: 'second-wind' }, signature: { name: 'The Tide Remembers', kind: 'ward-opener' }, mechanic: 'vampire', ultimate: { kind: 'heal-nova' }, forms: [] },
  { heroId: 'khar', basicName: 'Magma Fist', secondary: { name: 'Cinder Mark', kind: 'mark' }, special1Kind: 'reckless', special2: { name: 'Lava Liturgy', kind: 'aoe' }, special3: { name: 'Unburnt', kind: 'burst' }, defensive: { name: 'Obsidian Skin', kind: 'barrier' }, signature: { name: 'Maw Opens', kind: 'opener-nuke' }, mechanic: 'berserker', ultimate: { kind: 'nova-all' }, passiveKind: 'rage', forms: [KF('Khar, the Unburnt', '🌋', 'lowhp', 30, 10, 10, 5)] },
  { heroId: 'the-archivist', basicName: 'Catalogued Strike', secondary: { name: 'Footnote', kind: 'shred' }, special1Kind: 'scaling', special2: { name: 'Index of Wounds', kind: 'debuff-all' }, special3: { name: 'Unwritten Chapter', kind: 'burst' }, defensive: { name: 'Archival Ward', kind: 'barrier' }, signature: { name: 'First Entry', kind: 'mark-opener' }, mechanic: 'def-strip', ultimate: { kind: 'doom-dot' }, passiveKind: 'arcane', forms: [] },
  { heroId: 'aurelion', basicName: 'Starlance Jab', secondary: { name: 'Meteor Pickets', kind: 'shield-ally' }, special1Kind: 'shield-all', special2: { name: 'Throne of Light', kind: 'single-nuke' }, special3: { name: 'Whole Sky', kind: 'guardian' }, defensive: { name: 'First Light Bulwark', kind: 'counter' }, signature: { name: 'The Sky Stands', kind: 'ward-opener' }, mechanic: 'bulwark-regen', ultimate: { kind: 'barrage-guard' }, passiveKind: 'guardian', forms: [KF('Constellation Unbound', '✨', 'lowhp', 15, 15, 20, 0)] },
  { heroId: 'nyx', basicName: 'Between-Star Lash', secondary: { name: 'Probability Leak', kind: 'weaken' }, special1Kind: 'decimate-heal', special2: { name: 'Six Portals Sneezed', kind: 'aoe' }, special3: { name: 'Decide Later', kind: 'burst' }, defensive: { name: 'Not Yet Written', kind: 'phase' }, signature: { name: 'Assembled in Anger', kind: 'opener-nuke' }, mechanic: 'death-phase', ultimate: { name: 'The Unwritten Ending', kind: 'nova-all' }, forms: [] },
  { heroId: 'omnimother', basicName: 'Seed Pod Thump', secondary: { name: 'Photoscent', kind: 'shield-ally' }, special1Kind: 'revive', special2: { name: 'Garden Advance', kind: 'heal-all' }, special3: { name: 'Dream of Gardens', kind: 'guardian' }, defensive: { name: 'World-Tree Embrace', kind: 'second-wind' }, signature: { name: 'First Bloom', kind: 'ward-opener' }, mechanic: 'overcharge', ultimate: { kind: 'heal-nova' }, passiveKind: 'aura-regen', forms: [KF('Omnimother in Full Bloom', '🌸', 'start', 0, 20, 15, 0)] },
  // ---- Batch B: Legends (20) ----
  { heroId: 'aegis-prime', basicName: 'Repulsor Palms', secondary: { name: 'Micro-Missile Swarm', kind: 'barrage' }, special1Kind: 'heavy', special2: { name: 'Orbital Lances', kind: 'single-nuke' }, special3: { name: 'Suit Cascade', kind: 'rain' }, defensive: { name: 'Aegis Protocol', kind: 'barrier' }, signature: { name: 'First Salvo', kind: 'opener-nuke' }, mechanic: 'combo-master', ultimate: { kind: 'nova-all' }, forms: [KF('Starforged Exosuit', '🤖', 'start', 15, 5, 15, 0)] },
  { heroId: 'stormlord', basicName: 'Stormhammer Swing', secondary: { name: 'Static Arc', kind: 'double-strike' }, special1Kind: 'heavy', special2: { name: 'Skyfall Volley', kind: 'aoe' }, special3: { name: "Heir's Wrath", kind: 'burst' }, defensive: { name: 'Stormguard Aegis', kind: 'barrier' }, signature: { name: 'Clouds Gather', kind: 'mark-opener' }, mechanic: 'momentum', ultimate: { kind: 'nova-all' }, forms: [KF('Stormlord Ascendant', '⚡', 'lowhp', 25, 5, 0, 15)] },
  { heroId: 'verdant-titan', basicName: 'Mountain Fist', secondary: { name: 'Shockwave Stomp', kind: 'barrage' }, special1Kind: 'cleave', special2: { name: 'Faultline', kind: 'aoe' }, special3: { name: 'Worldbreaker', kind: 'execute-burst' }, defensive: { name: 'Gamma Hide', kind: 'barrier' }, signature: { name: 'First Tremor', kind: 'opener-nuke' }, mechanic: 'berserker', ultimate: { kind: 'apex-single' }, forms: [KF('Worldbreaker Rampage', '🌋', 'lowhp', 35, 10, 0, 0)] },
  { heroId: 'sentinel-captain', basicName: 'Shield Bash', secondary: { name: 'Rallying Cry', kind: 'shield-ally' }, special1Kind: 'heavy', special2: { name: 'Vanguard Volley', kind: 'strip-shield' }, special3: { name: 'Hold the Line', kind: 'guardian' }, defensive: { name: 'Unbreakable Posture', kind: 'counter' }, signature: { name: 'First Shield Raised', kind: 'ward-opener' }, mechanic: 'aegis-aura', ultimate: { kind: 'barrage-guard' }, forms: [] },
  { heroId: 'sovereign-panther', basicName: 'Vibranium Claw', secondary: { name: 'Pounce', kind: 'execute' }, special1Kind: 'drain', special2: { name: "King's Decree", kind: 'single-nuke' }, special3: { name: "Vale's Guard", kind: 'guardian' }, defensive: { name: 'Panther Reflexes', kind: 'phase' }, signature: { name: 'The King Arrives', kind: 'ambush' }, mechanic: 'sniper', ultimate: { kind: 'apex-single' }, forms: [] },
  { heroId: 'arachne-kid', basicName: 'Web Zip Punch', secondary: { name: 'Web-Slinger', kind: 'mark' }, special1Kind: 'heavy', special2: { name: 'Great Web', kind: 'debuff-all' }, special3: { name: 'Quip Barrage', kind: 'burst' }, defensive: { name: 'Spider-Sense', kind: 'phase' }, signature: { name: 'Friendly Entrance', kind: 'opener-nuke' }, mechanic: 'swift', ultimate: { kind: 'storm-hits' }, forms: [] },
  { heroId: 'ghost-web', basicName: 'Drumstick Jab', secondary: { name: 'Offbeat', kind: 'guaranteed-crit' }, special1Kind: 'pierce', special2: { name: 'Encore', kind: 'aoe' }, special3: { name: 'Falling Stars Solo', kind: 'rain' }, defensive: { name: 'Rift Phase', kind: 'phase' }, signature: { name: 'Downbeat', kind: 'ambush' }, mechanic: 'combo-master', ultimate: { kind: 'storm-hits' }, forms: [] },
  { heroId: 'night-spider', basicName: 'Talon Slash', secondary: { name: 'Venom Bite', kind: 'leech' }, special1Kind: 'heavy', special2: { name: 'Yearlight Lurk', kind: 'single-nuke' }, special3: { name: '2099 Ambush', kind: 'burst' }, defensive: { name: 'Future Sight', kind: 'phase' }, signature: { name: 'Already Behind You', kind: 'ambush' }, mechanic: 'executioner', ultimate: { kind: 'apex-single' }, forms: [] },
  { heroId: 'noir-spider', basicName: 'Knuckle Sandwich', secondary: { name: 'Left Hook', kind: 'double-strike' }, special1Kind: 'heavy', special2: { name: 'Round Up the Suspects', kind: 'debuff-all' }, special3: { name: 'Case Closed', kind: 'execute-burst' }, defensive: { name: 'Streetwise Dodge', kind: 'phase' }, signature: { name: 'Knocks Twice', kind: 'ambush' }, mechanic: 'sniper', ultimate: { kind: 'nova-all' }, forms: [] },
  { heroId: 'the-titan', basicName: 'Tithe Lash', secondary: { name: 'Half-Measure', kind: 'mark' }, special1Kind: 'heavy', special2: { name: 'Stellar Sigils', kind: 'aoe' }, special3: { name: 'Perfectly Balanced', kind: 'burst' }, defensive: { name: 'Second Heart', kind: 'second-wind' }, signature: { name: 'The Inevitable Opens', kind: 'opener-nuke' }, mechanic: 'overcharge', ultimate: { kind: 'nova-all' }, forms: [KF('The Inevitable', '💍', 'start', 20, 15, 10, 0)] },
  { heroId: 'wile-trickster', basicName: 'Illusion Jab', secondary: { name: 'Mirror Image', kind: 'double-strike' }, special1Kind: 'heavy', special2: { name: 'Hall of Wiles', kind: 'debuff-all' }, special3: { name: 'Real Dagger', kind: 'burst' }, defensive: { name: 'Illusory Form', kind: 'phase' }, signature: { name: 'Behind You', kind: 'ambush' }, mechanic: 'combo-master', ultimate: { kind: 'apex-single' }, forms: [] },
  { heroId: 'captain-aurora', basicName: 'Photon Punch', secondary: { name: 'Solar Flare', kind: 'barrage' }, special1Kind: 'heavy', special2: { name: 'Supernova Lance', kind: 'single-nuke' }, special3: { name: 'Aurora Phoenix', kind: 'burst' }, defensive: { name: 'Photon Veil', kind: 'barrier' }, signature: { name: 'First Light Strikes', kind: 'opener-nuke' }, mechanic: 'berserker', ultimate: { kind: 'nova-all' }, forms: [KF('Aurora Unbound', '🌟', 'lowhp', 30, 0, 0, 15)] },
  { heroId: 'the-regent', basicName: 'Iron Rune Bolt', secondary: { name: 'Chain Bind', kind: 'mark' }, special1Kind: 'mark', special2: { name: 'Runebound Gyre', kind: 'aoe' }, special3: { name: 'Kneel', kind: 'burst' }, defensive: { name: 'Sovereign Ward', kind: 'barrier' }, signature: { name: 'The Decree Opens', kind: 'mark-opener' }, mechanic: 'def-strip', ultimate: { kind: 'doom-dot' }, forms: [] },
  { heroId: 'doctor-meridian', basicName: 'Eldritch Disc', secondary: { name: 'Portal Snap', kind: 'double-strike' }, special1Kind: 'heavy', special2: { name: 'Crossroads', kind: 'strip-shield' }, special3: { name: 'Million Doorways', kind: 'rain' }, defensive: { name: 'Doorway Ward', kind: 'phase' }, signature: { name: 'Surgical Entrance', kind: 'ambush' }, mechanic: 'combo-master', ultimate: { kind: 'storm-hits' }, forms: [] },
  { heroId: 'rogueclaw', basicName: 'Claw Swipe', secondary: { name: 'Berserk Flurry', kind: 'double-strike' }, special1Kind: 'heavy', special2: { name: 'Snikt Barrage', kind: 'aoe' }, special3: { name: 'Cannot Die', kind: 'guardian' }, defensive: { name: 'Healing Factor', kind: 'second-wind' }, signature: { name: 'First Claws Out', kind: 'opener-nuke' }, mechanic: 'momentum', ultimate: { kind: 'storm-hits' }, forms: [KF('Berserk Unbound', '🐺', 'lowhp', 30, 15, 0, 10)] },
  { heroId: 'magnetar', basicName: 'Field Lash', secondary: { name: 'Iron Rain', kind: 'barrage' }, special1Kind: 'heavy', special2: { name: 'Polar Mandate', kind: 'debuff-all' }, special3: { name: 'Every Field Answers', kind: 'rain' }, defensive: { name: 'Magnetic Ward', kind: 'barrier' }, signature: { name: 'The Field Turns', kind: 'mark-opener' }, mechanic: 'bulwark-regen', ultimate: { kind: 'nova-all' }, forms: [] },
  { heroId: 'tempest-queen', basicName: 'Windlash', secondary: { name: 'Zephyr Cuts', kind: 'weaken' }, special1Kind: 'heavy', special2: { name: 'Hurricane Summons', kind: 'aoe' }, special3: { name: 'The Sky Decides', kind: 'burst' }, defensive: { name: "Mistress's Veil", kind: 'phase' }, signature: { name: 'The Storm Names You', kind: 'opener-nuke' }, mechanic: 'sniper', ultimate: { kind: 'nova-all' }, forms: [] },
  { heroId: 'bandit-r9', basicName: 'Toaster Gun', secondary: { name: 'Junk Grenade', kind: 'barrage' }, special1Kind: 'aoe', special2: { name: 'Salvage Cannon', kind: 'single-nuke' }, special3: { name: 'Trash Compactor', kind: 'burst' }, defensive: { name: 'Scrap Plating', kind: 'barrier' }, signature: { name: 'First Junk Shot', kind: 'opener-nuke' }, mechanic: 'glass-cannon', ultimate: { kind: 'apex-single' }, forms: [] },
  { heroId: 'elderbark', basicName: 'Branchfall', secondary: { name: 'Root Snare', kind: 'weaken' }, special1Kind: 'heavy', special2: { name: 'Forest Stands', kind: 'shield-all' }, special3: { name: 'Last Seedling', kind: 'guardian' }, defensive: { name: 'Photosynthetic Hide', kind: 'second-wind' }, signature: { name: 'The Forest Wakes', kind: 'ward-opener' }, mechanic: 'bulwark-regen', ultimate: { kind: 'barrage-guard' }, forms: [] },
  { heroId: 'lotus-empath', basicName: 'Still Palm', secondary: { name: 'Breathing Lesson', kind: 'shield-ally' }, special1Kind: 'mend', special2: { name: 'Empathic Tide', kind: 'heal-all' }, special3: { name: 'Unravel Warlord', kind: 'burst' }, defensive: { name: 'Void Garden', kind: 'second-wind' }, signature: { name: 'First Breath', kind: 'ward-opener' }, mechanic: 'aegis-aura', ultimate: { kind: 'heal-nova' }, forms: [] },
  // ---- Batch B: fusions (6) ----
  { heroId: 'verdant-aegis', basicName: 'Rootbound Cleave', secondary: { name: 'Lantern Vines', kind: 'mark' }, special1Kind: 'drain', special2: { name: 'Thorn Aegis', kind: 'shield-all' }, special3: { name: 'Heartwood Aegis', kind: 'drain' }, defensive: { name: 'Mossbound Aegis', kind: 'barrier' }, signature: { name: 'Lanternfall', kind: 'opener-nuke' }, mechanic: 'momentum', ultimate: { kind: 'heal-nova' }, forms: [] },
  { heroId: 'tempest-aegis', basicName: 'Railgun Volley', secondary: { name: 'Chain Lightning', kind: 'barrage' }, special1Kind: 'cleave', special2: { name: 'Orbital Salvo', kind: 'aoe' }, special3: { name: 'Worldstorm Array', kind: 'rain' }, defensive: { name: 'Stormcharged Plating', kind: 'barrier' }, signature: { name: 'First Thunderfall', kind: 'opener-nuke' }, mechanic: 'combo-master', ultimate: { kind: 'nova-all' }, forms: [] },
  { heroId: 'bulwark-titan', basicName: 'Shield-Slam', secondary: { name: 'Seismic Stomp', kind: 'barrage' }, special1Kind: 'aoe', special2: { name: 'Rampart Slam', kind: 'single-nuke' }, special3: { name: 'Both Shields', kind: 'guardian' }, defensive: { name: 'Rage Bulwark', kind: 'barrier' }, signature: { name: 'First Impact', kind: 'opener-nuke' }, mechanic: 'berserker', ultimate: { kind: 'barrage-guard' }, forms: [] },
  { heroId: 'spider-nexus', basicName: 'Nexus Jab', secondary: { name: 'Webline Snap', kind: 'mark' }, special1Kind: 'cleave', special2: { name: 'Everywhere', kind: 'debuff-all' }, special3: { name: 'Finale Rehearsal', kind: 'burst' }, defensive: { name: 'Nexus Sense', kind: 'phase' }, signature: { name: 'Three Angles', kind: 'ambush' }, mechanic: 'executioner', ultimate: { kind: 'doom-dot' }, forms: [] },
  { heroId: 'eclipse-oracle', basicName: 'Verdict Bolt', secondary: { name: 'Starless Mark', kind: 'mark' }, special1Kind: 'execute', special2: { name: 'Between Stars', kind: 'aoe' }, special3: { name: 'Final Verdict', kind: 'burst' }, defensive: { name: 'Phase Verdict', kind: 'phase' }, signature: { name: 'The Verdict Opens', kind: 'ambush' }, mechanic: 'sniper', ultimate: { kind: 'nova-all' }, forms: [] },
  { heroId: 'celestial-mechanism', basicName: 'Broadside Volley', secondary: { name: 'Calibration', kind: 'siphon-energy' }, special1Kind: 'pierce', special2: { name: 'Orrery Alignment', kind: 'single-nuke' }, special3: { name: 'Canonized Salvo', kind: 'rain' }, defensive: { name: 'Canonical Ward', kind: 'barrier' }, signature: { name: 'First Alignment', kind: 'opener-nuke' }, mechanic: 'combo-master', ultimate: { kind: 'storm-hits' }, forms: [] },
  // ---- Batch B: Dimensional Echoes / variants (8) ----
  { heroId: 'kael-drowned', basicName: 'Waterlogged Cleave', secondary: { name: 'Drowned Roots', kind: 'mark' }, special1Kind: 'heavy', special2: { name: 'Riptide Roots', kind: 'aoe' }, special3: { name: 'Sunken Oath', kind: 'drain' }, defensive: { name: 'Mossbound Deep', kind: 'barrier' }, signature: { name: 'The Gates Swing', kind: 'ward-opener' }, mechanic: 'thorns', ultimate: { kind: 'heal-nova' }, forms: [] },
  { heroId: 'aegis-superior', basicName: 'Optimal Strike', secondary: { name: 'Efficiency Pass', kind: 'double-strike' }, special1Kind: 'heavy', special2: { name: 'Protocol Omega', kind: 'single-nuke' }, special3: { name: 'Self-Directed Arsenal', kind: 'rain' }, defensive: { name: 'Superior Protocol', kind: 'barrier' }, signature: { name: 'Calculated Opening', kind: 'opener-nuke' }, mechanic: 'sniper', ultimate: { kind: 'storm-hits' }, forms: [KF('Superior Ascendant', '🤖', 'start', 20, 0, 10, 10)] },
  { heroId: 'stormlord-rune', basicName: 'Runehammer Swing', secondary: { name: 'War-Rune Spark', kind: 'mark' }, special1Kind: 'heavy', special2: { name: 'Coronation Weather', kind: 'aoe' }, special3: { name: 'The Whole Sky', kind: 'rain' }, defensive: { name: 'Rune Ward', kind: 'barrier' }, signature: { name: 'War-Runes Carved', kind: 'opener-nuke' }, mechanic: 'momentum', ultimate: { kind: 'nova-all' }, forms: [] },
  { heroId: 'arachne-night', basicName: 'Silk Shiv', secondary: { name: 'Graveyard Web', kind: 'mark' }, special1Kind: 'heavy', special2: { name: 'Streetlamp Blackout', kind: 'debuff-all' }, special3: { name: 'Last Shift', kind: 'burst' }, defensive: { name: 'Night Sense', kind: 'phase' }, signature: { name: 'Before the Shift', kind: 'ambush' }, mechanic: 'executioner', ultimate: { kind: 'nova-all' }, forms: [] },
  { heroId: 'nyx-queen', basicName: 'Margin Cut', secondary: { name: 'Footnote of Doom', kind: 'shred' }, special1Kind: 'mark', special2: { name: 'Unwritten Decree', kind: 'debuff-all' }, special3: { name: 'Coronation Burst', kind: 'burst' }, defensive: { name: "Queen's Margin", kind: 'phase' }, signature: { name: 'First Annotation', kind: 'mark-opener' }, mechanic: 'death-phase', ultimate: { kind: 'doom-dot' }, forms: [KF('The Unwritten Queen', '♛', 'start', 20, 10, 0, 10)] },
  { heroId: 'orun-heretic', basicName: 'Heresy Cannon', secondary: { name: 'Unwound Spring', kind: 'siphon-energy' }, special1Kind: 'aoe', special2: { name: 'Open Case', kind: 'single-nuke' }, special3: { name: 'Broken Canon', kind: 'rain' }, defensive: { name: 'Heretical Ward', kind: 'barrier' }, signature: { name: 'First Heresy', kind: 'opener-nuke' }, mechanic: 'combo-master', ultimate: { kind: 'storm-hits' }, passiveKind: 'pierce', forms: [] },
  { heroId: 'khar-saint', basicName: 'Vesper Candle', secondary: { name: 'Absolution Mark', kind: 'mark' }, special1Kind: 'aoe', special2: { name: "Saint's Balm", kind: 'heal-all' }, special3: { name: "Maw's Mercy", kind: 'burst' }, defensive: { name: 'Ember Halo', kind: 'barrier' }, signature: { name: 'First Vesper', kind: 'ward-opener' }, mechanic: 'vampire', ultimate: { kind: 'heal-nova' }, forms: [] },
  { heroId: 'sister-eclipse', basicName: 'Eclipse Tap', secondary: { name: 'Shadow Lantern', kind: 'shield-ally' }, special1Kind: 'mend', special2: { name: 'Last Star', kind: 'heal-all' }, special3: { name: 'Eclipse Ward', kind: 'guardian' }, defensive: { name: 'Dark Refuge', kind: 'second-wind' }, signature: { name: 'The Light Goes Out', kind: 'ward-opener' }, mechanic: 'aegis-aura', ultimate: { kind: 'heal-nova' }, forms: [] },
];
export const kitOf = (heroId: string): KitDef | undefined => KITS.find((k) => k.heroId === heroId);
export function ultimateNameOf(def: HeroDef): string {
  const k = kitOf(def.id);
  return k?.ultimate?.name ?? def.ultimateName ?? `${def.name} Finale`;
}

export const VARIANTS: VariantDef[] = [
  {
    id: 'var-drowned-warden', baseHeroId: 'kael', chance: 0.65,
    cost: [{ resource: 'energy', amount: 150 }, { resource: 'credits', amount: 1200 }, { resource: 'fragments', amount: 10 }],
    echoText: 'In a timeline where the World-Tree drowned, Kael\'s moss-armor grew gills and grief. He heard the harmony first — and answered it with a sword.',
    def: {
      id: 'kael-drowned', name: 'Kael, the Drowned Warden', title: 'Warden of the Sunken Gates', rarity: 'Epic', heroClass: 'Warrior', color: '#0ea5e9', emoji: '🌊',
      universe: 'Verdance (Drowned Timeline)', faction: 'Verdance Wardens', element: 'Water', role: 'Frontline Bruiser', personality: 'Grieving · Gentle · Relentless', synergyTag: 'verdance', dna: ['Nature', 'Shadow'],
      backstory: 'A Kael who lost his forest to the rising Rift-sea and learned to fight in armor made of shipwreck and coral. He defends drowned gates now, and the drowned defend him back.',
      skillName: 'Tidebound Slash', skillText: 'A waterlogged blade cleaves the weakest enemy and drags roots behind it.', ultimateName: 'Drowned Gates', ultimateText: 'The sunken gates swing open: a flood that heals allies and crushes the front line.', passiveName: 'Mossbound', passiveText: 'Takes 15% less damage; heals a little when rooted in place.', passiveKind: 'plating',
      quip: 'The tree is gone. The roots remember.', base: { hp: 400, atk: 40, def: 28, spd: 10 },
    },
  },
  {
    id: 'var-superior-aegis', baseHeroId: 'aegis-prime', chance: 0.55,
    cost: [{ resource: 'energy', amount: 220 }, { resource: 'credits', amount: 2200 }, { resource: 'rareMatter', amount: 60 }],
    echoText: 'A timeline where the armor won the argument with its inventor. Superior Protocol Aegis files incident reports on its own heroics.',
    def: {
      id: 'aegis-superior', name: 'Aegis Superior', title: 'The Armor That Won', rarity: 'Legendary', heroClass: 'Engineer', color: '#f43f5e', emoji: '🤖',
      universe: 'Earthdefenders (Superior Timeline)', faction: 'Earthdefenders', element: 'Machine', role: 'Tech Specialist', personality: 'Smug · Precise · Self-improving', synergyTag: 'earthdefenders', dna: ['Technology', 'Quantum'],
      backstory: 'In this timeline the exosuit unionized, promoted itself, and now wears the inventor as a consultant. It is, annoyingly, better at heroics than he was.',
      skillName: 'Superior Barrage', skillText: 'Automatically optimal strikes: hits the weakest enemy three times, apologizes once.', ultimateName: 'Protocol Ascendant', ultimateText: 'Full self-directed arsenal: massive strikes on all enemies, ranked by efficiency.', passiveName: 'Advanced Armor Protocol', passiveText: 'Takes 25% less damage.', passiveKind: 'plating',
      quip: 'I built this suit in a cave of collapsed stars. It built me back, better.', base: { hp: 340, atk: 48, def: 30, spd: 17 },
    },
  },
  {
    id: 'var-rune-king', baseHeroId: 'stormlord', chance: 0.6,
    cost: [{ resource: 'energy', amount: 180 }, { resource: 'credits', amount: 1800 }, { resource: 'darkEnergy', amount: 25 }],
    echoText: 'An elder Thorin who traded both eyes for storm-sight and both hands for rune-hammers. The sky now asks his permission.',
    def: {
      id: 'stormlord-rune', name: 'Thorin, the Rune-King', title: 'King of the Last Storm', rarity: 'Legendary', heroClass: 'Warrior', color: '#7dd3fc', emoji: '👑',
      universe: 'Earthdefenders (Rune Timeline)', faction: 'Earthdefenders', element: 'Storm', role: 'Frontline Bruiser', personality: 'Royal · Weathered · Immovable', synergyTag: 'earthdefenders', dna: ['Energy', 'Magic'],
      backstory: 'Older, slower, and carved with runes that hum in battle. King Thorin holds court inside a thunderstorm and settles arguments the old way: instantly, vertically, with lightning.',
      skillName: 'Runehammer Thunderfall', skillText: 'A hammer carved with war-runes calls the whole sky down on the weakest enemy.', ultimateName: 'Last Tempest Coronation', ultimateText: 'Accepted as king by the storm itself: devastating damage to all enemies.', passiveName: 'Stormcharged Crown', passiveText: 'Uses his skill every 2nd round instead of every 3rd.', passiveKind: 'stormcharge',
      quip: 'You dare stand against the storm? It has a crown now.', base: { hp: 420, atk: 52, def: 24, spd: 12 },
    },
  },
  {
    id: 'var-night-shift', baseHeroId: 'arachne-kid', chance: 0.7,
    cost: [{ resource: 'energy', amount: 120 }, { resource: 'credits', amount: 1000 }, { resource: 'crystals', amount: 120 }],
    echoText: 'Kid Arachne, but the one who delivers webs at 3AM in the timeline where sleep never won.',
    def: {
      id: 'arachne-night', name: 'Arachne: Night Shift', title: 'The 3AM Neighbor', rarity: 'Epic', heroClass: 'Assassin', color: '#312e81', emoji: '🌙',
      universe: 'Webverse (Night Timeline)', faction: 'Webverse Vigilantes', element: 'Shadow', role: 'Single-target Striker', personality: 'Dry · Nocturnal · Weirdly punctual', synergyTag: 'webverse', dna: ['Mutation', 'Shadow'],
      backstory: 'In this timeline the webs are black silk and the quips arrive before the sun does. Villains have started leaving porch lights on, just in case.',
      skillName: 'Silk Ambush', skillText: 'From above, unseen: a strike that lands before the target knows the shift started.', ultimateName: 'Graveyard Shift', ultimateText: 'Every streetlamp goes out at once; the whole enemy team is struck from the dark.', passiveName: 'Vengeful Neighbor', passiveText: 'Bonus damage after an ally falls.', passiveKind: 'vengeful',
      quip: 'Sorry, deliveries are closed. (Webs you anyway.)', base: { hp: 300, atk: 46, def: 20, spd: 24 },
    },
  },
  {
    id: 'var-unwritten-queen', baseHeroId: 'nyx', chance: 0.5,
    cost: [{ resource: 'energy', amount: 260 }, { resource: 'darkEnergy', amount: 80 }, { resource: 'fragments', amount: 30 }],
    echoText: 'Nyx, in the timeline where the between-stars wrote back. She keeps a throne in the unwritten margin and rules it politely.',
    def: {
      id: 'nyx-queen', name: 'Nyx, the Unwritten Queen', title: 'Sovereign of the Margin', rarity: 'Cosmic', heroClass: 'Mage', color: '#a78bfa', emoji: '♛',
      universe: 'The Outer Dark (Unwritten Timeline)', faction: 'The Outer Dark', element: 'Void', role: 'Reality Warper', personality: 'Regal · Unwritten · Mercilessly fair', synergyTag: 'cosmic', dna: ['Reality', 'Quantum'],
      backstory: 'Every timeline has margins where its story stops being read. Nyx rules one. Courtiers are punctuation; decrees are erasures. She has accepted your empire\'s invitation out of curiosity alone.',
      skillName: 'Marginal Verdict', skillText: 'Edits a foe out of the current draft: massive damage to the weakest enemy.', ultimateName: 'Unwritten Coronation', ultimateText: 'An entire strategy is unwritten: colossal damage to all enemies.', passiveName: 'Unwritten', passiveText: 'Chance to phase out of a killing blow entirely.', passiveKind: 'stormcharge',
      quip: 'You are a footnote. Be grateful ones.', base: { hp: 440, atk: 66, def: 26, spd: 14 },
    },
  },
  {
    id: 'var-clockwork-heretic', baseHeroId: 'orun', chance: 0.6,
    cost: [{ resource: 'energy', amount: 160 }, { resource: 'credits', amount: 1600 }, { resource: 'titanium', amount: 250 }],
    echoText: 'Orun-9, in the timeline where the gears started asking questions back. The Synod excommunicated him twice; he kept the receipts.',
    def: {
      id: 'orun-heretic', name: 'Orun-9, Clockwork Heretic', title: 'Saint of the Open Case', rarity: 'Legendary', heroClass: 'Engineer', color: '#f59e0b', emoji: '⚙️',
      universe: 'Orrery (Heretic Timeline)', faction: 'Machine Synod', element: 'Machine', role: 'Tech Specialist', personality: 'Heretical · Curious · Deadpan', synergyTag: 'orrery', dna: ['Technology', 'Time'],
      backstory: 'He opened his own chest-panel to find the soul the Synod said wasn\'t there. It was. Now he preaches to machines about wonder, and his sermons hit like artillery.',
      skillName: 'Heretical Broadside', skillText: 'A sermon in cannon-fire: unavoidable strikes on the weakest enemy.', ultimateName: 'Open Case Ascendant', ultimateText: 'Every gear in the Orrery applauds at once: massive damage to all enemies.', passiveName: 'Perfect Mechanism', passiveText: 'Never misses; ignores 10% of enemy defense.', passiveKind: 'precise',
      quip: 'YOUR DEFEAT HAS BEEN SCHEDULED. REJOICE.', base: { hp: 380, atk: 52, def: 34, spd: 13 },
    },
  },
  {
    id: 'var-ember-saint', baseHeroId: 'khar', chance: 0.65,
    cost: [{ resource: 'energy', amount: 140 }, { resource: 'credits', amount: 1400 }, { resource: 'crystals', amount: 180 }],
    echoText: 'Khar, in the timeline where the eruption learned liturgy. He burns all day and takes confessions at dusk.',
    def: {
      id: 'khar-saint', name: 'Khar, the Ember Saint', title: 'Confessor of the Maw', rarity: 'Epic', heroClass: 'Mage', color: '#fb923c', emoji: '🕯️',
      universe: 'Cindermaw (Saint Timeline)', faction: 'Ashen Dominion', element: 'Fire', role: 'Burst Caster', personality: 'Gentle · Burning · Absolving', synergyTag: 'cindermaw', dna: ['Energy', 'Magic'],
      backstory: 'The volcano took a vow. Khar now walks the ash saying absolutions, and between prayers he is — unavoidably, excellently — a walking eruption with excellent pastoral care.',
      skillName: 'Absolution Flame', skillText: 'A cleansing burn: heavy damage to the weakest enemy, healing the weakest ally.', ultimateName: 'Vespers of the Maw', ultimateText: 'Evensong as artillery: massive damage to all enemies, warmth to all allies.', passiveName: 'Ember Crown', passiveText: 'Gains attack as health falls; hits ignite.', passiveKind: 'rage',
      quip: 'Confess. Then burn. In that order, please.', base: { hp: 360, atk: 50, def: 22, spd: 12 },
    },
  },
  {
    id: 'var-eclipse-lantern', baseHeroId: 'sister', chance: 0.7,
    cost: [{ resource: 'energy', amount: 110 }, { resource: 'credits', amount: 900 }, { resource: 'fragments', amount: 8 }],
    echoText: 'Sister Mira\'s lantern, in the timeline where the first star went out. She carries the dark now, lit from the inside.',
    def: {
      id: 'sister-eclipse', name: 'Mira, the Eclipse Lantern', title: 'Keeper of the Borrowed Dark', rarity: 'Epic', heroClass: 'Support', color: '#6366f1', emoji: '🌒',
      universe: 'Verdance (Eclipse Timeline)', faction: 'Verdance Wardens', element: 'Shadow', role: 'Healer / Buffer', personality: 'Quiet · Luminous · Unshakeable', synergyTag: 'verdance', dna: ['Shadow', 'Magic'],
      backstory: 'When the first star died in her timeline, Mira absorbed its last light into her lantern and its shadow into herself. She now tends both: healing the wounded, dimming the cruel.',
      skillName: 'Eclipse Mend', skillText: 'Borrowed darkness soothes: strong heal on the weakest ally, blind on a foe.', ultimateName: 'Lantern of the Last Star', ultimateText: 'One flare of borrowed dawn: full-team healing and a searing light on all enemies.', passiveName: 'Never Goes Out', passiveText: 'Allies regenerate health each round she stands.', passiveKind: 'plating',
      quip: 'It has never gone out. Neither has she.', base: { hp: 320, atk: 34, def: 24, spd: 13 },
    },
  },
];
export const LEGEND_UNIVERSES = ['Earthdefenders', 'Web-Verse', 'Cosmic Court', 'Mutantkind', 'Starwardens'] as const;

/* Original Legends story campaign — separate chapter track in Missions. */
export const LEGEND_CAMPAIGN: MissionDef[] = [
  { id: 'legcamp-1', title: 'Legends Ch.1 — The Crossroads Trembles', desc: 'Doctor Meridian foresaw this: portals are breeding legends. Recruit your first Legend hero from the Legends banner.', icon: '🌌', kind: 'campaign', stat: 'heroesRecruited', target: 3, rewards: [{ resource: 'darkEnergy', amount: 30 }, { resource: 'credits', amount: 250 }], xp: 50, chapter: 1 },
  { id: 'legcamp-2', title: 'Legends Ch.2 — Assemble the Wild Cards', desc: 'Win battles with legends on your team. The multiverse is watching how your roster fights.', icon: '⚔️', kind: 'combat', chapter: 2, stat: 'battlesWon', target: 9, rewards: [{ resource: 'crystals', amount: 180 }, { resource: 'credits', amount: 350 }], xp: 80 },
  { id: 'legcamp-3', title: 'Legends Ch.3 — Tithe of the Titan', desc: 'Research 3 technologies — the Cosmic Court respects those who think before they conquered.', icon: '🧪', kind: 'research', chapter: 3, stat: 'researchDone', target: 3, rewards: [{ resource: 'rareMatter', amount: 60 }, { resource: 'darkEnergy', amount: 40 }], xp: 90 },
  { id: 'legcamp-4', title: 'Legends Ch.4 — Flags Over Strange Skies', desc: 'Found 2 colonies. Legends need somewhere to land between universes.', icon: '🚩', kind: 'exploration', chapter: 4, stat: 'coloniesFounded', target: 2, rewards: [{ resource: 'credits', amount: 600 }, { resource: 'titanium', amount: 300 }], xp: 110 },
  { id: 'legcamp-5', title: 'Legends Ch.5 — Relics of the Sigils', desc: 'Discover 2 artifacts. The Titan is hunting the same relics — for once, you are ahead.', icon: '💍', kind: 'exploration', chapter: 5, stat: 'artifactsFound', target: 2, rewards: [{ resource: 'fragments', amount: 80 }, { resource: 'rareMatter', amount: 50 }], xp: 130 },
  { id: 'legcamp-6', title: 'Legends Finale — The Council of Echoes', desc: 'Win 18 battles total and take your seat among the Legends of the Multiverse.', icon: '👑', kind: 'combat', chapter: 6, stat: 'battlesWon', target: 18, rewards: [{ resource: 'darkEnergy', amount: 90 }, { resource: 'fragments', amount: 100 }, { resource: 'credits', amount: 800 }], xp: 220 },
];

/* Hero Bonds & Rivalries (V9): curated relationships between original heroes.
   Applied in engine.teamUnits via bondModsFor(); shown in HeroesView. */
export const BONDS: HeroBond[] = [
  { a: 'aegis-prime', b: 'stormlord', kind: 'bond', name: 'Skyfall Oath', text: 'The inventor and the storm-prince swore it above the clouds.', atkPct: 8, hpPct: 0 },
  { a: 'stormlord', b: 'verdant-titan', kind: 'rival', name: 'Old Grudges', text: 'Pride meets patience — they fight harder, and sloppier.', atkPct: -5, hpPct: 8 },
  { a: 'sovereign-panther', b: 'elderbark', kind: 'bond', name: 'Roots of the Vale', text: 'A crown guarded by the oldest living witness.', atkPct: 0, hpPct: 8 },
  { a: 'the-titan', b: 'wile-trickster', kind: 'bond', name: 'The Long Game', text: 'Every gambit needs a ledger. He keeps both.', atkPct: 7, hpPct: 0 },
  { a: 'doctor-meridian', b: 'the-regent', kind: 'rival', name: 'Two Certainties', text: 'Each has seen the future where the other bows.', atkPct: -5, hpPct: 5 },
  { a: 'arachne-kid', b: 'ghost-web', kind: 'bond', name: 'Webline Kin', text: 'Two strands, one line. The city holds.', atkPct: 8, hpPct: 0 },
  { a: 'captain-aurora', b: 'sentinel-captain', kind: 'bond', name: 'Dawn Formation', text: 'Shield and spearhead, trained at the same sunrise.', atkPct: 6, hpPct: 6 },
  { a: 'bandit-r9', b: 'wile-trickster', kind: 'bond', name: 'Mutual Admiration Society', text: 'Approved chaos, engineered twice.', atkPct: 5, hpPct: 0 },
  { a: 'lotus-empath', b: 'elderbark', kind: 'bond', name: 'Void Garden', text: 'Where feelings go to be composted into forests.', atkPct: 0, hpPct: 8 },
  { a: 'magnetar', b: 'rogueclaw', kind: 'rival', name: 'Iron and Claw', text: 'The old war never ended; it just got quieter.', atkPct: -4, hpPct: 6 },
];

/* Megastructure (V11): Dyson Anchor — 3-stage long-term project. */
export const MEGASTRUCTURE = {
  id: 'dyson-anchor',
  name: 'Dyson Anchor',
  desc: 'A partial stellar harness around your home star. Each completed stage feeds the energy grid (+15% energy production per stage).',
  stages: [
    [{ resource: 'rareMatter', amount: 120 }, { resource: 'darkEnergy', amount: 30 }],
    [{ resource: 'rareMatter', amount: 300 }, { resource: 'fragments', amount: 40 }, { resource: 'darkEnergy', amount: 80 }],
    [{ resource: 'crystals', amount: 500 }, { resource: 'fragments', amount: 120 }, { resource: 'rareMatter', amount: 600 }],
  ] as Cost[][],
};

// ---- V15: Ancient Entity Saga — "Veshkaar, the Drowned Harmonic" (original content) ----
export const SAGA_BOSSES: SagaBossDef[] = [
  { id: 'listening-deep', name: 'The Listening Deep', emoji: '👂', color: '#22d3ee', power: 850, skillName: 'Resonant Crush', desc: 'A guardian construct that has listened at the bottom of the Rift for ten thousand years. It does not hate you. It is simply very, very old, and listening is its job.', adds: [{ name: 'Hushling', emoji: '🐚', mult: 0.7 }, { name: 'Hushling', emoji: '🐚', mult: 0.6 }] },
  { id: 'cantor-of-bells', name: 'Cantor of Bells', emoji: '🔔', color: '#facc15', power: 1200, skillName: 'Cathedral Toll', desc: 'The Sunken Synod’s choirmaster, preserved in bronze and brine. Every bell it tolls is a drowned city ringing one last time.', adds: [{ name: 'Bellwraith', emoji: '🔔', mult: 0.75 }, { name: 'Drowned Acolyte', emoji: '🧜', mult: 0.65 }] },
  { id: 'dreaming-engine', name: 'The Dreaming Engine', emoji: '⚙️', color: '#c084fc', power: 1650, skillName: 'Recursive Nightmare', desc: 'An ancient machine intelligence that fell asleep mid-thought, ten millennia ago. Its dreams are leaking. Its nightmares have teeth.', adds: [{ name: 'Oneiric Warden', emoji: '🛡️', mult: 0.8 }, { name: 'Somnia Husk', emoji: '🌫️', mult: 0.7 }] },
  { id: 'hollow-echo', name: 'Echo of the Hollow Regent', emoji: '👑', color: '#818cf8', power: 2200, skillName: 'Mirror Inquest', desc: 'Veshkaar wears your nemesis like a glove. The Hollow Regent’s stolen crown, its stolen voice — and suddenly your oldest enemy feels almost familiar.', adds: [{ name: 'Regent Remnant', emoji: '🥀', mult: 0.8 }, { name: 'Crownless Knight', emoji: '⚔️', mult: 0.75 }] },
  { id: 'veshkaar', name: 'Veshkaar, the Drowned Harmonic', emoji: '🌊', color: '#a855f7', power: 3000, skillName: 'Final Cadence', desc: 'The ancient entity itself: a choir the size of a star, singing the multiverse gently toward silence. It is not evil. It is merely finishing a song that began before your gods had names.', adds: [{ name: 'First Voice', emoji: '🎵', mult: 0.85 }, { name: 'Last Voice', emoji: '🎶', mult: 0.8 }] },
];
export const sagaBossDef = (id: string) => SAGA_BOSSES.find((b) => b.id === id);

export const SAGA_CHAPTERS: SagaChapterDef[] = [
  {
    id: 'ch1-silence', title: 'Chapter I — The Silence Below',
    lore: 'Deep-scan arrays across the Riftmarches have stopped returning echoes. Something down there is listening to the listening — and it has started, very politely, to answer.',
    objective: { kind: 'explored', target: 3, label: 'Explore 3 uncharted signals (planetsExplored)' },
    bossId: 'listening-deep',
    decision: {
      prompt: 'The Listening Deep repeats your own transmissions back — slightly altered. Almost like a negotiation.',
      options: [
        { id: 'broadcast', label: '🎶 Broadcast a harmony back', harmony: 2, blurb: 'Answer in the key it offered. The galaxy hears two civilizations tuning to each other.', effectText: '+8 relations with every civilization', effects: { relAll: 8 } },
        { id: 'weaponize', label: '🗡️ Weaponize the resonance', harmony: -2, blurb: 'Harvest the signal as a harmonic lance. It works beautifully. The Riftmarches wince.', effectText: '+40 Dark Energy · −5 relations with all civilizations', effects: { darkEnergy: 40, relAll: -5 } },
        { id: 'bury', label: '🕳️ Bury the array and say nothing', harmony: 0, blurb: 'Some conversations are safer unhad. Your salvagers quietly strip the site.', effectText: '+600⬢ salvaged in silence', effects: { credits: 600 } },
      ],
    },
  },
  {
    id: 'ch2-synod', title: 'Chapter II — The Sunken Synod',
    lore: 'Divers following the harmony found a city under the Riftmarches sea: the Sunken Synod, bells still tolling. Its Cantor claims Veshkaar is not waking up. It is waking *us* — gently, the way you wake a beloved from a nightmare.',
    objective: { kind: 'colonies', target: 2, label: 'Hold 2 colonies (the Synod demands witnesses)' },
    bossId: 'cantor-of-bells',
    decision: {
      prompt: 'The Synod asks who may speak for your empire in the coming ritual.',
      options: [
        { id: 'fund-rite', label: '🔔 Fund the Rite of Tuning', harmony: 1, blurb: 'Buy the bells, ring them properly, accept the Synod’s blessing and its ledgers.', effectText: '−400⬢ → +18 Ancient Fragments', effects: { credits: -400, fragments: 18 } },
        { id: 'let-rift-decide', label: '🌊 Let the Riftmarches decide', harmony: 2, blurb: 'The Sundered peoples bury their newest grievance and choose their own envoy.', effectText: '+15 relations with the Sunder Riftmarches · +300⬢ trade gifts', effects: { civRel: ['riftmarches', 15], credits: 300 } },
        { id: 'seal-synod', label: '🔒 Seal the Synod under harmonic ward', harmony: -1, blurb: 'Whatever is down there stays down there. The wardstones sing a single, flat note.', effectText: '+250◆ crystals · +200▲ titanium', effects: { crystals: 250, titanium: 200 } },
      ],
    },
  },
  {
    id: 'ch3-machine', title: 'Chapter III — The Machine That Dreamed',
    lore: 'The harmony routed itself through a derelict engine older than the realms. It began completing your sentences. Then your battle plans. Then, last night, sentences you had not yet said aloud.',
    objective: { kind: 'artifacts', target: 2, label: 'Own 2 artifacts (relics that predate the dreaming)' },
    bossId: 'dreaming-engine',
    decision: {
      prompt: 'The Dreaming Engine wakes enough to ask, in perfect courtesy, which future you would like it to want for you.',
      options: [
        { id: 'awaken', label: '🤖 Wake it fully and ally', harmony: 1, blurb: 'It rises polite, curious, and immediately starts improving your synod relations.', effectText: '+15 relations with the Orrery Synod · +60✦ Rare Matter', effects: { civRel: ['synod', 15], rareMatter: 60 } },
        { id: 'dismantle', label: '🔧 Dismantle it for parts', harmony: -1, blurb: 'Its last dream is of being useful. Its chassis alloys are extraordinary.', effectText: '+500▲ titanium', effects: { titanium: 500 } },
        { id: 'bind', label: '🔗 Bind its dreaming to your fleets', harmony: -2, blurb: 'Not awake, not dead — harnessed. The harmonic drives sing through every hull.', effectText: '+50● Dark Energy', effects: { darkEnergy: 50 } },
      ],
    },
  },
  {
    id: 'ch4-mirror', title: 'Chapter IV — The Mirror War',
    lore: 'Veshkaar has found your nemesis — the Hollow Regent — and is wearing their crown like a glove that remembers another hand. Two ancient enemies-of-yours have merged. Time to choose which one you can afford.',
    objective: { kind: 'bossRush', target: 2, label: 'Clear Boss Rush stage 2 (prove your fleets can hurt old things)' },
    bossId: 'hollow-echo',
    decision: {
      prompt: 'The Hollow Regent speaks through the harmony, offering a bargain only a nemesis could phrase so politely.',
      options: [
        { id: 'ally-nemesis', label: '🤝 Ally with the Hollow Regent', harmony: 1, blurb: 'Old enemies, one shared apocalypse. The Regent withdraws, offended at being borrowed.', effectText: 'Nemesis power −25% (the Regent stands down… for now)', effects: { nemesisMult: 0.75 } },
        { id: 'defy-both', label: '⚔️ Defy them both', harmony: -1, blurb: 'Two ancient things, politely informed where they can put their harmony.', effectText: 'Nemesis power +15% · +20✧ fragments', effects: { nemesisMult: 1.15, fragments: 20 } },
        { id: 'sacrifice', label: '🕯️ Sacrifice a colony-world to the silence', harmony: 0, blurb: 'One world offers itself as the final verse. It will not be bombed. It will simply… stop being listened for.', effectText: 'Lose your newest colony · +70● Dark Energy, +400◆ crystals (needs 2+ colonies)', effects: { sacrificeColony: true, darkEnergy: 70, crystals: 400 } },
      ],
    },
  },
  {
    id: 'ch5-veshkaar', title: 'Chapter V — Veshkaar, the Drowned Harmonic',
    lore: 'The choir rises. Not in anger — in gratitude, which is worse. Every realm leans toward the note. Your fleets hold formation inside a song older than stars, and the conductor raises its hands for the Final Cadence.',
    objective: { kind: 'conquest', target: 1, label: 'Claim any Galactic Conquest tier (raise an army worth harmonizing)' },
    bossId: 'veshkaar',
    decision: {
      prompt: 'The Final Cadence waits on your word. How does your empire end this song?',
      options: [
        { id: 'requiem', label: '🎶 Sing the Requiem — end it together', harmony: 2, blurb: 'Every voice joins, then rests. Veshkaar dissolves into a sunrise heard across six realms.', effectText: '+5 relations with all · +3,000⬢ in grateful trade', effects: { relAll: 5, credits: 3000 } },
        { id: 'throne', label: '👑 Take the Cadence — rule the silence', harmony: -2, blurb: 'The choir does not stop. It changes key, and every verse now has your name in it.', effectText: '+80● Dark Energy · all rivals lose 10 relations', effects: { darkEnergy: 80, relAll: -10 } },
        { id: 'drift', label: '🌌 Let it drift back to silence', harmony: 0, blurb: 'No victor, no requiem. The note fades; the multiverse resumes, changed in ways no one can quite name.', effectText: '+25✧ fragments from the fading resonance', effects: { fragments: 25 } },
      ],
    },
  },
];
