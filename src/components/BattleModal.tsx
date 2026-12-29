import { useEffect, useRef, useState } from 'react';
import { lazy, Suspense } from 'react';
import type { BattleResult, CombatUnit } from '../game/types';
import { sfx } from '../game/audio';

const BattleCanvas = lazy(() => import('./BattleCanvas'));

interface BattleModalData { title: string; result: BattleResult; rewardText: string; accent?: string }

export default function BattleModal({ data, onClose }: { data: BattleModalData; onClose: () => void }) {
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

