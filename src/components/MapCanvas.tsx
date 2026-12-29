import { useEffect, useRef, useState } from 'react';
import { buildingDef } from '../game/data';
import { buildSeconds, isBuildableTerrain, population, tileAt } from '../game/engine';
import type { GameState, TerrainKind } from '../game/types';
import { GRID } from '../game/types';

const TW = 76;
const TH = 38;

const TERRAIN_COLORS: Record<TerrainKind, [string, string]> = {
  grass: ['#1d6b3a', '#155e33'],
  forest: ['#14532d', '#0f4023'],
  mountain: ['#57534e', '#44403c'],
  crystal: ['#164e63', '#155e75'],
  ruin: ['#44403c', '#292524'],
  water: ['#0c4a6e', '#0369a1'],
  volcano: ['#7f1d1d', '#991b1b'],
  snow: ['#7dd3fc', '#bae6fd'],
  alien: ['#4c1d95', '#5b21b6'],
};

interface Walker { x: number; y: number; tx: number; ty: number; speed: number; color: string; kind: 'citizen' | 'worker' | 'scientist' | 'soldier'; phase: number; }
interface Props {
  state: GameState;
  selectedUid: string | null;
  placingTypeId: string | null;
  animations: boolean;
  onTile: (x: number, y: number) => void;
}

