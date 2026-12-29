import { useEffect, useRef } from 'react';
import type { CombatUnit } from '../game/types';
import { phase01, safeArc, safeRadialGradient, sanitizeRadius } from '../game/canvasSafe';

/**
 * Animated battle presentation (V13): ships fly in formation, projectiles and
 * explosions are spawned from real HP changes between battle snapshots, and
 * outcomes come only from the deterministic engine's BattleResult.
 * All geometry goes through canvasSafe helpers (v5 crash-proofing).
 */
interface Props {
  pUnits: CombatUnit[];
  eUnits: CombatUnit[];
  hpP: number[];
  hpE: number[];
  accent?: string;
  /** increments as the log playback advances — triggers attack visuals */
  tick: number;
}

interface Projectile { x0: number; y0: number; x1: number; y1: number; t: number; color: string; }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; r: number; }

const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

function shipPos(w: number, h: number, side: 0 | 1, i: number, n: number, time: number) {
  const frac = n <= 1 ? 0.5 : i / (n - 1);
  const x = side === 0 ? w * 0.16 : w * 0.84;
  const y = h * (0.18 + frac * 0.64);
  const bob = Math.sin(time * 0.0016 + i * 1.7 + side * 2.3) * 5;
  return { x, y: y + bob };
}

export default function BattleCanvas({ pUnits, eUnits, hpP, hpE, accent, tick }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({
    projectiles: [] as Projectile[],
    particles: [] as Particle[],
    shieldFlash: new Map<string, number>(),
    prevHpP: [] as number[],
    prevHpE: [] as number[],
    lastTick: -1,
  });
  const dataRef = useRef({ pUnits, eUnits, hpP, hpE, accent, tick });
  dataRef.current = { pUnits, eUnits, hpP, hpE, accent, tick };

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let raf = 0;
    let alive = true;
    const st = stateRef.current;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 190;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const stars = Array.from({ length: 90 }, (_, i) => ({
      x: phase01(i * 0.6180339887 + 0.13),
      y: phase01(i * 0.3819660113 + 0.41),
      r: 0.6 + phase01(i * 0.7548776662) * 1.4,
      tw: phase01(i * 0.318309886) * Math.PI * 2,
    }));

    const drawShip = (x: number, y: number, dir: 1 | -1, color: string, dead: boolean, time: number, seed: number) => {
      const s = 17;
      ctx.save();
      ctx.translate(x, y);
      if (dead) { ctx.rotate(0.7); ctx.globalAlpha = 0.45; }
      // engine glow
      const flicker = 0.7 + phase01(Math.sin(time * 0.02 + seed)) * 0.5;
      ctx.globalAlpha *= flicker;
      safeArc(ctx, -dir * s * 0.95, 0, sanitizeRadius(s * 0.34 * flicker), 0, Math.PI * 2);
      ctx.fillStyle = dead ? '#64748b' : 'rgba(56,189,248,0.8)';
      ctx.fill();
      ctx.globalAlpha = dead ? 0.45 : 1;
      // hull
      ctx.beginPath();
      ctx.moveTo(dir * s, 0);
      ctx.lineTo(-dir * s * 0.7, -s * 0.62);
      ctx.lineTo(-dir * s * 0.35, 0);
      ctx.lineTo(-dir * s * 0.7, s * 0.62);
      ctx.closePath();
      ctx.fillStyle = dead ? '#475569' : '#0e1b33';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = dead ? '#64748b' : color;
      ctx.stroke();
      // wing accents
      ctx.beginPath();
      ctx.moveTo(dir * s * 0.25, 0);
      ctx.lineTo(-dir * s * 0.55, -s * 0.62);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dir * s * 0.25, 0);
      ctx.lineTo(-dir * s * 0.55, s * 0.62);
      ctx.stroke();
      // cockpit
      safeArc(ctx, dir * s * 0.15, 0, sanitizeRadius(s * 0.2), 0, Math.PI * 2);
      ctx.fillStyle = dead ? '#334155' : '#e0f2fe';
      ctx.fill();
      ctx.restore();
    };

    const frame = (time: number) => {
      if (!alive) return;
      const { pUnits: P, eUnits: E, hpP: HPp, hpE: HPe, accent: acc, tick: tk } = dataRef.current;
      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 190;
      ctx.clearRect(0, 0, w, h);

      // backdrop nebula + stars (all radii sanitized)
      const g1 = safeRadialGradient(ctx, w * 0.2, h * 0.3, 4, w * 0.2, h * 0.3, sanitizeRadius(Math.max(w, h) * 0.55));
      if (g1) { g1.addColorStop(0, 'rgba(56,189,248,0.16)'); g1.addColorStop(1, 'rgba(56,189,248,0)'); ctx.fillStyle = g1; ctx.fillRect(0, 0, w, h); }
      const g2 = safeRadialGradient(ctx, w * 0.82, h * 0.65, 4, w * 0.82, h * 0.65, sanitizeRadius(Math.max(w, h) * 0.5));
      if (g2) { g2.addColorStop(0, 'rgba(244,114,182,0.13)'); g2.addColorStop(1, 'rgba(244,114,182,0)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h); }
      for (const s of stars) {
        const a = 0.35 + 0.65 * phase01(Math.sin(time * 0.001 + s.tw));
        ctx.globalAlpha = a;
        safeArc(ctx, s.x * w, s.y * h, sanitizeRadius(s.r), 0, Math.PI * 2);
        ctx.fillStyle = '#e2e8f0';
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // spawn projectiles when tick advances and HP dropped somewhere
      if (tk !== st.lastTick) {
        const advanced = tk > st.lastTick;
        st.lastTick = tk;
        if (advanced && !reduced) {
          const fire = (damaged: { side: 0 | 1; idx: number }, prev: number[], cur: number[]) => {
            for (let i = 0; i < cur.length; i++) {
              const before = prev[i] ?? cur[i];
              if (cur[i] < before && cur[i] >= 0) {
                const atkSide = (1 - damaged.side) as 0 | 1;
                const atkUnits = atkSide === 0 ? P : E;
                const atkHp = atkSide === 0 ? HPp : HPe;
                const aliveIdx = atkUnits.map((_, j) => j).filter((j) => (atkHp[j] ?? 1) > 0);
                const fromIdx = aliveIdx.length ? aliveIdx[Math.floor(phase01(tk * 0.37 + i)) * aliveIdx.length % aliveIdx.length] : 0;
                const a = shipPos(w, h, atkSide, fromIdx, atkUnits.length, time);
                const b = shipPos(w, h, damaged.side, i, damaged.side === 0 ? P.length : E.length, time);
                st.projectiles.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, t: 0, color: atkSide === 0 ? '#38bdf8' : '#f472b6' });
                st.shieldFlash.set(`${damaged.side}:${i}`, time);
              }
            }
          };
          fire({ side: 1, idx: 0 }, st.prevHpE, HPe);
          fire({ side: 0, idx: 0 }, st.prevHpP, HPp);
        }
        st.prevHpP = [...HPp];
        st.prevHpE = [...HPe];
      }

      // projectiles
      st.projectiles = st.projectiles.filter((p) => p.t < 1);
      for (const p of st.projectiles) {
        p.t = Math.min(1, p.t + (reduced ? 1 : 0.045));
        const x = p.x0 + (p.x1 - p.x0) * p.t;
        const y = p.y0 + (p.y1 - p.y0) * p.t;
        safeArc(ctx, x, y, sanitizeRadius(3.2), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        safeArc(ctx, x, y, sanitizeRadius(6.5), 0, Math.PI * 2);
        ctx.fillStyle = p.color + '44';
        ctx.fill();
        if (p.t >= 1 && !reduced) {
          for (let k = 0; k < 12; k++) {
            const ang = phase01(k * 0.7548776662 + p.x1) * Math.PI * 2;
            const sp = 0.6 + phase01(k * 0.318 + p.y1) * 2.2;
            st.particles.push({ x: p.x1, y: p.y1, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, maxLife: 22 + phase01(k * 0.5) * 18, color: p.color, r: 1.4 + phase01(k * 0.9) * 2 });
          }
        }
      }

      // particles
      st.particles = st.particles.filter((pt) => pt.life < pt.maxLife);
      for (const pt of st.particles) {
        pt.life++;
        pt.x += pt.vx; pt.y += pt.vy; pt.vx *= 0.96; pt.vy *= 0.96;
        ctx.globalAlpha = clamp01(1 - pt.life / pt.maxLife);
        safeArc(ctx, pt.x, pt.y, sanitizeRadius(pt.r), 0, Math.PI * 2);
        ctx.fillStyle = pt.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // ships + HP bars
      const drawSide = (units: CombatUnit[], hps: number[], side: 0 | 1) => {
        units.forEach((u, i) => {
          const pos = shipPos(w, h, side, i, units.length, time);
          const hp = hps[i] ?? u.maxHp;
          const dead = hp <= 0;
          const color = u.color && /^#[0-9a-fA-F]{3,8}$/.test(u.color) ? u.color : side === 0 ? '#38bdf8' : '#f472b6';
          // shield flash ring shortly after being hit
          const flashedAt = st.shieldFlash.get(`${side}:${i}`);
          if (flashedAt !== undefined && time - flashedAt < 450 && !dead) {
            ctx.globalAlpha = clamp01(1 - (time - flashedAt) / 450) * 0.9;
            safeArc(ctx, pos.x, pos.y, sanitizeRadius(24 + (time - flashedAt) * 0.03), 0, Math.PI * 2);
            ctx.strokeStyle = side === 0 ? '#f472b6' : '#38bdf8';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          drawShip(pos.x, pos.y, side === 0 ? 1 : -1, color, dead, time, i * 3 + side);
          if (!dead) {
            const bw = 46;
            const bx = pos.x - bw / 2;
            const by = pos.y - 30;
            ctx.fillStyle = 'rgba(2,6,23,0.72)';
            ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
            const frac = clamp01(hp / Math.max(1, u.maxHp));
            ctx.fillStyle = frac > 0.35 ? (side === 0 ? '#4ade80' : '#f87171') : '#facc15';
            ctx.fillRect(bx, by, bw * frac, 4);
            ctx.fillStyle = 'rgba(226,232,240,0.9)';
            ctx.font = '9px system-ui';
            ctx.textAlign = 'center';
            ctx.fillText(u.name.slice(0, 14), pos.x, by - 4);
          } else {
            ctx.fillStyle = 'rgba(129,140,160,0.95)';
            ctx.font = '10px system-ui';
            ctx.textAlign = 'center';
            ctx.fillText('💥', pos.x, pos.y - 26);
          }
        });
      };
      drawSide(P, HPp, 0);
      drawSide(E, HPe, 1);

      if (acc) {
        ctx.strokeStyle = acc + '55';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, Math.max(0, w - 2), Math.max(0, h - 2));
      }

      if (!reduced) raf = requestAnimationFrame(frame);
    };

    if (reduced) {
      frame(0);
    } else {
      raf = requestAnimationFrame(frame);
    }
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={ref}
      className="battle-canvas"
      aria-label="Animated battle — ships, projectiles and damage driven by the real battle result"
      role="img"
    />
  );
}
