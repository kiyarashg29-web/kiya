import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import MapCanvas from './components/MapCanvas';
import { applyHeroBattleLegacy, chooseTalent, councilBonusScale, councilDecision, appointCouncil, duelTeamFor, enterTournament, equipItem, forgeEquipment, heroNemesisTeam, questTeamFor, recordDuel, recordHeroNemesisBattle, recordQuestBattle, recordTournamentBattle, respecTalents, rescueVariant, runAcademyTraining, tournamentTeamFor, unequipItem, upgradeEquipment, awakenHero } from './game/engine';
import { fuseHeroes, toggleFavorite } from './game/engine';
import { adjustHeroLoyalty } from './game/engine';
import { buildPlanetDefense, setPlanetSpecialization, setTradeRoute, surveyPlanet, upgradePlanet } from './game/engine';
import { beginSagaBoss, makeSagaDecision, sagaBossLost, sagaBossTeam, sagaBossWon } from './game/engine';
import { pushCloudSave } from './game/cloud';
import { assignCommander, assignGroupCommander, awardCommanderXp, createFleetGroup, deleteFleetGroup, detachShip, maintainFleet, recordBattle, recruitCommander, returnShip, runFleetMission, setGroupFormation, spendReadiness } from './game/engine';
import BattleCanvas from './components/BattleCanvas';
import { claimConquestTier, deepScanPlanet, declareWarOn, embargoCiv, fleetBattle, giftCiv, resolveInvasion, signPact, signTradePact, upgradeShip } from './game/engine';
import { ascend, bossRushReward, bossRushTeam, buildMegastructureStage, exploreOutcome, forgeArtifact, pushChronicle, pushJournal } from './game/engine';
import { nemesisReward, nemesisTeam, recordNemesisBattle } from './game/engine';
import { AdvisorPanel, CivicPanel, DistrictsPanel, LegacyPanel, MegastructurePanel, ProductionPanel } from './components/views';
import HeroPortrait from './components/HeroPortrait';
import {
  AllianceView, FleetView, GalaxyView, HeroesView, InventoryView, MissionsView, RankingView,
  ResearchView, CostLine, fmtTime, type GameActions,
} from './components/views';
import {
  ARTIFACTS, BUILDINGS, CAMPAIGN, DAILY_POOL, DYNAMIC_EVENTS, HEROES, RESOURCE_META,
  ACHIEVEMENTS, ALL_HEROES, LEGEND_CAMPAIGN, SIMULATED_RIVALS, buildingDef, heroDef, planetDef, realmDef, shipDef, techDef,
} from './game/data';
import {
  LEGEND_SUMMON_COST, SUMMON_COST, SUMMON10_COST, applyRewards, buildSeconds, canAfford, commanderXpForLevel, rollLegend,
  computeCapacity, costAtLevel, defensePower, deserialize, empirePower, enemyTeamForRealm,
  evolutionCost, fleetPower, gain, grantCommanderXp, grantHeroXp, housingCapacity, isBuildableTerrain,
  maybeFindArtifact, artifactFindChance, allianceDonationPoints, buildingOperational, canResearch, onboardingSteps, onboardingDone, mulberry32, newGame, planetExploreRewards, productionPerSecond, rollHero,
  serialize, simulateBattle, spend, teamUnits, tick, tradeSell, upgradeCost, weakestCostText,
} from './game/engine';
import { setAmbientMusic, setMusicVolume, setSfxEnabled, setSfxVolume, sfx } from './game/audio';
import { initTelegram, isTelegramMiniApp, telegramHaptic, type TelegramUser } from './game/telegram';
import type {
  BattleResult, Cost, GameState, GraphicsQuality, ResourceId,
} from './game/types';
import { browserStorage, clearSaveChain, firstValidInChain, preserveDamaged, readSaveChain, rotateAndWrite, SaveScheduler, type SaveChain, type SaveStatus } from './game/persistence';

type ViewKey = 'empire' | 'heroes' | 'galaxy' | 'missions' | 'fleet' | 'research' | 'inventory' | 'alliance' | 'ranking' | 'settings';

const NAV: { key: ViewKey; label: string; icon: string }[] = [
  { key: 'empire', label: 'Empire', icon: '🏛️' },
  { key: 'heroes', label: 'Heroes', icon: '🦸' },
  { key: 'galaxy', label: 'Galaxy', icon: '🌌' },
  { key: 'missions', label: 'Missions', icon: '🎯' },
  { key: 'fleet', label: 'Fleet', icon: '🚀' },
  { key: 'research', label: 'Research', icon: '🧪' },
  { key: 'inventory', label: 'Inventory', icon: '🎒' },
  { key: 'alliance', label: 'Alliance', icon: '🤝' },
  { key: 'ranking', label: 'Ranking', icon: '🏆' },
  { key: 'settings', label: 'Settings', icon: '⚙️' },
];

interface Toast { id: number; text: string; kind: 'info' | 'good' | 'error'; }
interface BattleModalData { title: string; result: BattleResult; rewardText: string; accent?: string; }
interface SummonReveal { heroId: string; duplicate: boolean; }

class MapErrorBoundary extends Component<{ children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(err: unknown) { return { err: err instanceof Error ? err.message : String(err) }; }
  componentDidCatch(err: unknown) { console.error('[MultiverseWar] Empire view crashed (save is safe):', err); }
  render() {
    if (this.state.err) return (
      <div className="panel map-crash">
        <h3>⚠️ The city view hit an error</h3>
        <p>Your empire save is intact — this only affects the map display.</p>
        <code>{this.state.err}</code>
        <button className="btn btn-primary" onClick={() => window.location.reload()}>↻ Reload city</button>
      </div>
    );
    return this.props.children;
  }
}

function loadInitial(): { state: GameState | null; welcome: string | null; recovery: SaveChain | null } {
  try {
    const chain = readSaveChain(browserStorage);
    const recovered = firstValidInChain(chain, (raw) => deserialize(raw));
    if (recovered) {
      const s = recovered;
      if (s) {
        const awaySec = Math.floor((Date.now() - s.lastSeenAt) / 1000);
        const before = { ...s.resources };
        const events = tick(s, Date.now());
        const gained = (Object.keys(before) as ResourceId[])
          .map((r) => `${RESOURCE_META[r].icon}${Math.max(0, Math.floor(s.resources[r] - before[r]))}`)
          .filter((x) => !x.endsWith('0')).join(' ');
        const welcome = awaySec > 90
          ? `🌌 Welcome back, Commander! While you were away (capped at 8h): ${gained || 'production accrued'}${events.length ? ' · ' + events.map((e) => e.text).join(' ') : ''}`
          : null;
        return { state: s, welcome, recovery: null };
      }
    }
    // v27: damaged saves are NEVER silently overwritten with a fresh game.
    // Preserve the raw bytes and let the player choose how to proceed.
    if (chain.anyRaw) {
      preserveDamaged(browserStorage, chain);
      return { state: null, welcome: null, recovery: chain };
    }
  } catch { /* storage unavailable -> fresh start below (no raw data to preserve) */ }
  return { state: newGame(), welcome: '🌌 Welcome to Multiverse War, Commander! Your empire core is online. Build, recruit, and open the portal.', recovery: null };
}


/** v27: shown only when every save generation is unreadable but raw data
 *  exists. Damaged saves are preserved (also under dedicated storage keys);
 *  the player explicitly chooses recovery, import, or a new empire. */
function RecoveryScreen({ onDownload, onNewEmpire, onImportFile }: {
  onDownload: () => void;
  onNewEmpire: () => void;
  onImportFile: (f: File) => void;
}) {
  return (
    <div className="recovery-wrap">
      <div className="panel recovery-panel">
        <h2>⚠ Save recovery</h2>
        <p>Your saved empire could not be read — the save data stored in this browser appears damaged. <b>Nothing has been overwritten.</b> Your damaged save data has been preserved safely.</p>
        <p className="muted">Choose how to proceed:</p>
        <div className="btn-row wrap">
          <button className="btn btn-primary" onClick={onDownload}>⬇️ Download recovery copy</button>
          <label className="btn file-btn">⬆️ Import a valid save file<input type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onImportFile(f); e.target.value = ''; }} /></label>
          <button className="btn btn-danger" onClick={onNewEmpire}>🌌 Start a new empire</button>
        </div>
        <p className="muted">Tip: if you previously exported a save from Settings, import that file here to restore your empire exactly. Starting a new empire keeps the damaged copy stored (under recovery keys) but begins fresh.</p>
      </div>
    </div>
  );
}