export default function MapCanvas({ state, selectedUid, placingTypeId, animations, onTile }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [cam, setCam] = useState({ x: 0, y: 60, zoom: 0.85 });
  const camRef = useRef(cam); camRef.current = cam;
  const stateRef = useRef(state); stateRef.current = state;
  const selRef = useRef(selectedUid); selRef.current = selectedUid;
  const placeRef = useRef(placingTypeId); placeRef.current = placingTypeId;
  const animRef = useRef(animations); animRef.current = animations;
  const dragRef = useRef<{ sx: number; sy: number; cx: number; cy: number; moved: boolean } | null>(null);
  const hoverRef = useRef<{ x: number; y: number } | null>(null);
  const walkersRef = useRef<Walker[]>([]);
  const [, force] = useState(0);

  const iso = (x: number, y: number) => ({ sx: (x - y) * (TW / 2), sy: (x + y) * (TH / 2) });
  const toGrid = (mx: number, my: number, w: number, h: number) => {
    const c = camRef.current;
    const wx = (mx - w / 2 - c.x) / c.zoom;
    const wy = (my - h / 2 - c.y) / c.zoom;
    const gx = (wx / (TW / 2) + wy / (TH / 2)) / 2;
    const gy = (wy / (TH / 2) - wx / (TW / 2)) / 2;
    return { x: Math.round(gx), y: Math.round(gy) };
  };

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let lastFrame = 0;

    const resize = () => {
      const r = wrapRef.current?.getBoundingClientRect();
      if (!r) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      canvas.style.width = `${r.width}px`; canvas.style.height = `${r.height}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (wrapRef.current) ro.observe(wrapRef.current);

    const diamond = (cx: number, cy: number, hw: number, hh: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - hh); ctx.lineTo(cx + hw, cy); ctx.lineTo(cx, cy + hh); ctx.lineTo(cx - hw, cy);
      ctx.closePath();
    };

    const drawBuilding = (bx: number, by: number, typeId: string, level: number, constructing: boolean, prog: number, t: number) => {
      const def = buildingDef(typeId);
      const col = def.color;
      const scale = typeId === 'core' ? 1.5 : 1;
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(scale, scale);
      // platform
      diamond(0, 0, TW * 0.42, TH * 0.42);
      ctx.fillStyle = constructing ? '#78716c' : '#292524';
      ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(4, 6, 26, 10, 0, 0, Math.PI * 2); ctx.fill();

      const body = (w: number, h: number, c1: string) => {
        ctx.fillStyle = c1;
        ctx.beginPath();
        ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -h); ctx.lineTo(w / 2, -h); ctx.lineTo(w / 2, 0);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w / 2, -h); ctx.lineTo(w / 2, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      };
      const glow = (x: number, y: number, r: number, c1: string, a = 0.9) => {
        ctx.save(); ctx.shadowColor = c1; ctx.shadowBlur = 12; ctx.globalAlpha = a;
        ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      };
      const win = (x: number, y: number) => { ctx.fillStyle = '#fde68a'; ctx.fillRect(x, y, 3.5, 4.5); };

      // Level pips
      for (let i = 0; i < Math.min(level, 5); i++) { ctx.fillStyle = col; ctx.fillRect(-14 + i * 7, -4, 4, 4); }

      switch (typeId) {
        case 'core': {
          body(34, 52, '#334155');
          ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.arc(0, -52, 14, Math.PI, 0); ctx.fill();
          glow(0, -64, 4 + Math.sin(t / 300) * 1.2, '#22d3ee');
          ctx.strokeStyle = '#22d3ee'; ctx.beginPath(); ctx.moveTo(0, -66); ctx.lineTo(0, -86); ctx.stroke();
          glow(0, -88, 3, '#facc15');
          win(-9, -38); win(4, -30); win(-4, -18);
          break;
        }
        case 'reactor': {
          body(30, 30, '#713f12');
          ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
          for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(0, -32 - i * 8, 12 - i * 3, t / 500 + i, t / 500 + i + Math.PI * 1.3); ctx.stroke(); }
          glow(0, -36, 6, '#facc15');
          break;
        }
        case 'extractor': {
          body(24, 24, '#44403c');
          ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, -50); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-10, -42); ctx.lineTo(10, -42); ctx.lineTo(0, -30); ctx.closePath(); ctx.stroke();
          glow(0, -50, 3, '#f97316');
          break;
        }
        case 'crystal': {
          const cols = ['#22d3ee', '#67e8f9', '#0ea5e9'];
          [[-12, 22], [0, 34], [11, 18]].forEach(([dx, h], i) => {
            ctx.fillStyle = cols[i];
            ctx.beginPath(); ctx.moveTo(dx - 6, 0); ctx.lineTo(dx, -h); ctx.lineTo(dx + 6, 0); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.beginPath(); ctx.moveTo(dx, -h); ctx.lineTo(dx + 6, 0); ctx.lineTo(dx, 0); ctx.closePath(); ctx.fill();
          });
          glow(0, -30, 4, '#22d3ee', 0.7);
          break;
        }
        case 'refinery': {
          body(36, 26, '#57534e');
          ctx.fillStyle = '#44403c'; ctx.fillRect(-16, -42, 7, 18); ctx.fillRect(8, -46, 7, 22);
          // smoke puffs
          ctx.fillStyle = 'rgba(214,211,209,0.55)';
          for (let i = 0; i < 3; i++) {
            const ph = ((t / 900 + i / 3) % 1);
            ctx.beginPath(); ctx.arc(-12 + ph * 10, -46 - ph * 14, 3 + ph * 5, 0, Math.PI * 2); ctx.fill();
          }
          glow(0, -14, 4, '#fb923c');
          break;
        }
        case 'vault': {
          body(32, 20, '#78350f');
          ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(0, -20, 15, Math.PI, 0); ctx.fill();
          ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.arc(0, -20, 9, Math.PI, 0); ctx.fill();
          glow(0, -26, 3.5, '#facc15');
          break;
        }
        case 'habitat': {
          [[-12, '#166534'], [2, '#15803d'], [14, '#16a34a']].forEach(([dx, c1]) => {
            ctx.fillStyle = c1 as string;
            ctx.beginPath(); ctx.arc(Number(dx), 0, 10, Math.PI, 0); ctx.fill();
            win(Number(dx) - 2, -8);
          });
          break;
        }
        case 'lab': {
          body(26, 44, '#4c1d95');
          glow(0, -50, 5, '#a78bfa');
          ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(6, -52, 9, -0.4, Math.PI * 0.9); ctx.stroke();
          win(-6, -34); win(3, -24); win(-6, -14);
          break;
        }
        case 'barracks': {
          body(36, 28, '#7f1d1d');
          ctx.fillStyle = '#991b1b';
          [-14, -5, 4, 13].forEach((dx) => ctx.fillRect(dx, -36, 6, 9));
          ctx.fillStyle = '#fecaca'; ctx.fillRect(-2, -48, 3, 14);
          ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(1, -48); ctx.lineTo(13, -45); ctx.lineTo(1, -42); ctx.closePath(); ctx.fill();
          break;
        }
        case 'defense': {
          body(22, 46, '#7c2d12');
          ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(16, -58); ctx.stroke();
          glow(16, -58, 3.5, '#fb923c');
          win(-4, -30); win(-4, -16);
          break;
        }
        case 'shield': {
          body(28, 24, '#1e3a8a');
          glow(0, -24, 6, '#60a5fa');
          const pulse = 1 + Math.sin(t / 600) * 0.06;
          const grad = ctx.createRadialGradient(0, -18, 4, 0, -18, 46 * pulse);
          grad.addColorStop(0, 'rgba(96,165,250,0.05)'); grad.addColorStop(0.8, 'rgba(96,165,250,0.18)'); grad.addColorStop(1, 'rgba(96,165,250,0.45)');
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(0, -16, 46 * pulse, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(147,197,253,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
          break;
        }
        case 'spaceport': {
          diamond(0, 0, 30, 15);
          ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.stroke();
          // rocket
          ctx.save(); ctx.translate(0, -6 - Math.sin(t / 800) * 1.5);
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.moveTo(0, -30); ctx.quadraticCurveTo(8, -18, 7, -4); ctx.lineTo(-7, -4); ctx.quadraticCurveTo(-8, -18, 0, -30); ctx.fill();
          ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(-13, 4); ctx.lineTo(-6, 2); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(7, -4); ctx.lineTo(13, 4); ctx.lineTo(6, 2); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, -16, 3, 0, Math.PI * 2); ctx.fill();
          if (Math.sin(t / 200) > 0.3) { ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(0, 12 + Math.sin(t / 90) * 3); ctx.lineTo(4, 2); ctx.closePath(); ctx.fill(); }
          ctx.restore();
          break;
        }
        case 'portal': {
          ctx.fillStyle = '#292524'; ctx.fillRect(-20, -6, 8, 8); ctx.fillRect(12, -6, 8, 8);
          const R = 24;
          const grad = ctx.createRadialGradient(0, -24, 2, 0, -24, R);
          grad.addColorStop(0, constructing ? 'rgba(148,163,184,0.5)' : 'rgba(216,180,254,0.95)');
          grad.addColorStop(0.6, constructing ? 'rgba(148,163,184,0.28)' : 'rgba(147,51,234,0.75)');
          grad.addColorStop(1, 'rgba(147,51,234,0)');
          ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, -24, R, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = constructing ? '#94a3b8' : '#d8b4fe'; ctx.lineWidth = 2.5;
          for (let i = 0; i < 3; i++) {
            const a0 = t / 400 + (i * Math.PI * 2) / 3;
            ctx.beginPath(); ctx.arc(0, -24, R - i * 6, a0, a0 + Math.PI * 0.85); ctx.stroke();
          }
          ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-22, -48); ctx.lineTo(22, -48); ctx.lineTo(22, 0); ctx.stroke();
          break;
        }
        case 'trade': {
          body(30, 30, '#065f46');
          ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.moveTo(-20, -30); ctx.lineTo(0, -42); ctx.lineTo(20, -30); ctx.closePath(); ctx.fill();
          glow(0, -44, 3, '#facc15'); win(-6, -18); win(5, -12);
          break;
        }
        case 'academy': {
          body(28, 40, '#831843');
          ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.moveTo(-18, -40); ctx.lineTo(0, -50); ctx.lineTo(18, -40); ctx.lineTo(0, -34); ctx.closePath(); ctx.fill();
          glow(0, -54, 3.5, '#f9a8d4'); win(-5, -28); win(4, -18);
          break;
        }
        case 'fleetcmd': {
          body(24, 36, '#164e63');
          ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.5;
          const a = Math.sin(t / 1200) * 0.5 - Math.PI / 2;
          ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(Math.cos(a) * 22, -36 + Math.sin(a) * 22); ctx.stroke();
          ctx.beginPath(); ctx.arc(Math.cos(a) * 22, -36 + Math.sin(a) * 22, 6, a - 1, a + 1); ctx.stroke();
          win(-4, -22);
          break;
        }
        case 'embassy': {
          body(34, 34, '#78350f');
          ctx.fillStyle = '#92400e'; ctx.fillRect(-20, -44, 10, 12); ctx.fillRect(10, -44, 10, 12);
          ctx.fillStyle = '#fde68a';
          ctx.beginPath(); ctx.moveTo(-20, -44); ctx.lineTo(-8, -44); ctx.lineTo(-14, -52); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(10, -44); ctx.lineTo(22, -44); ctx.lineTo(16, -52); ctx.closePath(); ctx.fill();
          glow(0, -38, 3, '#fde68a');
          break;
        }
        case 'observatory': {
          body(28, 28, '#1e293b');
          ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(0, -28, 13, Math.PI, 0); ctx.fill();
          ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(2, -34); ctx.lineTo(22, -46); ctx.stroke();
          glow(22, -46, 3, '#93c5fd');
          break;
        }
        default: body(26, 26, col);
      }

      if (constructing) {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5;
        ctx.strokeRect(-22, -52, 44, 52);
        ctx.beginPath(); ctx.moveTo(-22, -52); ctx.lineTo(22, 0); ctx.moveTo(22, -52); ctx.lineTo(-22, 0); ctx.stroke();
        ctx.globalAlpha = 1;
        // progress bar
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(-24, -64, 48, 7);
        ctx.fillStyle = '#4ade80'; ctx.fillRect(-23, -63, 46 * Math.max(0, Math.min(1, prog)), 5);
      }
      ctx.restore();
    };

    const drawShip = (sx: number, sy: number, t: number, hue: string) => {
      ctx.save(); ctx.translate(sx, sy);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -6); ctx.lineTo(-14, 0); ctx.lineTo(-10, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = hue; ctx.beginPath(); ctx.arc(2, 0, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(-22 - Math.sin(t / 60) * 3, 0); ctx.lineTo(-14, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const animated = animRef.current;
      if (!animated && now - lastFrame < 500) return;
      lastFrame = now;
      const s = stateRef.current;
      const c = camRef.current;
      const r = canvas.getBoundingClientRect();
      const W = r.width, H = r.height;
      if (W === 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);

      // sky-space backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#050816'); sky.addColorStop(0.45, '#0b1030'); sky.addColorStop(1, '#13102e');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      const t = animated ? now : 1000;
      // stars (deterministic)
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 70; i++) {
        const sx = ((i * 173 + 41) % 1000) / 1000 * W;
        const sy = ((i * 311 + 77) % 1000) / 1000 * H * 0.55;
        const tw = animated ? 0.4 + 0.6 * Math.abs(Math.sin(t / 900 + i)) : 0.8;
        ctx.globalAlpha = tw * 0.8;
        ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.3, i % 7 === 0 ? 2.4 : 1.3);
      }
      ctx.globalAlpha = 1;
      // two moons / planet
      ctx.fillStyle = '#c4b5fd'; ctx.beginPath(); ctx.arc(W * 0.84, H * 0.14, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ddd6fe'; ctx.beginPath(); ctx.arc(W * 0.84 - 6, H * 0.14 - 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(196,181,253,0.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(W * 0.84, H * 0.14, 34, 9, -0.4, 0, Math.PI * 2); ctx.stroke();

      ctx.translate(W / 2 + c.x, H / 2 + c.y);
      ctx.scale(c.zoom, c.zoom);

      // ground blob shadow under island
      const center = iso(GRID / 2 - 0.5, GRID / 2 - 0.5);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(center.sx, center.sy + 40, GRID * TW * 0.52, GRID * TH * 0.52, 0, 0, Math.PI * 2); ctx.fill();

      // tiles
      for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
        const { sx, sy } = iso(x, y);
        const terr = tileAt(s, x, y);
        const [c1, c2] = TERRAIN_COLORS[terr];
        const grad = ctx.createLinearGradient(sx, sy - TH / 2, sx, sy + TH / 2);
        grad.addColorStop(0, c1); grad.addColorStop(1, c2);
        diamond(sx, sy, TW / 2, TH / 2);
        ctx.fillStyle = grad; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1; ctx.stroke();
        // terrain decor
        if (terr === 'forest') {
          ctx.fillStyle = '#052e16';
          [[-10, -2], [6, 3]].forEach(([dx, dy]) => {
            ctx.beginPath(); ctx.arc(sx + dx, sy + dy - 6, 7, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.arc(sx + dx - 2, sy + dy - 8, 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#052e16';
          });
        } else if (terr === 'mountain') {
          ctx.fillStyle = '#78716c';
          ctx.beginPath(); ctx.moveTo(sx - 14, sy + 4); ctx.lineTo(sx, sy - 18); ctx.lineTo(sx + 14, sy + 4); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#e7e5e4';
          ctx.beginPath(); ctx.moveTo(sx - 5, sy - 9); ctx.lineTo(sx, sy - 18); ctx.lineTo(sx + 5, sy - 9); ctx.closePath(); ctx.fill();
        } else if (terr === 'crystal') {
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath(); ctx.moveTo(sx - 3, sy + 2); ctx.lineTo(sx, sy - 13); ctx.lineTo(sx + 4, sy + 2); ctx.closePath(); ctx.fill();
        } else if (terr === 'ruin') {
          ctx.fillStyle = '#a8a29e'; ctx.fillRect(sx - 9, sy - 12, 5, 14); ctx.fillRect(sx + 4, sy - 8, 5, 10);
        } else if (terr === 'water') {
          ctx.strokeStyle = 'rgba(125,211,252,0.7)'; ctx.lineWidth = 1.6;
          const off = animated ? Math.sin(t / 700 + x + y) * 2 : 0;
          ctx.beginPath(); ctx.moveTo(sx - 12, sy + off); ctx.quadraticCurveTo(sx, sy - 4 + off, sx + 12, sy + off); ctx.stroke();
        } else if (terr === 'volcano') {
          ctx.fillStyle = '#450a0a'; ctx.beginPath(); ctx.moveTo(sx - 15, sy + 3); ctx.lineTo(sx, sy - 15); ctx.lineTo(sx + 15, sy + 3); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.ellipse(sx, sy - 13, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
        } else if (terr === 'snow') {
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath(); ctx.arc(sx - 6, sy - 3, 2, 0, Math.PI * 2); ctx.arc(sx + 5, sy + 2, 1.6, 0, Math.PI * 2); ctx.fill();
        } else if (terr === 'alien') {
          const glowPh = animated ? 0.6 + 0.4 * Math.sin(t / 500 + x * 2 + y) : 0.8;
          ctx.fillStyle = `rgba(217,70,239,${glowPh})`;
          ctx.beginPath(); ctx.arc(sx, sy - 4, 3, 0, Math.PI * 2); ctx.fill();
        }
      }

      // selection / hover / placement highlight
      const hover = hoverRef.current;
      if (hover && hover.x >= 0 && hover.x < GRID && hover.y >= 0 && hover.y < GRID) {
        const { sx, sy } = iso(hover.x, hover.y);
        const occupied = s.buildings.some((b) => b.x === hover.x && b.y === hover.y);
        const ok = placeRef.current ? (!occupied && isBuildableTerrain(tileAt(s, hover.x, hover.y))) : true;
        diamond(sx, sy, TW / 2, TH / 2);
        ctx.fillStyle = placeRef.current ? (ok ? 'rgba(74,222,128,0.35)' : 'rgba(248,113,113,0.4)') : 'rgba(255,255,255,0.14)';
        ctx.fill();
        ctx.strokeStyle = placeRef.current ? (ok ? '#4ade80' : '#f87171') : '#ffffff';
        ctx.lineWidth = 2; ctx.stroke();
        if (placeRef.current && ok) {
          ctx.globalAlpha = 0.65;
          drawBuilding(sx, sy, placeRef.current, 1, false, 1, t);
          ctx.globalAlpha = 1;
        }
      }

      // buildings sorted by depth
      const sorted = [...s.buildings].sort((a, b) => (a.x + a.y) - (b.x + b.y));
      for (const b of sorted) {
        const { sx, sy } = iso(b.x, b.y);
        if (b.uid === selRef.current) {
          diamond(sx, sy, TW / 2, TH / 2);
          const pulse = animated ? 0.7 + 0.3 * Math.sin(t / 250) : 1;
          ctx.strokeStyle = `rgba(250,204,21,${pulse})`; ctx.lineWidth = 3; ctx.stroke();
        }
        const constructing = b.status === 'constructing';
        let prog = 1;
        if (constructing) {
          const total = buildSeconds(b.typeId, b.level) * 1000;
          prog = total > 0 ? 1 - Math.max(0, b.endsAt - Date.now()) / total : 1;
        }
        drawBuilding(sx, sy, b.typeId, b.level, constructing, prog, t);
        // name label for selected / core
        if (b.uid === selRef.current || b.typeId === 'core') {
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          const label = `${buildingDef(b.typeId).name} Lv.${b.level}`;
          const wTxt = ctx.measureText(label).width + 12;
          ctx.fillStyle = 'rgba(5,8,22,0.78)';
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') ctx.roundRect(sx - wTxt / 2, sy - (b.typeId === 'core' ? 108 : 78), wTxt, 17, 8); else ctx.rect(sx - wTxt / 2, sy - (b.typeId === 'core' ? 108 : 78), wTxt, 17);
          ctx.fill();
          ctx.fillStyle = '#e0f2fe'; ctx.fillText(label, sx, sy - (b.typeId === 'core' ? 108 : 78) + 12);
        }
      }

      // ---- living citizens / workers ----
      const pop = Math.min(26, population(s) + 4);
      const walkers = walkersRef.current;
      while (walkers.length < pop) {
        const kinds: Walker['kind'][] = ['citizen', 'citizen', 'worker', 'scientist', 'soldier'];
        walkers.push({
          x: 7 + Math.random() * 2, y: 7 + Math.random() * 2, tx: 7, ty: 7,
          speed: 0.5 + Math.random() * 0.8, color: ['#fca5a5', '#93c5fd', '#86efac', '#fde68a', '#d8b4fe'][Math.floor(Math.random() * 5)],
          kind: kinds[Math.floor(Math.random() * kinds.length)], phase: Math.random() * Math.PI * 2,
        });
      }
      if (animated) {
        for (const wk of walkers) {
          if (Math.hypot(wk.tx - wk.x, wk.ty - wk.y) < 0.08 || (Math.random() < 0.002)) {
            wk.tx = Math.max(1, Math.min(GRID - 2, Math.round(wk.x + (Math.random() * 4 - 2))));
            wk.ty = Math.max(1, Math.min(GRID - 2, Math.round(wk.y + (Math.random() * 4 - 2))));
            if (s.buildings.some((b) => b.x === wk.tx && b.y === wk.ty)) { wk.tx = 7; wk.ty = 8; }
          }
          const dx = wk.tx - wk.x, dy = wk.ty - wk.y, d = Math.hypot(dx, dy) || 1;
          const step = (wk.speed * 0.016) / d;
          wk.x += dx * step; wk.y += dy * step;
        }
      }
      const drawPerson = (gx: number, gy: number, color: string, phase: number, hat: string) => {
        const p = iso(gx, gy);
        const bob = animated ? Math.abs(Math.sin(t / 180 + phase)) * 2.2 : 0;
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(p.sx, p.sy - 10 - bob, 3.2, 0, Math.PI * 2); ctx.fill(); // head
        ctx.fillRect(p.sx - 3, p.sy - 8 - bob, 6, 8); // body
        if (hat === 'worker') { ctx.fillStyle = '#facc15'; ctx.fillRect(p.sx - 3.5, p.sy - 13 - bob, 7, 2.4); }
        if (hat === 'scientist') { ctx.fillStyle = '#fff'; ctx.fillRect(p.sx - 2.5, p.sy - 13.5 - bob, 5, 3); }
        if (hat === 'soldier') { ctx.fillStyle = '#334155'; ctx.fillRect(p.sx - 3.5, p.sy - 13 - bob, 7, 3); }
        // legs scissor
        const legSwing = animated ? Math.sin(t / 140 + phase) * 3 : 0;
        ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(p.sx - 1.5, p.sy - bob); ctx.lineTo(p.sx - 1.5 + legSwing, p.sy + 3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p.sx + 1.5, p.sy - bob); ctx.lineTo(p.sx + 1.5 - legSwing, p.sy + 3); ctx.stroke();
      };
      const sortedWalkers = [...walkers].sort((a, b) => (a.x + a.y) - (b.x + b.y));
      for (const wk of sortedWalkers) drawPerson(wk.x, wk.y, wk.color, wk.phase, wk.kind);

      // drones above buildings
      if (animated) {
        const drones = 3;
        for (let i = 0; i < drones; i++) {
          const bx = 6 + i * 2, by = 6 + (i % 2) * 2;
          const p = iso(bx, by);
          const dxp = p.sx + Math.sin(t / 700 + i * 2.1) * 30;
          const dyp = p.sy - 55 + Math.cos(t / 900 + i) * 8;
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.ellipse(dxp, dyp, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(226,232,240,0.8)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(dxp - 9, dyp - 3); ctx.lineTo(dxp + 9, dyp - 3); ctx.stroke();
          ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(dxp, dyp, 1.6, 0, Math.PI * 2); ctx.fill();
        }
        // periodic starship flyby
        const flyCycle = (t / 14000) % 1;
        if (flyCycle < 0.45) {
          const fx = -200 + flyCycle * (W / Math.max(0.3, c.zoom) + 400);
          drawShip(fx, center.sy - 180 + Math.sin(t / 500) * 8, t, '#22d3ee');
        }
        // ambient fireflies / spores
        ctx.fillStyle = '#fde68a';
        for (let i = 0; i < 26; i++) {
          const fx = Math.sin(t / 1100 + i * 1.7) * 260 + (i * 53) % 480 - 240;
          const fy = Math.cos(t / 1300 + i * 2.3) * 90 + (i * 37) % 220 - 60;
          ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t / 600 + i));
          ctx.beginPath(); ctx.arc(fx + center.sx * 0.2, fy + center.sy * 0.4, 1.7, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        // weather: rain bands for a slice of each minute
        if ((now / 20000) % 4 < 1) {
          ctx.strokeStyle = 'rgba(147,197,253,0.35)'; ctx.lineWidth = 1;
          ctx.beginPath();
          for (let i = 0; i < 60; i++) {
            const rx = ((i * 97 + now / 3) % 900) - 450 + center.sx * 0.3;
            const ry = ((i * 57 + now / 1.4) % 500) - 160;
            ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 12);
          }
          ctx.stroke();
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // day/night tint (90s cycle)
      if (animated) {
        const phase = (now / 90000) % 1;
        const night = Math.max(0, Math.sin(phase * Math.PI * 2 - Math.PI / 2)); // 0..1
        if (night > 0.25) {
          ctx.fillStyle = `rgba(10,16,48,${(night - 0.25) * 0.32})`;
          ctx.fillRect(0, 0, W, H);
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { force((n) => n + 1); }, [state]);

  const localPos = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };

  return (
    <div ref={wrapRef} className="map-wrap">
      <canvas
        ref={canvasRef}
        className="map-canvas"
        style={{ cursor: placingTypeId ? 'crosshair' : 'grab', touchAction: 'none' }}
        onPointerDown={(e) => {
          canvasRef.current!.setPointerCapture(e.pointerId);
          const p = localPos(e);
          dragRef.current = { sx: p.x, sy: p.y, cx: cam.x, cy: cam.y, moved: false };
        }}
        onPointerMove={(e) => {
          const p = localPos(e);
          hoverRef.current = toGrid(p.x, p.y, p.w, p.h);
          const d = dragRef.current;
          if (d) {
            const dx = p.x - d.sx, dy = p.y - d.sy;
            if (Math.hypot(dx, dy) > 6) d.moved = true;
            if (d.moved) setCam((c) => ({ ...c, x: d.cx + dx, y: d.cy + dy }));
          }
        }}
        onPointerUp={(e) => {
          const d = dragRef.current; dragRef.current = null;
          if (!d || d.moved) return;
          const p = localPos(e);
          const g = toGrid(p.x, p.y, p.w, p.h);
          if (g.x >= 0 && g.x < GRID && g.y >= 0 && g.y < GRID) onTile(g.x, g.y);
        }}
        onWheel={(e) => {
          const delta = e.deltaY < 0 ? 1.1 : 0.9;
          setCam((c) => ({ ...c, zoom: Math.max(0.45, Math.min(1.9, c.zoom * delta)) }));
        }}
        onPointerLeave={() => { hoverRef.current = null; }}
      />
      <div className="map-controls">
        <button title="Zoom in" onClick={() => setCam((c) => ({ ...c, zoom: Math.min(1.9, c.zoom * 1.2) }))}>＋</button>
        <button title="Zoom out" onClick={() => setCam((c) => ({ ...c, zoom: Math.max(0.45, c.zoom * 0.83) }))}>－</button>
        <button title="Reset camera" onClick={() => setCam({ x: 0, y: 60, zoom: 0.85 })}>⌂</button>
      </div>
      {placingTypeId && (
        <div className="map-placing-banner">Placing <b>{buildingDef(placingTypeId).name}</b> — click a free glowing tile. ESC / ✕ to cancel.</div>
      )}
    </div>
  );
}
