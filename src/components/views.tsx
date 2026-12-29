import { useState } from 'react';
import {
  ACHIEVEMENTS, ALL_HEROES, ARTIFACTS, BUILDINGS, CAMPAIGN, DAILY_POOL, DYNAMIC_EVENTS, HEROES, LEGEND_CAMPAIGN, LEGEND_HEROES, MEGASTRUCTURE, PLANETS, REALMS, RESOURCE_META,
  ACADEMY, COMMANDERS, COMMANDER_RECRUIT_COST, COUNCIL_ROLES, FUSIONS, SAGA_CHAPTERS, VARIANTS, SHIPS, SIMULATED_RIVALS, TECHS, artifactDef, equipmentById, kitOf, sagaBossDef, buildingDef, heroDef, planetDef, realmDef, shipDef, talentsForClass, techDef, ultimateNameOf,
} from '../game/data';
import {
  LEGEND_SUMMON_COST, SUMMON_COST, SUMMON10_COST, advise, bondSummary, canAfford, civicPulse, districtsOf, FORMATIONS, FORGE_COST, galacticNews, isDiscovered, shipUpgradeCost, npcCivilizations, realmStanding, defensePower, empirePower, evolutionCost, explorationMultiplier,
  alliedSupportPower, commanderLevelOf, sagaObjectiveStatus, fusionStatus, heroRankOf, isFavorite, nextLevelPreview, dnaOf, personalityOf, variantStatus, masteryRankOf, masteryTitle, MASTERY_THRESHOLDS, awakeningOptionsFor, awakeningStatus, equipmentUpgradeCost, talentRespecCost, FORGE_TIERS, bondRelation, bestBondsFor, heroNemesisFor, legacyScore, councilFit, questChapterFor, hallOfFame, CLASS_RING, classAdvantage, kitUnlocksFor, DEV_TIERS, DEV_UPGRADE_COSTS, PLANET_SURVEY_COST, devTierName, planetDefenseCost, planetDevOf, fleetPower, fleetUpkeepPerSecond, groupPower, CONQUEST_TIERS, conquestStatus, heroPower, heroStats, maintainFleetCost, planetExploreRewards, productionPerSecond, productionBreakdown, computeCapacity, buildingOperational, synergyBonus, xpForLevel,
} from '../game/engine';
import { sfx } from '../game/audio';
import HeroPortrait from './HeroPortrait';
import type { GameState, GraphicsQuality, OwnedHero, ResourceId } from '../game/types';

export interface GameActions {
  summon: (count: 1 | 10) => void;
  trainHero: (uid: string) => void;
  evolveHero: (uid: string) => void;
  upgradeSkill: (uid: string) => void;
  toggleTeam: (uid: string) => void;
  equipArtifact: (heroUid: string, artifactId: string | null) => void;
  upgradeArtifact: (artifactId: string) => void;
  startResearch: (techId: string) => void;
  buildShip: (shipId: string) => void;
  explorePlanet: (planetId: string) => void;
  colonizePlanet: (planetId: string) => void;
  fightRealm: (realmId: string) => void;
  fightBoss: (realmId: string) => void;
  fightArena: (rivalIdx: number) => void;
  sellResource: (r: ResourceId, amount: number) => void;
  claimMission: (id: string) => void;
  hasReplay: boolean;
  replayLastBattle: () => void;
  fightNemesis: () => void;
  forgeArtifact: () => void;
  ascend: () => void;
  buildMegastructure: () => void;
  fightBossRush: () => void;
  diplomacy: (civId: string, kind: 'trade' | 'pact' | 'gift' | 'embargo' | 'war') => void;
  upgradeShip: (shipId: string) => void;
  setFormation: (f: string) => void;
  fightDefense: () => void;
  deepScan: () => void;
  claimConquest: (tierId: string) => void;
  recruitCommander: (id: string) => void;
  assignCommander: (id: string) => void;
  maintainFleet: () => void;
  createGroup: () => void;
  deleteGroup: (groupId: string) => void;
  detachShip: (groupId: string, shipId: string, n: number) => void;
  returnShip: (groupId: string, shipId: string, n: number) => void;
  setGroupFormation: (groupId: string, formation: string) => void;
  assignGroupCommander: (groupId: string, commanderId: string) => void;
  runMission: (groupId: string, kind: 'escort' | 'intercept' | 'expedition') => void;
  fightSagaBoss: () => void;
  makeSagaDecision: (optionId: string) => void;
  toggleFavorite: (uid: string) => void;
  fuseHeroes: (recipeId: string) => void;
  rescueVariant: (variantId: string) => void;
  fightHeroNemesis: (uid: string) => void;
  trainAcademy: (uid: string, activityId: string) => void;
  appointCouncil: (roleId: string, uid: string) => void;
  councilDecision: (roleId: string, choiceIdx: number) => void;
  fightQuest: (uid: string, choice: string) => void;
  duel: (uid: string) => void;
  enterTournament: (uid: string) => void;
  fightTournament: () => void;
  chooseTalent: (uid: string, talentId: string) => void;
  respecTalents: (uid: string) => void;
  awakenHero: (uid: string, pathId: string) => void;
  forgeEquipment: (tierId: string) => void;
  equipItem: (itemUid: string, heroUid: string) => void;
  unequipItem: (itemUid: string) => void;
  upgradeEquipment: (itemUid: string) => void;
  upgradePlanet: (planetId: string) => void;
  setPlanetSpec: (planetId: string, spec: string) => void;
  buildPlanetDefense: (planetId: string) => void;
  surveyPlanetAction: (planetId: string) => void;
  setTradeRoute: (planetId: string, civId: string) => void;
  claimEvent: () => void;
  createAlliance: (name: string) => void;
  donateAlliance: (amount: number) => void;
  renamePlayer: (name: string) => void;
  setGraphics: (q: GraphicsQuality) => void;
  claimAchievement: (id: string) => void;
  summonLegend: () => void;
}

export function CostLine({ costs, s }: { costs: { resource: ResourceId; amount: number }[]; s: GameState }) {
  return (
    <span className="cost-line">
      {costs.map((c) => {
        const have = Math.floor(s.resources[c.resource] ?? 0);
        const ok = have >= c.amount;
        return (
          <span key={c.resource} className={`cost-chip ${ok ? '' : 'cost-chip--poor'}`} title={RESOURCE_META[c.resource].name}>
            {RESOURCE_META[c.resource].icon} {c.amount.toLocaleString()} <small>({have.toLocaleString()})</small>
          </span>
        );
      })}
    </span>
  );
}

export const fmtTime = (ms: number) => {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60), r = sec % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
};

const rarityClass = (r: string) => `rarity-${r.toLowerCase()}`;

/* ================================ HEROES ================================ */