export default function App() {
  const initial = useMemo(loadInitial, []);
  const [state, setState] = useState<GameState>(() => initial.state ?? newGame());
  const stateRef = useRef(state);
  const [view, setView] = useState<ViewKey>('empire');
  const [selectedUid, setSelectedUid] = useState<string | null>('b-core');
  const [placingTypeId, setPlacingTypeId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>(initial.welcome ? [{ id: 1, text: initial.welcome, kind: 'info' }] : []);
  const [battle, setBattle] = useState<BattleModalData | null>(null);
  const [lastBattle, setLastBattle] = useState<BattleModalData | null>(null);
  useEffect(() => { if (battle) setLastBattle(battle); }, [battle]);
  const [summonReveal, setSummonReveal] = useState<SummonReveal[] | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [confirm, setConfirm] = useState<{ title: string; text: string; onYes: () => void } | null>(null);
  const [tgUser, setTgUser] = useState<TelegramUser | null>(null);
  const toastId = useRef(10);
  const schedulerRef = useRef(new SaveScheduler());
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [recoveryNeeded, setRecoveryNeeded] = useState<boolean>(initial.recovery !== null);
  const recoveryRef = useRef(recoveryNeeded);

  const commit = useCallback((d: GameState) => { stateRef.current = d; setState(d); }, []);
  const mutate = useCallback((fn: (d: GameState) => boolean | string) => {
    const d = structuredClone(stateRef.current) as GameState;
    const r = fn(d);
    if (r === false) return false;
    commit(d);
    schedulerRef.current.markAction();
    return r;
  }, [commit]);

  const pushToast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-4), { id, text, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5200);
  }, []);

  const fail = useCallback((text: string) => { pushToast(text, 'error'); sfx.error(); telegramHaptic('error'); return false; }, [pushToast]);

  /* v27 persistence: bounded 3-generation rotation; honest status; the
     scheduler decides WHEN (actions ~0.5s, passive checkpoints 15s, forced
     on page hide) instead of rewriting the whole save every tick. */
  const persist = useCallback((force = false): SaveStatus => {
    if (recoveryRef.current) return 'unavailable';
    const sched = schedulerRef.current;
    if (!force && !sched.dirty) return 'saved';
    let status: SaveStatus;
    try {
      status = rotateAndWrite(browserStorage, serialize(stateRef.current));
    } catch { status = 'unavailable'; }
    if (status === 'saved') {
      sched.notePersisted(Date.now());
      void pushCloudSave(stateRef.current); // V14: optional Worker sync (no-op unless deployed + in Telegram)
    }
    setSaveStatus(status);
    return status;
  }, []);
  const persistRef = useRef(persist);
  persistRef.current = persist;


  /* ----------------------------- game loop ----------------------------- */
  useEffect(() => {
    const iv = window.setInterval(() => {
      if (recoveryRef.current) return; // recovery screen owns the UI; never touch saves
      const d = structuredClone(stateRef.current) as GameState;
      const events = tick(d);
      commit(d);
      schedulerRef.current.markPassive();
      if (schedulerRef.current.due(Date.now())) persistRef.current();
      for (const e of events) {
        pushToast(e.text, e.kind === 'level' || e.kind === 'realm' ? 'good' : 'info');
        if (e.kind === 'building' || e.kind === 'research' || e.kind === 'ship') sfx.complete();
        if (e.kind === 'level' || e.kind === 'realm') sfx.portal();
        if (e.kind === 'realm') setFlashKey(Date.now());
      }
    }, 1000);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* final synchronous-ish flush when the page is hidden/closed */
  useEffect(() => {
    const flush = () => { if (schedulerRef.current.forceDue()) persistRef.current(true); };
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  /* Telegram init + ESC cancel */
  useEffect(() => {
    setSfxVolume(((stateRef.current.settings.volumeSfx ?? 70) as number) / 100);
    setMusicVolume(((stateRef.current.settings.volumeMusic ?? 40) as number) / 100);
    const u = initTelegram();
    if (u) {
      setTgUser(u);
      pushToast(`📱 Telegram Mini App: hello, ${u.firstName}! Your progress saves on this device in local mode.`, 'info');
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPlacingTypeId(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --------------------------- empire actions --------------------------- */
  const handleTile = (x: number, y: number) => {
    if (placingTypeId) {
      const def = buildingDef(placingTypeId);
      const occupied = state.buildings.some((b) => b.x === x && b.y === y);
      if (occupied) return fail('That tile is occupied.');
      if (!isBuildableTerrain(state.terrain[y * 16 + x])) return fail('Cannot build on water, mountains or volcanoes.');
      const costs = costAtLevel(def.id, 1);
      const r = mutate((d) => {
        if (!spend(d, costs)) return false;
        const uid = `b-${d.nextUid++}`;
        const secs = buildSeconds(def.id, 1);
        d.buildings.push({ uid, typeId: def.id, x, y, level: 1, status: 'constructing', endsAt: Date.now() + secs * 1000 });
        d.stats.buildingsBuilt += 1;
        grantCommanderXp(d, 6);
        d.lastSeenAt = Date.now();
        return uid;
      });
      if (r === false) return fail(`Not enough resources for ${def.name}: needs ${weakestCostText(costs)}.`);
      setSelectedUid(r as string);
      setPlacingTypeId(null);
      sfx.build(); telegramHaptic('light');
      pushToast(`${def.icon} ${def.name} construction started (${fmtTime(def.buildSeconds * 1000)}).`, 'good');
      return;
    }
    const b = state.buildings.find((bb) => bb.x === x && bb.y === y);
    setSelectedUid(b ? b.uid : null);
    if (b) sfx.click();
  };

  const selected = state.buildings.find((b) => b.uid === selectedUid) ?? null;

  const upgradeBuilding = (uid: string) => {
    const b = state.buildings.find((x) => x.uid === uid);
    if (!b || b.status === 'constructing') return;
    const def = buildingDef(b.typeId);
    if (b.level >= def.maxLevel) return fail(`${def.name} is already at max level.`);
    const costs = upgradeCost(def.id, b.level);
    const r = mutate((d) => {
      const bb = d.buildings.find((x) => x.uid === uid)!;
      if (!spend(d, costs)) return false;
      bb.pendingLevel = bb.level + 1;
      bb.status = 'constructing';
      bb.endsAt = Date.now() + buildSeconds(def.id, bb.pendingLevel) * 1000;
      d.stats.buildingsUpgraded += 1;
      grantCommanderXp(d, 12);
      d.lastSeenAt = Date.now();
      return true;
    });
    if (r === false) return fail(`Not enough resources to upgrade ${def.name}.`);
    sfx.build();
    pushToast(`⬆️ ${def.name} upgrading to Lv.${b.level + 1} — it keeps operating at Lv.${b.level} until the upgrade completes.`, 'good');
  };

  const expediteBuilding = (uid: string) => {
    const r = mutate((d) => {
      const bb = d.buildings.find((x) => x.uid === uid);
      if (!bb || bb.status !== 'constructing') return false;
      if (!spend(d, [{ resource: 'energy', amount: 50 }])) return false;
      bb.endsAt = Date.now();
      d.lastSeenAt = Date.now();
      return true;
    });
    if (r === false) return fail('Expediting costs 50 ⚡ Energy.');
    pushToast('⚡ Construction expedited — finishing now.', 'info');
  };

  const demolishBuilding = (uid: string) => {
    const b = state.buildings.find((x) => x.uid === uid);
    if (!b || b.typeId === 'core') return;
    const def = buildingDef(b.typeId);
    setConfirm({
      title: `Demolish ${def.name}?`,
      text: `Lv.${b.level} ${def.name} will be removed and 40% of its base cost refunded. This cannot be undone.`,
      onYes: () => {
        mutate((d) => {
          d.buildings = d.buildings.filter((x) => x.uid !== uid);
          const refund = costAtLevel(def.id, 1).map((c) => ({ resource: c.resource, amount: Math.round(c.amount * 0.4 * b.level) }));
          applyRewards(d, refund);
          d.lastSeenAt = Date.now();
          return true;
        });
        setSelectedUid('b-core');
        pushToast(`🧨 ${def.name} demolished; salvage refunded.`, 'info');
      },
    });
  };

  /* --------------------------- combat helpers --------------------------- */
  const finishBattle = (d: GameState, result: BattleResult, title: string, winRewards: Cost[], winXp: number, isBoss = false) => {
    adjustHeroLoyalty(d, result.win ? 2 : -1, true);
    d.stats.battlesFought += 1;
    if (result.win) {
      d.stats.battlesWon += 1;
      const drexBonus = d.heroes.some((x) => x.heroId === 'jax-rim' && d.team.includes(x.uid)) ? 1.15 : 1;
      const scaledLoot = winRewards.map((c) => ({ ...c, amount: Math.round(c.amount * (1 + 0.08 * councilBonusScale(d, 'strategist')) * drexBonus) }));
      applyRewards(d, scaledLoot);
      (result.playerSurvivors.length ? d.team : d.team).forEach((uid) => {
        const h = d.heroes.find((x) => x.uid === uid);
        if (h) grantHeroXp(d, h, Math.round(winXp / Math.max(1, d.team.length)));
      });
      grantCommanderXp(d, Math.round(winXp * 0.6));
      if (d.alliance) { d.alliance.points += 15; d.stats.alliancePoints += 15; }
    } else {
      applyRewards(d, [{ resource: 'credits', amount: 40 }]);
      d.team.forEach((uid) => { const h = d.heroes.find((x) => x.uid === uid); if (h) grantHeroXp(d, h, 15); });
      grantCommanderXp(d, 10);
    }
    const legacyNote = applyHeroBattleLegacy(d, result.win, mulberry32((Date.now() % 100000) | 0), { boss: isBoss });
    d.lastSeenAt = Date.now();
    const base = result.win ? `${title} — victory in ${result.rounds} rounds! Rewards: ${winRewards.map((c) => `${RESOURCE_META[c.resource].icon}${c.amount}`).join(' ')} + hero XP.` : `${title} — defeat. Consolation 40⬢. Train heroes, upgrade tech and return stronger.`;
    return legacyNote ? `${base} ${legacyNote}` : base;
  };

  const maybeArtifactNote = (d: GameState, chance: number) => {
    const found = maybeFindArtifact(d, chance);
    return found ? ` 🏺 Artifact found: ${ARTIFACTS.find((a) => a.id === found)?.icon} ${ARTIFACTS.find((a) => a.id === found)?.name}!` : '';
  };

  const fightRealm = (realmId: string, boss: boolean) => {
    if (state.team.length === 0) return fail('Add at least one hero to your team in the Heroes tab.');
    const realm = realmDef(realmId);
    const node = boss ? 5 : (state.realmProgress[realmId] ?? 0);
    let summary = '';
    mutate((d) => {
      const units = teamUnits(d);
      const enemies = enemyTeamForRealm(d, realmId, node, Math.random);
      const seed = Math.floor(Math.random() * 1e9);
      const result = simulateBattle(units, enemies, seed);
      const idx = ['verdance', 'rimefall', 'cindermaw', 'sunder', 'pelagia', 'orrery'].indexOf(realmId);
      const winRewards: Cost[] = boss
        ? [{ resource: 'credits', amount: 500 + idx * 250 }, { resource: 'titanium', amount: 300 + idx * 150 }, { resource: 'rareMatter', amount: 50 + idx * 20 }, { resource: 'darkEnergy', amount: 20 + idx * 15 }]
        : [{ resource: 'credits', amount: 130 + node * 60 + idx * 90 }, { resource: 'titanium', amount: 70 + node * 35 + idx * 40 }, { resource: (realm.specialty === 'titanium' ? 'crystals' : realm.specialty) as ResourceId, amount: 35 + node * 15 + idx * 15 }];
      summary = finishBattle(d, result, boss ? `👑 Boss: ${realm.boss.name}` : `⚔️ ${realm.name} node ${node + 1}`, winRewards, boss ? 160 : 80, boss);
      if (result.win) {
        d.realmProgress[realmId] = boss ? 6 : Math.min(5, node + 1);
        summary += maybeArtifactNote(d, artifactFindChance(d, boss ? 0.35 + 0.10 * councilBonusScale(d, 'intel') : 0.08 + 0.10 * councilBonusScale(d, 'intel')));
        if (boss) summary += ` ${realm.name} conquered!`;
        const un = ['verdance', 'rimefall', 'cindermaw', 'sunder', 'pelagia', 'orrery'];
        void un;
      }
      // unlock check happens on next tick, but check instantly too via tick events next second
      setBattle({ title: boss ? `👑 ${realm.boss.name}` : `⚔️ ${realm.name} — Node ${node + 1}`, result, rewardText: summary, accent: realm.accent });
      return true;
    });
    // realm unlocks are evaluated every tick; force one now for immediacy
    const d2 = structuredClone(stateRef.current) as GameState;
    const evs = tick(d2);
    commit(d2);
    evs.forEach((e) => pushToast(e.text, 'good'));
  };

  const fightArena = (rivalIdx: number) => {
    if (state.team.length === 0) return fail('Add a hero to your team first (Heroes tab).');
    const rival = SIMULATED_RIVALS[rivalIdx];
    const score = Math.round((rival.base + state.commanderLevel * 90 + state.stats.battlesWon * 25) * (1 + rival.growth * Math.min(10, state.commanderLevel)));
    mutate((d) => {
      const rng = mulberry32(score + 777);
      const enemies = [0, 1, 2].map((i) => {
        const p = (score / 8) * (1 - i * 0.15);
        return { name: `${rival.name.split(' ')[1] ?? 'Rival'} Unit ${i + 1}`, emoji: '🤖', color: '#f87171', hp: Math.round(p * 2.6), maxHp: Math.round(p * 2.6), atk: Math.round(p * 0.14), def: Math.round(p * 0.06), spd: 8 + Math.floor(rng() * 8), skillName: 'Arena Strike', side: 'enemy' as const };
      });
      const result = simulateBattle(teamUnits(d), enemies, Math.floor(Math.random() * 1e9));
      const rewards: Cost[] = [{ resource: 'credits', amount: Math.round(score / 4) }, { resource: 'titanium', amount: Math.round(score / 8) }];
      const summary = finishBattle(d, result, `🏆 Arena vs ${rival.name} (SIMULATED)`, rewards, 90);
      setBattle({ title: `🏆 Arena — ${rival.name} (simulated)`, result, rewardText: summary, accent: '#f59e0b' });
      return true;
    });
  };

  /* ------------------------------ actions ------------------------------ */
  const actions: GameActions = {
    summon: (count) => {
      const is10 = count === 10;
      const costs = is10 ? SUMMON10_COST : SUMMON_COST;
      const notes: string[] = [];
      const reveals: SummonReveal[] = [];
      const r = mutate((d) => {
        if (!spend(d, costs)) return false;
        for (let i = 0; i < count; i++) {
          let heroId = rollHero();
          if (is10 && i === count - 1) {
            let guard = 0;
            while (['Common', 'Uncommon'].includes(heroDef(heroId).rarity) && guard++ < 40) heroId = rollHero();
          }
          const def = heroDef(heroId);
          d.stats.heroesRecruited += 1;
          const existing = d.heroes.find((h) => h.heroId === heroId);
          reveals.push({ heroId, duplicate: Boolean(existing) });
          if (existing) {
            grantHeroXp(d, existing, 120);
            notes.push(`duplicate ${def.name} → +120 XP`);
          } else {
            d.heroes.push({ uid: `h-${d.nextUid++}`, heroId, level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 });
            notes.push(`${def.rarity} ${def.name}`);
          }
        }
        grantCommanderXp(d, is10 ? 25 : 8);
        d.lastSeenAt = Date.now();
        return true;
      });
      if (r === false) return fail('Not enough credits/crystals for summoning.');
      sfx.summon(); telegramHaptic('success');
      setSummonReveal(reveals);
      pushToast(`✨ Summoned: ${notes.join(' · ')}`, 'good');
    },
    summonLegend: () => {
      const reveals: SummonReveal[] = [];
      let note = '';
      const r = mutate((d) => {
        if (!spend(d, LEGEND_SUMMON_COST)) return false;
        const heroId = rollLegend();
        const def = heroDef(heroId);
        d.stats.heroesRecruited += 1;
        const existing = d.heroes.find((h) => h.heroId === heroId);
        reveals.push({ heroId, duplicate: Boolean(existing) });
        if (existing) { grantHeroXp(d, existing, 120); note = `duplicate ${def.name} → +120 XP`; }
        else { d.heroes.push({ uid: `h-${d.nextUid++}`, heroId, level: 1, xp: 0, stars: 1, artifactId: null, skillLevel: 1 }); note = `${def.rarity} ${def.name} — ${def.personality}`; }
        grantCommanderXp(d, 20);
        d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail('Legend summon needs 400⬢ credits, 80◆ crystals and 20● dark energy (earn dark energy from bosses, Reality Anchors research and colonies).');
      sfx.summon(); sfx.portal(); telegramHaptic('success');
      setSummonReveal(reveals);
      pushToast(`🌌 Legend summoned: ${note}`, 'good');
    },
    trainHero: (uid) => {
      const h = state.heroes.find((x) => x.uid === uid);
      if (!h) return;
      const tovaDisc = h.heroId === 'petra-rime' ? 0.8 : 1;
      const cost: Cost[] = [{ resource: 'credits', amount: Math.round((120 + h.level * 45) * tovaDisc) }];
      const r = mutate((d) => {
        if (!spend(d, cost)) return false;
        const hh = d.heroes.find((x) => x.uid === uid)!;
        const leveled = grantHeroXp(d, hh, 70);
        if (leveled) { d.stats.resourcesCollected += 0; }
        d.lastSeenAt = Date.now();
        return leveled;
      });
      if (r === false) return fail('Not enough credits to train.');
      sfx.coin();
      pushToast(r === true ? `⭐ ${heroDef(h.heroId).name} leveled up to ${h.level + 1}!` : `🎓 ${heroDef(h.heroId).name} gained 70 XP.`, 'good');
    },
    evolveHero: (uid) => {
      const h = state.heroes.find((x) => x.uid === uid); if (!h) return;
      const costs = evolutionCost(h);
      const r = mutate((d) => {
        const hh = d.heroes.find((x) => x.uid === uid)!;
        if (hh.stars >= 5 || !spend(d, costs)) return false;
        hh.stars += 1; d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail('Evolution needs fragments, rare matter and credits (see panel).');
      sfx.summon(); pushToast(`🧬 ${heroDef(h.heroId).name} evolved to ★${h.stars + 1}! All stats up.`, 'good');
    },
    upgradeSkill: (uid) => {
      const h = state.heroes.find((x) => x.uid === uid); if (!h) return;
      const costs: Cost[] = [{ resource: 'rareMatter', amount: 20 * h.skillLevel }, { resource: 'credits', amount: 250 * h.skillLevel }];
      const r = mutate((d) => {
        const hh = d.heroes.find((x) => x.uid === uid)!;
        if (hh.skillLevel >= 5 || !spend(d, costs)) return false;
        hh.skillLevel += 1; d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail('Skill upgrade unavailable (maxed or missing resources).');
      sfx.skill(); pushToast(`🎯 ${heroDef(h.heroId).name} skill → Lv.${h.skillLevel + 1} (+6% output).`, 'good');
    },
    toggleTeam: (uid) => {
      const r = mutate((d) => {
        if (d.team.includes(uid)) d.team = d.team.filter((x) => x !== uid);
        else {
          if (d.team.length >= 3) return false;
          d.team.push(uid);
        }
        d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail('Team is full (3 heroes). Remove one first.');
      sfx.click();
    },
    equipArtifact: (heroUid, artifactId) => {
      mutate((d) => {
        for (const a of d.artifacts) if (a.equippedTo === heroUid) a.equippedTo = null;
        d.heroes.forEach((h) => { if (h.uid === heroUid) h.artifactId = null; });
        if (artifactId) {
          const hero = d.heroes.find((h) => h.uid === heroUid);
          const art = d.artifacts.find((a) => a.artifactId === artifactId);
          if (hero && art) { hero.artifactId = artifactId; art.equippedTo = heroUid; }
        }
        d.lastSeenAt = Date.now(); return true;
      });
      sfx.coin(); pushToast(artifactId ? '🏺 Artifact equipped — combat bonuses applied.' : 'Artifact unequipped.', 'info');
    },
    upgradeArtifact: (artifactId) => {
      const owned = state.artifacts.find((a) => a.artifactId === artifactId); if (!owned) return;
      const costs: Cost[] = [{ resource: 'fragments', amount: 25 * owned.level }, { resource: 'credits', amount: 300 * owned.level }];
      const r = mutate((d) => {
        if (!spend(d, costs)) return false;
        const a = d.artifacts.find((x) => x.artifactId === artifactId)!;
        a.level += 1; d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail('Artifact upgrade needs fragments + credits.');
      sfx.summon(); pushToast(`🏺 Artifact upgraded to Lv.${owned.level + 1} — bonuses increased.`, 'good');
    },
    startResearch: (techId) => {
      const def = techDef(techId);
      const lvl = state.tech[techId] ?? 0;
      const gate = canResearch(state, techId);
      if (!gate.ok) return fail(gate.reason);
      const costs = def.cost.map((c) => ({ resource: c.resource, amount: Math.round(c.amount * (1 + lvl * 0.6)) }));
      const r = mutate((d) => {
        if (d.researchQueue || lvl >= def.maxLevel) return false;
        if (def.requires && (d.tech[def.requires] ?? 0) < 1) return false;
        if (!spend(d, costs)) return false;
        d.researchQueue = { techId, endsAt: Date.now() + def.seconds * (1 + lvl * 0.5) * (1 - 0.2 * councilBonusScale(d, 'science')) * 1000 };
        d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail('Cannot start research (queue busy, prerequisite missing, or insufficient resources).');
      sfx.build(); pushToast(`🔬 Researching ${def.name}…`, 'info');
    },
    buildShip: (shipId) => {
      const def = shipDef(shipId);
      const r = mutate((d) => {
        if (d.shipyardQueue || !d.buildings.some((b) => b.typeId === 'spaceport' && buildingOperational(b))) return false;
        if (!spend(d, def.cost)) return false;
        d.shipyardQueue = { shipId, endsAt: Date.now() + def.seconds * 1000 };
        d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail('Shipbuilding needs an active Spaceport, a free shipyard, and the printed resources.');
      sfx.build(); pushToast(`🚀 ${def.name} keel laid (${fmtTime(def.seconds * 1000)}).`, 'info');
    },
    explorePlanet: (planetId) => {
      const p = planetDef(planetId) ?? stateRef.current.proceduralPlanets.find((x) => x.id === planetId);
      if (!p) return;
      let note = '';
      const r = mutate((d) => {
        if (!d.unlockedRealms.includes(p.realmId)) return false;
        if (!spend(d, [{ resource: 'energy', amount: 50 }])) return false;
        const rewards = planetExploreRewards(d, planetId);
        applyRewards(d, rewards);
        const outcome = exploreOutcome(planetId, mulberry32((Date.now() % 100000) | 0));
        applyRewards(d, outcome.rewards);
        pushJournal(d, { planetId, kind: outcome.kind, text: outcome.text });
        if (outcome.kind !== 'Survey') pushChronicle(d, `Discovery on ${p.name}: ${outcome.kind}.`);
        d.stats.planetsExplored += 1;
        if (!d.exploredPlanets.includes(planetId)) d.exploredPlanets.push(planetId);
        grantCommanderXp(d, 15);
        note = `🧭 Exploring ${p.name}: ${rewards.map((c) => `${RESOURCE_META[c.resource].icon}${c.amount}`).join(' ')} · ${outcome.kind}${outcome.rewards.length ? ': ' + outcome.rewards.map((c) => `${RESOURCE_META[c.resource].icon}${c.amount}`).join(' ') : ''}`;
        const firstTime = d.stats.planetsExplored <= 99;
        void firstTime;
        note += maybeArtifactNote(d, artifactFindChance(d, 0.12));
        d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail('Exploration costs 50 ⚡ and needs the realm unlocked.');
      sfx.portal(); pushToast(note, 'good');
    },
    colonizePlanet: (planetId) => {
      const p = planetDef(planetId) ?? stateRef.current.proceduralPlanets.find((x) => x.id === planetId); if (!p) return;
      const owner0 = stateRef.current.planetOwners[planetId];
      if (owner0 && owner0 !== 'player') {
        let txt = ''; let won = false;
        mutate((d) => { const r = resolveInvasion(d, planetId, mulberry32((Date.now() % 100000) | 0)); txt = r.text; won = r.win; return true; });
        pushToast(txt, won ? 'good' : 'error');
        if (won) { sfx.victory(); telegramHaptic('success'); } else sfx.click();
        return;
      }
      const r = mutate((d) => {
        if (d.colonies.includes(planetId) || !d.unlockedRealms.includes(p.realmId)) return false;
        if (fleetPower(d) < p.difficulty * 25) return false;
        if (!spend(d, p.colonizeCost)) return false;
        d.colonies.push(planetId);
        d.stats.coloniesFounded += 1;
        if (!d.exploredPlanets.includes(planetId)) d.exploredPlanets.push(planetId);
        grantCommanderXp(d, 30);
        d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail(`Colonization needs fleet power ≥ ${p.difficulty * 25} and the printed resources. Build ships at the Spaceport.`);
      sfx.victory(); telegramHaptic('success');
      pushToast(`🚩 Colony founded on ${p.name}! Specialty production online.`, 'good');
    },
    fightRealm: (realmId) => fightRealm(realmId, false),
    fightBoss: (realmId) => fightRealm(realmId, true),
    fightArena,
    sellResource: (res, amount) => {
      let gained = 0;
      mutate((d) => { gained = tradeSell(d, res, amount); d.lastSeenAt = Date.now(); return true; });
      if (gained > 0) { sfx.coin(); pushToast(`⚖️ Sold ${RESOURCE_META[res].name} → +${gained.toLocaleString()} ⬢ credits.`, 'good'); }
      else fail('Nothing to sell at that amount.');
    },
    hasReplay: lastBattle !== null,
    replayLastBattle: () => { if (lastBattle) { setBattle(lastBattle); sfx.portal(); } },
    fightNemesis: () => {
      const units = teamUnits(stateRef.current);
      if (!units.length) { pushToast('⚠️ Assemble a team first (Heroes tab).', 'error'); return; }
      const seed = (Date.now() % 100000) | 0;
      const foes = nemesisTeam(stateRef.current, mulberry32(seed));
      const result = simulateBattle(units, foes, seed);
      let line = '';
      mutate((s) => {
        const reward = nemesisReward(s, result.win);
        for (const c of reward) s.resources[c.resource] += c.amount;
        s.stats.battlesFought++; if (result.win) s.stats.battlesWon++;
        line = recordNemesisBattle(s, result.win);
        const legacyNote = applyHeroBattleLegacy(s, result.win, mulberry32(seed));
        if (legacyNote) line = `${line} ${legacyNote}`;
        return true;
      });
      setBattle({ title: `👑 Nemesis — ${stateRef.current.nemesis.name}`, result, rewardText: `${result.win ? 'Victory' : 'Defeat'} · “${line}”`, accent: '#a855f7' });
      sfx.portal();
    },
    fightHeroNemesis: (uid) => {
      const units = teamUnits(stateRef.current);
      if (!units.length) { pushToast('⚠️ Assemble a team first (Heroes tab).', 'error'); return; }
      const seed = (Date.now() % 100000) | 0;
      const foes = heroNemesisTeam(stateRef.current, uid, mulberry32(seed));
      if (!foes.length) { pushToast('⚠️ Hero not found.', 'error'); return; }
      const result = simulateBattle(units, foes, seed);
      let line = '';
      mutate((s) => {
        line = recordHeroNemesisBattle(s, uid, result.win);
        const legacyNote = applyHeroBattleLegacy(s, result.win, mulberry32(seed));
        if (legacyNote) line = `${line} ${legacyNote}`;
        s.stats.battlesFought++; if (result.win) s.stats.battlesWon++;
        return true;
      });
      const nemName = foes[0]?.name ?? 'Nemesis';
      setBattle({ title: `⚔️ Personal Nemesis — ${nemName}`, result, rewardText: `${result.win ? 'Victory' : 'Defeat'} · “${line}”`, accent: '#a855f7' });
      sfx.portal();
    },
    trainAcademy: (uid, activityId) => {
      let txt = '';
      const ok = mutate((s) => { const r = runAcademyTraining(s, uid, activityId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.click();
    },
    appointCouncil: (roleId, uid) => {
      let txt = '';
      const ok = mutate((s) => { const r = appointCouncil(s, roleId, uid); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.click();
    },
    councilDecision: (roleId, choiceIdx) => {
      let txt = '';
      const ok = mutate((s) => { const r = councilDecision(s, roleId, choiceIdx, mulberry32((Date.now() % 100000) | 0)); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'info');
      if (ok !== false) sfx.click();
    },
    fightQuest: (uid, choice) => {
      const st = stateRef.current;
      if (!st.team.includes(uid)) { pushToast('⚠️ Personal quests are fought with your team — add this hero to the team first.', 'error'); return; }
      const seed = (Date.now() % 100000) | 0;
      const units = teamUnits(st);
      const foes = questTeamFor(st, uid, mulberry32(seed));
      if (!foes.length) { pushToast('Quest already complete for this hero.', 'info'); return; }
      const result = simulateBattle(units, foes, seed);
      let line = '';
      mutate((s) => {
        line = recordQuestBattle(s, uid, result.win, choice === 'insight' ? 'insight' : 'might');
        const legacyNote = applyHeroBattleLegacy(s, result.win, mulberry32(seed));
        if (legacyNote) line = `${line} ${legacyNote}`;
        s.stats.battlesFought++; if (result.win) s.stats.battlesWon++;
        return true;
      });
      setBattle({ title: `📖 Personal Quest — ${foes[0]?.name ?? ''}`, result, rewardText: `${result.win ? 'Victory' : 'Defeat'} · “${line}”`, accent: '#f59e0b' });
      sfx.portal();
    },
    duel: (uid) => {
      const st = stateRef.current;
      const seed = (Date.now() % 100000) | 0;
      const units = teamUnits(st).filter((u) => u.heroUid === uid);
      if (!units.length) { pushToast('⚠️ Add this hero to your team to duel (1v1 vs their Mirror).', 'error'); return; }
      const foes = duelTeamFor(st, uid, mulberry32(seed));
      const result = simulateBattle(units, foes, seed);
      let line = '';
      mutate((s) => {
        line = recordDuel(s, uid, result.win);
        applyHeroBattleLegacy(s, result.win, mulberry32(seed));
        return true;
      });
      setBattle({ title: `🤺 Duel — Mirror Match`, result, rewardText: line, accent: '#38bdf8' });
      if (result.win) sfx.victory(); else sfx.portal();
    },
    enterTournament: (uid) => {
      let txt = '';
      const ok = mutate((s) => { const r = enterTournament(s, uid); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.summon();
    },
    fightTournament: () => {
      const st = stateRef.current;
      const seed = (Date.now() % 100000) | 0;
      const units = teamUnits(st);
      if (!units.length) { pushToast('⚠️ Assemble a team first (Heroes tab).', 'error'); return; }
      const foes = tournamentTeamFor(st, mulberry32(seed));
      if (!foes.length) { pushToast('No tournament running — enter a hero first.', 'error'); return; }
      const result = simulateBattle(units, foes, seed);
      let line = '';
      mutate((s) => {
        line = recordTournamentBattle(s, result.win);
        const legacyNote = applyHeroBattleLegacy(s, result.win, mulberry32(seed));
        if (legacyNote) line = `${line} ${legacyNote}`;
        s.stats.battlesFought++; if (result.win) s.stats.battlesWon++;
        return true;
      });
      setBattle({ title: `🏆 Tournament — Round ${st.tourneyStage}`, result, rewardText: `${result.win ? 'Victory' : 'Defeat'} · “${line}”`, accent: '#f59e0b' });
      if (result.win) sfx.victory(); else sfx.portal();
    },
    forgeArtifact: () => {
      let txt = '';
      const ok = mutate((s) => { const r = forgeArtifact(s, mulberry32((Date.now() % 100000) | 0)); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.summon();
    },
    ascend: () => {
      if (!window.confirm('Ascend into a new era?\n\nResets: buildings, resources, tech, ships, colonies, realm progress.\nKeeps: heroes, artifacts, commander level, nemesis, Chronicle & Journal.\nYou gain Ascension Shards for permanent production bonuses.')) return;
      let txt = '';
      const ok = mutate((s) => { const r = ascend(s); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.portal();
    },
    buildMegastructure: () => {
      let txt = '';
      const ok = mutate((s) => { const r = buildMegastructureStage(s); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.build();
    },
    fightBossRush: () => {
      const units = teamUnits(stateRef.current);
      if (!units.length) { pushToast('⚠️ Assemble a team first (Heroes tab).', 'error'); return; }
      const stage = stateRef.current.bossRushStage;
      const seed = (Date.now() % 100000) | 0;
      const foes = bossRushTeam(stateRef.current, stage, mulberry32(seed));
      const result = simulateBattle(units, foes, seed);
      mutate((s) => {
        adjustHeroLoyalty(s, result.win ? 2 : -1, true);
        const reward = bossRushReward(s.bossRushStage, result.win);
        for (const c of reward) s.resources[c.resource] += c.amount;
        s.stats.battlesFought++;
        if (result.win) { s.stats.battlesWon++; s.bossRushStage++; pushChronicle(s, `Boss Rush stage ${s.bossRushStage} cleared.`); }
        applyHeroBattleLegacy(s, result.win, mulberry32((Date.now() % 100000) | 0));
        return true;
      });
      setBattle({ title: `👹 Boss Rush — Stage ${stage + 1}`, result, rewardText: result.win ? `Cleared! Stage ${stage + 2} unlocked.` : 'Defeated — the stage is retained, retry when ready.', accent: '#ef4444' });
      sfx.portal();
    },
    diplomacy: (civId, kind) => {
      let txt = '';
      const ok = mutate((s) => {
        const r = kind === 'trade' ? signTradePact(s, civId) : kind === 'pact' ? signPact(s, civId) : kind === 'gift' ? giftCiv(s, civId) : kind === 'embargo' ? embargoCiv(s, civId) : declareWarOn(s, civId);
        txt = r.text; return r.ok;
      });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) (kind === 'war' ? sfx.portal() : sfx.build());
    },
    upgradeShip: (shipId) => {
      let txt = '';
      const ok = mutate((s) => { const r = upgradeShip(s, shipId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.build();
    },
    setFormation: (f) => {
      mutate((s) => { s.formation = f; return true; });
      sfx.click();
    },
    fightDefense: () => {
      const st0 = stateRef.current;
      if (fleetPower(st0) <= 0) { pushToast('⚠️ Build ships first — a defenseless empire invites raids.', 'error'); return; }
      const foe = [...st0.galCivs].sort((a, b) => b.power - a.power)[0];
      const enemyPower = Math.round((foe ? foe.power : 200) * 0.7);
      const seed = (Date.now() % 100000) | 0;
      const { win, playerPower, chance } = fleetBattle(st0, enemyPower, mulberry32(seed));
      let txt = '';
      mutate((s) => {
        spendReadiness(s, 6);
        const ups = awardCommanderXp(s, s.mainCommander, win ? 12 : 4);
        recordBattle(s, 'Defense drill', foe ? foe.name : 'raiders', playerPower, enemyPower, win, win ? 'Home defense held.' : 'Home defense broken.');
        s.stats.battlesFought++;
        if (win) {
          s.stats.battlesWon++;
          const loot: Cost[] = [{ resource: 'fragments', amount: 3 }, { resource: 'credits', amount: 150 }];
          for (const c of loot) s.resources[c.resource] += c.amount;
          pushChronicle(s, `Defense drill won vs ${foe ? foe.name : 'raiders'} (fleet ${playerPower} vs ${enemyPower}).`);
          txt = `🛡️ Defense drill VICTORY over ${foe ? foe.name : 'raiders'}! (fleet ${playerPower} vs ${enemyPower}, odds ${Math.round(chance * 100)}%) Spoils: +3 fragments, +150⬢.`;
        } else {
          const lost = s.colonies.pop();
          if (lost) { delete s.planetOwners[lost]; pushChronicle(s, `Colony lost: ${lost} overrun in a defeated defense drill.`); }
          txt = `🛡️ Defense drill DEFEAT vs ${foe ? foe.name : 'raiders'} (fleet ${playerPower} vs ${enemyPower}).${lost ? ` ${lost} colony overrun and lost!` : ' No colonies to lose — yet.'}`;
        }
        if (ups.length) txt += ' ' + ups.join(' ');
        return true;
      });
      pushToast(txt, win ? 'good' : 'error');
      if (win) sfx.victory(); else sfx.click();
    },
    deepScan: () => {
      let txt = '';
      const ok = mutate((s) => { const r = deepScanPlanet(s, Date.now()); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.portal();
    },
    claimConquest: (tierId) => {
      let txt = '';
      const ok = mutate((s) => { const r = claimConquestTier(s, tierId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.victory();
    },
    recruitCommander: (id) => {
      let txt = '';
      const ok = mutate((s) => { const r = recruitCommander(s, id); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.build();
    },
    assignCommander: (id) => {
      let txt = '';
      const ok = mutate((s) => { const r = assignCommander(s, id); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.click();
    },
    maintainFleet: () => {
      let txt = '';
      const ok = mutate((s) => { const r = maintainFleet(s); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.build();
    },
    createGroup: () => {
      let txt = '';
      const ok = mutate((s) => { const r = createFleetGroup(s); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.click();
    },
    deleteGroup: (groupId) => {
      let txt = '';
      const ok = mutate((s) => { const r = deleteFleetGroup(s, groupId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
    },
    detachShip: (groupId, shipId, n) => {
      let txt = '';
      const ok = mutate((s) => { const r = detachShip(s, groupId, shipId, n); txt = r.text; return r.ok; });
      if (ok === false) pushToast(txt, 'error');
    },
    returnShip: (groupId, shipId, n) => {
      let txt = '';
      const ok = mutate((s) => { const r = returnShip(s, groupId, shipId, n); txt = r.text; return r.ok; });
      if (ok === false) pushToast(txt, 'error');
    },
    setGroupFormation: (groupId, formation) => {
      let txt = '';
      const ok = mutate((s) => { const r = setGroupFormation(s, groupId, formation); txt = r.text; return r.ok; });
      if (ok !== false) sfx.click();
    },
    assignGroupCommander: (groupId, commanderId) => {
      let txt = '';
      const ok = mutate((s) => { const r = assignGroupCommander(s, groupId, commanderId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.click();
    },
    runMission: (groupId, kind) => {
      let txt = ''; let won = false;
      const ok = mutate((s) => { const r = runFleetMission(s, groupId, kind, mulberry32((Date.now() % 100000) | 0)); txt = r.text; won = r.win; return r.ok; });
      pushToast(txt, ok === false ? 'error' : won ? 'good' : 'error');
      if (ok !== false) { if (won) sfx.victory(); else sfx.click(); }
    },
    fightSagaBoss: () => {
      const units = teamUnits(stateRef.current);
      if (!units.length) { pushToast('⚠️ Assemble a team first (Heroes tab).', 'error'); return; }
      const saga0 = stateRef.current.saga;
      if (saga0.stage === 'objective') {
        let txt = '';
        const ok = mutate((s) => { const r = beginSagaBoss(s); txt = r.text; return r.ok; });
        if (ok === false) { pushToast(txt, 'error'); return; }
      }
      const stage = stateRef.current.saga.chapter;
      const seed = (Date.now() % 100000) | 0;
      const foes = sagaBossTeam(stateRef.current, stage, mulberry32(seed));
      const result = simulateBattle(units, foes, seed);
      let outcomeText = '';
      mutate((s) => {
        adjustHeroLoyalty(s, result.win ? 2 : -1, true);
        if (result.win) { const r = sagaBossWon(s); outcomeText = r.text; }
        else { sagaBossLost(s); outcomeText = 'Defeated — the guardian waits; retry when your team is stronger. (+1 fragment)'; }
        s.stats.battlesFought++;
        if (result.win) s.stats.battlesWon++;
        return true;
      });
      setBattle({ title: `🌊 Saga — ${foes[0]?.name ?? 'Guardian'}`, result, rewardText: outcomeText, accent: '#a855f7' });
      sfx.portal();
    },
    makeSagaDecision: (optionId) => {
      let txt = '';
      const ok = mutate((s) => { const r = makeSagaDecision(s, optionId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.victory();
    },
    upgradePlanet: (planetId) => {
      let txt = '';
      const ok = mutate((s) => { const r = upgradePlanet(s, planetId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.build();
    },
    setPlanetSpec: (planetId, spec) => {
      let txt = '';
      const ok = mutate((s) => { const r = setPlanetSpecialization(s, planetId, spec); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.click();
    },
    buildPlanetDefense: (planetId) => {
      let txt = '';
      const ok = mutate((s) => { const r = buildPlanetDefense(s, planetId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.build();
    },
    surveyPlanetAction: (planetId) => {
      let txt = '';
      const ok = mutate((s) => { const r = surveyPlanet(s, planetId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.portal();
    },
    setTradeRoute: (planetId, civId) => {
      let txt = '';
      const ok = mutate((s) => { const r = setTradeRoute(s, planetId, civId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.click();
    },
    toggleFavorite: (uid) => {
      mutate((s) => { toggleFavorite(s, uid); return true; });
      sfx.click();
    },
    fuseHeroes: (recipeId) => {
      let txt = '';
      const ok = mutate((s) => { const r = fuseHeroes(s, recipeId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.summon();
    },
    rescueVariant: (variantId) => {
      let txt = ''; let won = false;
      const ok = mutate((s) => { const r = rescueVariant(s, variantId, mulberry32((Date.now() % 100000) | 0)); txt = r.text; won = r.win; return r.ok; });
      pushToast(txt, ok === false ? 'error' : won ? 'good' : 'info');
      if (ok !== false) (won ? sfx.summon() : sfx.portal());
    },
    chooseTalent: (uid, talentId) => {
      let txt = '';
      const ok = mutate((s) => { const r = chooseTalent(s, uid, talentId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.click();
    },
    respecTalents: (uid) => {
      let txt = '';
      const ok = mutate((s) => { const r = respecTalents(s, uid); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'info');
      if (ok !== false) sfx.click();
    },
    awakenHero: (uid, pathId) => {
      let txt = '';
      const ok = mutate((s) => { const r = awakenHero(s, uid, pathId); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.summon();
    },
    forgeEquipment: (tierId) => {
      let txt = '';
      const ok = mutate((s) => { const r = forgeEquipment(s, tierId, mulberry32((Date.now() % 100000) | 0)); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.build();
    },
    equipItem: (itemUid, heroUid) => {
      let txt = '';
      const ok = mutate((s) => { const r = equipItem(s, itemUid, heroUid); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.click();
    },
    unequipItem: (itemUid) => {
      let txt = '';
      const ok = mutate((s) => { const r = unequipItem(s, itemUid); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'info' : 'info');
    },
    upgradeEquipment: (itemUid) => {
      let txt = '';
      const ok = mutate((s) => { const r = upgradeEquipment(s, itemUid); txt = r.text; return r.ok; });
      pushToast(txt, ok === false ? 'error' : 'good');
      if (ok !== false) sfx.build();
    },
    claimMission: (id) => {
      const md = CAMPAIGN.find((m) => m.id === id) ?? DAILY_POOL.find((m) => m.id === id) ?? LEGEND_CAMPAIGN.find((m) => m.id === id);
      if (!md) return;
      const isDaily = md.kind === 'daily';
      const cur = isDaily ? Math.max(0, state.stats[md.stat] - (state.dailyClaimBaseline[md.stat] ?? 0)) : state.stats[md.stat];
      const claimKey = isDaily ? `${state.dailyKey}:${id}` : id;
      if (cur < md.target || state.claimedMissions.includes(claimKey)) return fail('Mission not complete yet.');
      mutate((d) => {
        applyRewards(d, md.rewards);
        grantCommanderXp(d, md.xp);
        d.claimedMissions.push(claimKey);
        d.lastSeenAt = Date.now(); return true;
      });
      sfx.victory(); pushToast(`🎯 Mission complete: ${md.title} (+${md.xp} XP)`, 'good');
    },
    claimAchievement: (id) => {
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (!def) return;
      const key = `ach:${id}`;
      if ((state.stats[def.stat] ?? 0) < def.target || state.claimedMissions.includes(key)) return fail('Achievement not earned yet.');
      mutate((d) => {
        applyRewards(d, [{ resource: 'credits', amount: 120 + def.target * 15 }]);
        grantCommanderXp(d, def.xp);
        d.claimedMissions.push(key);
        d.lastSeenAt = Date.now(); return true;
      });
      sfx.victory(); pushToast(`🏅 Achievement earned: ${def.icon} ${def.name} (+${def.xp} XP)`, 'good');
    },
    claimEvent: () => {
      const daySeed = Math.floor(Date.now() / 86400000);
      const ev = DYNAMIC_EVENTS[daySeed % DYNAMIC_EVENTS.length];
      const cur = Math.max(0, state.stats[ev.stat] - (state.dailyClaimBaseline[ev.stat] ?? 0));
      const key = `${new Date().toISOString().slice(0, 10)}-${ev.id}`;
      if (cur < ev.target || state.eventClaimedKey === key) return fail('Event objective not complete today.');
      mutate((d) => { applyRewards(d, ev.reward); d.eventClaimedKey = key; grantCommanderXp(d, 40); d.lastSeenAt = Date.now(); return true; });
      sfx.victory(); pushToast(`⛈️ Event reward claimed: ${ev.name}!`, 'good');
    },
    createAlliance: (name) => {
      const r = mutate((d) => {
        if (d.alliance || !spend(d, [{ resource: 'credits', amount: 500 }])) return false;
        d.alliance = { name: name.slice(0, 28) || 'Starforge Pact', level: 1, points: 0 };
        d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail('Creating an alliance costs 500 credits (or you already have one).');
      sfx.victory(); pushToast('🤝 Alliance founded! (Local to this device in single-player mode.)', 'good');
    },
    donateAlliance: (amount) => {
      const pts = allianceDonationPoints(state, amount);
      const r = mutate((d) => {
        if (!d.alliance || !spend(d, [{ resource: 'credits', amount }])) return false;
        d.alliance.points += pts;
        d.stats.alliancePoints += pts;
        d.alliance.level = d.alliance.points >= 1500 ? 4 : d.alliance.points >= 500 ? 3 : d.alliance.points >= 100 ? 2 : 1;
        d.lastSeenAt = Date.now(); return true;
      });
      if (r === false) return fail('Donation needs an alliance and enough credits.');
      sfx.coin(); pushToast(`🤝 Donated ${amount}⬢ → +${pts} alliance points${pts > (amount >= 1000 ? 110 : 30) ? ' (Embassy bonus applied)' : ''}.`, 'good');
    },
    setGraphics: (q) => {
      mutate((d) => { d.settings.graphics = q; d.lastSeenAt = Date.now(); return true; });
      sfx.click();
      pushToast(`🎨 Graphics quality: ${q.toUpperCase()} — applied instantly to the world.`, 'info');
    },
    renamePlayer: (name) => {
      const clean = name.trim().slice(0, 24);
      if (!clean) return;
      mutate((d) => { d.playerName = clean; d.lastSeenAt = Date.now(); return true; });
      pushToast(`👑 Commander name set to “${clean}”.`, 'info');
    },
  };

  /* ------------------------------- derived ------------------------------- */
  const capacity = useMemo(() => computeCapacity(state), [state]);
  const pps = useMemo(() => productionPerSecond(state), [state]);
  const resOrder: ResourceId[] = ['energy', 'credits', 'titanium', 'crystals', 'rareMatter', 'darkEnergy', 'fragments'];

  const nextGoals = useMemo(() => {
    const g: string[] = [];
    const has = (t: string) => state.buildings.some((b) => b.typeId === t && b.status === 'active');
    if (!has('portal')) g.push('🌀 Build the Interdimensional Portal to unlock Rimefall.');
    if (!has('spaceport')) g.push('🚀 Build a Spaceport, then launch ships in the Fleet tab.');
    if (!has('lab')) g.push('🧪 Build a Research Laboratory and start your first technology.');
    if (state.heroes.length < 3) g.push('🦸 Summon heroes and fill your 3-hero team.');
    if (state.team.length < 3) g.push('⚔️ Add heroes to your team (Heroes tab) before realm battles.');
    if ((state.realmProgress['verdance'] ?? 0) < 5) g.push(`🌳 Clear Verdance node ${(state.realmProgress['verdance'] ?? 0) + 1}, then face its boss.`);
    if (state.colonies.length === 0) g.push('🚩 Colonize Sylvaris (Verdance) with fleet power ≥ 25.');
    if (!g.length) g.push('👑 Push onward: defeat realm bosses, evolve Cosmic heroes, claim Seed Omega.');
    return g.slice(0, 4);
  }, [state]);

  const goView = (v: ViewKey) => { setView(v); sfx.click(); };

  /* -------------------------------- render -------------------------------- */
  if (recoveryNeeded) {
    return (
      <RecoveryScreen
        onDownload={() => {
          const payload = { primary: initial.recovery?.primary ?? null, backups: initial.recovery?.backups ?? [], note: 'Multiverse War damaged-save recovery copy (raw slot contents).' };
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          const link = document.createElement('a');
          link.href = URL.createObjectURL(blob); link.download = 'multiverse-war-recovery.json'; link.click();
          URL.revokeObjectURL(link.href);
        }}
        onNewEmpire={() => setConfirm({
          title: 'Start a new empire?',
          text: 'Your damaged save data stays preserved under recovery keys, but this browser will start a brand-new commander. This cannot be undone.',
          onYes: () => {
            clearSaveChain(browserStorage);
            recoveryRef.current = false;
            setRecoveryNeeded(false);
            const fresh = newGame();
            commit(fresh);
            schedulerRef.current.reset();
            schedulerRef.current.markAction();
            persist(true);
            setSelectedUid('b-core');
            pushToast('🌌 New empire founded. Welcome, Commander!', 'good');
          },
        })}
        onImportFile={(file) => {
          const reader = new FileReader();
          reader.onload = () => {
            const s = deserialize(String(reader.result));
            if (s) {
              recoveryRef.current = false;
              setRecoveryNeeded(false);
              commit(s);
              schedulerRef.current.markAction();
              persist(true);
              pushToast('💾 Save imported successfully — empire restored.', 'good');
            } else {
              pushToast('⚠️ That file is not a valid Multiverse War save. Your preserved data is untouched.', 'error');
            }
          };
          reader.readAsText(file);
        }}
      />
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">🌌</div>
          <div>
            <h1>MULTIVERSE <span>WAR</span></h1>
            <small>Zero to Legendary · {isTelegramMiniApp() ? 'Telegram Mini App' : 'Web edition'}</small>
          </div>
        </div>
        <div className="commander-chip">
          <div className="avatar">👑</div>
          <div className="commander-meta">
            <b>{state.playerName}</b>
            <small>Lv.{state.commanderLevel} · Power {empirePower(state).toLocaleString()}</small>
            <div className="xpbar mini"><div style={{ width: `${Math.min(100, (state.commanderXp / commanderXpForLevel(state.commanderLevel)) * 100)}%` }} /></div>
          </div>
        </div>
        <div className="resource-bar">
          {resOrder.map((r) => (
            <div key={r} className={`resource-chip${capacity[r] > 0 && state.resources[r] >= capacity[r] ? ' res-full' : capacity[r] > 0 && state.resources[r] >= capacity[r] * 0.9 ? ' res-near' : ''}`} title={`${RESOURCE_META[r].name}: ${Math.floor(state.resources[r]).toLocaleString()} / ${capacity[r].toLocaleString()} · +${(pps[r] ?? 0).toFixed(2)}/s${capacity[r] > 0 && state.resources[r] >= capacity[r] ? ' · STORAGE FULL — production lost until you spend/trade/expand storage' : ''}`}>
              <span className="res-icon" style={{ color: RESOURCE_META[r].color }}>{RESOURCE_META[r].icon}</span>
              <span className="res-val">{Math.floor(state.resources[r]).toLocaleString()}</span>
              <span className="res-cap">/{capacity[r].toLocaleString()}</span>
              {(pps[r] ?? 0) > 0 && <span className="res-pps">+{(pps[r] ?? 0).toFixed(1)}/s</span>}
            </div>
          ))}
        </div>
        <div className={`save-chip save-${saveStatus}`} title="Local save status — your empire is stored in this browser (primary + 3 rotating backups). Export regularly from Settings.">
          {saveStatus === 'warning' ? '⚠ Save warning' : saveStatus === 'unavailable' ? '⛔ Storage unavailable' : schedulerRef.current.actionPending ? '💾 Saving…' : '💾 Saved'}
        </div>
      </header>

      <div className="layout">
        <nav className="sidenav">
          {NAV.map((n) => (
            <button key={n.key} className={`nav-btn ${view === n.key ? 'active' : ''}`} onClick={() => goView(n.key)}>
              <span>{n.icon}</span><label>{n.label}</label>
              {n.key === 'missions' && <span className="nav-badge">{CAMPAIGN.filter((m) => !state.claimedMissions.includes(m.id) && state.stats[m.stat] >= m.target).length || ''}</span>}
            </button>
          ))}
          <div className="sidenav-foot">
            <small>💾 Autosaves locally<br />v1.0 · Single-player</small>
          </div>
        </nav>

        <main className="main">
          {view === 'empire' && (
            <div className="view empire-view">
              <AdvisorPanel s={state} />
              <CivicPanel s={state} />
              <ProductionPanel s={state} />
              <DistrictsPanel s={state} />
              <LegacyPanel s={state} act={actions} />
              <MegastructurePanel s={state} act={actions} />
              <div className="empire-layout">
                <div className="map-cell panel-flat">
                  <MapErrorBoundary><MapCanvas state={state} selectedUid={selectedUid} placingTypeId={placingTypeId} animations={state.settings.animations} quality={state.settings.graphics} onTile={handleTile} /></MapErrorBoundary>
                  <div className="map-legend">
                    <span>👥 {Math.min(housingCapacity(state), 4 + state.commanderLevel * 2 + state.buildings.filter((b) => b.status === 'active').length * 2)}/{housingCapacity(state)} citizens</span>
                    <span>🛡️ Defense {defensePower(state).toLocaleString()}</span>
                    <span>🚀 Fleet {fleetPower(state).toLocaleString()}</span>
                    <span className="dim">Drag to pan · Scroll/pinch buttons to zoom · Click a tile</span>
                  </div>
                </div>

                <aside className="side-panel">
                  {!onboardingDone(state) && (() => {
                    const steps = onboardingSteps(state);
                    const idx = Math.max(0, steps.findIndex((x) => !x.complete));
                    const cur = steps[idx];
                    return cur ? (
                      <div className="panel onboarding-card">
                        <b>🧭 Commander orientation · step {idx + 1}/{steps.length}</b>
                        <p style={{ margin: '6px 0 2px' }}><b>{cur.title}.</b> {cur.text}</p>
                        <p className="muted" style={{ margin: 0 }}>{cur.hint}</p>
                        <div className="btn-row" style={{ marginTop: 8 }}>
                          <span className="muted">Progress: {steps.filter((x) => x.complete).length}/{steps.length} milestones</span>
                          <button className="btn btn-small btn-ghost" onClick={() => mutate((d) => { d.onboarding = { done: true }; d.lastSeenAt = Date.now(); return true; })}>Skip tour</button>
                        </div>
                      </div>
                    ) : null;
                  })()}
                  {selected ? (
                    <SelectedBuildingPanel
                      state={state} uid={selected.uid}
                      onUpgrade={() => upgradeBuilding(selected.uid)}
                      onExpedite={() => expediteBuilding(selected.uid)}
                      onDemolish={() => demolishBuilding(selected.uid)}
                      onClose={() => setSelectedUid(null)}
                    />
                  ) : (
                    <div className="panel">
                      <h3>🏛️ Empire Overview</h3>
                      <p className="muted">Click any building on the island to inspect it. Pick a structure below, then click a free tile to build.</p>
                      <div className="stat-grid">
                        <span>Power <b>{empirePower(state).toLocaleString()}</b></span>
                        <span>Realms <b>{state.unlockedRealms.length}/6</b></span>
                        <span>Heroes <b>{state.heroes.length}/{ALL_HEROES.length}</b></span>
                        <span>Artifacts <b>{state.artifacts.length}/{ARTIFACTS.length}</b></span>
                        <span>Colonies <b>{state.colonies.length}</b></span>
                        <span>Battles won <b>{state.stats.battlesWon}</b></span>
                      </div>
                      <h4>Income /s</h4>
                      <div className="income-list">
                        {resOrder.map((r) => <span key={r}>{RESOURCE_META[r].icon} {RESOURCE_META[r].name} <b>+{(pps[r] ?? 0).toFixed(2)}</b></span>)}
                      </div>
                      <h4>🎯 Commander directives</h4>
                      <ul className="goals">{nextGoals.map((g) => <li key={g}>{g}</li>)}</ul>
                      {state.researchQueue && <div className="notice">🧪 {techDef(state.researchQueue.techId).name} — {fmtTime(state.researchQueue.endsAt - Date.now())}</div>}
                      {state.shipyardQueue && <div className="notice">🚀 {shipDef(state.shipyardQueue.shipId).name} — {fmtTime(state.shipyardQueue.endsAt - Date.now())}</div>}
                    </div>
                  )}
                </aside>
              </div>

              <div className="build-bar panel-flat">
                <div className="build-bar-head">
                  <h3>🔨 Build</h3>
                  <span className="muted">Choose a structure, then click a highlighted free tile on the island. Mountains, volcanoes and water can’t be built on.</span>
                  {placingTypeId && <button className="btn btn-small btn-danger" onClick={() => setPlacingTypeId(null)}>✕ Cancel placement</button>}
                </div>
                <div className="build-cards">
                  {BUILDINGS.map((b) => {
                    const costs = costAtLevel(b.id, 1);
                    const yours = state.buildings.filter((x) => x.typeId === b.id);
                    const afford = canAfford(state, costs);
                    return (
                      <button key={b.id} className={`build-card ${placingTypeId === b.id ? 'placing' : ''} ${afford ? '' : 'poor'}`}
                        onClick={() => { setPlacingTypeId(placingTypeId === b.id ? null : b.id); sfx.click(); }}
                        title={b.desc}>
                        <span className="build-icon" style={{ borderColor: b.color }}>{b.icon}</span>
                        <span className="build-name">{b.name} {yours.length ? <small>×{yours.length} max Lv.{Math.max(...yours.map((y) => y.level))}</small> : ''}</span>
                        <span className="build-bonus">{b.bonusText}</span>
                        <span className="build-cost"><CostLine s={state} costs={costs} /> · {fmtTime(b.buildSeconds * 1000)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {view === 'heroes' && <HeroesView s={state} act={actions} />}
          {view === 'galaxy' && <GalaxyView s={state} act={actions} />}
          {view === 'missions' && <MissionsView s={state} act={actions} />}
          {view === 'fleet' && <FleetView s={state} act={actions} />}
          {view === 'research' && <ResearchView s={state} act={actions} />}
          {view === 'inventory' && <InventoryView s={state} act={actions} />}
          {view === 'alliance' && <AllianceView s={state} act={actions} />}
          {view === 'ranking' && <RankingView s={state} act={actions} />}
          {view === 'settings' && (
            <SettingsView
              state={state} tgUser={tgUser}
              onToggle={(key) => {
                mutate((d) => {
                  d.settings[key] = !d.settings[key];
                  if (key === 'music') setAmbientMusic(d.settings.music);
                  if (key === 'sound') setSfxEnabled(d.settings.sound);
                  d.lastSeenAt = Date.now(); return true;
                });
                sfx.click();
              }}
              onRename={(n) => actions.renamePlayer(n)}
              onGraphics={(q) => actions.setGraphics(q)}
              onVolume={(kind, v) => {
                mutate((d) => {
                  if (kind === 'sfx') d.settings.volumeSfx = v; else d.settings.volumeMusic = v;
                  d.lastSeenAt = Date.now(); return true;
                });
                if (kind === 'sfx') setSfxVolume(v / 100); else setMusicVolume(v / 100);
              }}
              onExport={() => {
                const blob = new Blob([serialize(stateRef.current)], { type: 'application/json' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob); a.download = 'multiverse-war-save.json'; a.click();
                URL.revokeObjectURL(a.href);
                pushToast('💾 Save exported as JSON.', 'info');
              }}
              onImport={(file) => {
                const reader = new FileReader();
                reader.onload = () => {
                  const s = deserialize(String(reader.result));
                  if (s) { commit(s); pushToast('💾 Save imported successfully.', 'good'); }
                  else pushToast('⚠️ That file is not a valid Multiverse War save.', 'error');
                };
                reader.readAsText(file);
              }}
              onReset={() => setConfirm({
                title: 'Reset your empire?',
                text: 'This permanently deletes your local save and starts a brand-new commander. Export a backup first if unsure.',
                onYes: () => {
                  clearSaveChain(browserStorage);
                  schedulerRef.current.reset();
                  const fresh = newGame();
                  commit(fresh);
                  schedulerRef.current.markAction();
                  persist(true);
                  setSelectedUid('b-core'); setPlacingTypeId(null); setView('empire');
                  pushToast('🌌 New empire founded. Welcome, Commander!', 'good');
                },
              })}
              onManualSave={() => {
                const st = persist(true);
                if (st === 'saved') { pushToast('💾 Saved manually to this browser.', 'good'); sfx.build(); }
                else pushToast('⚠️ Save FAILED — browser storage is full or blocked. Export a save file (above) to keep a copy.', 'error');
              }}
            />
          )}
        </main>
      </div>

      <nav className="bottomnav">
        {NAV.slice(0, 8).map((n) => (
          <button key={n.key} className={view === n.key ? 'active' : ''} onClick={() => goView(n.key)}>
            <span>{n.icon}</span><small>{n.label}</small>
          </button>
        ))}
      </nav>

      <div className="toasts">
        {toasts.map((t) => <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>)}
      </div>

      {flashKey > 0 && <div key={flashKey} className="portal-flash" aria-hidden="true"><span>🌀</span></div>}
      {summonReveal && (
        <div className="modal-backdrop" onClick={() => setSummonReveal(null)}>
          <div className="modal summon-modal" onClick={(e) => e.stopPropagation()} style={{ backgroundImage: `linear-gradient(180deg, rgba(7,10,28,.72), rgba(7,10,28,.9)), url(${import.meta.env.BASE_URL}art/portal-summon.jpg)`, backgroundSize: 'cover', backgroundPosition: 'center 30%' }}>
            <h3>✨ Summoning Complete</h3>
            <p className="muted">{summonReveal.length > 1 ? `${summonReveal.length} heroes answer the call…` : 'A hero answers the call…'}</p>
            <div className={`summon-grid ${summonReveal.length > 3 ? 'many' : ''}`}>
              {summonReveal.map((rv, i) => {
                const hd = heroDef(rv.heroId);
                return (
                  <div key={i} className={`summon-card rarity-${hd.rarity.toLowerCase()}`} style={{ animationDelay: `${i * 130}ms`, borderColor: hd.color }}>
                    <HeroPortrait hero={hd} />
                    <b>{hd.name}</b>
                    <small>{hd.rarity} · {hd.heroClass}</small>
                    {hd.personality && <small className="summon-personality">🎭 {hd.personality}</small>}
                    {rv.duplicate && <span className="tag">Duplicate → +120 XP</span>}
                  </div>
                );
              })}
            </div>
            <div className="btn-row right"><button className="btn btn-primary" onClick={() => setSummonReveal(null)}>To the Collection ✦</button></div>
          </div>
        </div>
      )}
      {battle && <BattleModal data={battle} onClose={() => { setBattle(null); sfx.click(); }} />}
      {confirm && (
        <div className="modal-backdrop" onClick={() => setConfirm(null)}>
          <div className="modal confirm-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{confirm.title}</h3><p>{confirm.text}</p>
            <div className="btn-row right">
              <button className="btn" onClick={() => setConfirm(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => { const f = confirm.onYes; setConfirm(null); f(); }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------- selected building panel ------------------------- */

function SelectedBuildingPanel({ state, uid, onUpgrade, onExpedite, onDemolish, onClose }: {
  state: GameState; uid: string; onUpgrade: () => void; onExpedite: () => void; onDemolish: () => void; onClose: () => void;
}) {
  const b = state.buildings.find((x) => x.uid === uid)!;
  const def = buildingDef(b.typeId);
  const constructing = b.status === 'constructing';
  const upCosts = b.level < def.maxLevel ? upgradeCost(def.id, b.level) : [];
  const pps = productionPerSecond(state);
  const prodLines = def.production ? Object.entries(def.production).map(([r, v]) => `+${((v as number) * b.level).toFixed(2)} ${RESOURCE_META[r as ResourceId].name}/s`).join(' · ') : '';
  const capLines = def.capacity ? Object.entries(def.capacity).map(([r, v]) => `+${(v as number) * b.level} ${RESOURCE_META[r as ResourceId].name} storage`).join(' · ') : '';
  return (
    <div className="panel selected-panel">
      <button className="panel-close" onClick={onClose} title="Close">✕</button>
      <div className="selected-head">
        <span className="selected-icon" style={{ borderColor: def.color }}>{def.icon}</span>
        <div>
          <h3>{def.name}</h3>
          <small>Lv.{b.level} / {def.maxLevel} · Tile ({b.x}, {b.y})</small>
          <div>{b.pendingLevel !== undefined ? <span className="tag tag-warn">⬆️ Upgrading to Lv.{b.pendingLevel} — still operating at Lv.{b.level} · {fmtTime(b.endsAt - Date.now())} left</span> : constructing ? <span className="tag tag-warn">🏗️ Building — offline until complete · {fmtTime(b.endsAt - Date.now())} left</span> : <span className="tag tag-good">● Active</span>}</div>
        </div>
      </div>
      <p>{def.desc}</p>
      <div className="effect-list">
        {prodLines && <span>🏭 {prodLines}</span>}
        {capLines && <span>🗄️ {capLines}</span>}
        {def.housing && <span>👥 +{def.housing * b.level} housing</span>}
        {def.defense && <span>🛡️ +{def.defense * b.level} defense power</span>}
        <span>✨ {def.bonusText}</span>
        <span>💰 Empire income now: {Object.entries(pps).filter(([, v]) => (v as number) > 0).map(([r, v]) => `${RESOURCE_META[r as ResourceId].icon}${(v as number).toFixed(1)}/s`).join(' ') || '—'}</span>
      </div>
      {constructing ? (
        <div className="construction-progress">
          <div className="progress-track big"><div style={{ width: `${Math.max(4, 100 - ((b.endsAt - Date.now()) / (buildSeconds(def.id, b.pendingLevel ?? b.level) * 1000)) * 100)}%` }} /></div>
          <button className="btn btn-gold wide" onClick={onExpedite}>⚡ Expedite — finish now (50⚡)</button>
        </div>
      ) : b.level < def.maxLevel ? (
        <button className="btn btn-primary wide" disabled={!canAfford(state, upCosts)} onClick={onUpgrade}>
          ⬆️ Upgrade to Lv.{b.level + 1} · {fmtTime(buildSeconds(def.id, b.level + 1) * 1000)}<br /><CostLine s={state} costs={upCosts} />
        </button>
      ) : <div className="notice good">Max level reached. 👑</div>}
      {def.id !== 'core' && <button className="btn btn-danger wide ghost-danger" onClick={onDemolish}>🧨 Demolish (40% salvage)</button>}
      <p className="muted tiny">{b.pendingLevel !== undefined ? `While upgrading, this building keeps working at Lv.${b.level}; the new level applies when construction finishes.` : 'New buildings are offline until construction finishes. Expedite with energy if you’re in a hurry.'}</p>
    </div>
  );
}

/* ------------------------------- battle modal ------------------------------- */

function BattleModal({ data, onClose }: { data: BattleModalData; onClose: () => void }) {
  const [revealed, setRevealed] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const logRef = useRef<HTMLDivElement>(null);
  const total = data.result.log.length;
  const done = revealed >= total;
  const snapIdx = Math.max(0, Math.min(revealed - 1, (data.result.snapshots?.length ?? 1) - 1));
  const snap = data.result.snapshots?.[snapIdx];
  const currentLine = revealed > 0 ? data.result.log[Math.min(revealed - 1, total - 1)]?.text ?? '' : '';
  const pUnits = data.result.playerUnits ?? data.result.playerSurvivors;
  const eUnits = data.result.enemyUnits ?? data.result.enemySurvivors;
  const hpOf = (side: 'p' | 'e', i: number, max: number) => {
    if (!snap) return max;
    const v = side === 'p' ? snap.p[i] : snap.e[i];
    return typeof v === 'number' ? v : max;
  };
  useEffect(() => { if (currentLine.includes('ULTIMATE')) sfx.ultimate(); }, [revealed]);
  useEffect(() => {
    if (done) { if (data.result.win) sfx.victory(); return; }
    if (!playing) return;
    const iv = window.setInterval(() => {
      setRevealed((r) => {
        const next = r + 1;
        const line = data.result.log[next - 1];
        if (line) {
          if (line.text.includes('unleashes') || line.text.includes('uses')) sfx.skill();
          else if (line.text.includes('strikes')) sfx.hit();
        }
        return next;
      });
    }, 380 / speed);
    return () => window.clearInterval(iv);
  }, [done, data.result, playing, speed]);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' }); }, [revealed]);
  return (
    <div className="modal-backdrop">
      <div className="modal battle-modal" style={{ ...(data.accent ? { borderColor: data.accent, boxShadow: currentLine.includes('unleashes') || currentLine.includes('uses') ? `0 0 70px ${data.accent}99, 0 24px 60px rgba(0,0,0,.65)` : `0 0 44px ${data.accent}55, 0 24px 60px rgba(0,0,0,.6)` } : {}), backgroundImage: `linear-gradient(180deg, rgba(7,10,28,.84), rgba(7,10,28,.92)), url(${import.meta.env.BASE_URL}art/battle-arena.jpg)`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
        {done && data.result.win && (
          <div className="victory-burst" aria-hidden="true">
            {Array.from({ length: 34 }).map((_, i) => (
              <span key={i} style={{ '--ang': `${(i * 137) % 360}deg`, '--dist': `${90 + ((i * 53) % 130)}px`, '--dly': `${(i % 9) * 0.05}s`, background: ['#facc15', '#22d3ee', '#a855f7', '#4ade80'][i % 4] } as React.CSSProperties} />
            ))}
          </div>
        )}
        <h3>{data.title}</h3>
        <BattleCanvas
          pUnits={pUnits}
          eUnits={eUnits}
          hpP={pUnits.map((u, i) => hpOf('p', i, u.maxHp))}
          hpE={eUnits.map((u, i) => hpOf('e', i, u.maxHp))}
          accent={data.accent}
          tick={revealed}
        />
        <div className="battle-teams">
          <div className="bteam">
            <div className="bteam-head">🦸 Your team</div>
            {pUnits.map((u, i) => {
              const hp = hpOf('p', i, u.maxHp);
              return (
                <div key={`p${i}`} className={`bunit ${hp <= 0 ? 'dead' : ''} ${currentLine.includes(u.name) ? 'acting' : ''}`} style={{ animationDelay: `${i * 110}ms` }}>
                  <span className="bunit-ic" style={{ borderColor: u.color }}>{u.emoji}</span>
                  <span className="bunit-name">{u.name}<small>{u.heroUid ? '' : ''}</small></span>
                  <span className="bunit-bar"><i style={{ width: `${Math.max(0, (hp / u.maxHp) * 100)}%`, background: hp / u.maxHp > 0.35 ? '#4ade80' : '#f87171' }} /></span>
                  <span className="bunit-hp">{hp}/{u.maxHp}</span>
                </div>
              );
            })}
          </div>
          <div className="bteam enemy">
            <div className="bteam-head">👾 Enemies</div>
            {eUnits.map((u, i) => {
              const hp = hpOf('e', i, u.maxHp);
              return (
                <div key={`e${i}`} className={`bunit ${hp <= 0 ? 'dead' : ''} ${currentLine.includes(u.name) ? 'acting' : ''}`} style={{ animationDelay: `${240 + i * 110}ms` }}>
                  <span className="bunit-ic" style={{ borderColor: u.color }}>{u.emoji}</span>
                  <span className="bunit-name">{u.name}</span>
                  <span className="bunit-bar"><i style={{ width: `${Math.max(0, (hp / u.maxHp) * 100)}%`, background: hp / u.maxHp > 0.35 ? '#f87171' : '#facc15' }} /></span>
                  <span className="bunit-hp">{hp}/{u.maxHp}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="battle-log" ref={logRef}>
          {data.result.log.slice(0, revealed).map((l, i) => (
            <p key={i} title="Jump to this moment" onClick={() => { setRevealed(i + 1); setPlaying(false); sfx.click(); }} className={[
              l.text.includes('Victory') || l.text.includes('Defeat') ? 'log-final' : '',
              l.text.includes('unleashes') || l.text.includes('uses') ? 'log-skill' : '',
              l.text.includes('CRITICAL') ? 'log-crit' : '',
              l.text.includes('has fallen') ? 'log-fallen' : '',
            ].join(' ')}><small>R{l.round}</small> {l.text}</p>
          ))}
          {!done && <p className="muted">⚔️ Battle in progress… ({revealed}/{total})</p>}
        </div>
        <div className="replay-controls">
          <button className="btn btn-small" onClick={() => { if (done) { setRevealed(0); setPlaying(true); } else setPlaying((v) => !v); }}>{done ? '↺ Replay' : playing ? '⏸ Pause' : '▶ Play'}</button>
          <button className="btn btn-small" onClick={() => { setSpeed((sp) => (sp >= 2 ? 0.5 : sp * 2)); sfx.click(); }}>⏩ {speed}×</button>
          <button className="btn btn-small" onClick={() => { setRevealed(0); setPlaying(true); sfx.click(); }}>↺ Restart</button>
          <input type="range" min={0} max={total} value={revealed} aria-label="Battle timeline" onChange={(e) => { setRevealed(Number(e.target.value)); setPlaying(false); }} />
          <span className="muted">{revealed}/{total} events · click any log line to jump</span>
        </div>
        {done && (
          <>
            <div className={`battle-outcome ${data.result.win ? 'win' : 'lose'}`}>{data.result.win ? '🏆 VICTORY' : '☠️ DEFEAT'} · {data.result.rounds} rounds · +{data.result.xpGained} XP pool</div>
            {data.result.playerSurvivors.length > 0 && (
              <div className="survivors">
                {data.result.playerSurvivors.map((u) => (
                  <span key={u.name + u.emoji} className="survivor-chip">{u.emoji} {u.name} <span className="mini-hp"><i style={{ width: `${(u.hp / u.maxHp) * 100}%` }} /></span> {u.hp}/{u.maxHp}</span>
                ))}
              </div>
            )}
            <p className="battle-rewards">{data.rewardText}</p>
          </>
        )}
        <div className="btn-row right">
          {!done && <button className="btn" onClick={() => setRevealed(total)}>⏩ Skip</button>}
          <button className="btn btn-primary" onClick={onClose} disabled={!done}>Close</button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- settings -------------------------------- */

function SettingsView({ state, tgUser, onToggle, onRename, onGraphics, onVolume, onExport, onImport, onReset, onManualSave }: {
  state: GameState; tgUser: TelegramUser | null;
  onToggle: (k: 'sound' | 'music' | 'animations') => void;
  onRename: (n: string) => void; onGraphics: (q: GraphicsQuality) => void;
  onVolume: (kind: 'sfx' | 'music', v: number) => void;
  onExport: () => void; onImport: (f: File) => void; onReset: () => void; onManualSave: () => void;
}) {
  const [name, setName] = useState(state.playerName);
  return (
    <div className="view">
      <div className="view-head"><div><h2>⚙️ Settings</h2><p>Your commander, sound, saves and Telegram status.</p></div></div>
      <div className="settings-grid">
        <section className="panel">
          <h3>👑 Commander</h3>
          <div className="field-row">
            <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Commander name" />
            <button className="btn btn-primary" onClick={() => onRename(name)}>Save name</button>
          </div>
          <div className="stat-grid">
            <span>Level <b>{state.commanderLevel}</b></span><span>XP <b>{state.commanderXp}/{commanderXpForLevel(state.commanderLevel)}</b></span>
            <span>Created <b>{new Date(state.createdAt).toLocaleDateString()}</b></span><span>Play stats <b>{state.stats.battlesWon} wins</b></span>
          </div>
          <h4>Telegram</h4>
          {tgUser ? (
            <p className="good">📱 Launched via Telegram Mini App as <b>{tgUser.firstName}</b> (@{tgUser.username ?? '—'}). In local mode your save lives in this WebView’s browser storage. Server-side Telegram authentication for shared multiplayer is documented in <code>server/worker.ts</code> — the client never trusts a user id by itself.</p>
          ) : (
            <p className="muted">🌐 Running as a standalone web app. Open the deployed URL from your Telegram bot’s PLAY GAME button to launch it as a Mini App (see README → Telegram setup).</p>
          )}
        </section>

        <section className="panel">
          <h3>🎨 Graphics Quality</h3>
          <p className="muted">Renderer quality for the isometric world — applies instantly, no restart. High auto-scales particles if your device drops frames.</p>
          <div className="graphics-seg" role="radiogroup" aria-label="Graphics quality">
            {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
              <button key={q} role="radio" aria-checked={state.settings.graphics === q}
                className={state.settings.graphics === q ? 'on' : ''}
                onClick={() => onGraphics(q)}>{q === 'low' ? '🌑 Low' : q === 'medium' ? '🌙 Medium' : q === 'high' ? '☀️ High' : '✨ Ultra'}</button>
            ))}
          </div>
          <ul className="quality-notes">
            <li><b>Low</b> — clean flat terrain, no particles/lighting pass. Best for old phones.</li>
            <li><b>Medium</b> — textured terrain, light pools at night, basic particles.</li>
            <li><b>High</b> — full decor, fog, weather, bloom-style glows (recommended).</li>
            <li><b>Ultra</b> — densest sparkles, embers &amp; reflections. Desktop showcase.</li>
          </ul>
        </section>

        <section className="panel">
          <h3>🔊 Sound &amp; Motion</h3>
          <Toggle label="UI sound effects (synth)" on={state.settings.sound} onChange={() => onToggle('sound')} />
          <Toggle label="Ambient music drone" on={state.settings.music} onChange={() => onToggle('music')} />
          <Toggle label="World animations (citizens, weather, day/night)" on={state.settings.animations} onChange={() => onToggle('animations')} />
          <label className="field">🔊 Sound effects volume — {state.settings.volumeSfx ?? 70}%
            <input type="range" min={0} max={100} step={5} value={state.settings.volumeSfx ?? 70} onChange={(e) => onVolume('sfx', Number(e.target.value))} />
          </label>
          <label className="field">🎵 Ambient music volume — {state.settings.volumeMusic ?? 40}%
            <input type="range" min={0} max={100} step={5} value={state.settings.volumeMusic ?? 40} onChange={(e) => onVolume('music', Number(e.target.value))} />
          </label>
          <p className="muted tiny">Audio starts only after your first tap/click (browser policy). Turning sound effects off silences new clicks; the sliders independently scale effects and music loudness.</p>
          <button className="btn" onClick={() => sfx.victory()}>🔔 Test victory sound</button>
        </section>

        <section className="panel">
          <h3>💾 Save data</h3>
          <p className="muted">Autosaves to this browser every second (debounced). Export a JSON backup before clearing browser data or switching devices. This is <b>local</b> storage — honest single-player persistence, not a secure cloud database.</p>
          <div className="btn-col">
            <button className="btn btn-primary" onClick={onManualSave}>💾 Save now</button>
            <button className="btn" onClick={onExport}>⬇️ Export save (.json)</button>
            <label className="btn file-btn">⬆️ Import save (.json)<input type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onImport(f); e.target.value = ''; }} /></label>
            <button className="btn btn-danger" onClick={onReset}>🗑️ Reset empire (new game)</button>
          </div>
        </section>

        <section className="panel">
          <h3>📖 How to play</h3>
          <ol className="howto">
            <li><b>Build</b> on free tiles: reactors → extractors/crystal collectors → vaults &amp; habitats.</li>
            <li><b>Research</b> in the Lab tab for permanent empire-wide bonuses.</li>
            <li><b>Summon heroes</b>, fill a 3-hero team, match synergy tags for +10%.</li>
            <li><b>Open the Portal</b> to unlock Rimefall, then clear nodes and bosses realm by realm.</li>
            <li><b>Build a Spaceport &amp; fleet</b> to colonize planets for passive income.</li>
            <li><b>Explore</b> planets for artifacts; equip and upgrade them on heroes.</li>
          </ol>
          <p className="muted tiny">Production runs while you’re away (capped at 8 hours, credited at next load). Construction/research/ship timers complete in real time.</p>
        </section>
      </div>
    </div>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: () => void }) {
  return (
    <button className={`toggle-row ${on ? 'on' : ''}`} onClick={onChange}>
      <span>{label}</span><span className="toggle-pill"><i /></span>
    </button>
  );
}