export function HeroesView({ s, act }: { s: GameState; act: GameActions }) {
  const [selUid, setSelUid] = useState<string | null>(s.heroes[0]?.uid ?? null);
  const [tab, setTab] = useState<'collection' | 'legends'>('collection');
  const [query, setQuery] = useState('');
  const [rarityFilter, setRarityFilter] = useState('All');
  const [sortMode, setSortMode] = useState<'power' | 'level' | 'name' | 'rarity'>('power');
  const [favOnly, setFavOnly] = useState(false);
  const [compareUids, setCompareUids] = useState<string[]>([]);
  const rarityRank: Record<string, number> = { Cosmic: 7, Mythic: 6, Legendary: 5, Epic: 4, Rare: 3, Uncommon: 2, Common: 1 };
  const q = query.trim().toLowerCase();
  const visibleHeroes = s.heroes
    .filter((h) => rarityFilter === 'All' || heroDef(h.heroId).rarity === rarityFilter)
    .filter((h) => !favOnly || isFavorite(s, h.uid))
    .filter((h) => q === '' || `${heroDef(h.heroId).name} ${heroDef(h.heroId).title} ${heroDef(h.heroId).faction ?? ''} ${heroDef(h.heroId).element ?? ''} ${heroDef(h.heroId).role ?? ''}`.toLowerCase().includes(q))
    .sort((a, b) => sortMode === 'power' ? heroPower(s, b) - heroPower(s, a) : sortMode === 'level' ? b.level - a.level : sortMode === 'rarity' ? (rarityRank[heroDef(b.heroId).rarity] ?? 0) - (rarityRank[heroDef(a.heroId).rarity] ?? 0) : heroDef(a.heroId).name.localeCompare(heroDef(b.heroId).name));
  const sel: OwnedHero | undefined = s.heroes.find((h) => h.uid === selUid) ?? s.heroes[0];
  const syn = synergyBonus(s);
  const teamPower = s.team.reduce((a, uid) => { const h = s.heroes.find((x) => x.uid === uid); return a + (h ? heroPower(s, h) : 0); }, 0);
  return (
    <div className="view">
      <div className="heroes-banner" style={{ backgroundImage: `linear-gradient(90deg, rgba(7,10,28,.9) 26%, rgba(7,10,28,.45) 62%, rgba(7,10,28,.12)), url(${import.meta.env.BASE_URL}art/heroes-hall.jpg)`, backgroundSize: 'cover', backgroundPosition: 'center 40%' }}>
        <div>
          <h2>🏛️ Hall of Legends</h2>
          <p>Every hero you have summoned stands in this hall — {s.heroes.length} of {ALL_HEROES.length} gathered. Duplicates empower the original (+XP).</p>
        </div>
      </div>
      <div className="view-head">
        <div>
          <h2>🦸 Hero Command</h2>
          <p>Recruit legends from across the multiverse. Duplicates empower the original hero (+XP).</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-ghost" disabled={!canAfford(s, SUMMON_COST)} onClick={() => act.summon(1)}>
            Summon ×1<br /><CostLine s={s} costs={SUMMON_COST} />
          </button>
          <button className="btn btn-primary" disabled={!canAfford(s, SUMMON10_COST)} onClick={() => act.summon(10)}>
            Summon ×10 (1 guaranteed Rare+) ✨<br /><CostLine s={s} costs={SUMMON10_COST} />
          </button>
        </div>
      </div>

      <div className="roster-tabs" role="tablist" aria-label="Hero roster">
        <button role="tab" aria-selected={tab === 'collection'} className={tab === 'collection' ? 'on' : ''} onClick={() => { setTab('collection'); sfx.click(); }}>🏛️ Empire Collection ({s.heroes.length})</button>
        <button role="tab" aria-selected={tab === 'legends'} className={tab === 'legends' ? 'on' : ''} onClick={() => { setTab('legends'); sfx.portal(); }}>🌌 Legends of the Multiverse ({LEGEND_HEROES.filter((l) => s.heroes.some((h) => h.heroId === l.id)).length}/{LEGEND_HEROES.length})</button>
      </div>
      {tab === 'legends' ? (
        <LegendsRoster s={s} act={act} onSelectOwned={(uid) => { setSelUid(uid); setTab('collection'); }} />
      ) : (
      <>
      <div className="stat-strip">
        <span>Heroes owned <b>{s.heroes.length} / {ALL_HEROES.length}</b></span>
        <span>Team power <b>{teamPower.toLocaleString()}</b></span>
        <span>Synergy <b>{syn.pairs ? `+${syn.pct}% (${syn.tags.join(', ')})` : 'none — match tags for +10%'}</b></span>
        <span>Bonds <b>{bondSummary(s).length ? bondSummary(s).map((b) => `${b.kind === 'bond' ? '💞' : '⚔️'} ${b.name}`).join(', ') : 'none yet — pair heroes with shared history'}</b></span>
        <span>Team slots <b>{s.team.length}/3</b></span>
      </div>

      <div className="hero-toolbar">
        <input className="hero-search" placeholder="🔎 Search name, faction, element, role…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search heroes" />
        <select value={rarityFilter} onChange={(e) => setRarityFilter(e.target.value)} aria-label="Filter by rarity">
          {['All', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Cosmic'].map((r) => <option key={r} value={r}>{r === 'All' ? 'All rarities' : r}</option>)}
        </select>
        <select value={sortMode} onChange={(e) => setSortMode(e.target.value as typeof sortMode)} aria-label="Sort heroes">
          <option value="power">Sort: Power</option>
          <option value="level">Sort: Level</option>
          <option value="name">Sort: Name</option>
          <option value="rarity">Sort: Rarity</option>
        </select>
        <button className={`btn btn-small ${favOnly ? 'btn-gold' : ''}`} onClick={() => setFavOnly((v) => !v)}>⭐ Favorites only</button>
        <span className="muted">Showing {visibleHeroes.length} of {s.heroes.length} · tap ☆ to favorite, ⇄ to compare</span>
      </div>
      <div className="split">
        <div className="hero-grid">
          {visibleHeroes.map((h) => {
            const d = heroDef(h.heroId);
            const onTeam = s.team.includes(h.uid);
            return (
              <button key={h.uid} className={`hero-card ${rarityClass(d.rarity)} ${sel?.uid === h.uid ? 'selected' : ''}`} onClick={() => { setSelUid(h.uid); sfx.click(); }}>
                <div className="hero-portrait" style={{ borderColor: d.color }}>
                  <HeroPortrait hero={d} />
                  <span className="hero-emoji-badge">{d.emoji}</span>
                  {onTeam && <span className="hero-onteam">TEAM</span>}
                </div>
                <div className="hero-meta">
                  <b>{d.name}</b>
                  <small>{d.title}</small>
                  <span className={`rarity-tag ${rarityClass(d.rarity)}`}>{d.rarity} · {d.heroClass}</span>
                  {d.universe && <small className="universe-chip">🌌 {d.universe}</small>}
                  <small>Lv.{h.level} · {'★'.repeat(h.stars)}{'☆'.repeat(5 - h.stars)} · ❤️{Math.round(s.heroLoyalty?.[h.uid] ?? 50)} · Pwr {heroPower(s, h).toLocaleString()}</small>
                  <small>{heroRankOf(h)} · {d.faction ?? ''}</small>
                  <span className="hero-card-actions">
                    <span role="button" className="fav-star" title="Favorite" onClick={(e) => { e.stopPropagation(); act.toggleFavorite(h.uid); }}>{isFavorite(s, h.uid) ? '⭐' : '☆'}</span>
                    <span role="button" className="cmp-btn" title="Compare two heroes" onClick={(e) => { e.stopPropagation(); setCompareUids((prev) => prev.includes(h.uid) ? prev.filter((u) => u !== h.uid) : [...prev.slice(-1), h.uid]); }}>{compareUids.includes(h.uid) ? '✓ Comparing' : '⇄ Compare'}</span>
                  </span>
                </div>
              </button>
            );
          })}
          {s.heroes.length === 0 && <p className="empty">No heroes yet — summon your first legend above.</p>}
        </div>

        {sel && (() => {
          const d = heroDef(sel.heroId);
          const st = heroStats(s, sel);
          const preview = nextLevelPreview(s, sel.uid);
          const evoCost = evolutionCost(sel);
          const onTeam = s.team.includes(sel.uid);
          const skillCost = [{ resource: 'rareMatter' as ResourceId, amount: 20 * sel.skillLevel }, { resource: 'credits' as ResourceId, amount: 250 * sel.skillLevel }];
          const trainCost = [{ resource: 'credits' as ResourceId, amount: 120 + sel.level * 45 }];
          return (
            <aside className="panel detail-panel">
              <div className="detail-hero" style={{ background: `linear-gradient(150deg, ${d.color}66, transparent)` }}>
                <div className="detail-art" style={{ borderColor: d.color }}><HeroPortrait hero={d} large /></div>
                <div>
                  <h3>{d.name}</h3>
                  <small>{d.title} · {d.heroClass}</small>
                  <div><span className={`rarity-tag ${rarityClass(d.rarity)}`}>{d.rarity}</span> <span className="tag">Lv.{sel.level}</span> <span className="tag">{'★'.repeat(sel.stars)}</span></div>
                </div>
              </div>
              <p className="lore">{d.backstory}</p>
              <div className="xpbar"><div style={{ width: `${Math.min(100, (sel.xp / xpForLevel(sel.level)) * 100)}%` }} /></div>
              <small>{sel.xp} / {xpForLevel(sel.level)} XP to next level</small>
              <div className="stat-grid">
                <span>❤️ HP <b>{st.hp.toLocaleString()}</b></span><span>⚔️ ATK <b>{st.atk}</b></span>
                <span>🛡️ DEF <b>{st.def}</b></span><span>💨 SPD <b>{st.spd}</b></span>
                <span>🎯 Skill <b>{d.skillName} Lv.{sel.skillLevel}</b></span><span>🧬 Synergy <b>{d.synergyTag}</b></span>
              </div>
              <p className="muted">{d.skillText} Skill upgrade: +damage/healing per level (real effect in combat).</p>
              <div className="ability-block"><b>🏅 Rank</b><span>{heroRankOf(sel)} · Power {heroPower(s, sel).toLocaleString()} · Loyalty ❤️{Math.round(s.heroLoyalty?.[sel.uid] ?? 50)}</span></div>
              <div className="ability-block"><b>🌌 Profile</b><span>{d.universe ?? '—'} · {d.faction ?? '—'} · {d.element ?? '—'} · {d.role ?? d.heroClass}</span></div>
              <div className="ability-block"><b>🧬 Multiverse DNA</b><span>{dnaOf(d).join(' · ')} — drives fusion resonance, awakening paths, equipment fit and counters</span></div>
              <div className="ability-block"><b>🎯 Class counters — {d.heroClass}</b><span>
                {(() => { const i = (CLASS_RING as readonly string[]).indexOf(d.heroClass); return i >= 0
                  ? <>Deals <b>+15%</b> damage to <b>{CLASS_RING[(i + 1) % CLASS_RING.length]}</b>, takes <b>−10%</b> incoming from <b>{CLASS_RING[(i + CLASS_RING.length - 1) % CLASS_RING.length]}</b>. Defender and Cosmic Entity matchups are neutral.</>
                  : <>This class stands outside the counter ring — all matchups neutral (1.00×).</>; })()}
              </span></div>
              <div className="personality-box">
                <b>🎭 Personality</b>
                {Object.entries(personalityOf(d)).map(([dim, v]) => (
                  <span key={dim} className="pers-row"><i>{dim}</i><span className="pers-bar"><i style={{ width: `${v}%` }} /></span><b>{v}</b></span>
                ))}
                <small className="muted">Personality shapes loyalty growth and team chemistry.</small>
              </div>
              <div className="ability-block"><b>🎖️ Mastery — {masteryTitle(sel)}</b><span>Rank {masteryRankOf(sel)}/10 · {sel.masteryXp ?? 0} mastery XP · Battles {sel.battles ?? 0} · Wins {sel.wins ?? 0}{masteryRankOf(sel) < 10 ? ` · next rank at ${MASTERY_THRESHOLDS[masteryRankOf(sel)]} XP` : ' · maximum mastery'} · each rank grants +1.5% to all stats</span></div>
              <div className="talent-box">
                <b>🌿 Talent Tree — {d.heroClass}</b>
                {talentsForClass(d.heroClass).length === 0 && <small className="muted">This class has no talent tree.</small>}
                {talentsForClass(d.heroClass).map((tal) => {
                  const owned = (sel.talents ?? []).includes(tal.id);
                  const otherPath = (sel.talents ?? []).some((id) => { const x = talentsForClass(d.heroClass).find((y) => y.id === id); return x && x.path !== tal.path; });
                  return (
                    <span key={tal.id} className="talent-row">
                      <i>{owned ? '✅' : '🌱'} {tal.path} {tal.tier}/3 — <b>{tal.name}</b> <small className="muted">{tal.desc}</small></i>
                      {!owned && <button className="btn btn-small" disabled={otherPath} onClick={() => act.chooseTalent(sel.uid, tal.id)}>{otherPath ? 'Path locked' : 'Choose'}</button>}
                    </span>
                  );
                })}
                {(sel.talents ?? []).length > 0 && (
                  <span className="talent-row"><i className="muted">Respecialize (clear all talents): {talentRespecCost(sel).map((c) => `${c.amount}⬢`).join(' ')}</i>
                    <button className="btn btn-small" onClick={() => act.respecTalents(sel.uid)}>🔄 Respecialize</button></span>
                )}
              </div>
              <div className="awakening-box">
                <b>✨ Awakening</b>
                {sel.awakened ? (
                  <span>Awakened via <b>{dnaOf(d).join(' + ')} DNA</b> — permanent transformation active on this hero.</span>
                ) : awakeningOptionsFor(d).map((aw) => {
                  const st = awakeningStatus(s, sel, aw.id);
                  return (
                    <span key={aw.id} className="talent-row"><i>🔮 <b>{aw.name}</b> <small className="muted">({aw.dna} DNA) {aw.desc} Cost: {aw.cost.map((c) => `${c.amount} ${c.resource}`).join(', ')}</small></i>
                      <button className="btn btn-small btn-gold" disabled={!st.ready} onClick={() => act.awakenHero(sel.uid, aw.id)}>{st.ready ? '✨ Awaken' : st.reason}</button></span>
                  );
                })}
              </div>
              <div className="equip-box">
                <b>🎒 Legendary Equipment</b>
                {(s.equipment ?? []).filter((i) => i.equippedTo === sel.uid).map((i) => {
                  const ed = equipmentById(i.itemDefId);
                  if (!ed) return null;
                  return (
                    <span key={i.uid} className="talent-row"><i>{ed.icon} <b>{ed.name}</b> <small className="muted">{ed.rarity} {ed.slot} · Lv{i.level}{ed.setId ? ` · ${ed.setId} set` : ''}{ed.cls && ed.cls !== d.heroClass ? ` · ${ed.cls} piece (50% effect)` : ''}</small></i>
                      <span>
                        {i.level < 5 && <button className="btn btn-small" onClick={() => act.upgradeEquipment(i.uid)}>⬆️ Upgrade ({equipmentUpgradeCost(i).map((c) => `${c.amount} ${c.resource}`).join(', ')})</button>}{' '}
                        <button className="btn btn-small" onClick={() => act.unequipItem(i.uid)}>Unequip</button>
                      </span></span>
                  );
                })}
                {(s.equipment ?? []).filter((i) => !i.equippedTo).length === 0 && !(s.equipment ?? []).some((i) => i.equippedTo === sel.uid) && <small className="muted">No equipment in inventory — forge it below or win battles (22% drop chance).</small>}
                {(s.equipment ?? []).filter((i) => !i.equippedTo).map((i) => {
                  const ed = equipmentById(i.itemDefId);
                  if (!ed) return null;
                  return (
                    <span key={i.uid} className="talent-row"><i>{ed.icon} {ed.name} <small className="muted">{ed.rarity} {ed.slot} · Lv{i.level}</small></i>
                      <button className="btn btn-small btn-gold" onClick={() => act.equipItem(i.uid, sel.uid)}>Equip</button></span>
                  );
                })}
              </div>
              {preview && (preview.atCap ? <p className="muted">⭐ Level 100 — maximum level reached.</p> : <p className="muted">⬆️ Next level ({sel.level + 1}): HP {preview.cur.hp} → {preview.next.hp} · ATK {preview.cur.atk} → {preview.next.atk} · DEF {preview.cur.def} → {preview.next.def} · SPD {preview.cur.spd} → {preview.next.spd} (XP {preview.xpHave}/{preview.xpNeeded} this level)</p>)}
              {FUSIONS.filter((f) => f.parents.includes(sel.heroId)).map((f) => (<p key={f.id} className="muted">🧬 Fusion parent for <b>{f.def.name}</b> — see the Fusion Laboratory below (min Lv{f.minLevel} each; both originals retained).</p>))}
              <button className="btn btn-small" onClick={() => act.toggleFavorite(sel.uid)}>{isFavorite(s, sel.uid) ? '⭐ Favorited — click to remove' : '☆ Add to favorites'}</button>
              <div className="bond-evo-box">
                <b>🤝 Bonds & Legend</b>
                {bestBondsFor(s, sel.uid).length === 0 && <small className="muted">No bonds yet — heroes on your team gain relationship XP together after every battle.</small>}
                {bestBondsFor(s, sel.uid).map(({ otherName, rel }) => (
                  <span key={otherName} className="talent-row"><i>{rel.kind === 'Conflict' ? '⚡' : rel.kind === 'Rivalry' ? '⚔️' : rel.kind === 'Mentorship' ? '🧑🏫' : '💞'} <b>{otherName}</b> — {rel.kind} · {rel.tier} <small className="muted">({rel.xp} bond XP)</small></i></span>
                ))}
                {s.team.filter((u) => u !== sel.uid).map((u2) => {
                  const rel = bondRelation(s, sel.uid, u2);
                  const mate = s.heroes.find((x) => x.uid === u2);
                  if (!mate) return null;
                  return <small key={u2} className="muted">Team mate {heroDef(mate.heroId).name}: {rel.kind} ({rel.xp} XP){rel.xp >= 150 && rel.kind !== 'Conflict' && rel.kind !== 'Strangers' ? ' — combo attack unlocked ✨' : ''}</small>;
                })}
                <small className="muted">Legacy score: <b>{legacyScore(s, sel)}</b> · Bosses defeated: {sel.bossKills ?? 0} · Fusions parented: {sel.fusionCount ?? 0}</small>
                {(() => { const nem = heroNemesisFor(s, sel.uid); return nem ? (
                  <span className="talent-row"><i>{nem.emoji} Personal nemesis: <b>{nem.name}</b> <small className="muted">({nem.wins}W–{nem.losses}L · intensity {nem.intensity}/100{nem.defeated ? ' · DEFEATED ✓' : ''})</small></i>
                    <button className="btn btn-small" onClick={() => act.fightHeroNemesis(sel.uid)}>⚔️ Challenge</button></span>
                ) : null; })()}
              </div>
              <div className="academy-box">
                <b>🎓 Training Academy</b>
                {ACADEMY.map((a2) => {
                  const readyAt = (sel.lastTrainAt ?? 0) + a2.cooldownSec * 1000;
                  const cooling = Date.now() < readyAt;
                  return (
                    <span key={a2.id} className="talent-row"><i>{a2.icon} <b>{a2.name}</b> <small className="muted">{a2.desc} Cost: {a2.cost.map((c) => `${c.amount} ${c.resource}`).join(', ')}</small></i>
                      <button className="btn btn-small" disabled={cooling} onClick={() => act.trainAcademy(sel.uid, a2.id)}>{cooling ? `Ready ${Math.ceil((readyAt - Date.now()) / 1000)}s` : 'Train'}</button></span>
                  );
                })}
                <b>📖 Personal Quest</b>
                {(() => {
                  const ch = questChapterFor(s, sel.uid);
                  if (!ch) return <small className="muted">Quest complete ✓ — this hero's saga is written.</small>;
                  const locked = sel.level < ch.reqLevel || masteryRankOf(sel) < ch.reqMastery;
                  return (
                    <span className="talent-row"><i>Chapter {ch.index + 1}/3 — <b>{ch.title}</b> <small className="muted">{ch.text} (needs Lv{ch.reqLevel}, Mastery {ch.reqMastery})</small></i>
                      <span>
                        <button className="btn btn-small" disabled={locked} onClick={() => act.fightQuest(sel.uid, 'might')}>{locked ? '🔒 Locked' : '⚔️ Fight · Might'}</button>{' '}
                        <button className="btn btn-small" disabled={locked} onClick={() => act.fightQuest(sel.uid, 'insight')}>⚔️ Fight · Insight</button>
                      </span></span>
                  );
                })()}
                <span className="talent-row"><i>🤺 Mirror duels <small className="muted">(1v1 vs a scaling copy of {d.name}; wins make the Mirror stronger)</small></i>
                  <button className="btn btn-small" onClick={() => act.duel(sel.uid)}>⚔️ Duel ({sel.duelWins ?? 0}W)</button></span>
              </div>
              {(() => {
                const kit = kitOf(d.id);
                if (!kit) return null;
                const unl = kitUnlocksFor(sel);
                const SEC: Record<string, string> = { execute: 'bonus strike vs enemies under 30% HP', mark: 'marks target (+20% damage taken)', shred: 'shreds defenses (vulnerability)', leech: 'damage that heals the user', 'double-strike': 'two hits on alternating rounds', barrage: 'splashes a second enemy', 'shield-ally': 'shields the weakest ally', weaken: 'weakens enemy attacks', 'siphon-energy': 'steals energy for the Ultimate', 'guaranteed-crit': 'auto-critical strike' };
                const S2D: Record<string, string> = { aoe: 'hits every enemy', 'heal-all': 'heals the whole team', 'shield-all': 'shields the whole team', 'debuff-all': 'vulnerability + weakness on all enemies', poison: 'lingering damage over time', 'single-nuke': 'huge hit on the strongest enemy', 'strip-shield': 'removes shields, then strikes' };
                const S3D: Record<string, string> = { burst: 'heavy burst + vulnerability', rain: 'hits every enemy, hard', drain: 'heavy hit that heals the user', guardian: 'huge self-guard + mend', 'haste-energy': 'team +30 energy, +2 SPD', 'execute-burst': 'massive vs wounded targets', repair: 'full self-repair' };
                const ULTD: Record<string, string> = { 'nova-all': 'cataclysm over the whole enemy team', 'apex-single': 'annihilating strike on the strongest foe', 'storm-hits': 'five hammering strikes at random enemies', 'heal-nova': 'restores the team and breaks the enemy line', 'doom-dot': 'lingering doom over every enemy', 'barrage-guard': 'barrage plus a personal guard' };
                const DEFD: Record<string, string> = { barrier: 'barrier absorbs 30% max HP (under 40% HP)', 'second-wind': 'recover 35% HP (under 40% HP)', phase: 'phase-dodge the next attacks', counter: 'reflects the next hits', aegis: 'shields the whole team', 'venom-ward': 'weakens every enemy attack' };
                const SIGD: Record<string, string> = { 'opener-nuke': 'devastating first strike', ambush: 'lethal first strike on the unwary', 'ward-opener': 'wards the team, then strikes', 'mark-opener': 'strike that marks the target' };
                const MECHD: Record<string, string> = { momentum: '+2% ATK per round survived (max +30%)', executioner: '+25% damage vs enemies under 30% HP', 'bulwark-regen': 'regenerates a shield every round', 'glass-cannon': '+20% ATK, −15% HP', swift: '+1 SPD every round', 'leech-kill': 'heals 10% max HP on a killing blow', thorns: 'reflects 15% of damage taken', vampire: 'lifesteal 10% on kit strikes', 'aegis-aura': 'team shield at battle start', 'combo-master': 'energy gains doubled', berserker: '+30% ATK under half HP', sniper: '+15% damage vs untouched enemies', ignite: 'every 3rd attack ignites (damage over time)', shadowbane: '+20% vs Shadow DNA and Cosmic Entities', 'def-strip': 'skills permanently shred enemy DEF', 'death-phase': 'chance to phase out of a killing blow', overcharge: 'energy gains +50%' };
                const ringI = (CLASS_RING as readonly string[]).indexOf(d.heroClass);
                const beats = ringI >= 0 ? CLASS_RING[(ringI + 1) % CLASS_RING.length] : null;
                const losesTo = ringI >= 0 ? CLASS_RING[(ringI + CLASS_RING.length - 1) % CLASS_RING.length] : null;
                const row = (icon: string, label: string, name: string, desc: string, locked?: string) => (
                  <span key={label} className="talent-row"><i>{icon} <b>{label}</b> — {locked ? '🔒' : name} <small className="muted">{locked ?? desc}</small></i></span>
                );
                return (
                  <div className="kit-box">
                    <b>⚔️ Combat Kit — {d.name}</b>
                    {row('🥊', 'Basic Attack', kit.basicName, 'the reliable strike every round')}
                    {row('🎯', 'Secondary', kit.secondary.name, SEC[kit.secondary.kind] ?? kit.secondary.kind)}
                    {row('✨', 'Special 1 (Signature)', d.skillName, d.skillText ?? '', undefined)}
                    {row('🌊', 'Special 2', kit.special2.name, S2D[kit.special2.kind] ?? kit.special2.kind, unl.s2 ? undefined : `unlocks at Skill Lv2 (now ${sel.skillLevel})`)}
                    {row('🔮', 'Special 3 (40 energy)', kit.special3.name, S3D[kit.special3.kind] ?? kit.special3.kind, unl.s3 ? undefined : `unlocks at Mastery rank 3 (now ${masteryRankOf(sel)})`)}
                    {row('🛡️', 'Defensive', kit.defensive.name, DEFD[kit.defensive.kind] ?? kit.defensive.kind)}
                    {row('🌟', 'Passive', d.passiveName ?? kit.passiveKind ?? 'Instinct', d.passiveText ?? 'unique battlefield instinct', undefined)}
                    {row('💥', 'Ultimate (100 energy)', ultimateNameOf(d), ULTD[kit.ultimate?.kind ?? 'nova-all'] ?? '', unl.ult ? undefined : `unlocks at Mastery rank 2 or by Awakening (now rank ${masteryRankOf(sel)})`)}
                    {row('⚡', 'Signature Opener', kit.signature.name, SIGD[kit.signature.kind] ?? kit.signature.kind)}
                    {row('🧬', 'Unique Mechanic', kit.mechanic, MECHD[kit.mechanic] ?? kit.mechanic)}
                    {kit.forms.length > 0 && kit.forms.map((f) => row(f.emoji, 'Form', f.name, `${f.trigger === 'start' ? 'active from battle start' : 'triggers under 45% HP'} · ATK ${f.atkPct >= 0 ? '+' : ''}${f.atkPct}% HP ${f.hpPct >= 0 ? '+' : ''}${f.hpPct}% DEF ${f.defPct >= 0 ? '+' : ''}${f.defPct}% SPD ${f.spdPct >= 0 ? '+' : ''}${f.spdPct}% · empowered Ultimate while active`))}
                    <small className="muted">Strengths: {beats ? `+15% damage vs ${beats}` : 'neutral in the counter ring'} · {dnaOf(d)[0]} DNA resonance{losesTo ? ` · Weakness: takes +15% from ${losesTo}` : ' · Weakness: none in the ring (outside it)'} · Power {heroPower(s, sel)} · Skill Lv{sel.skillLevel}/5 · Mastery {masteryTitle(sel)} ({sel.masteryXp ?? 0} XP){sel.awakened ? ' · Awakened — Ultimate empowered ×1.25' : ''}</small>
                  </div>
                );
              })()}
              {d.universe && (
                <div className="legend-lore">
                  <div className="ability-block"><b>🌌 Universe</b><span>{d.universe} · Synergy tag: {d.synergyTag}</span></div>
                  <div className="ability-block"><b>🎭 Personality</b><span>{d.personality}</span></div>
                  <div className="ability-block"><b>🎯 Skill — {d.skillName}</b><span>{d.skillText}</span></div>
                  {d.ultimateName && <div className="ability-block ult"><b>💥 Ultimate — {d.ultimateName}</b><span>{d.ultimateText}</span></div>}
                  {d.passiveName && <div className="ability-block passive"><b>✨ Passive — {d.passiveName}</b><span>{d.passiveText}</span></div>}
                  {d.quip && <p className="quip">“{d.quip}”</p>}
                </div>
              )}

              <label className="field">Equipped artifact
                <select value={sel.artifactId ?? ''} onChange={(e) => act.equipArtifact(sel.uid, e.target.value || null)}>
                  <option value="">— none —</option>
                  {s.artifacts.map((a) => <option key={a.artifactId} value={a.artifactId}>{artifactDef(a.artifactId).icon} {artifactDef(a.artifactId).name} Lv.{a.level}</option>)}
                </select>
              </label>

              <div className="btn-col">
                <button className="btn btn-primary" onClick={() => act.toggleTeam(sel.uid)}>{onTeam ? 'Remove from team' : 'Add to team (max 3)'}</button>
                <button className="btn" disabled={!canAfford(s, trainCost)} onClick={() => act.trainHero(sel.uid)}>Train (+70 XP) · <CostLine s={s} costs={trainCost} /></button>
                <button className="btn" disabled={sel.skillLevel >= 5 || !canAfford(s, skillCost)} onClick={() => act.upgradeSkill(sel.uid)}>Upgrade skill{sel.skillLevel >= 5 ? ' (MAX)' : ''} · <CostLine s={s} costs={skillCost} /></button>
                <button className="btn btn-gold" disabled={sel.stars >= 5 || !canAfford(s, evoCost)} onClick={() => act.evolveHero(sel.uid)}>Evolve to ★{sel.stars + 1}{sel.stars >= 5 ? ' (MAX)' : ''} · <CostLine s={s} costs={evoCost} /></button>
              </div>
              <p className="muted tiny">Equipment &amp; skill levels genuinely change combat stats. Evolution needs its printed cost.</p>
            </aside>
          );
        })()}
      </div>

      <section className="panel fusion-lab">
        <h3>🧬 Fusion Laboratory</h3>
        <p className="muted">Fuse two compatible heroes into a <b>new form</b> — both originals are <b>retained</b>. Every recipe is previewed in full (parents, minimum levels, exact cost, resulting stats/abilities) before you commit. Each fusion can be achieved once; fused heroes then level, evolve, train and equip artifacts like any hero.</p>
        <div className="cards-grid">
          {FUSIONS.map((f) => {
            const st = fusionStatus(s, f.id);
            return (
              <article key={f.id} className="card fusion-card">
                <h4>{f.def.emoji} {f.def.name} <span className={`rarity-tag ${rarityClass(f.def.rarity)}`}>{f.def.rarity}</span></h4>
                <p><small className="muted">{f.def.title} · {f.def.heroClass} · {f.def.faction} · {f.def.element}</small><br />{f.blurb}</p>
                <p className="muted">Parents: {f.parents.map((pid) => { const hd = heroDef(pid); const ow = s.heroes.find((h) => h.heroId === pid); return `${hd.name} ${ow ? `(Lv${ow.level})` : '(not owned)'}`; }).join(' + ')} · min Lv{f.minLevel} each</p>
                <p className="muted">Fusion stats ❤️{f.def.base.hp} ⚔️{f.def.base.atk} 🛡️{f.def.base.def} 💨{f.def.base.spd} · {f.def.skillName} · 💥{f.def.ultimateName}</p>
                <div className="card-foot">
                  <CostLine s={s} costs={f.cost} />
                  <button className="btn btn-gold" disabled={!st.ready} onClick={() => act.fuseHeroes(f.id)}>{st.alreadyFused ? 'Fused ✓' : '🧬 Fuse'}</button>
                </div>
                {!st.ready && <small className="muted">{st.reason}</small>}
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel echo-lab">
        <h3>🌀 Dimensional Echoes — Timeline Variants</h3>
        <p className="muted">Alternate-timeline versions of your heroes echo through the Rift — distinct abilities, stats and purposes, not recolors. A rescue always spends the full cost; the success chance is printed on every card. The base hero must be in your collection.</p>
        <div className="cards-grid">
          {VARIANTS.map((v) => {
            const st = variantStatus(s, v.id);
            const base = heroDef(v.baseHeroId);
            return (
              <article key={v.id} className="card echo-card">
                <h4>{v.def.emoji} {v.def.name} <span className={`rarity-tag ${rarityClass(v.def.rarity)}`}>{v.def.rarity}</span></h4>
                <p><small className="muted">{v.def.title} · {v.def.heroClass} · {v.def.dna?.join(' + ')}</small><br />{v.echoText}</p>
                <p className="muted">Requires: {base.name} {st.hasBase ? '✓ owned' : '✗ not owned'} · Success chance: <b>{Math.round(v.chance * 100)}%</b><br />Stats ❤️{v.def.base.hp} ⚔️{v.def.base.atk} 🛡️{v.def.base.def} 💨{v.def.base.spd} · {v.def.skillName} · 💥{v.def.ultimateName}</p>
                <div className="card-foot">
                  <CostLine s={s} costs={v.cost} />
                  <button className="btn btn-gold" disabled={!st.ready} onClick={() => act.rescueVariant(v.id)}>{st.owned ? 'Rescued ✓' : '🌀 Rescue Echo'}</button>
                </div>
                {!st.ready && <small className="muted">{st.reason}</small>}
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel council-lab">
        <h3>🏛️ Hero Council, Hall of Fame & Champion Tournament</h3>
        <p className="muted">Appoint heroes by personality fit — bonuses scale with fit and apply everywhere: Strategist boosts battle loot & fleet power, Science Director speeds research, Intelligence Chief raises artifact finds, Guardian strengthens defenses, Diplomat improves trade prices, Exploration Leader lifts credit production. Council decisions cost nothing but take 60s to prepare.</p>
        <div className="cards-grid">
          {COUNCIL_ROLES.map((role) => {
            const appointee = s.heroes.find((x) => x.uid === s.council?.[role.id]);
            const decisions: [string, string] = {
              strategist: ['Desperation drills', 'War taxes'], science: ['Rush breakthrough', 'Publish findings'],
              intel: ['Deep cover', 'Cache raid (70%)'], guardian: ['Requisition plating', 'Show of force'],
              diplomat: ['Trade summit', 'Gift exchange'], exploration: ['Chart jump lanes', 'Salvage sweep'],
            }[role.id] as [string, string];
            return (
              <article key={role.id} className="card">
                <h4>{role.icon} {role.name}</h4>
                <p className="muted">{role.desc}<br />{role.bonusText}</p>
                <label className="field">Seat holder
                  <select value={s.council?.[role.id] ?? ''} onChange={(e) => { if (e.target.value) act.appointCouncil(role.id, e.target.value); }}>
                    <option value="">— vacant —</option>
                    {s.heroes.map((h) => <option key={h.uid} value={h.uid}>{heroDef(h.heroId).name} (fit {councilFit(role.id, heroDef(h.heroId))})</option>)}
                  </select>
                </label>
                {appointee && <p className="muted">Now: <b>{heroDef(appointee.heroId).name}</b> · fit {councilFit(role.id, heroDef(appointee.heroId))}/100</p>}
                <div className="card-foot">
                  <button className="btn btn-small" disabled={!appointee} onClick={() => act.councilDecision(role.id, 0)}>{decisions[0]}</button>
                  <button className="btn btn-small" disabled={!appointee} onClick={() => act.councilDecision(role.id, 1)}>{decisions[1]}</button>
                </div>
              </article>
            );
          })}
          <article className="card">
            <h4>🏆 Hall of Fame</h4>
            {hallOfFame(s, 8).map(({ hero, score }, i) => (
              <p key={hero.uid} className="muted">#{i + 1} {heroDef(hero.heroId).emoji} <b>{heroDef(hero.heroId).name}</b> — legacy {score} · {masteryTitle(hero)} · {hero.battles ?? 0} battles</p>
            ))}
          </article>
          <article className="card">
            <h4>🏆 Champion Tournament <small className="muted">(local bracket)</small></h4>
            <p className="muted">{(s.tourneyStage ?? 0) > 0
              ? `Round ${s.tourneyStage}/3 — ${heroDef(s.heroes.find((x) => x.uid === s.tourneyHero)?.heroId ?? 'rowan').name} is fighting. Win all 3 rounds for the crown (3000⬢, 80🌑, 150✦).`
              : 'Entry: 1000⬢, hero Lv15+. Three bracket rounds against escalating local contenders.'}</p>
            {(s.tourneyStage ?? 0) > 0 ? (
              <button className="btn btn-gold" onClick={() => act.fightTournament()}>⚔️ Fight Round {s.tourneyStage}</button>
            ) : (
              <label className="field">Enter hero
                <select defaultValue="" onChange={(e) => { if (e.target.value) act.enterTournament(e.target.value); }}>
                  <option value="">— pick a hero (Lv15+) —</option>
                  {s.heroes.filter((h) => h.level >= 15).map((h) => <option key={h.uid} value={h.uid}>{heroDef(h.heroId).name} Lv{h.level}</option>)}
                </select>
              </label>
            )}
          </article>
          <article className="card">
            <h4>🕸️ Relationship Network</h4>
            {Object.entries(s.bondXp ?? {}).filter(([, xp]) => xp >= 60).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([key, xp]) => {
              const [ua, ub] = key.split('::');
              const ha = s.heroes.find((x) => x.uid === ua);
              const hb = s.heroes.find((x) => x.uid === ub);
              if (!ha || !hb) return null;
              const rel = bondRelation(s, ua, ub);
              return <p key={key} className="muted"><b>{heroDef(ha.heroId).name}</b> ↔ <b>{heroDef(hb.heroId).name}</b> — {rel.kind} · {rel.tier} ({xp} XP)</p>;
            })}
            {Object.entries(s.bondXp ?? {}).filter(([, xp]) => xp >= 60).length === 0 && <p className="muted">No strong bonds yet — fight heroes side by side to grow them.</p>}
          </article>
        </div>
      </section>

      <section className="panel counter-lab">
        <h3>🎯 Class Counters — the Sixfold Ring</h3>
        <p className="muted">Every ring class deals +15% damage to the next class clockwise and suffers −10% against the previous one. No hero is universally superior — team composition and counters decide battles. Realm enemies carry classes too (Verdance Warriors, Rimefall Mages, Cindermaw Assassins, Sunder Engineers, Pelagia Support, Orrery Commanders).</p>
        <div className="ring-row">
          {CLASS_RING.map((cls, i) => (
            <span key={cls} className="ring-chip"><b>{cls}</b><small>beats {CLASS_RING[(i + 1) % CLASS_RING.length]} · −10% vs {CLASS_RING[(i + CLASS_RING.length - 1) % CLASS_RING.length]}</small></span>
          ))}
        </div>
        {sel && (
          <p className="muted">Selected hero <b>{heroDef(sel.heroId).name}</b> ({heroDef(sel.heroId).heroClass}):{' '}
            {CLASS_RING.map((cls) => { const m = classAdvantage(heroDef(sel.heroId).heroClass, cls); return <span key={cls} className={m > 1 ? 'counter-good' : m < 1 ? 'counter-bad' : ''}>{cls} {m.toFixed(2)}×{' · '}</span>; })}
          </p>
        )}
      </section>

      <section className="panel forge-lab">
        <h3>⚒️ Equipment Forge — Legendary Gear</h3>
        <p className="muted">Forge gear for your heroes: weapons, armor, relics, accessories, power cores and dimensional artifacts. Odds are printed per tier; class-fitted pieces grant full effect, others 50%. Two pieces of a set (Bulwark/Eclipse/Storm) grant an extra set bonus. Gear also drops from won battles (22%).</p>
        <div className="cards-grid">
          {FORGE_TIERS.map((tier) => (
            <article key={tier.id} className="card">
              <h4>⚒️ {tier.name}</h4>
              <p className="muted">Odds: {tier.bands.map((b) => `${b.rarity} ${b.pct}%`).join(' · ')}</p>
              <div className="card-foot">
                <CostLine s={s} costs={tier.cost} />
                <button className="btn btn-gold" disabled={!canAfford(s, tier.cost)} onClick={() => act.forgeEquipment(tier.id)}>Forge</button>
              </div>
            </article>
          ))}
          {(s.equipment ?? []).map((i) => {
            const ed = equipmentById(i.itemDefId);
            if (!ed) return null;
            const owner = i.equippedTo ? s.heroes.find((h) => h.uid === i.equippedTo) : null;
            return (
              <article key={i.uid} className="card">
                <h4>{ed.icon} {ed.name} <span className="muted">Lv{i.level}</span></h4>
                <p className="muted">{ed.rarity} · {ed.slot}{ed.cls ? ` · ${ed.cls}` : ''}{ed.setId ? ` · ${ed.setId} set` : ''}<br />{Object.entries(ed.bonus).map(([k, v]) => `+${v}% ${k.toUpperCase()}`).join(' · ')}<br />{ed.desc}</p>
                <p className="muted">{owner ? `Equipped to ${heroDef(owner.heroId).name}` : 'In inventory — open a hero profile to equip'}</p>
              </article>
            );
          })}
        </div>
      </section>

      {compareUids.length === 2 && (() => {
        const picked = compareUids.map((u) => s.heroes.find((h) => h.uid === u)).filter(Boolean) as OwnedHero[];
        if (picked.length !== 2) return null;
        const [a, b] = picked;
        const da = heroDef(a.heroId); const db = heroDef(b.heroId);
        const sa2 = heroStats(s, a); const sb2 = heroStats(s, b);
        const rows: [string, string, string][] = [
          ['❤️ HP', String(sa2.hp), String(sb2.hp)],
          ['⚔️ ATK', String(sa2.atk), String(sb2.atk)],
          ['🛡️ DEF', String(sa2.def), String(sb2.def)],
          ['💨 SPD', String(sa2.spd), String(sb2.spd)],
          ['⭐ Level', `${a.level} (★${a.stars})`, `${b.level} (★${b.stars})`],
          ['🏅 Rank / Power', `${heroRankOf(a)} · ${heroPower(s, a).toLocaleString()}`, `${heroRankOf(b)} · ${heroPower(s, b).toLocaleString()}`],
          ['❤️ Loyalty', String(Math.round(s.heroLoyalty?.[a.uid] ?? 50)), String(Math.round(s.heroLoyalty?.[b.uid] ?? 50))],
        ];
        return (
          <section className="panel">
            <h3>⇄ Hero Comparison</h3>
            <table className="compare-table">
              <thead><tr><th>Stat</th><th>{da.emoji} {da.name}</th><th>{db.emoji} {db.name}</th></tr></thead>
              <tbody>{rows.map(([label, va, vb]) => (<tr key={label}><td>{label}</td><td>{va}</td><td>{vb}</td></tr>))}</tbody>
            </table>
            <button className="btn btn-small" onClick={() => setCompareUids([])}>Clear comparison</button>
          </section>
        );
      })()}

      <section className="panel">
        <h3>💞 Team Synergy, Bonds & Rivalries</h3>
        <p className="muted">Team power <b>{teamPower.toLocaleString()}</b> · synergy-tag bonus <b>{syn.pairs ? `+${syn.pct}% (${syn.tags.join(', ')})` : 'none — heroes sharing a synergy tag grant +10%'}</b> · loyalty ❤️ scales combat stats (50 neutral · 100 = +5% · 0 = −5%).</p>
        {bondSummary(s).length > 0 ? bondSummary(s).map((bd, i) => (
          <p key={i} className="muted">{bd.kind === 'bond' ? '💞 Bond' : '⚔️ Rivalry'} — <b>{bd.name}</b>: {heroDef(bd.a).name} + {heroDef(bd.b).name} → +{bd.atkPct}% ATK, +{bd.hpPct}% HP. {bd.text}</p>
        )) : <p className="muted">No active bonds or rivalries in the current team. Pair heroes with shared histories (see their lore) and put them on the team together — effects are automatic in combat.</p>}
      </section>
      </>
      )}
    </div>
  );
}


/* ================= LEGENDS OF THE MULTIVERSE (prototype roster) ================= */
function LegendsRoster({ s, act, onSelectOwned }: { s: GameState; act: GameActions; onSelectOwned: (uid: string) => void }) {
  const [selId, setSelId] = useState<string>(LEGEND_HEROES[0].id);
  const def = LEGEND_HEROES.find((l) => l.id === selId) ?? LEGEND_HEROES[0];
  const owned = s.heroes.find((h) => h.heroId === def.id);
  const canSummon = canAfford(s, LEGEND_SUMMON_COST);
  return (
    <div>
      <div className="notice warn" style={{ marginTop: 0 }}>
        🌌 <b>Legends Prototype Roster:</b> twenty original heroes inspired by classic multiverse archetypes —
        armored inventors, storm lords, web-slingers, tricksters and titans — with fully original names, stories,
        personalities, abilities and artwork. No official Marvel characters, artwork, logos or dialogue are used;
        this is the clean-room placeholder roster ready to be swapped for licensed content if permissions are secured.
        Legends fight in the real combat engine with unique passives, ultimates and universe synergies.
      </div>
      <div className="split">
        <div>
          <div className="hero-grid">
            {LEGEND_HEROES.map((l) => {
              const has = s.heroes.some((h) => h.heroId === l.id);
              return (
                <button key={l.id} className={`hero-card rarity-${l.rarity.toLowerCase()} ${selId === l.id ? 'selected' : ''} ${has ? '' : 'legend-locked'}`} onClick={() => { setSelId(l.id); sfx.click(); }}>
                  <div className="hero-portrait" style={{ borderColor: l.color }}>
                    <HeroPortrait hero={l} />
                    <span className="hero-emoji-badge">{l.emoji}</span>
                    {!has && <span className="legend-lock-badge">UNDISCOVERED</span>}
                  </div>
                  <div className="hero-meta">
                    <b>{l.name}</b><small>{l.title}</small>
                    <span className={`rarity-tag rarity-${l.rarity.toLowerCase()}`}>{l.rarity} · {l.heroClass}</span>
                    <small>🌌 {l.universe}</small>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <aside className="panel detail-panel">
          <div className="detail-hero" style={{ background: `linear-gradient(150deg, ${def.color}66, transparent)` }}>
            <div className="detail-art" style={{ borderColor: def.color }}><HeroPortrait hero={def} large /></div>
            <div>
              <h3>{def.name}</h3><small>{def.title}</small>
              <div><span className={`rarity-tag rarity-${def.rarity.toLowerCase()}`}>{def.rarity}</span> <span className="tag">🌌 {def.universe}</span></div>
              <small className="muted">{def.personality}</small>
            </div>
          </div>
          <p className="lore">{def.backstory}</p>
          <div className="legend-lore">
            <div className="ability-block"><b>🎯 Skill — {def.skillName}</b><span>{def.skillText}</span></div>
            {def.ultimateName && <div className="ability-block ult"><b>💥 Ultimate — {def.ultimateName}</b><span>{def.ultimateText}</span></div>}
            {def.passiveName && <div className="ability-block passive"><b>✨ Passive — {def.passiveName}</b><span>{def.passiveText}</span></div>}
          </div>
          {def.quip && <p className="quip">“{def.quip}”</p>}
          <div className="stat-grid">
            <span>❤️ HP <b>{def.base.hp.toLocaleString()}</b></span><span>⚔️ ATK <b>{def.base.atk}</b></span>
            <span>🛡️ DEF <b>{def.base.def}</b></span><span>💨 SPD <b>{def.base.spd}</b></span>
          </div>
          <div className="btn-col">
            {owned ? (
              <>
                <button className="btn btn-primary" onClick={() => onSelectOwned(owned.uid)}>Open in Collection (Lv.{owned.level} · ★{owned.stars})</button>
                <button className="btn" onClick={() => act.toggleTeam(owned.uid)}>{s.team.includes(owned.uid) ? 'Remove from team' : 'Add to team'}</button>
              </>
            ) : (
              <button className="btn btn-gold" disabled={!canSummon} onClick={() => act.summonLegend()}>
                🌌 Summon {def.name} legend<br /><CostLine s={s} costs={LEGEND_SUMMON_COST} />
              </button>
            )}
          </div>
          <p className="muted tiny">Legend summon draws from the whole Legends roster (rarity-weighted). Duplicates empower the owned legend (+120 XP).</p>
        </aside>
      </div>
    </div>
  );
}

/* ================================ GALAXY ================================ */

export function GalaxyView({ s, act }: { s: GameState; act: GameActions }) {
  const [realmId, setRealmId] = useState('verdance');
  const [selPlanet, setSelPlanet] = useState<string | null>(null);
  const realm = realmDef(realmId);
  const unlocked = s.unlockedRealms.includes(realmId);
  const progress = s.realmProgress[realmId] ?? 0;
  const pps = productionPerSecond(s);
  void pps;
  return (
    <div className="view">
      <div className="view-head">
        <div><h2>🌌 Galaxy &amp; Realms</h2><p>Travel through portals, clear campaign nodes, defeat realm bosses, explore and colonize planets.</p></div>
        <div className="stat-strip inline">
          <span>Fleet power <b>{fleetPower(s).toLocaleString()}</b></span>
          <span>Empire power <b>{empirePower(s).toLocaleString()}</b></span>
          <span>Exploration ×<b>{explorationMultiplier(s).toFixed(2)}</b></span>
        </div>
      </div>

      <div className="realm-tabs">
        {REALMS.map((r) => {
          const isUn = s.unlockedRealms.includes(r.id);
          return (
            <button key={r.id} className={`realm-tab ${realmId === r.id ? 'active' : ''} ${isUn ? '' : 'locked'}`} onClick={() => { setRealmId(r.id); sfx.click(); }} style={{ '--accent': r.accent } as React.CSSProperties}>
              <span className="realm-icon">{isUn ? r.icon : '🔒'}</span> <b>{r.name}</b>
              <small>{isUn ? r.tagline : r.unlockText}</small>
            </button>
          );
        })}
      </div>

      <div className="realm-banner realm-banner--art" style={{ backgroundImage: `linear-gradient(100deg, ${realm.sky[0]}e6 22%, ${realm.sky[1]}99 55%, transparent 82%), url(${import.meta.env.BASE_URL}art/${realm.id}.jpg)`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
        <div className="realm-banner-text">
          <h3>{realm.icon} {realm.name} — <span className="muted">{realm.tagline}</span></h3>
          <p>{realm.desc}</p>
          <small>Specialty resource yield at planets: {RESOURCE_META[realm.specialty].icon} {RESOURCE_META[realm.specialty].name} · Campaign progress {Math.min(progress, 5)}/5 nodes {progress >= 6 ? '· BOSS ✓' : ''} · Realm Standing: <b>{realmStanding(s, realmId).tier}</b> ({realmStanding(s, realmId).score} pts, +{realmStanding(s, realmId).tradeBonusPct}% trade)</small>
        </div>
        {unlocked ? (
          <div className="realm-actions">
            <div className="node-pips">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={progress > i ? 'done' : ''}>{progress > i ? '✓' : i + 1}</span>)}<span className={`boss-pip ${progress >= 6 ? 'done' : ''}`}>{progress >= 6 ? '✓' : '👑'}</span></div>
            <button className="btn btn-primary" disabled={progress >= 5} onClick={() => act.fightRealm(realmId)}>{progress >= 5 ? 'Nodes cleared' : `⚔️ Battle node ${progress + 1}`}</button>
            <button className="btn btn-gold" disabled={progress < 5 || progress >= 6} onClick={() => act.fightBoss(realmId)}>{progress >= 6 ? 'Boss defeated ✓' : progress < 5 ? `👑 Boss locked (clear 5 nodes)` : `👑 FIGHT ${realm.boss.name}`}</button>
          </div>
        ) : <div className="lock-box">🔒 Locked — {realm.unlockText}. Build, research and conquer to open this gate.</div>}
      </div>

      {/* cinematic planet-system strip: pick a world, camera glides to its card */}
      <div className="planet-orbs" aria-label="Planets in this realm" style={{ backgroundImage: `linear-gradient(180deg, rgba(7,10,28,.55), rgba(7,10,28,.78)), url(${import.meta.env.BASE_URL}art/galaxy-wide.jpg)`, backgroundSize: 'cover', backgroundPosition: 'center 38%' }}>
        {PLANETS.filter((pl) => pl.realmId === realmId).map((pl) => {
          const size = 40 + pl.difficulty * 4;
          const done = s.colonies.includes(pl.id);
          return (
            <button key={pl.id} className={`planet-orb ${selPlanet === pl.id ? 'on' : ''} ${unlocked ? '' : 'locked'}`} title={`${pl.name} — ${pl.kind} (difficulty ${pl.difficulty}/10)`}
              style={{ width: size, height: size, background: `radial-gradient(circle at 32% 30%, ${realm.accent}, ${realm.sky[0]} 72%)`, boxShadow: `0 0 ${done ? 22 : 12}px ${realm.accent}88, inset -6px -8px 14px rgba(0,0,0,.55)` }}
              onClick={() => {
                setSelPlanet(pl.id); sfx.click();
                if (unlocked) document.getElementById(`planet-${pl.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}>
              <span>{unlocked ? (done ? '🚩' : '🪐') : '🔒'}</span>
            </button>
          );
        })}
        <div className="planet-orbs-label">
          <b>{realm.name} system</b>
          <small>{unlocked ? 'Select a planet to inspect, explore or colonize it.' : realm.unlockText}</small>
        </div>
      </div>

      {unlocked && (
        <>
          <section className="panel journal-panel">
            <h3>📓 Discovery Journal</h3>
            {s.journal.length === 0 ? (
              <p className="muted">No discoveries logged yet — explore uncharted worlds (50⚡) to chart them and record what you find.</p>
            ) : (
              <ul className="journal-list">{s.journal.slice(0, 8).map((j, i) => (<li key={i}><b>{j.date}</b> · {j.kind} — {j.text}</li>))}</ul>
            )}
          </section>
          <section className="panel">
          <section className="panel">
            <h3>🏆 Galactic Conquest <small className="muted">(endgame)</small></h3>
            <p className="muted">Hold worlds — colonized or conquered in battle — to earn dominion tiers. Real territory: {conquestStatus(s).owned}/{conquestStatus(s).total} worlds ({conquestStatus(s).pct}%).</p>
            <div className="rel-bar"><div style={{ width: `${conquestStatus(s).pct}%` }} /></div>
            {CONQUEST_TIERS.map((tier) => {
              const claimed = s.projects['conquest:' + tier.id] === 1;
              const ready = s.colonies.length >= tier.need;
              return (
                <div key={tier.id} className="civ-card">
                  <strong>{claimed ? '🏆' : ready ? '⚔️' : '🔒'} {tier.name}</strong>
                  <small className="muted"> — {tier.blurb} Requires {tier.need} worlds. Reward: {tier.reward.map((c) => `+${c.amount} ${c.resource}`).join(', ')}.</small>
                  {!claimed && <button className="btn btn-primary" disabled={!ready} onClick={() => act.claimConquest(tier.id)}>Claim</button>}
                  {claimed && <small className="muted"> claimed ✓</small>}
                </div>
              );
            })}
          <section className="panel">
            <h3>🏙️ Planetary Development (V16)</h3>
            <p className="muted">Tiers raise housing, jobs and production. Population grows toward housing; happiness follows surplus, employment and hazards. Specialization reshapes output, defense grids add real defense power, surveys permanently boost yield, and trade routes pay credits while a pact lasts.</p>
            {s.colonies.length === 0 && <p className="muted">No colonies yet — colonize a discovered world above.</p>}
            {s.colonies.map((pid) => {
              const p = PLANETS.find((x) => x.id === pid) ?? s.proceduralPlanets.find((x) => x.id === pid);
              if (!p) return null;
              const dev = planetDevOf(s, pid);
              const tier = DEV_TIERS[dev.tier];
              const upCost = dev.tier < 4 ? DEV_UPGRADE_COSTS[dev.tier] : null;
              const pactCivs = s.galCivs.filter((c) => c.tradePact);
              const fmt = (cs: { amount: number; resource: string }[]) => cs.map((c) => `${c.amount} ${c.resource}`).join(', ');
              return (
                <div key={pid} className="civ-card">
                  <strong>{p.name}</strong> <small className="muted">· {devTierName(dev.tier)} · {p.kind} · specialty {p.specialty}{dev.surveyed ? ' · 🔭 surveyed' : ''}</small>
                  <div className="civ-stats">
                    <span>👥 {Math.round(dev.population)}/{tier.housing}</span>
                    <span>💼 jobs {tier.jobs}</span>
                    <span>😊 happiness {Math.round(dev.happiness)}%</span>
                    <span>🛡️ defense Lv{dev.defense}</span>
                    <span>🎯 {dev.specialization}</span>
                    {dev.tradeRoute && <span>🚢 → {s.galCivs.find((c) => c.id === dev.tradeRoute)?.name}</span>}
                  </div>
                  <div className="btn-row wrap">
                    {upCost && <button className="btn btn-primary" disabled={!canAfford(s, upCost)} onClick={() => act.upgradePlanet(pid)}>⬆️ {devTierName(dev.tier + 1)} ({fmt(upCost)})</button>}
                    <button className={`btn btn-small ${dev.specialization === 'balanced' ? 'btn-primary' : ''}`} onClick={() => act.setPlanetSpec(pid, 'balanced')}>⚖️ Balanced</button>
                    <button className={`btn btn-small ${dev.specialization === p.specialty ? 'btn-primary' : ''}`} disabled={dev.tier < 1} onClick={() => act.setPlanetSpec(pid, p.specialty)} title="Tier ≥1 · specialty ×2.2">★ {p.specialty} ×2.2</button>
                    <button className={`btn btn-small ${dev.specialization === 'fortress' ? 'btn-primary' : ''}`} disabled={dev.tier < 1} onClick={() => act.setPlanetSpec(pid, 'fortress')} title="Tier ≥1 · defense grids ×1.5">🏰 Fortress</button>
                    {!dev.surveyed && <button className="btn btn-gold" disabled={!canAfford(s, PLANET_SURVEY_COST)} onClick={() => act.surveyPlanetAction(pid)}>🔭 Survey ({fmt(PLANET_SURVEY_COST)})</button>}
                    {dev.defense < 3 && <button className="btn btn-small" disabled={!canAfford(s, planetDefenseCost(dev))} onClick={() => act.buildPlanetDefense(pid)}>🛡️ Defense + ({fmt(planetDefenseCost(dev))})</button>}
                  </div>
                  <div className="btn-row wrap">
                    <span className="muted">Trade route:</span>
                    {pactCivs.map((c) => (
                      <button key={c.id} className={`btn btn-small ${dev.tradeRoute === c.id ? 'btn-primary' : ''}`} onClick={() => act.setTradeRoute(pid, c.id)}>{c.name}</button>
                    ))}
                    {dev.tradeRoute && <button className="btn btn-small" onClick={() => act.setTradeRoute(pid, '')}>Cancel route</button>}
                    {pactCivs.length === 0 && <small className="muted">sign a trade pact (Alliance tab) to open routes</small>}
                  </div>
                </div>
              );
            })}
          </section>

          </section>
            <h3>🔭 Deep Scan — Procedural Worlds (V16)</h3>
            <p className="muted">Spend 120⚡ to chart a newly generated world beyond the mapped lanes. Seeded and permanent once charted; hazards and histories included.</p>
            <div className="btn-row">
              <button className="btn" disabled={s.resources.energy < 120 || s.proceduralPlanets.length >= 12} onClick={() => act.deepScan()}>🔭 Deep Scan (120⚡)</button>
              <span className="muted">{s.proceduralPlanets.length}/12 charted</span>
            </div>
            <div className="cards-grid">
              {s.proceduralPlanets.map((p) => {
                const colonized = s.colonies.includes(p.id);
                const disc = isDiscovered(s, p.id);
                const fleetReady = fleetPower(s) >= p.difficulty * 25;
                return (
                  <article key={p.id} className={`card planet-card ${disc ? '' : 'planet-fog'}`}>
                    <div className="planet-art" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}art/${p.realmId}.jpg)`, backgroundPosition: '30% 55%' }}><span>{disc ? p.kind : '❓ Unknown Signal'}</span></div>
                    <h4>{disc ? `🪐 ${p.name}` : '❓ Uncharted Signal'}</h4>
                    {disc ? (<>
                      <small className="muted">{p.kind} · Difficulty {p.difficulty}/10 · {p.population} · Hazard: {p.hazard}</small>
                      <p>{p.desc} {p.history}</p>
                      <div className="reward-line">Specialty: {RESOURCE_META[p.specialty].icon} {RESOURCE_META[p.specialty].name}</div>
                    </>) : <p className="muted">A procedural signature beyond the lanes. Explore (50⚡) to reveal it.</p>}
                    <div className="btn-row">
                      <button className="btn" disabled={disc} onClick={() => act.explorePlanet(p.id)}>{disc ? '✓ Charted' : '🧭 Explore (50⚡)'}</button>
                      <button className="btn btn-primary" disabled={colonized || !fleetReady || !disc} onClick={() => act.colonizePlanet(p.id)} title={!disc ? 'Explore first' : !fleetReady ? `Needs fleet power ≥ ${p.difficulty * 25}` : ''}>{colonized ? '✓ Colony founded' : '🚩 Colonize'}</button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
          <h3 className="section-title">Realm enemies</h3>
          <div className="chip-row">
            {realm.enemies.map((e) => <span key={e.name} className="enemy-chip">{e.emoji} {e.name} <b>pwr ~{e.power}</b></span>)}
            <span className="enemy-chip boss">{realm.boss.emoji} {realm.boss.name} <b>pwr ~{realm.boss.power}</b></span>
          </div>
          <h3 className="section-title">Planets ({PLANETS.filter((p) => p.realmId === realmId).length})</h3>
          <div className="cards-grid">
            {PLANETS.filter((p) => p.realmId === realmId).map((p, pIdx) => {
              const colonized = s.colonies.includes(p.id);
              const explored = s.exploredPlanets.includes(p.id);
              const disc = isDiscovered(s, p.id);
              const fleetReady = fleetPower(s) >= p.difficulty * 25;
              return (
                <article key={p.id} id={`planet-${p.id}`} className={`card planet-card ${selPlanet === p.id ? 'planet-selected' : ''} ${disc ? '' : 'planet-fog'}`}>
                  <div className="planet-art" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}art/${p.realmId}.jpg)`, backgroundPosition: `${pIdx * 38}% 42%` }}><span>{disc ? p.kind : '❓ Unknown Signal'}</span></div>
                  <h4>{disc ? `🪐 ${p.name}` : '❓ Uncharted Signal'}</h4>
                  <small className="muted">{disc ? `${p.kind} · Difficulty ${p.difficulty}/10 · ${p.population}` : 'Identity unknown — send an exploration probe (50⚡) to reveal this world.'}</small>
                  {disc ? <p>{p.desc}</p> : <p className="muted">A faint signature on the scopes. Something is there — ruins, anomalies, or riches. Only a probe will tell.</p>}
                  {(() => { const oid = s.planetOwners[p.id]; const oc = oid && oid !== 'player' ? s.galCivs.find((c) => c.id === oid) : null; return oc ? <small className="muted">🏴 {oc.name} territory — colonizing means a fleet invasion battle.</small> : oid === 'player' ? <small className="good">🏴 Your territory.</small> : null; })()}
                  <div className="reward-line">Specialty: {RESOURCE_META[p.specialty].icon} {RESOURCE_META[p.specialty].name} · Explore yields <CostLine s={s} costs={planetExploreRewards(s, p.id)} /></div>
                  <div className="btn-row">
                    <button className="btn" onClick={() => act.explorePlanet(p.id)}>🧭 Explore (50⚡)</button>
                    <button className="btn btn-primary" disabled={colonized || !fleetReady || !disc} onClick={() => act.colonizePlanet(p.id)} title={!disc ? 'Explore this world first to chart it' : !fleetReady ? `Needs fleet power ≥ ${p.difficulty * 25}` : ''}>
                      {colonized ? '✓ Colony founded' : '🚩 Colonize'} {!colonized && <><br /><CostLine s={s} costs={p.colonizeCost} />{!fleetReady && <small> (needs fleet {p.difficulty * 25}+)</small>}</>}
                    </button>
                  </div>
                  {colonized && <small className="good">Colony trickling {RESOURCE_META[p.specialty].icon} + credits every second.</small>}
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ================================= FLEET ================================= */

export function FleetView({ s, act }: { s: GameState; act: GameActions }) {
  const hasPort = s.buildings.some((b) => b.typeId === 'spaceport' && b.status === 'active');
  const q = s.shipyardQueue;
  return (
    <div className="view">
      <div className="view-head">
        <div><h2>🚀 Space Fleet</h2><p>Build ships at your Spaceport. Fleet power gates colonization and boosts expeditions.</p></div>
        <div className="stat-strip inline"><span>Fleet power <b>{fleetPower(s).toLocaleString()}</b></span><span>Ships <b>{Object.values(s.ships).reduce((a, b) => a + b, 0)}</b></span><span>Readiness <b>{Math.round(s.fleetReadiness ?? 100)}%</b></span></div>
      </div>
      <section className="panel">
        <h3>🎖️ Fleet Command</h3>
        <div className="btn-row">
          {Object.entries(FORMATIONS).map(([key, f]) => (
            <button key={key} className={`btn btn-small ${s.formation === key ? 'btn-primary' : ''}`} onClick={() => act.setFormation(key)} title={f.desc}>{f.name}</button>
          ))}
          <span className="muted">{FORMATIONS[s.formation]?.desc ?? FORMATIONS.balanced.desc}</span>
        </div>
        <div className="btn-row">
          <button className="btn btn-danger" onClick={() => act.fightDefense()}>🛡️ Defense Drill</button>
          <span className="muted">A raider squadron probes your colonies — odds come from your real fleet power. Win spoils; defeat costs a colony.</span>
        </div>
      </section>
      <section className="panel">
        <h3>🎖️ Admirals & Logistics (V13)</h3>
        <p className="muted">Readiness <b>{Math.round(s.fleetReadiness ?? 100)}%</b> — operations drain it, time restores it (2%/h). Low readiness cuts fleet power (min ×0.55). Upkeep −{fleetUpkeepPerSecond(s).toFixed(2)}⬢/s. Allied aux fleets from defensive pacts add <b>+{alliedSupportPower(s).toLocaleString()}</b> power to missions beyond your borders.</p>
        <div className="rel-bar"><div style={{ width: `${Math.round(s.fleetReadiness ?? 100)}%` }} /></div>
        <div className="btn-row">
          <button className="btn btn-gold" disabled={(s.fleetReadiness ?? 100) >= 100 || !canAfford(s, maintainFleetCost(s))} onClick={() => act.maintainFleet()}>🔧 Maintain fleet ({maintainFleetCost(s).map((c) => `${c.amount} ${c.resource}`).join(', ')})</button>
          <span className="muted">Commanders earn XP from fleet operations; their spec bonuses scale with level (max 10).</span>
        </div>
        <div className="cards-grid">
          {COMMANDERS.map((cmd) => {
            const own = s.commanders[cmd.id];
            const lvl = own ? commanderLevelOf(s, cmd.id) : 0;
            const isMain = s.mainCommander === cmd.id;
            const groupOf = s.fleetGroups.find((g) => g.commanderId === cmd.id);
            return (
              <article key={cmd.id} className="card">
                <h4>{cmd.icon} {cmd.name}</h4>
                <p><small className="muted">{cmd.title} · {cmd.spec}</small><br />{cmd.desc}</p>
                {own ? (
                  <>
                    <small className="muted">Level {lvl} · {own.xp} XP (next level at {lvl * 60} XP)</small>
                    <div className="card-foot">
                      <span className="owned-badge">{isMain ? '⭐ Main fleet' : groupOf ? `Commands ${groupOf.name}` : 'Available'}</span>
                      {!isMain && !groupOf && <button className="btn btn-primary" onClick={() => act.assignCommander(cmd.id)}>Assign to main fleet</button>}
                      {isMain && <button className="btn btn-small" onClick={() => act.assignCommander('')}>Vacate</button>}
                    </div>
                  </>
                ) : (
                  <div className="card-foot">
                    <CostLine s={s} costs={COMMANDER_RECRUIT_COST} />
                    <button className="btn btn-gold" disabled={!canAfford(s, COMMANDER_RECRUIT_COST)} onClick={() => act.recruitCommander(cmd.id)}>Recruit</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
      <section className="panel">
        <h3>🛰️ Detachments & Missions (V13)</h3>
        <p className="muted">Detach squadrons from the reserve fleet and send them on missions. Detached ships leave home defense — what stays behind matters. Escort needs a trade pact; Expedition costs 40⚡ fuel. Outcomes are seeded from real group power.</p>
        <div className="btn-row"><button className="btn btn-primary" disabled={s.fleetGroups.length >= 3} onClick={() => act.createGroup()}>+ Form detachment ({s.fleetGroups.length}/3)</button></div>
        {s.fleetGroups.map((g) => {
          const nShips = Object.values(g.ships).reduce((a, b) => a + b, 0);
          const readyAt = g.availableAt - Date.now();
          const cmdDef = COMMANDERS.find((c) => c.id === g.commanderId);
          return (
            <div key={g.id} className="civ-card">
              <strong>{g.name}</strong> <small className="muted">· power {groupPower(s, g).toLocaleString()} · {nShips} ships · {FORMATIONS[g.formation]?.name ?? g.formation}{cmdDef ? ` · 🎖️ ${cmdDef.name} Lv${commanderLevelOf(s, cmdDef.id)}` : ' · no commander'}</small>
              <div className="btn-row wrap">
                {SHIPS.filter((sh) => (g.ships[sh.id] ?? 0) > 0).map((sh) => (
                  <span key={sh.id} className="owned-badge">{sh.icon} ×{g.ships[sh.id]} <button className="btn btn-small" onClick={() => act.returnShip(g.id, sh.id, 1)}>−1</button><button className="btn btn-small" onClick={() => act.returnShip(g.id, sh.id, g.ships[sh.id])}>All</button></span>
                ))}
                {SHIPS.filter((sh) => (s.ships[sh.id] ?? 0) > 0).map((sh) => (
                  <span key={'r' + sh.id} className="owned-badge">Reserve {sh.icon} ×{s.ships[sh.id]} <button className="btn btn-small" onClick={() => act.detachShip(g.id, sh.id, 1)}>+1</button><button className="btn btn-small" onClick={() => act.detachShip(g.id, sh.id, 5)}>+5</button></span>
                ))}
              </div>
              <div className="btn-row wrap">
                <span className="muted">Formation:</span>
                {Object.entries(FORMATIONS).map(([key, f]) => (
                  <button key={key} className={`btn btn-small ${g.formation === key ? 'btn-primary' : ''}`} onClick={() => act.setGroupFormation(g.id, key)} title={f.desc}>{f.name}</button>
                ))}
              </div>
              <div className="btn-row wrap">
                <span className="muted">Commander:</span>
                {COMMANDERS.filter((c) => s.commanders[c.id]).map((c) => (
                  <button key={c.id} className={`btn btn-small ${g.commanderId === c.id ? 'btn-primary' : ''}`} onClick={() => act.assignGroupCommander(g.id, c.id)}>{c.icon} {c.name}</button>
                ))}
                {g.commanderId && <button className="btn btn-small" onClick={() => act.assignGroupCommander(g.id, '')}>None</button>}
              </div>
              <div className="btn-row wrap">
                <button className="btn btn-primary" disabled={readyAt > 0 || nShips === 0 || !s.galCivs.some((c) => c.tradePact)} title={s.galCivs.some((c) => c.tradePact) ? 'Escort a trade partner' : 'Needs a trade pact (Alliance tab)'} onClick={() => act.runMission(g.id, 'escort')}>🛡️ Escort convoy</button>
                <button className="btn btn-primary" disabled={readyAt > 0 || nShips === 0} onClick={() => act.runMission(g.id, 'intercept')}>🎯 Intercept raiders</button>
                <button className="btn btn-gold" disabled={readyAt > 0 || nShips === 0 || s.resources.energy < 40} onClick={() => act.runMission(g.id, 'expedition')}>🧭 Expedition (40⚡)</button>
                <button className="btn btn-danger btn-small" onClick={() => act.deleteGroup(g.id)}>Disband</button>
                {readyAt > 0 && <small className="muted">ready in {fmtTime(readyAt)}</small>}
                {!s.galCivs.some((c) => c.tradePact) && <small className="muted">🛡️ escort needs a trade pact</small>}
                {(s.fleetReadiness ?? 100) < 15 && <small className="prod-full">🛠️ readiness {(s.fleetReadiness ?? 100).toFixed(0)}% — maintain the fleet to fly</small>}
              </div>
            </div>
          );
        })}
      </section>
      {s.battleHistory.length > 0 && (
        <section className="panel">
          <h3>📜 Battle History</h3>
          <ul className="journal-list">
            {s.battleHistory.slice(0, 8).map((b, i) => (<li key={i}><b>{b.date}</b> {b.win ? '✅' : '💥'} {b.kind} vs {b.enemy} — {b.summary}</li>))}
          </ul>
        </section>
      )}
      {!hasPort && <div className="notice warn">⚠️ Build an active <b>Spaceport</b> on the Empire map before shipbuilding unlocks.</div>}
      {q && <div className="notice">🛠️ Building <b>{shipDef(q.shipId).name}</b> — ready in <b>{fmtTime(q.endsAt - Date.now())}</b></div>}
      <div className="cards-grid">
        {SHIPS.map((sh) => (
          <article key={sh.id} className="card">
            <h4>{sh.icon} {sh.name} <span className="tag">{sh.kind}</span></h4>
            <p>{sh.desc}</p>
            <small className="muted">Power {sh.power}/ship · {sh.role} · Build {fmtTime(sh.seconds * 1000)} · Upgrades +8%/level (now +{(s.fleetUpgrades[sh.id] ?? 0) * 8}%)</small>
            <div className="card-foot">
              <CostLine s={s} costs={sh.cost} />
              <span className="owned-badge">Owned ×{s.ships[sh.id] ?? 0}</span>
              <button className="btn btn-primary" disabled={!hasPort || !!q || !canAfford(s, sh.cost)} onClick={() => act.buildShip(sh.id)}>Build</button>
              <button className="btn btn-gold" disabled={(s.ships[sh.id] ?? 0) === 0 || (s.fleetUpgrades[sh.id] ?? 0) >= 5 || !canAfford(s, shipUpgradeCost(s.fleetUpgrades[sh.id] ?? 0))} onClick={() => act.upgradeShip(sh.id)}>⬆️ Lv{s.fleetUpgrades[sh.id] ?? 0}</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* =============================== RESEARCH ================================ */

export function ResearchView({ s, act }: { s: GameState; act: GameActions }) {
  const q = s.researchQueue;
  const categories = [...new Set(TECHS.map((t) => t.category))];
  const costFor = (t: (typeof TECHS)[number], lvl: number) => t.cost.map((c) => ({ resource: c.resource, amount: Math.round(c.amount * (1 + lvl * 0.6)) }));
  return (
    <div className="view">
      <div className="view-head">
        <div><h2>🧪 Research</h2><p>Eight disciplines. Every level is a real, permanent bonus applied across the game.</p></div>
      </div>
      {q ? (
        <div className="notice">🔬 Researching <b>{techDef(q.techId).name}</b> — completes in <b>{fmtTime(q.endsAt - Date.now())}</b></div>
      ) : <div className="notice dim">Laboratory idle — choose a technology below.</div>}
      {categories.map((cat) => (
        <div key={cat}>
          <h3 className="section-title">{cat}</h3>
          <div className="cards-grid">
            {TECHS.filter((t) => t.category === cat).map((t) => {
              const lvl = s.tech[t.id] ?? 0;
              const maxed = lvl >= t.maxLevel;
              const prereqLocked = t.requires ? (s.tech[t.requires] ?? 0) < 1 : false;
              const labLocked = !!t.requires && !s.buildings.some((b) => b.typeId === 'lab' && buildingOperational(b));
              const locked = prereqLocked || labLocked;
              const costs = costFor(t, lvl);
              return (
                <article key={t.id} className={`card ${locked ? 'card-locked' : ''}`}>
                  <h4>{t.icon} {t.name}</h4>
                  <p>{t.desc}</p>
                  <small className="good">{t.effectText}</small>
                  <div className="level-pips">{Array.from({ length: t.maxLevel }).map((_, i) => <span key={i} className={i < lvl ? 'on' : ''} />)}</div>
                  <small className="muted">{prereqLocked ? `🔒 Requires ${techDef(t.requires!).name}` : labLocked ? '🔒 Requires an active Research Laboratory' : maxed ? 'MAX level' : `Next level ${lvl + 1} · ${fmtTime(t.seconds * (1 + lvl * 0.5) * 1000)}`}</small>
                  {!maxed && !locked && (
                    <div className="card-foot"><CostLine s={s} costs={costs} />
                      <button className="btn btn-primary" disabled={!!q || !canAfford(s, costs)} onClick={() => act.startResearch(t.id)}>Research</button></div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ================================ MISSIONS ================================ */

function missionProgress(s: GameState, md: (typeof DAILY_POOL)[number]) {
  const isDaily = md.kind === 'daily';
  const cur = isDaily ? Math.max(0, s.stats[md.stat] - (s.dailyClaimBaseline[md.stat] ?? 0)) : s.stats[md.stat];
  return { cur, done: cur >= md.target };
}

export function MissionsView({ s, act }: { s: GameState; act: GameActions }) {
  const today = new Date();
  const daySeed = Math.floor(today.getTime() / 86400000);
  const ev = DYNAMIC_EVENTS[daySeed % DYNAMIC_EVENTS.length];
  const evProgress = Math.max(0, (s.stats[ev.stat] ?? 0) - (s.dailyClaimBaseline[ev.stat] ?? 0));
  const evDone = evProgress >= ev.target;
  const evKey = `${today.toISOString().slice(0, 10)}-${ev.id}`;
  const evClaimed = s.eventClaimedKey === evKey;
  const dailyToday = DAILY_POOL.filter((_, i) => (daySeed + i * 2) % 3 !== 0).slice(0, 4);
  // Deterministic 4-of-pool rotation by day:
  const rotated = DAILY_POOL.slice(daySeed % DAILY_POOL.length).concat(DAILY_POOL.slice(0, daySeed % DAILY_POOL.length)).slice(0, 4);
  void dailyToday;
  return (
    <div className="view">
      <div className="view-head"><div><h2>🎯 Missions &amp; Campaign</h2><p>Story chapters, today's contracts and the live dimensional event. Progress is measured from your real stats.</p></div></div>

      <AdvisorPanel s={s} />
      <div className="btn-row">
        <button className="btn" disabled={!act.hasReplay} onClick={() => act.replayLastBattle()}>🎬 Replay last battle</button>
        {!act.hasReplay && <span className="muted">Finish any battle to unlock replay — every frame is the real recorded fight (engine snapshots).</span>}
      </div>

      <section className="panel event-panel">
        <h3>{ev.icon} Live Event — {ev.name}</h3>
        <p>{ev.desc}</p>
        <div className="progress-line"><div className="progress-track"><div style={{ width: `${Math.min(100, (evProgress / ev.target) * 100)}%` }} /></div><span>{evProgress} / {ev.target}</span></div>
        <div className="btn-row"><span className="muted">Reward: <CostLine s={s} costs={ev.reward} /></span>
          <button className="btn btn-gold" disabled={!evDone || evClaimed} onClick={act.claimEvent}>{evClaimed ? 'Claimed ✓' : evDone ? 'Claim reward' : 'In progress'}</button></div>
      </section>

      <section className="panel nemesis-panel">
        <div className="nemesis-head">
          <div>
            <h3>👑 Nemesis — {s.nemesis.name}</h3>
            <p className="muted">{s.nemesis.title} · Power {s.nemesis.power} · Record vs you: {s.nemesis.wins}W–{s.nemesis.losses}L{s.nemesis.streak !== 0 ? ` · streak ${s.nemesis.streak > 0 ? '▲' : '▼'}${Math.abs(s.nemesis.streak)}` : ''}{s.nemesis.lastResult ? ` · last duel: ${s.nemesis.lastResult === 'win' ? 'you won' : 'they won'}` : ' · no duels yet'}</p>
            <p className="nemesis-note">A rival who remembers every recorded duel: beat them and they adapt (power grows, taunts change); lose and they recalibrate. Rewards scale with their power.</p>
          </div>
          <button className="btn btn-danger" onClick={() => act.fightNemesis()}>⚔️ Challenge</button>
        </div>
        {s.chronicle.length > 0 && (<div className="chronicle"><b>📜 World Chronicle</b><ul>{s.chronicle.slice(0, 3).map((c, i) => <li key={i}>{c}</li>)}</ul></div>)}
      </section>

      <section className="panel bossrush-panel">
        <div className="nemesis-head">
          <div>
            <h3>👹 Boss Rush — Stage {s.bossRushStage + 1}</h3>
            <p className="muted">The six realm bosses, in sequence, scaling +18% per stage. Lose and the stage is retained for retry; every clear pays growing fragments and dark energy.</p>
          </div>
          <button className="btn btn-danger" onClick={() => act.fightBossRush()}>⚔️ Enter Boss Rush</button>
        </div>
      </section>

      <section className="panel saga-panel">
        <h3>🌊 Ancient Entity Saga — Veshkaar, the Drowned Harmonic</h3>
        {s.saga.stage === 'done' ? (
          <>
            <p className="muted">Saga complete. Ending reached: <b>{s.saga.ending}</b> (harmony tally recorded in your Chronicle). The Choir of the Drowned Harmonic artifact is yours — decisions you made still echo in civ relations, the Nemesis, and colony maps.</p>
            <ul className="journal-list">
              {SAGA_CHAPTERS.map((ch) => (
                <li key={ch.id}><b>{ch.title}</b> — {s.saga.decisions[ch.id] ? ch.decision?.options.find((o) => o.id === s.saga.decisions[ch.id])?.label ?? s.saga.decisions[ch.id] : '—'}</li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p>{SAGA_CHAPTERS[Math.min(s.saga.chapter, SAGA_CHAPTERS.length - 1)].lore}</p>
            {s.saga.stage === 'objective' && (
              <>
                <p className="muted">Objective: {sagaObjectiveStatus(s).label} — <b>{sagaObjectiveStatus(s).current}/{sagaObjectiveStatus(s).target}</b></p>
                <button className="btn btn-danger" disabled={!sagaObjectiveStatus(s).done} onClick={() => act.fightSagaBoss()}>
                  ⚔️ Face {sagaBossDef(SAGA_CHAPTERS[s.saga.chapter].bossId)?.name}
                </button>
                <small className="muted"> {sagaBossDef(SAGA_CHAPTERS[s.saga.chapter].bossId)?.desc}</small>
              </>
            )}
            {s.saga.stage === 'boss' && (
              <>
                <p className="muted">The guardian stirs…</p>
                <button className="btn btn-danger" onClick={() => act.fightSagaBoss()}>⚔️ Fight {sagaBossDef(SAGA_CHAPTERS[s.saga.chapter].bossId)?.name} again</button>
              </>
            )}
            {s.saga.stage === 'decision' && SAGA_CHAPTERS[s.saga.chapter].decision && (
              <>
                <p><b>{SAGA_CHAPTERS[s.saga.chapter].decision!.prompt}</b></p>
                <div className="cards-grid">
                  {SAGA_CHAPTERS[s.saga.chapter].decision!.options.map((o) => (
                    <article key={o.id} className="card">
                      <h4>{o.label}</h4>
                      <p>{o.blurb}</p>
                      <small className="muted">{o.effectText}</small>
                      <div className="card-foot">
                        <button className="btn btn-primary" onClick={() => act.makeSagaDecision(o.id)}>Choose</button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
            <p className="muted">Chapter {Math.min(s.saga.chapter + 1, SAGA_CHAPTERS.length)} of {SAGA_CHAPTERS.length} · Guardians defeated: {s.saga.bossesDefeated.length}/{SAGA_CHAPTERS.length}{s.saga.bossesDefeated.length ? ` (${s.saga.bossesDefeated.join(', ')})` : ''}</p>
          </>
        )}
      </section>

      <h3 className="section-title">☀️ Daily missions (reset at midnight UTC)</h3>
      <div className="cards-grid">
        {rotated.map((md) => {
          const { cur, done } = missionProgress(s, md);
          const claimed = s.claimedMissions.includes(`${s.dailyKey}:${md.id}`);
          return (
            <article key={md.id} className="card">
              <h4>{md.icon} {md.title}</h4><p>{md.desc}</p>
              <div className="progress-line"><div className="progress-track"><div style={{ width: `${Math.min(100, (cur / md.target) * 100)}%` }} /></div><span>{Math.min(cur, md.target)} / {md.target}</span></div>
              <small className="muted">Reward <CostLine s={s} costs={md.rewards} /> · +{md.xp} XP</small>
              <button className="btn btn-primary" disabled={!done || claimed} onClick={() => act.claimMission(md.id)}>{claimed ? 'Claimed ✓' : done ? 'Claim' : 'In progress'}</button>
            </article>
          );
        })}
      </div>

      <h3 className="section-title">📖 Main campaign — Zero to Legendary</h3>
      <div className="campaign-list">
        {CAMPAIGN.map((md, i) => {
          const { cur, done } = missionProgress(s, md);
          const claimed = s.claimedMissions.includes(md.id);
          const prevClaimed = i === 0 || s.claimedMissions.includes(CAMPAIGN[i - 1].id);
          return (
            <article key={md.id} className={`mission-row ${claimed ? 'claimed' : ''} ${done && !claimed ? 'ready' : ''}`}>
              <span className="mission-icon">{md.icon}</span>
              <div className="mission-body">
                <b>{md.title}</b><small>{md.desc}</small>
                <div className="progress-track"><div style={{ width: `${Math.min(100, (cur / md.target) * 100)}%` }} /></div>
                <small className="muted">{Math.min(cur, md.target)} / {md.target} · Reward <CostLine s={s} costs={md.rewards} /> · +{md.xp} commander XP</small>
              </div>
              <button className="btn btn-primary" disabled={!done || claimed || !prevClaimed} onClick={() => act.claimMission(md.id)} title={!prevClaimed ? 'Complete the previous chapter first' : ''}>
                {claimed ? '✓ Done' : done ? (prevClaimed ? 'Claim' : 'Locked') : '…'}
              </button>
            </article>
          );
        })}
      </div>

      <h3 className="section-title">🌌 Legends Story — Council of Echoes</h3>
      <p className="muted" style={{ marginTop: -4 }}>An original multiverse saga: portals are breeding legends from every corner of reality, and the Cosmic Court wants them found first.</p>
      <div className="campaign-list">
        {LEGEND_CAMPAIGN.map((md, i) => {
          const { cur, done } = missionProgress(s, md);
          const claimed = s.claimedMissions.includes(md.id);
          const prevClaimed = i === 0 || s.claimedMissions.includes(LEGEND_CAMPAIGN[i - 1].id);
          return (
            <article key={md.id} className={`mission-row ${claimed ? 'claimed' : ''} ${done && !claimed ? 'ready' : ''}`}>
              <span className="mission-icon">{md.icon}</span>
              <div className="mission-body">
                <b>{md.title}</b><small>{md.desc}</small>
                <div className="progress-track"><div style={{ width: `${Math.min(100, (cur / md.target) * 100)}%` }} /></div>
                <small className="muted">{Math.min(cur, md.target)} / {md.target} · Reward <CostLine s={s} costs={md.rewards} /> · +{md.xp} commander XP</small>
              </div>
              <button className="btn btn-primary" disabled={!done || claimed || !prevClaimed} onClick={() => act.claimMission(md.id)} title={!prevClaimed ? 'Complete the previous legend chapter first' : ''}>
                {claimed ? '✓ Done' : done ? (prevClaimed ? 'Claim' : 'Locked') : '…'}
              </button>
            </article>
          );
        })}
      </div>

      <h3 className="section-title">🏅 Achievements</h3>
      <p className="muted" style={{ marginTop: -4 }}>Permanent honors earned from your lifetime statistics. Claim commander XP and credits for each one.</p>
      <div className="cards-grid">
        {ACHIEVEMENTS.map((a) => {
          const cur = s.stats[a.stat] ?? 0;
          const done = cur >= a.target;
          const claimed = s.claimedMissions.includes(`ach:${a.id}`);
          return (
            <article key={a.id} className={`card achievement-card ${claimed ? 'claimed' : ''} ${done && !claimed ? 'ready' : ''}`}>
              <h4>{a.icon} {a.name} {claimed && <span className="tag tag-good">✓ Earned</span>}</h4>
              <p>{a.desc}</p>
              <div className="progress-line"><div className="progress-track"><div style={{ width: `${Math.min(100, (cur / a.target) * 100)}%` }} /></div><span>{Math.min(cur, a.target)} / {a.target}</span></div>
              <small className="muted">Reward: +{a.xp} commander XP · +{(120 + a.target * 15).toLocaleString()} ⬢</small>
              <button className="btn btn-primary" disabled={!done || claimed} onClick={() => act.claimAchievement(a.id)}>{claimed ? 'Earned ✓' : done ? 'Claim honor' : 'In progress'}</button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ================================ INVENTORY ================================ */

export function InventoryView({ s, act }: { s: GameState; act: GameActions }) {
  const [selRes, setSelRes] = useState<ResourceId>('crystals');
  const [amt, setAmt] = useState(25);
  const resList = (Object.keys(RESOURCE_META) as ResourceId[]).filter((r) => r !== 'credits');
  const pps = productionPerSecond(s);
  return (
    <div className="view">
      <section className="panel forge-panel">
        <h3>🔨 Artifact Forge</h3>
        <p className="muted">Burn fragments to forge a new artifact ({FORGE_COST.map((c) => `${c.amount} ${RESOURCE_META[c.resource].name}`).join(' + ')} per working). If your collection is complete, the forge instead reforges your weakest artifact (+1 level, max 5).</p>
        <div className="btn-row"><button className="btn btn-gold" disabled={!canAfford(s, FORGE_COST)} onClick={() => act.forgeArtifact()}>🔨 Forge artifact</button>
        <span className="muted">Owned: {s.artifacts.length} artifacts</span></div>
      </section>
      <div className="view-head"><div><h2>🎒 Inventory &amp; Artifacts</h2><p>Relics found in realms and bosses. Equip them to heroes; power scales their bonuses.</p></div></div>

      <section className="panel">
        <h3>⚖️ Grand Exchange — sell surplus for credits</h3>
        <p className="muted">Fixed published rates. Energy 0.5 · Titanium 2 · Crystals 4 · Fragments 8 · Rare Matter 12 · Dark Energy 20 credits per unit.</p>
        <div className="trade-row">
          <select value={selRes} onChange={(e) => setSelRes(e.target.value as ResourceId)}>
            {resList.map((r) => <option key={r} value={r}>{RESOURCE_META[r].icon} {RESOURCE_META[r].name} (have {Math.floor(s.resources[r])})</option>)}
          </select>
          <select value={amt} onChange={(e) => setAmt(Number(e.target.value))}>
            <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option><option value={99999}>Max</option>
          </select>
          <button className="btn btn-gold" onClick={() => act.sellResource(selRes, amt)}>Sell for credits</button>
        </div>
        <small className="muted">Current income/s: {(Object.entries(pps) as [ResourceId, number][]).map(([r, v]) => `${RESOURCE_META[r].icon} ${v.toFixed(2)}`).join(' · ') || '—'} (before storage caps)</small>
      </section>

      <h3 className="section-title">🏺 Artifacts ({s.artifacts.length} / {ARTIFACTS.length})</h3>
      <div className="cards-grid">
        {ARTIFACTS.map((a) => {
          const owned = s.artifacts.find((o) => o.artifactId === a.id);
          const upgradeCost = owned ? [{ resource: 'fragments' as ResourceId, amount: 25 * owned.level }, { resource: 'credits' as ResourceId, amount: 300 * owned.level }] : [];
          const equippedHero = owned?.equippedTo ? s.heroes.find((h) => h.uid === owned.equippedTo) : null;
          return (
            <article key={a.id} className={`card artifact-card rarity-${a.rarity.toLowerCase()} ${owned ? '' : 'card-locked'}`}>
              <h4>{a.icon} {a.name}</h4>
              <span className={`rarity-tag rarity-${a.rarity.toLowerCase()}`}>{a.rarity}</span>
              <p>{a.desc}</p>
              <small className="good">{a.bonusText}{owned ? ` · Lv.${owned.level}` : ''}</small>
              {owned ? (
                <>
                  <small className="muted">{equippedHero ? `Equipped to ${heroDef(equippedHero.heroId).name}` : 'In vault — equip from the Heroes tab.'}</small>
                  <div className="card-foot"><CostLine s={s} costs={upgradeCost} />
                    <button className="btn btn-primary" disabled={!canAfford(s, upgradeCost)} onClick={() => act.upgradeArtifact(a.id)}>Upgrade</button></div>
                </>
              ) : <small className="muted">Undiscovered — explore planets &amp; defeat bosses (bosses have the best odds).</small>}
            </article>
          );
        })}
      </div>

      <h3 className="section-title">🏛️ Building catalogue ({BUILDINGS.length} structures)</h3>
      <div className="cards-grid">
        {BUILDINGS.map((b) => {
          const placed = s.buildings.filter((x) => x.typeId === b.id);
          const maxLvl = placed.reduce((mx, x) => Math.max(mx, x.level), 0);
          return (
            <article key={b.id} className="card compact-card">
              <h4>{b.icon} {b.name} {placed.length ? <span className="tag">×{placed.length} · max Lv.{maxLvl}</span> : <span className="tag tag-dim">not built</span>}</h4>
              <p>{b.desc}</p><small className="good">{b.bonusText}</small>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ================================ ALLIANCE + RANKING ================================ */

export function AllianceView({ s, act }: { s: GameState; act: GameActions }) {
  const [name, setName] = useState('Starforge Pact');
  const al = s.alliance;
  return (
    <div className="view">
      <div className="view-head"><div><h2>🤝 Alliance</h2><p>Chapter/embassy organization for this device. Donations and victories earn alliance points.</p></div></div>
      <section className="panel">
        <h3>🌌 Galactic Powers <small className="muted">(local civilization simulation — not real players)</small></h3>
        <p className="muted">🏛️ Galactic Council Chair: <b>{s.councilChair === 'player' ? 'Your empire (+50% trade-pact income)' : s.councilChair ? (s.galCivs.find((c) => c.id === s.councilChair)?.name ?? s.councilChair) : 'none yet — the first election convenes on galactic day 30'}</b>. Elections, revolutions, disasters and secret powers all unfold in the daily galactic simulation; gifts and pacts shift the balance.</p>
        <div className="cards-grid">
          {s.galCivs.map((c) => (
            <article key={c.id} className="card civ-card">
              <h4>{c.name} {c.rival ? '⚔️' : c.ally ? '🤝' : ''}</h4>
              <small className="muted">{c.stance} · {realmDef(c.realmId).name}</small>
              <div className="civ-stats">
                <span>Power <b>{c.power}</b></span><span>Economy <b>{c.economy}</b></span><span>Tech Lv<b>{c.tech}</b></span><span>Worlds <b>{c.territory}</b></span>
              </div>
              <div className="rel-bar" title={`Relations: ${c.rel}`}><div style={{ width: `${(c.rel + 100) / 2}%` }} /></div>
              <small className="muted">Relations {c.rel} · {c.history[0]}</small>
              <div className="btn-row wrap">
                <button className="btn btn-small" disabled={c.rival || c.tradePact} onClick={() => act.diplomacy(c.id, 'trade')}>Trade Pact</button>
                <button className="btn btn-small" disabled={c.rival || c.ally || c.rel < 30} onClick={() => act.diplomacy(c.id, 'pact')} title={c.rel < 30 ? 'Needs relations ≥ +30' : ''}>Defensive Pact</button>
                <button className="btn btn-small btn-gold" disabled={!canAfford(s, [{ resource: 'credits', amount: 200 }])} onClick={() => act.diplomacy(c.id, 'gift')}>Gift 200⬢</button>
                <button className="btn btn-small" disabled={!c.tradePact && !c.ally} onClick={() => act.diplomacy(c.id, 'embargo')}>Embargo</button>
                <button className="btn btn-small btn-danger" disabled={c.rival} onClick={() => act.diplomacy(c.id, 'war')}>Declare War</button>
              </div>
              {(c.tradePact || c.ally) && <small className="good">{c.tradePact ? 'Trade pact active (+credits trickle). ' : ''}{c.ally ? 'Allied — friendly convoys.' : ''}</small>}
            </article>
          ))}
        </div>
        <small className="muted">Deterministic daily simulation on your device: economies grow, technology advances, borders expand, crises strike — and your diplomacy changes real outcomes (trade income, invasion rights, relations).</small>
      </section>
      <section className="panel">
        <h3>📡 Galactic News Network</h3>
        <ul className="journal-list">{galacticNews(s).map((n, i) => <li key={i}>{n}</li>)}</ul>
      </section>
      <div className="notice warn">🌐 <b>Local alliance (this device only).</b> In this single-player build your alliance roster is stored locally and members shown below are <b>simulated envoys</b> for flavor — they are not real shared players. True shared multiplayer requires the Cloudflare Worker backend described in <code>server/worker.ts</code>; the game never pretends local data is global.</div>
      {!al ? (
        <section className="panel">
          <h3>Found an alliance</h3>
          <div className="btn-row">
            <input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} placeholder="Alliance name" />
            <button className="btn btn-primary" onClick={() => act.createAlliance(name.trim() || 'Starforge Pact')}>Create alliance (500⬢)</button>
          </div>
        </section>
      ) : (
        <section className="panel">
          <h3>🏰 {al.name} <span className="tag">Level {al.level}</span></h3>
          <p>Alliance points: <b>{al.points.toLocaleString()}</b> · Commander <b>{s.playerName}</b> (Founder)</p>
          <div className="btn-row">
            <button className="btn" disabled={!canAfford(s, [{ resource: 'credits', amount: 300 }])} onClick={() => act.donateAlliance(300)}>Donate 300⬢ → +30 pts</button>
            <button className="btn" disabled={!canAfford(s, [{ resource: 'credits', amount: 1000 }])} onClick={() => act.donateAlliance(1000)}>Donate 1,000⬢ → +110 pts</button>
          </div>
          <small className="muted">Level up at 100 / 500 / 1,500 pts. Battle victories also add points. Alliance level boosts your Embassy credibility (flavor stat shown in Empire).</small>
          <h4 className="section-title">Members</h4>
          <div className="member-list">
            <div className="member-row you"><span>👑 {s.playerName}</span><span>Founder · Lv.{s.commanderLevel}</span><span>{al.points.toLocaleString()} pts</span></div>
            {SIMULATED_RIVALS.map((r, i) => (
              <div key={r.name} className="member-row"><span>🛰️ {r.name}</span><span className="muted">{r.title} (simulated envoy)</span><span>{Math.round((1200 - i * 150 + al.points * 0.3) * (1 + al.level * 0.05)).toLocaleString()} pts</span></div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function RankingView({ s, act }: { s: GameState; act: GameActions }) {
  const mine = empirePower(s);
  const rows = SIMULATED_RIVALS.map((r, i) => ({ name: r.name, title: r.title, score: Math.round((r.base + s.commanderLevel * 90 + s.stats.battlesWon * 25) * (1 + r.growth * Math.min(10, s.commanderLevel))), idx: i, sim: true }));
  const all = [...rows, { name: `${s.playerName} (YOU)`, title: `Commander Lv.${s.commanderLevel}`, score: mine, idx: -1, sim: false }].sort((a, b) => b.score - a.score);
  return (
    <div className="view">
      <div className="view-head"><div><h2>🏆 Ranking &amp; Arena</h2><p>Your empire power against the sector board. Arena opponents are <b>simulated</b> in local mode — clearly labeled, never disguised as real players.</p></div></div>
      <div className="stat-strip">
        <span>Empire power <b>{mine.toLocaleString()}</b></span><span>Defense <b>{defensePower(s).toLocaleString()}</b></span><span>Fleet <b>{fleetPower(s).toLocaleString()}</b></span><span>Buildings <b>{s.buildings.length}</b></span><span>Colonies <b>{s.colonies.length}/{PLANETS.length}</b></span>
      </div>
      <div className="ranking-list">
        {all.map((r, i) => (
          <div key={r.name} className={`rank-row ${r.sim ? '' : 'rank-you'}`}>
            <span className="rank-num">#{i + 1}</span>
            <span className="rank-name">{i === 0 ? '👑' : '🎖️'} {r.name} <small className="muted">{r.title}</small> {r.sim && <span className="tag tag-sim">SIMULATED</span>}</span>
            <span className="rank-score">{r.score.toLocaleString()}</span>
            {r.sim && <button className="btn btn-small btn-primary" onClick={() => act.fightArena(r.idx)}>⚔️ Arena battle</button>}
          </div>
        ))}
      </div>
      <p className="muted">Win arena battles to climb the local board and earn credits, titanium and commander XP. A real shared leaderboard plugs into the Worker backend later (see HANDOVER.md).</p>
    </div>
  );
}


/* ================================ ADVISOR (V8) ================================ */

export function CivicPanel({ s }: { s: GameState }) {
  const c = civicPulse(s);
  const prod = c.productionMult > 1 ? '+5%' : c.productionMult < 1 ? `${Math.round((c.productionMult - 1) * 100)}%` : '±0%';
  return (
    <div className="panel civic-panel">
      <b>🏛️ Civic Pulse</b>
      <div className="civic-grid">
        <span>Population <b>{c.population}</b></span>
        <span>Housing <b>{c.housing}</b></span>
        <span>Jobs <b>{c.jobs}</b></span>
        <span>Employment <b>{c.employmentPct}%</b></span>
        <span>Morale <b>{c.morale}/100</b></span>
        <span>Morale effect <b>{prod}</b></span>
      </div>
    </div>
  );
}

/** v27 economy transparency: where every resource/s actually comes from (and
 *  what fleet upkeep takes back), plus overflow warnings when storage wastes
 *  production. Pure display over engine.productionBreakdown(). */
export function ProductionPanel({ s }: { s: GameState }) {
  const bd = productionBreakdown(s);
  const cap = computeCapacity(s);
  const rows = (Object.keys(RESOURCE_META) as ResourceId[]).map((r) => {
    const net = bd.net[r] ?? 0;
    const full = cap[r] > 0 && s.resources[r] >= cap[r];
    const nearFull = !full && cap[r] > 0 && s.resources[r] >= cap[r] * 0.9;
    return { r, net, full, nearFull };
  }).filter((x) => x.net !== 0 || x.full || x.nearFull);
  const fmt = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;
  return (
    <div className="panel production-panel">
      <b>📊 Production breakdown</b>
      <div className="civic-grid">
        {rows.map(({ r, net, full, nearFull }) => (
          <span key={r} className={full ? 'prod-full' : nearFull ? 'prod-near' : ''}>
            {RESOURCE_META[r].icon} {RESOURCE_META[r].name} <b>{fmt(net)}/s</b>
            {full && <small> — storage FULL: production is being lost. Spend, trade, or build Vaults/Core storage.</small>}
            {!full && nearFull && <small> — storage {Math.floor((s.resources[r] / cap[r]) * 100)}% full.</small>}
          </span>
        ))}
        <span>Global multiplier <b>×{bd.multiplier.toFixed(2)}</b></span>
        <span>Fleet upkeep <b>−{bd.upkeepPerSecond.toFixed(2)}⬢/s</b></span>
      </div>
      <small className="muted">Sources: buildings {(Object.entries(bd.buildings) as [ResourceId, number][]).reduce((acc, [, x]) => acc + x, 0).toFixed(2)}/s · tech {(Object.entries(bd.tech) as [ResourceId, number][]).reduce((acc, [, x]) => acc + x, 0).toFixed(2)}/s · colonies {(Object.entries(bd.colonies) as [ResourceId, number][]).reduce((acc, [, x]) => acc + x, 0).toFixed(2)}/s · trade pacts +{bd.tradePactCredits.toFixed(2)}⬢/s · haulers +{bd.haulerCredits.toFixed(2)}⬢/s — all before the global multiplier.</small>
    </div>
  );
}

export function DistrictsPanel({ s }: { s: GameState }) {
  const ds = districtsOf(s);
  return (
    <div className="panel districts-panel">
      <b>🏙️ Districts</b>
      {ds.length === 0 ? (
        <p className="muted" style={{ margin: '4px 0 0' }}>No districts yet — place 3+ same-family buildings side by side (energy, industry, commerce, housing, science, military, orbital) for +15% output.</p>
      ) : ds.map((d) => (
        <div key={d.id} className="district-row"><span>{d.name}</span><small>{d.members.length} buildings · +{d.bonusPct}% production & defense for members — {d.members.map((uid) => { const b = s.buildings.find((x) => x.uid === uid); return b ? `${buildingDef(b.typeId).icon} ${buildingDef(b.typeId).name} Lv.${b.level}` : ''; }).filter(Boolean).join(', ')}</small></div>
      ))}
    </div>
  );
}


/** Rule-based Strategic Advisor panel — recommendations come from `advise()`
 *  in the engine (pure function of live state; see BLUEPRINT #2). */
export function LegacyPanel({ s, act }: { s: GameState; act: GameActions }) {
  const pct = Math.min(30, s.legacy.ascensions * 10 + Math.floor(s.legacy.shards / 5));
  return (
    <div className="panel legacy-panel">
      <b>🌌 Civilization Legacy</b>
      <div className="civic-grid">
        <span>Era <b>{s.legacy.ascensions + 1}</b></span>
        <span>Ascension Shards <b>{s.legacy.shards} ◆</b></span>
        <span>Legacy production <b>+{pct}%</b></span>
      </div>
      <p className="muted" style={{ margin: '6px 0 8px' }}>Prestige resets buildings, resources, tech, ships and colonies — heroes, artifacts, commander level, nemesis, journal and Chronicle endure. Requires Commander Lv5.</p>
      <button className="btn btn-gold" disabled={s.commanderLevel < 5} onClick={() => act.ascend()}>🌅 Ascend (new era)</button>
      {s.commanderLevel < 5 && <small className="muted"> · reach Commander Lv5 to ascend</small>}
    </div>
  );
}

export function MegastructurePanel({ s, act }: { s: GameState; act: GameActions }) {
  const stage = s.projects[MEGASTRUCTURE.id] ?? 0;
  const done = stage >= MEGASTRUCTURE.stages.length;
  const next = done ? null : MEGASTRUCTURE.stages[stage];
  return (
    <div className="panel mega-panel">
      <b>☀️ {MEGASTRUCTURE.name}</b> <span className="muted">Stage {stage}/{MEGASTRUCTURE.stages.length} · +{stage * 15}% energy</span>
      <div className="level-pips" style={{ margin: '6px 0' }}>{MEGASTRUCTURE.stages.map((_, i) => <span key={i} className={i < stage ? 'on' : ''} />)}</div>
      <p className="muted" style={{ margin: '0 0 8px' }}>{MEGASTRUCTURE.desc}</p>
      {done ? <span className="good">✓ Complete — the Anchor burns bright.</span> : (
        <button className="btn btn-primary" disabled={!canAfford(s, next!)} onClick={() => act.buildMegastructure()}>
          Build stage {stage + 1} · <CostLine s={s} costs={next!} />
        </button>
      )}
    </div>
  );
}

export function AdvisorPanel({ s }: { s: GameState }) {
  const items = advise(s);
  return (
    <div className="panel advisor-panel">
      <div className="advisor-head">
        <b>🧭 ODIN Advisor</b>
        <span className="muted">rule-based · computed from your live empire state</span>
      </div>
      {items.length === 0 ? (
        <p className="muted" style={{ margin: '4px 0 0' }}>All systems nominal — no urgent recommendations right now, Commander.</p>
      ) : items.map((a) => (
        <div key={a.id} className="advisor-item">
          <span className="advisor-icon">{a.icon}</span>
          <div><b>{a.title}</b><small>{a.text}</small></div>
        </div>
      ))}
    </div>
  );
}
