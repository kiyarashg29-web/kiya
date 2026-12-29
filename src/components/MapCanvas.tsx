import { useEffect, useRef, useState } from 'react';
import { buildingDef } from '../game/data';
import { buildSeconds, DISTRICT_FAMILIES, districtBonusMap, isBuildableTerrain, mulberry32, population, tileAt } from '../game/engine';
import type { GameState, GraphicsQuality, TerrainKind } from '../game/types';
import { GRID } from '../game/types';
import { phase01, safeArc, safeEllipse, safeRadialGradient, sanitizeRadius, visualTier } from '../game/canvasSafe';

/**
 * MULTIVERSE WAR — Premium 2.5D isometric renderer (graphics overhaul v2).
 * Gameplay logic lives in src/game/engine.ts; this module ONLY consumes
 * GameState and draws it: layered pre-rendered terrain textures, cliff-skirt
 * island diorama, roads, animated water/waterfalls, per-building multi-layer
 * architecture that visibly evolves with level, smooth characters, a full
 * day/night lighting model with additive light pools, weather, fog and
 * adaptive quality scaling. No gameplay decisions happen here.
 */

const TW = 84;
const TH = 42;

const TERRAIN_TINTS: Record<TerrainKind, [string, string]> = {
  grass: ['#2e7d46', '#1d5c33'], forest: ['#1c5a36', '#123f27'], mountain: ['#6b6259', '#4a423c'],
  crystal: ['#1d5f7a', '#14465c'], ruin: ['#5c554d', '#3f3833'], water: ['#0e5d8f', '#084a73'],
  volcano: ['#8f2b1d', '#641c12'], snow: ['#a8d8f0', '#7fb8dd'], alien: ['#5b2ea6', '#3c1a73'],
};

const DISTRICT_COLORS: Record<string, string> = {
  energy: '#facc15', industry: '#fb923c', commerce: '#4ade80', residential: '#f9a8d4',
  science: '#38bdf8', military: '#f87171', orbital: '#a78bfa',
};

const QUALITY_CFG: Record<GraphicsQuality, { dpr: number; decor: number; particles: number; pools: boolean; fog: boolean; glints: boolean; shadows: boolean }> = {
  low: { dpr: 1, decor: 0, particles: 0, pools: false, fog: false, glints: false, shadows: false },
  medium: { dpr: 1.5, decor: 1, particles: 14, pools: true, fog: false, glints: true, shadows: true },
  high: { dpr: 2, decor: 2, particles: 30, pools: true, fog: true, glints: true, shadows: true },
  ultra: { dpr: 2, decor: 3, particles: 55, pools: true, fog: true, glints: true, shadows: true },
};

function hash2(x: number, y: number, s = 0): number {
  let n = (x * 374761393 + y * 668265263 + s * 974634) | 0;
  n = Math.imul(n ^ (n >> 13), 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function clamp(v: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, v)); }
function parseColor(c: string): [number, number, number] {
  // Accepts '#rrggbb' AND 'rgb(r,g,b)' — mixHex() returns rgb() strings, and
  // feeding one back into a hex-only parser yields NaN, which makes
  // CanvasGradient.addColorStop() THROW and blank the whole city. Never again.
  if (c.startsWith('#')) {
    return [parseInt(c.slice(1, 3), 16) || 0, parseInt(c.slice(3, 5), 16) || 0, parseInt(c.slice(5, 7), 16) || 0];
  }
  const m = c.match(/\d+/g);
  if (m && m.length >= 3) return [Number(m[0]) || 0, Number(m[1]) || 0, Number(m[2]) || 0];
  return [255, 255, 255];
}
function mixHex(h1: string, h2: string, t: number): string {
  const a = parseColor(h1), b = parseColor(h2);
  const tt = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(lerp(a[0], b[0], tt))},${Math.round(lerp(a[1], b[1], tt))},${Math.round(lerp(a[2], b[2], tt))})`;
}
function rgba(hex: string, alpha: number): string {
  const [r, g, b] = parseColor(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

/* -------------------- pre-rendered terrain textures -------------------- */

type TextureSet = Record<TerrainKind, HTMLCanvasElement[]> & { road: HTMLCanvasElement[] };

function makeTileTexture(kind: TerrainKind, variant: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 168; c.height = 84;
  const ctx = c.getContext('2d')!;
  const [c1, c2] = TERRAIN_TINTS[kind];
  const g = ctx.createLinearGradient(0, 0, 0, 84);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 168, 84);
  const rnd = mulberry32(kind.length * 977 + variant * 131 + kind.charCodeAt(0) * 57);
  // mottled patches
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 168, y = rnd() * 84, r = 6 + rnd() * 22;
    const rg = safeRadialGradient(ctx, x, y, 0, x, y, r, 'radialGradient:78');
    const light = rnd() > 0.5;
    rg.addColorStop(0, light ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.14)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); safeArc(ctx, x, y, r, 0, Math.PI * 2, 'arc:83'); ctx.fill();
  }
  if (kind === 'grass' || kind === 'forest') {
    ctx.strokeStyle = 'rgba(180,255,190,0.5)'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 46; i++) {
      const x = rnd() * 168, y = 20 + rnd() * 60;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 2, y - 5 - rnd() * 4, x + (rnd() * 6 - 3), y - 7 - rnd() * 5); ctx.stroke();
    }
    for (let i = 0; i < 7; i++) { // tiny flowers
      ctx.fillStyle = ['#fda4af', '#fde68a', '#ffffff'][Math.floor(rnd() * 3)];
      ctx.beginPath(); safeArc(ctx, rnd() * 168, 24 + rnd() * 52, 1.8, 0, Math.PI * 2, 'arc:93'); ctx.fill();
    }
  } else if (kind === 'mountain' || kind === 'ruin' || kind === 'volcano') {
    ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1.3;
    for (let i = 0; i < 9; i++) { // cracks
      let x = rnd() * 168, y = rnd() * 60;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 4; j++) { x += rnd() * 18 - 6; y += rnd() * 10; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    for (let i = 0; i < 18; i++) { ctx.beginPath(); safeArc(ctx, rnd() * 168, rnd() * 84, 2 + rnd() * 4, 0, Math.PI * 2, 'arc:104'); ctx.fill(); }
  } else if (kind === 'crystal' || kind === 'alien') {
    ctx.fillStyle = kind === 'crystal' ? 'rgba(103,232,249,0.35)' : 'rgba(240,171,252,0.4)';
    for (let i = 0; i < 22; i++) {
      ctx.beginPath(); safeArc(ctx, rnd() * 168, rnd() * 84, 1 + rnd() * 2.4, 0, Math.PI * 2, 'arc:108'); ctx.fill();
    }
  } else if (kind === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 30; i++) { ctx.beginPath(); safeArc(ctx, rnd() * 168, rnd() * 84, 1 + rnd() * 1.8, 0, Math.PI * 2, 'arc:112'); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 8; i++) { const x = rnd() * 168, y = rnd() * 84; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke(); }
  } else if (kind === 'water') {
    ctx.strokeStyle = 'rgba(170,225,255,0.20)'; ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const y = 10 + rnd() * 66, x = rnd() * 120;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 20, y - 3, x + 44, y); ctx.stroke();
    }
  }
  return c;
}

function makeRoadTexture(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 168; c.height = 84;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 84);
  g.addColorStop(0, '#9a7c55'); g.addColorStop(1, '#7a5f3e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 168, 84);
  const rnd = mulberry32(4242);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 40; i++) { ctx.beginPath(); safeEllipse(ctx, rnd() * 168, rnd() * 84, 2 + rnd() * 5, 1 + rnd() * 2, rnd() * 3, 0, Math.PI * 2, 'ellipse:133'); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,240,200,0.20)';
  for (let i = 0; i < 26; i++) { ctx.beginPath(); safeArc(ctx, rnd() * 168, rnd() * 84, 1 + rnd() * 2, 0, Math.PI * 2, 'arc:135'); ctx.fill(); }
  // plank lines across the path
  ctx.strokeStyle = 'rgba(60,40,20,0.35)'; ctx.lineWidth = 2;
  for (let x = 18; x < 168; x += 30) { ctx.beginPath(); ctx.moveTo(x, 6); ctx.lineTo(x, 78); ctx.stroke(); }
  return c;
}

function makeTextures(): TextureSet {
  const kinds = Object.keys(TERRAIN_TINTS) as TerrainKind[];
  const set = {} as TextureSet;
  for (const k of kinds) set[k] = [0, 1, 2].map((v) => makeTileTexture(k, v));
  set.road = [makeRoadTexture()];
  return set;
}

const ROAD_TILES = new Set<string>();
for (let i = 1; i < GRID - 1; i++) {
  ROAD_TILES.add(`${i},8`); ROAD_TILES.add(`8,${i}`);
  ROAD_TILES.add(`${i},4`); ROAD_TILES.add(`4,${i}`);
}

interface Walker {
  x: number; y: number; tx: number; ty: number; speed: number; color: string;
  kind: 'citizen' | 'worker' | 'scientist' | 'soldier' | 'robot'; phase: number; pause: number; rest: number;
}

interface Props {
  state: GameState;
  selectedUid: string | null;
  placingTypeId: string | null;
  animations: boolean;
  quality: GraphicsQuality;
  onTile: (x: number, y: number) => void;
}

export default function MapCanvas({ state, selectedUid, placingTypeId, animations, quality, onTile }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const camCur = useRef({ x: 0, y: -252, zoom: 0.8 });
  const camTgt = useRef({ x: 0, y: -252, zoom: 0.8 });
  const stateRef = useRef(state); stateRef.current = state;
  const selRef = useRef(selectedUid); selRef.current = selectedUid;
  const placeRef = useRef(placingTypeId); placeRef.current = placingTypeId;
  const animRef = useRef(animations); animRef.current = animations;
  const qualityRef = useRef(quality); qualityRef.current = quality;
  const dragRef = useRef<{ sx: number; sy: number; tx: number; ty: number; moved: boolean } | null>(null);
  const hoverRef = useRef<{ x: number; y: number } | null>(null);
  const walkersRef = useRef<Walker[]>([]);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ d: number; zoom: number } | null>(null);
  const perfRef = useRef({ ema: 16, scale: 1 });
  const texturesRef = useRef<TextureSet | null>(null);
  const [, setTickRender] = useState(0);
  const [ready, setReady] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const readyRef = useRef(false);
  const errRef = useRef<string | null>(null);
  const vehiclesRef = useRef<{ axis: 'x' | 'y'; pos: number; dir: number; speed: number; color: string }[]>([]);
  const skyImgRef = useRef<HTMLImageElement | null>(null); // v7 generated sky panorama, loaded once
  const prevStatusRef = useRef(new Map<string, string>());
  const burstsRef = useRef<{ x: number; y: number; t0: number; color: string; big: boolean }[]>([]);

  const iso = (x: number, y: number) => ({ sx: (x - y) * (TW / 2), sy: (x + y) * (TH / 2) });
  const toGrid = (mx: number, my: number, w: number, h: number) => {
    const c = camCur.current;
    const wx = (mx - w / 2 - c.x) / c.zoom;
    const wy = (my - h / 2 - c.y) / c.zoom;
    const gx = (wx / (TW / 2) + wy / (TH / 2)) / 2;
    const gy = (wy / (TH / 2) - wx / (TW / 2)) / 2;
    return { x: Math.round(gx), y: Math.round(gy) };
  };

  /* cinematic camera: glide to newly selected building */
  const firstSel = useRef(true);
  useEffect(() => {
    if (firstSel.current) { firstSel.current = false; return; }
    if (!selectedUid) return;
    const b = stateRef.current.buildings.find((x) => x.uid === selectedUid);
    if (!b) return;
    const { sx, sy } = iso(b.x, b.y);
    const t = camTgt.current;
    t.zoom = clamp(Math.max(t.zoom, 0.85), 0.5, 1.6);
    t.x = clamp(-sx * t.zoom, -900, 900);
    t.y = clamp(-sy * t.zoom + 30, -700, 700);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUid]);

  useEffect(() => { setTickRender((n) => n + 1); }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    if (!texturesRef.current) texturesRef.current = makeTextures();
    const TEX = texturesRef.current;
    let raf = 0;
    let lastFrame = 0;
    let lastNow = performance.now();

    const resize = () => {
      const r = wrapRef.current?.getBoundingClientRect();
      if (!r) return;
      const dpr = Math.min(QUALITY_CFG[qualityRef.current].dpr, window.devicePixelRatio || 1);
      canvas.width = Math.max(2, Math.round(r.width * dpr));
      canvas.height = Math.max(2, Math.round(r.height * dpr));
      canvas.style.width = `${r.width}px`; canvas.style.height = `${r.height}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (wrapRef.current) ro.observe(wrapRef.current);

    const clampTgt = () => {
      const tg = camTgt.current;
      const mx = GRID * TW * tg.zoom * 0.72;
      const my = GRID * TH * tg.zoom * 0.85 + 160;
      tg.x = clamp(tg.x, -mx, mx); tg.y = clamp(tg.y, -my, my);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const cur = camCur.current, tgt = camTgt.current;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const newZoom = clamp(tgt.zoom * factor, 0.42, 2.1);
      // keep the world point under the cursor fixed (uses target pan)
      const wx = (mx - r.width / 2 - tgt.x) / tgt.zoom;
      const wy = (my - r.height / 2 - tgt.y) / tgt.zoom;
      tgt.zoom = newZoom;
      tgt.x = mx - r.width / 2 - wx * newZoom;
      tgt.y = my - r.height / 2 - wy * newZoom;
      clampTgt();
      void cur;
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const diamond = (cx: number, cy: number, hw: number, hh: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - hh); ctx.lineTo(cx + hw, cy); ctx.lineTo(cx, cy + hh); ctx.lineTo(cx - hw, cy);
      ctx.closePath();
    };

    /* ------------------------- building painter ------------------------- */
    const drawBuilding = (bx: number, by: number, typeId: string, level: number, constructing: boolean, prog: number, t: number, night: number, q: typeof QUALITY_CFG.high) => {
      const def = buildingDef(typeId);
      const col = def.color;
      const scale = typeId === 'core' ? 1.42 : 1;
      const hMul = 1 + Math.min(0.38, (level - 1) * 0.05); // buildings visibly grow with upgrades
      const gold = level >= 8;
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(scale, scale);

      const winCol = night > 0.4 ? '#fde68a' : 'rgba(147,211,253,0.75)';
      const glowDot = (x: number, y: number, r: number, c1: string, a = 0.9) => {
        const g = safeRadialGradient(ctx, x, y, 0, x, y, r * 3.2, 'radialGradient:287');
        g.addColorStop(0, rgba(c1.startsWith('#') ? c1 : '#ffffff', a));
        g.addColorStop(0.35, rgba(c1.startsWith('#') ? c1 : '#ffffff', a * 0.35));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g; ctx.beginPath(); safeArc(ctx, x, y, r * 3.2, 0, Math.PI * 2, 'arc:292'); ctx.fill();
        ctx.restore();
      };
      const beacon = (x: number, y: number, c1 = '#f87171') => {
        if (Math.sin(t / 280 + x) > 0.2) glowDot(x, y, 2.4, c1, 0.95);
      };
      const base = (trim = true) => {
        diamond(0, 0, TW * 0.44, TH * 0.44);
        const g = ctx.createLinearGradient(0, -TH / 2, 0, TH / 2);
        g.addColorStop(0, constructing ? '#8a8178' : '#3a3f4a'); g.addColorStop(1, constructing ? '#6b6258' : '#23262f');
        ctx.fillStyle = g; ctx.fill();
        ctx.strokeStyle = trim ? (gold ? '#fbbf24' : rgba(col, 0.75)) : 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1.6; ctx.stroke();
        // corner runway lights
        [[-TW * 0.34, 0], [TW * 0.34, 0], [0, -TH * 0.34], [0, TH * 0.34]].forEach(([x, y], i) => {
          ctx.fillStyle = Math.sin(t / 500 + i * 1.7) > 0 ? col : 'rgba(255,255,255,0.35)';
          ctx.beginPath(); safeArc(ctx, x, y, 1.8, 0, Math.PI * 2, 'arc:308'); ctx.fill();
        });
      };
      const box = (w: number, h: number, front: string, side?: string, top?: string, dx = 0, dy = 0) => {
        const ox = w * 0.2, oy = -h * 0.13;
        ctx.fillStyle = side ?? shade(front, -34);
        ctx.beginPath(); ctx.moveTo(dx + w / 2, dy); ctx.lineTo(dx + w / 2 + ox, dy + oy); ctx.lineTo(dx + w / 2 + ox, dy - h + oy); ctx.lineTo(dx + w / 2, dy - h); ctx.closePath(); ctx.fill();
        ctx.fillStyle = top ?? shade(front, 26);
        ctx.beginPath(); ctx.moveTo(dx - w / 2, dy - h); ctx.lineTo(dx - w / 2 + ox, dy - h + oy); ctx.lineTo(dx + w / 2 + ox, dy - h + oy); ctx.lineTo(dx + w / 2, dy - h); ctx.closePath(); ctx.fill();
        ctx.fillStyle = front;
        ctx.fillRect(dx - w / 2, dy - h, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(dx - w / 2, dy - h, w, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.20)'; ctx.fillRect(dx - w / 2, dy - 6, w, 6);
      };
      const shade = (hex: string, amt: number): string => {
        if (!hex.startsWith('#')) return hex;
        const [r, g, b] = parseColor(hex);
        const f = (v: number) => clamp(v + amt, 0, 255);
        return `rgb(${f(r)},${f(g)},${f(b)})`;
      };
      const wins = (x0: number, y0: number, cols: number, rows: number, gapX = 8, gapY = 9) => {
        ctx.fillStyle = winCol;
        for (let rI = 0; rI < rows; rI++) for (let cI = 0; cI < cols; cI++) {
          if (hash2(x0 + cI * 3, y0 + rI * 7 + level, 5) < 0.22) continue;
          ctx.fillRect(x0 + cI * gapX, y0 + rI * gapY, 3.4, 4.4);
        }
      };
      const antenna = (x: number, y: number, h = 16) => {
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
        beacon(x, y - h);
      };
      const annex = (side: 1 | -1, hgt: number, c1: string) => {
        box(15, hgt, c1, undefined, undefined, side * 21, 0);
      };

      base();

      switch (typeId) {
        case 'core': {
          const H = 58 * hMul;
          box(36, H * 0.62, '#2b3a55');
          if (level >= 3) annex(-1, 20, '#34465f');
          if (level >= 3) annex(1, 26, '#2f4258');
          // central spire
          ctx.fillStyle = '#3b5173';
          ctx.beginPath(); ctx.moveTo(-11, -H * 0.6); ctx.lineTo(0, -H); ctx.lineTo(11, -H * 0.6); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#54749e';
          ctx.beginPath(); ctx.moveTo(0, -H); ctx.lineTo(11, -H * 0.6); ctx.lineTo(0, -H * 0.6); ctx.closePath(); ctx.fill();
          // glowing energy channels up the front
          ctx.save(); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = night > 0.3 ? 10 : 4;
          ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(-6, -H * 0.55); ctx.lineTo(0, -H * 0.92); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(6, -H * 0.55); ctx.lineTo(0, -H * 0.92); ctx.stroke();
          ctx.restore();
          // rotating holographic rings around spire
          for (let i = 0; i < 2; i++) {
            const rr = 17 + i * 7;
            const tilt = 0.42 + Math.sin(t / 900 + i * 1.9) * 0.12;
            ctx.strokeStyle = i ? 'rgba(168,85,247,0.85)' : 'rgba(34,211,238,0.9)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            safeEllipse(ctx, 0, -H * 0.72 - i * 8, rr, rr * tilt, Math.sin(t / 1400 + i) * 0.35, 0, Math.PI * 2, 'ellipse:370');
            ctx.stroke();
          }
          glowDot(0, -H, 5, '#22d3ee', 0.75 + Math.sin(t / 300) * 0.2);
          wins(-9, -H * 0.5, 3, 3);
          if (level >= 6) antenna(-14, -H * 0.62, 18);
          break;
        }
        case 'reactor': {
          const H = 34 * hMul;
          box(34, H * 0.55, '#57451a', undefined, undefined, 0, 0);
          // glass containment dome with plasma core
          ctx.save();
          ctx.fillStyle = 'rgba(125,211,252,0.20)';
          ctx.beginPath(); safeArc(ctx, 0, -H * 0.55, 17, Math.PI, 0, 'arc:384'); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(186,230,253,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.restore();
          const pulse = 0.75 + Math.sin(t / 260) * 0.25;
          glowDot(0, -H * 0.55 - 8, 8 * pulse, '#facc15', 0.95);
          ctx.fillStyle = '#fef08a'; ctx.beginPath(); safeArc(ctx, 0, -H * 0.55 - 8, 4.5 * pulse, 0, Math.PI * 2, 'arc:389'); ctx.fill();
          // rotating ring segments
          ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
          for (let i = 0; i < 3; i++) {
            const a0 = t / 520 + (i * Math.PI * 2) / 3;
            ctx.beginPath(); safeArc(ctx, 0, -H * 0.55 - 8, 13, a0, a0 + Math.PI * 0.8, 'arc:394'); ctx.stroke();
          }
          // twin cooling stacks with steam
          [-19, 19].forEach((dx) => {
            box(10, 26 * hMul, '#6b7280', undefined, undefined, dx, 0);
            ctx.fillStyle = 'rgba(226,232,240,0.5)';
            for (let i = 0; i < 3; i++) {
              const ph = phase01(t / 1100 + i / 3 + dx); // v5: signed % with dx=-19 made ph<0 -> arc radius -0.74303 crash
              ctx.beginPath(); safeArc(ctx, dx + ph * 6, -26 * hMul - 4 - ph * 16, 3 + ph * 5, 0, Math.PI * 2, 'arc:402'); ctx.fill();
            }
          });
          // ground conduits
          ctx.strokeStyle = 'rgba(250,204,21,0.8)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-34, 6); ctx.moveTo(22, 0); ctx.lineTo(34, 6); ctx.stroke();
          wins(-8, -14, 3, 1);
          break;
        }
        case 'extractor': {
          const H = 30 * hMul;
          box(28, H * 0.5, '#4b4237');
          // drill mast with animated spiral bit
          ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-10, -H * 0.45); ctx.lineTo(-10, -52 * hMul); ctx.moveTo(10, -H * 0.45); ctx.lineTo(10, -52 * hMul); ctx.moveTo(-10, -52 * hMul); ctx.lineTo(10, -52 * hMul); ctx.stroke();
          const spin = (t / 140) % 14;
          ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(0, -52 * hMul);
          for (let i = 0; i <= 5; i++) ctx.lineTo(Math.sin(i * 1.4 + spin) * 5, -52 * hMul + i * 7 * hMul);
          ctx.stroke();
          glowDot(0, -52 * hMul, 3, '#fb923c', 0.8);
          // ore pile + cart
          ctx.fillStyle = '#78716c';
          ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(-15, -9); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#44403c'; ctx.fillRect(9, -7, 13, 7);
          ctx.fillStyle = '#292524'; ctx.beginPath(); safeArc(ctx, 12, 0, 2.4, 0, Math.PI * 2, 'arc:428'); safeArc(ctx, 19, 0, 2.4, 0, Math.PI * 2, 'arc:428'); ctx.fill();
          if (level >= 4) annex(1, 14, '#57534e');
          break;
        }
        case 'crystal': {
          const flicker = 0.7 + Math.sin(t / 340) * 0.3;
          // ground rune circle
          ctx.strokeStyle = `rgba(34,211,238,${0.35 * flicker + night * 0.3})`; ctx.lineWidth = 2;
          ctx.beginPath(); safeEllipse(ctx, 0, 0, 26, 13, 0, 0, Math.PI * 2, 'ellipse:436'); ctx.stroke();
          const shard = (dx: number, h: number, w: number, c1: string, c2: string) => {
            const bobY = Math.sin(t / 800 + dx) * (dx === 0 ? 2.2 : 0.8);
            ctx.fillStyle = c1;
            ctx.beginPath(); ctx.moveTo(dx - w, bobY); ctx.lineTo(dx, -h + bobY); ctx.lineTo(dx + w, bobY); ctx.closePath(); ctx.fill();
            ctx.fillStyle = c2;
            ctx.beginPath(); ctx.moveTo(dx, -h + bobY); ctx.lineTo(dx + w, bobY); ctx.lineTo(dx, bobY); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.beginPath(); ctx.moveTo(dx, -h + bobY); ctx.lineTo(dx + w * 0.4, bobY - h * 0.25); ctx.lineTo(dx, bobY - h * 0.3); ctx.closePath(); ctx.fill();
          };
          const big = 36 * hMul;
          shard(-13, big * 0.62, 7, '#0e7490', '#155e75');
          shard(13, big * 0.75, 7, '#0891b2', '#0e7490');
          shard(0, big, 10, '#22d3ee', '#0ea5e9');
          if (level >= 5) { shard(-19, big * 0.4, 5, '#67e8f9', '#22d3ee'); shard(19, big * 0.45, 5, '#67e8f9', '#22d3ee'); }
          glowDot(0, -big * 0.55 + Math.sin(t / 800) * 2, 6, '#22d3ee', 0.55 * flicker + night * 0.4);
          // floating mini shards
          for (let i = 0; i < 3; i++) {
            const a = t / 700 + (i * Math.PI * 2) / 3;
            const fx = Math.cos(a) * 20, fy = -18 - Math.sin(a * 1.4) * 7 - i * 3;
            ctx.fillStyle = '#a5f3fc';
            ctx.beginPath(); ctx.moveTo(fx, fy - 5); ctx.lineTo(fx + 3, fy); ctx.lineTo(fx, fy + 5); ctx.lineTo(fx - 3, fy); ctx.closePath(); ctx.fill();
          }
          break;
        }
        case 'refinery': {
          const H = 28 * hMul;
          box(38, H, '#5b5348');
          if (level >= 3) annex(-1, 14, '#6b6154');
          // chimneys + smoke
          [-13, 10].forEach((dx, ci) => {
            ctx.fillStyle = '#44403c'; ctx.fillRect(dx - 4, -H - 18, 8, 20);
            ctx.fillStyle = '#292524'; ctx.fillRect(dx - 5, -H - 20, 10, 4);
            ctx.fillStyle = 'rgba(214,211,209,0.5)';
            for (let i = 0; i < 4; i++) {
              const ph = phase01(t / 1300 + i / 4 + ci * 0.37);
              ctx.beginPath(); safeArc(ctx, dx + ph * 12 - 3, -H - 24 - ph * 20, 3 + ph * 6, 0, Math.PI * 2, 'arc:472'); ctx.fill();
            }
          });
          // molten glow windows
          ctx.save();
          const mg = ctx.createLinearGradient(-14, -16, 14, -16);
          mg.addColorStop(0, 'rgba(249,115,22,0.25)'); mg.addColorStop(0.5, `rgba(251,146,60,${0.75 + Math.sin(t / 240) * 0.2})`); mg.addColorStop(1, 'rgba(249,115,22,0.25)');
          ctx.fillStyle = mg; ctx.fillRect(-14, -15, 28, 6);
          ctx.restore();
          glowDot(0, -12, 7, '#fb923c', 0.5 + night * 0.5);
          wins(-13, -H + 5, 4, 2);
          // pipe to side tank
          ctx.strokeStyle = '#78716c'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(19, -8); ctx.lineTo(30, -8); ctx.lineTo(30, -16); ctx.stroke();
          ctx.fillStyle = '#57534e'; ctx.fillRect(24, -20, 12, 20);
          break;
        }
        case 'vault': {
          const H = 24 * hMul;
          box(34, H, '#6b4a14');
          // dome vault with rotating spoke door
          ctx.fillStyle = '#b45309';
          ctx.beginPath(); safeArc(ctx, 0, -H, 16, Math.PI, 0, 'arc:494'); ctx.fill();
          ctx.fillStyle = '#92400e';
          ctx.beginPath(); safeArc(ctx, 0, -H, 11, Math.PI, 0, 'arc:496'); ctx.fill();
          ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
          ctx.beginPath(); safeArc(ctx, 0, -H - 4, 6, t / 1600, t / 1600 + Math.PI * 1.4, 'arc:498'); ctx.stroke();
          ctx.beginPath(); safeArc(ctx, 0, -H - 4, 3, t / 1600 + 2, t / 1600 + 5, 'arc:499'); ctx.stroke();
          glowDot(0, -H - 4, 3.5, '#facc15', 0.8);
          // corner turrets
          [-19, 19].forEach((dx) => { box(8, 16, '#78350f', undefined, undefined, dx, 0); beacon(dx, -18, '#fbbf24'); });
          if (level >= 6) antenna(0, -H - 16, 12);
          wins(-9, -13, 3, 1);
          break;
        }
        case 'habitat': {
          const home = (dx: number, r: number, c1: string, c2: string) => {
            ctx.fillStyle = c1;
            ctx.beginPath(); ctx.moveTo(dx - r, 0); ctx.lineTo(dx - r, -r * 0.7); safeArc(ctx, dx, -r * 0.7, r, Math.PI, 0, 'arc:510'); ctx.lineTo(dx + r, 0); ctx.closePath(); ctx.fill();
            ctx.fillStyle = c2;
            ctx.beginPath(); safeArc(ctx, dx, -r * 0.7, r * 0.96, Math.PI * 1.08, Math.PI * 1.62, 'arc:512'); ctx.lineTo(dx, -r * 0.7); ctx.closePath(); ctx.fill();
            ctx.fillStyle = winCol; ctx.fillRect(dx - 2.5, -r * 0.75, 5, 6);
            ctx.fillStyle = '#44403c'; ctx.fillRect(dx - 2, -5, 4, 5);
          };
          home(-17, 13, '#7d5a33', '#966f3f');
          home(1, 16, '#8a683f', '#a37c4c');
          home(19, 12, '#75603a', '#8f744a');
          if (level >= 6) home(-6, 9, '#86703f', '#9c8452');
          // garden lights path
          for (let i = -2; i <= 2; i++) glowDot(i * 11, 9, 1.6, '#fde68a', 0.35 + night * 0.55);
          break;
        }
        case 'lab': {
          const H = 46 * hMul;
          // glass tower: translucent panels over solid core
          box(22, H * 0.8, '#3b2a63');
          ctx.fillStyle = 'rgba(103,232,249,0.20)';
          ctx.fillRect(-11, -H * 0.8, 22, H * 0.8);
          ctx.strokeStyle = 'rgba(165,243,252,0.7)'; ctx.lineWidth = 1.4;
          for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-11, -H * 0.8 + i * H * 0.2); ctx.lineTo(11, -H * 0.8 + i * H * 0.2); ctx.stroke(); }
          // rotating scanner dish with light sweep
          const ang = Math.sin(t / 1100) * 0.7 - Math.PI / 2;
          ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(0, -H * 0.8); ctx.lineTo(Math.cos(ang) * 20, -H * 0.8 + Math.sin(ang) * 20); ctx.stroke();
          ctx.beginPath(); safeArc(ctx, Math.cos(ang) * 20, -H * 0.8 + Math.sin(ang) * 20, 6, ang - 1.1, ang + 1.1, 'arc:536'); ctx.stroke();
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.16 + night * 0.12;
          ctx.fillStyle = '#a78bfa';
          ctx.beginPath(); ctx.moveTo(0, -H * 0.8); ctx.lineTo(Math.cos(ang - 0.16) * 46, -H * 0.8 + Math.sin(ang - 0.16) * 46); ctx.lineTo(Math.cos(ang + 0.16) * 46, -H * 0.8 + Math.sin(ang + 0.16) * 46); ctx.closePath(); ctx.fill();
          ctx.restore();
          // orbiting holo cubes
          for (let i = 0; i < 3; i++) {
            const a = t / 900 + (i * Math.PI * 2) / 3;
            const fx = Math.cos(a) * 17, fy = -H * 0.45 + Math.sin(a * 2) * 5;
            ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 1.6;
            ctx.strokeRect(fx - 3.5, fy - 3.5, 7, 7);
          }
          glowDot(0, -H * 0.8, 4, '#a78bfa', 0.6 + night * 0.4);
          if (level >= 3) annex(1, 15, '#46336e');
          wins(-6, -H * 0.7, 2, 3);
          break;
        }
        case 'barracks': {
          const H = 30 * hMul;
          box(38, H, '#7f2323');
          // battlements
          ctx.fillStyle = '#991b1b';
          [-16, -6, 4, 14].forEach((dx) => ctx.fillRect(dx, -H - 8, 7, 9));
          // waving banner
          const wave = Math.sin(t / 180) * 2;
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.moveTo(0, -H - 16); ctx.quadraticCurveTo(8, -H - 14 + wave, 15, -H - 12 + wave); ctx.quadraticCurveTo(7, -H - 10 + wave, 0, -H - 8); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(0, -H - 2); ctx.lineTo(0, -H - 17); ctx.stroke();
          glowDot(0, -H - 12, 3, '#ef4444', 0.5);
          // shield emblem + gate
          ctx.fillStyle = '#fecaca';
          ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, -11); ctx.lineTo(5, -18); ctx.quadraticCurveTo(2, -21, 0, -22); ctx.quadraticCurveTo(-2, -21, -5, -18); ctx.lineTo(-6, -11); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#450a0a'; ctx.fillRect(-5, -7, 10, 7);
          if (level >= 4) { annex(-1, 15, '#8c2b2b'); annex(1, 15, '#8c2b2b'); }
          wins(-13, -H + 6, 4, 2);
          break;
        }
        case 'defense': {
          const H = 48 * hMul;
          box(20, H * 0.72, '#7c3312');
          if (level >= 3) annex(-1, 15, '#8a3d16');
          // rotating lance head tracking sweep
          const ang = -0.9 + Math.sin(t / 1500) * 0.45;
          const hx = Math.cos(ang) * 17, hy = -H * 0.85 + Math.sin(ang) * 9;
          ctx.fillStyle = '#9a3412';
          ctx.beginPath(); safeArc(ctx, 0, -H * 0.85, 9, 0, Math.PI * 2, 'arc:582'); ctx.fill();
          ctx.fillStyle = '#c2410c'; ctx.beginPath(); safeArc(ctx, -2, -H * 0.85 - 3, 5, 0, Math.PI * 2, 'arc:583'); ctx.fill();
          ctx.strokeStyle = '#fdba74'; ctx.lineWidth = 3.4;
          ctx.beginPath(); ctx.moveTo(0, -H * 0.85); ctx.lineTo(hx * 1.7, hy - 8); ctx.stroke();
          glowDot(hx * 1.7, hy - 8, 3.4, '#fb923c', 0.7 + Math.sin(t / 200) * 0.25);
          // scanning cone
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.07 + night * 0.08;
          ctx.fillStyle = '#fb923c';
          ctx.beginPath(); ctx.moveTo(0, -H * 0.85); ctx.lineTo(hx * 1.7 - 12, hy + 22); ctx.lineTo(hx * 1.7, hy + 30); ctx.lineTo(hx * 1.7 + 12, hy + 22); ctx.closePath(); ctx.fill();
          ctx.restore();
          beacon(0, -H * 0.85 - 10);
          wins(-4, -H * 0.55, 2, 3);
          break;
        }
        case 'shield': {
          const H = 26 * hMul;
          // projector pylons
          [-16, 0, 16].forEach((dx, i) => {
            box(9, H * (i === 1 ? 1 : 0.72), '#1e3a8a', undefined, undefined, dx, 0);
            glowDot(dx, -(H * (i === 1 ? 1 : 0.72)), 4, '#60a5fa', 0.75);
          });
          const pulse = 1 + Math.sin(t / 620) * 0.045;
          const R = 48 * pulse * (1 + (level - 1) * 0.03);
          const grad = safeRadialGradient(ctx, 0, -14, 6, 0, -14, R, 'radialGradient:605');
          grad.addColorStop(0, 'rgba(96,165,250,0.04)');
          grad.addColorStop(0.75, `rgba(96,165,250,${0.13 + night * 0.08})`);
          grad.addColorStop(1, 'rgba(147,197,253,0.5)');
          ctx.fillStyle = grad;
          ctx.beginPath(); safeArc(ctx, 0, -14, R, 0, Math.PI * 2, 'arc:610'); ctx.fill();
          ctx.strokeStyle = 'rgba(147,197,253,0.75)'; ctx.lineWidth = 1.6; ctx.stroke();
          // rotating hex shimmer arcs on the bubble
          ctx.strokeStyle = 'rgba(191,219,254,0.55)'; ctx.lineWidth = 2;
          for (let i = 0; i < 3; i++) {
            const a0 = t / 700 + (i * Math.PI * 2) / 3;
            ctx.beginPath(); safeArc(ctx, 0, -14, R * 0.82, a0, a0 + Math.PI * 0.5, 'arc:616'); ctx.stroke();
          }
          break;
        }
        case 'spaceport': {
          // landing pad with markings and chase lights
          diamond(0, 0, 34, 17);
          ctx.fillStyle = '#334155'; ctx.fill();
          ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2; ctx.stroke();
          diamond(0, 0, 20, 10); ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.6; ctx.stroke();
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const on = Math.floor(t / 320) % 6 === i;
            ctx.fillStyle = on ? '#4ade80' : 'rgba(74,222,128,0.3)';
            ctx.beginPath(); safeArc(ctx, Math.cos(a) * 30, Math.sin(a) * 15, 2, 0, Math.PI * 2, 'arc:630'); ctx.fill();
          }
          // hangar arch behind pad
          box(30, 20 * hMul, '#475569', undefined, undefined, -20, -4);
          ctx.fillStyle = '#1e293b';
          ctx.beginPath(); safeArc(ctx, -20, -4 - 20 * hMul, 10, Math.PI, 0, 'arc:635'); ctx.fill();
          // fuel tanks
          [16, 25].forEach((dx) => {
            ctx.fillStyle = '#94a3b8'; ctx.fillRect(dx, -16, 7, 16);
            ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); safeArc(ctx, dx + 3.5, -16, 3.5, Math.PI, 0, 'arc:639'); ctx.fill();
          });
          // rocket with flickering engine
          const bob = Math.sin(t / 800) * 1.6;
          ctx.save(); ctx.translate(2, -4 + bob);
          const eng = 0.7 + Math.sin(t / 90) * 0.3;
          ctx.fillStyle = '#fb923c';
          ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(0, 10 * eng + (night > 0.3 ? 3 : 0)); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fde68a';
          ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(0, 6 * eng); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.moveTo(0, -34 * hMul); ctx.quadraticCurveTo(8, -20 * hMul, 7, -2); ctx.lineTo(-7, -2); ctx.quadraticCurveTo(-8, -20 * hMul, 0, -34 * hMul); ctx.fill();
          ctx.fillStyle = '#94a3b8'; ctx.fillRect(-7, -12, 14, 3);
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(-13, 5); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(6, -3); ctx.lineTo(13, 5); ctx.lineTo(6, 3); ctx.closePath(); ctx.fill();
          ctx.fillStyle = winCol; ctx.beginPath(); safeArc(ctx, 0, -18 * hMul, 3, 0, Math.PI * 2, 'arc:655'); ctx.fill();
          ctx.restore();
          glowDot(2, 2 + bob, 6, '#fb923c', 0.55 * eng);
          break;
        }
        case 'portal': {
          // pylons
          [-24, 24].forEach((dx) => { box(10, 30 * hMul, '#3f3f46', undefined, undefined, dx, 0); });
          const R = 26 * (1 + (level - 1) * 0.035);
          const cy = -34 * hMul;
          const grad = safeRadialGradient(ctx, 0, cy, 2, 0, cy, R * 1.15, 'radialGradient:665');
          grad.addColorStop(0, 'rgba(240,171,252,0.95)');
          grad.addColorStop(0.45, 'rgba(192,38,211,0.75)');
          grad.addColorStop(0.8, 'rgba(124,58,237,0.4)');
          grad.addColorStop(1, 'rgba(124,58,237,0)');
          ctx.fillStyle = grad;
          ctx.beginPath(); safeArc(ctx, 0, cy, R * 1.15, 0, Math.PI * 2, 'arc:671'); ctx.fill();
          // spiral arms
          ctx.save();
          ctx.beginPath(); safeArc(ctx, 0, cy, R, 0, Math.PI * 2, 'arc:674'); ctx.clip();
          ctx.strokeStyle = 'rgba(245,208,254,0.85)';
          for (let arm = 0; arm < 3; arm++) {
            ctx.lineWidth = 5 - arm;
            ctx.beginPath();
            for (let i = 0; i <= 22; i++) {
              const u = i / 22;
              const a = t / 420 + (arm * Math.PI * 2) / 3 + u * 4.2;
              const rr = u * R;
              const px = Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
              if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }
          ctx.restore();
          // segmented metal ring
          ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 3;
          ctx.beginPath(); safeArc(ctx, 0, cy, R + 2, 0, Math.PI * 2, 'arc:691'); ctx.stroke();
          ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 5;
          for (let i = 0; i < 6; i++) {
            const a0 = t / 2600 + (i * Math.PI) / 3;
            ctx.beginPath(); safeArc(ctx, 0, cy, R + 6, a0, a0 + 0.55, 'arc:695'); ctx.stroke();
          }
          // inward-sucked particles
          ctx.fillStyle = '#f0abfc';
          for (let i = 0; i < 8; i++) {
            const u = phase01(t / 1500 + i / 8);
            const a = i * 2.4 + t / 900;
            const rr = R * (1.35 - u * 1.1);
            ctx.globalAlpha = 0.9 * (1 - u * 0.5);
            ctx.beginPath(); safeArc(ctx, Math.cos(a) * rr, cy + Math.sin(a) * rr, 2, 0, Math.PI * 2, 'arc:704'); ctx.fill();
          }
          ctx.globalAlpha = 1;
          glowDot(0, cy, 10, '#c026d3', 0.55 + night * 0.4);
          break;
        }
        case 'trade': {
          const H = 26 * hMul;
          box(30, H, '#065f46');
          // striped pavilion canopy
          ctx.fillStyle = '#059669';
          ctx.beginPath(); ctx.moveTo(-21, -H); ctx.lineTo(0, -H - 13); ctx.lineTo(21, -H); ctx.lineTo(17, -H + 3); ctx.lineTo(0, -H - 7); ctx.lineTo(-17, -H + 3); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(209,250,229,0.7)'; ctx.lineWidth = 1.6;
          [-12, -4, 4, 12].forEach((dx) => { ctx.beginPath(); ctx.moveTo(dx, -H + 1); ctx.lineTo(dx * 0.4, -H - 11); ctx.stroke(); });
          // market crates & stalls
          ctx.fillStyle = '#92400e'; ctx.fillRect(-24, -8, 9, 8); ctx.fillRect(-22, -14, 7, 6);
          ctx.fillStyle = '#b45309'; ctx.fillRect(15, -7, 10, 7);
          ctx.fillStyle = '#f59e0b'; ctx.fillRect(18, -11, 5, 4);
          // floating credit holo
          const hy = -H - 20 + Math.sin(t / 600) * 2.5;
          ctx.save(); ctx.shadowColor = '#facc15'; ctx.shadowBlur = night > 0.3 ? 12 : 5;
          ctx.fillStyle = '#fde68a'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
          ctx.fillText('⬢', 0, hy);
          ctx.restore();
          if (level >= 5) antenna(12, -H - 8, 14);
          wins(-9, -16, 3, 1);
          break;
        }
        case 'academy': {
          const H = 42 * hMul;
          box(26, H * 0.8, '#831843');
          // graduation-cap roof
          ctx.fillStyle = '#70142f';
          ctx.beginPath(); ctx.moveTo(-19, -H * 0.8); ctx.lineTo(0, -H * 0.8 - 10); ctx.lineTo(19, -H * 0.8); ctx.lineTo(0, -H * 0.8 + 5); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#f9a8d4'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, -H * 0.8 - 10); ctx.lineTo(0, -H * 0.8 - 17); ctx.lineTo(8, -H * 0.8 - 14); ctx.stroke();
          glowDot(0, -H * 0.8 - 18, 3, '#f9a8d4', 0.7);
          // open-book emblem
          ctx.fillStyle = '#fce7f3';
          ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(-7, -24, -12, -22); ctx.lineTo(-12, -13); ctx.quadraticCurveTo(-6, -15, 0, -12); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(7, -24, 12, -22); ctx.lineTo(12, -13); ctx.quadraticCurveTo(6, -15, 0, -12); ctx.closePath(); ctx.fill();
          // training sparkles
          ctx.fillStyle = '#fbcfe8';
          for (let i = 0; i < 4; i++) {
            const a = t / 1000 + i * 1.7;
            ctx.beginPath(); safeArc(ctx, Math.cos(a) * 18, -H * 0.5 + Math.sin(a * 1.7) * 8, 1.6, 0, Math.PI * 2, 'arc:749'); ctx.fill();
          }
          if (level >= 4) annex(-1, 16, '#951c47');
          wins(-7, -H * 0.68, 3, 3);
          break;
        }
        case 'fleetcmd': {
          const H = 36 * hMul;
          box(24, H, '#164e63');
          wins(-7, -H + 6, 3, 3);
          // big rotating radar dish
          const rot = t / 900;
          const dx = Math.cos(rot) * 6, dy = -H - 8 + Math.sin(rot * 0.7) * 3;
          ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(0, -H); ctx.lineTo(dx, dy); ctx.stroke();
          ctx.beginPath(); safeArc(ctx, dx, dy, 10, rot * 0.4, rot * 0.4 + Math.PI * 1.25, 'arc:764'); ctx.stroke();
          ctx.beginPath(); safeArc(ctx, dx, dy, 6, rot * 0.4 + 0.4, rot * 0.4 + Math.PI * 0.9, 'arc:765'); ctx.stroke();
          glowDot(dx, dy, 3, '#38bdf8', 0.7);
          // sweep beam
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.10;
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx + 40, dy - 26); ctx.lineTo(dx + 48, dy - 18); ctx.closePath(); ctx.fill();
          ctx.restore();
          // holo screens
          ctx.strokeStyle = 'rgba(125,211,252,0.85)'; ctx.lineWidth = 1.6;
          ctx.strokeRect(-19, -22, 10, 12); ctx.strokeRect(9, -26, 10, 14);
          ctx.fillStyle = 'rgba(125,211,252,0.5)';
          ctx.fillRect(-17, -18, 6, 2); ctx.fillRect(-17, -14, 5, 2); ctx.fillRect(11, -21, 6, 2);
          if (level >= 6) antenna(-10, -H, 15);
          break;
        }
        case 'embassy': {
          const H = 32 * hMul;
          box(32, H, '#6d4c14');
          // twin towers with waving gold flags
          [-17, 17].forEach((dx) => {
            box(11, H * 0.85, '#7c5a1a', undefined, undefined, dx, 0);
            const wv = Math.sin(t / 190 + dx) * 1.8;
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath(); ctx.moveTo(dx, -H * 0.85 - 13); ctx.quadraticCurveTo(dx + 6, -H * 0.85 - 11 + wv, dx + 11, -H * 0.85 - 9 + wv); ctx.quadraticCurveTo(dx + 5, -H * 0.85 - 7 + wv, dx, -H * 0.85 - 5); ctx.closePath(); ctx.fill();
          });
          // golden dome
          ctx.fillStyle = '#b45309';
          ctx.beginPath(); safeArc(ctx, 0, -H, 12, Math.PI, 0, 'arc:792'); ctx.fill();
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath(); safeArc(ctx, -3, -H - 4, 7, Math.PI * 0.9, Math.PI * 1.5, 'arc:794'); ctx.fill();
          glowDot(0, -H - 13, 3.4, '#fde68a', 0.75);
          // arched doorway glow
          ctx.fillStyle = night > 0.3 ? '#fde68a' : '#92400e';
          ctx.beginPath(); safeArc(ctx, 0, -7, 6, Math.PI, 0, 'arc:798'); ctx.fillRect(-6, -7, 12, 7); ctx.fill();
          if (level >= 4) { annex(-1, 12, '#7c5a1a'); annex(1, 12, '#7c5a1a'); }
          wins(-11, -18, 4, 1);
          break;
        }
        case 'observatory': {
          const H = 28 * hMul;
          box(28, H, '#263449');
          // dome slit + sweeping telescope
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath(); safeArc(ctx, 0, -H, 14, Math.PI, 0, 'arc:808'); ctx.fill();
          ctx.fillStyle = '#64748b';
          ctx.beginPath(); safeArc(ctx, 2, -H - 1, 11, Math.PI * 1.05, Math.PI * 1.55, 'arc:810'); ctx.lineTo(2, -H); ctx.closePath(); ctx.fill();
          const ang = -0.8 + Math.sin(t / 1700) * 0.5;
          const tx = Math.cos(ang) * 26, ty = -H - 10 + Math.sin(ang) * 14;
          ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(1, -H - 4); ctx.lineTo(tx, ty); ctx.stroke();
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx * 1.25, ty - 7); ctx.stroke();
          glowDot(tx * 1.25, ty - 7, 3, '#7dd3fc', 0.8);
          // scope light beam to sky
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.10 + night * 0.06;
          ctx.fillStyle = '#7dd3fc';
          ctx.beginPath(); ctx.moveTo(tx * 1.25, ty - 7); ctx.lineTo(tx * 1.25 - 4, ty - 34); ctx.lineTo(tx * 1.25 + 5, ty - 34); ctx.closePath(); ctx.fill();
          ctx.restore();
          if (level >= 5) antenna(-12, -H, 13);
          wins(-8, -14, 3, 1);
          break;
        }
        default: {
          box(26, 28 * hMul, col);
          wins(-7, -20, 3, 2);
        }
      }

      // gold trim at high levels: a crown line of lights
      if (gold && typeId !== 'portal' && typeId !== 'crystal' && typeId !== 'spaceport') {
        ctx.fillStyle = '#fbbf24';
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); safeArc(ctx, i * 9, -4 - Math.abs(i) * -1, 1.7, 0, Math.PI * 2, 'arc:836'); ctx.fill(); }
      }

      /* ---- v6 visual-tier progression: features unlock with level (not just scale) ---- */
      if (!constructing) {
        const tier = visualTier(level);
        if (tier >= 1) {
          // plinth corner lanterns — warm points that glow harder at night
          const lx = TW * 0.4, ly = TH * 0.4;
          [[-lx, -ly], [lx, -ly], [-lx, ly], [lx, ly]].forEach(([px, py]) => glowDot(px, py, 1.7, '#fbbf24', 0.4 + night * 0.55));
        }
        if (tier >= 2) {
          // ground energy conduit ring, breathing with the building's power color
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba(col, 0.45 + 0.25 * Math.sin(t / 600));
          ctx.lineWidth = 1.8;
          ctx.beginPath(); safeEllipse(ctx, 0, 2, TW * 0.58, TH * 0.58, 0, 0, Math.PI * 2, 'tier-conduit'); ctx.stroke();
          ctx.restore();
        }
        if (tier >= 3 && q.decor >= 1) {
          // service drone patrolling the structure
          const ang = t / 1600 + bx * 0.01;
          const ox = Math.cos(ang) * TW * 0.62, oy = Math.sin(ang) * TH * 0.62 - 14;
          ctx.fillStyle = 'rgba(15,23,42,0.88)';
          ctx.beginPath(); safeEllipse(ctx, ox, oy, 6, 3, 0, 0, Math.PI * 2, 'tier-drone'); ctx.fill();
          glowDot(ox, oy - 1, 1.5, col, 0.8);
        }
        if (tier >= 4) {
          // rotating rune ward segments in the building's own color
          ctx.save();
          ctx.strokeStyle = rgba(col, 0.75); ctx.lineWidth = 2.4;
          for (let i = 0; i < 4; i++) {
            const a0 = t / 900 + (i * Math.PI) / 2;
            ctx.beginPath(); safeEllipse(ctx, 0, 3, TW * 0.72, TH * 0.72, 0, a0, a0 + 0.7, 'tier-runes'); ctx.stroke();
          }
          ctx.restore();
        }
        if (tier >= 5) {
          // max-level crown: twin gold beacons + rising golden motes
          beacon(-TW * 0.34, -5, '#fbbf24'); beacon(TW * 0.34, -5, '#fbbf24');
          ctx.fillStyle = '#fde68a';
          for (let i = 0; i < 4; i++) {
            const ph = phase01(t / 2600 + i / 4 + bx * 0.01);
            ctx.globalAlpha = 0.85 * (1 - ph);
            ctx.beginPath(); safeArc(ctx, (i - 1.5) * 9, -8 - ph * 42, 1.6, 0, Math.PI * 2, 'tier-motes'); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }

      if (constructing) {
        // blueprint ghost silhouette
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 1.6;
        ctx.strokeRect(-17, -46 * hMul, 34, 46 * hMul);
        ctx.beginPath(); ctx.moveTo(-17, -46 * hMul); ctx.lineTo(0, -62 * hMul); ctx.lineTo(17, -46 * hMul); ctx.stroke();
        ctx.restore();
        // scaffold frame
        ctx.globalAlpha = 0.75;
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.4;
        ctx.strokeRect(-23, -54 * hMul, 46, 54 * hMul);
        ctx.beginPath();
        ctx.moveTo(-23, -54 * hMul); ctx.lineTo(23, -20);
        ctx.moveTo(23, -54 * hMul); ctx.lineTo(-23, -20);
        ctx.moveTo(-23, -30); ctx.lineTo(23, -30);
        ctx.stroke();
        ctx.globalAlpha = 1;
        // crane with swinging load
        const swing = Math.sin(t / 900) * 0.3;
        ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(-24, -64 * hMul); ctx.lineTo(16, -64 * hMul); ctx.stroke();
        const lx = 10 + Math.sin(t / 900) * 6;
        ctx.strokeStyle = 'rgba(226,232,240,0.8)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(14, -64 * hMul); ctx.lineTo(lx, -44 * hMul + swing * 4); ctx.stroke();
        ctx.fillStyle = '#78716c'; ctx.fillRect(lx - 5, -44 * hMul + swing * 4, 10, 7);
        // warning blinkers + dust
        beacon(-23, -55 * hMul, '#fbbf24'); beacon(23, -55 * hMul, '#fbbf24');
        ctx.fillStyle = 'rgba(214,211,209,0.4)';
        for (let i = 0; i < 4; i++) {
          const ph = phase01(t / 800 + i / 4);
          ctx.beginPath(); safeArc(ctx, -14 + ph * 26, -6 - ph * 12, 2 + ph * 3, 0, Math.PI * 2, 'arc:870'); ctx.fill();
        }
        // progress bar
        ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(-24, -72 * hMul, 48, 7);
        ctx.fillStyle = '#4ade80'; ctx.fillRect(-23, -71 * hMul, 46 * clamp(prog, 0, 1), 5);
      }
      ctx.restore();
    };

    /* ------------------------- citizen painter ------------------------- */
    const drawPerson = (gx: number, gy: number, color: string, phase: number, kind: Walker['kind'], moving: boolean, t: number) => {
      const p = iso(gx, gy);
      const bob = moving ? Math.abs(Math.sin(t / 170 + phase)) * 2 : Math.sin(t / 700 + phase) * 0.5;
      // soft shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); safeEllipse(ctx, p.sx, p.sy + 2, 5, 2.2, 0, 0, Math.PI * 2, 'ellipse:885'); ctx.fill();
      if (kind === 'robot') {
        const roll = moving ? Math.sin(t / 120 + phase) * 1.6 : 0;
        ctx.fillStyle = '#475569';
        ctx.beginPath(); safeArc(ctx, p.sx, p.sy - 2, 3.4, 0, Math.PI * 2, 'arc:889'); ctx.fill();
        ctx.fillStyle = '#64748b'; ctx.fillRect(p.sx - 4, p.sy - 17 - bob * 0.4, 8, 11);
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(p.sx - 4, p.sy - 17 - bob * 0.4, 8, 3);
        ctx.fillStyle = '#0b1020'; ctx.beginPath(); safeArc(ctx, p.sx, p.sy - 12 - bob * 0.4, 3, 0, Math.PI * 2, 'arc:892'); ctx.fill();
        ctx.fillStyle = '#22d3ee'; ctx.beginPath(); safeArc(ctx, p.sx, p.sy - 12 - bob * 0.4, 1.6, 0, Math.PI * 2, 'arc:893'); ctx.fill();
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(p.sx, p.sy - 17 - bob * 0.4); ctx.lineTo(p.sx, p.sy - 23 - bob * 0.4); ctx.stroke();
        if (Math.sin(t / 300 + phase) > 0.3) { ctx.fillStyle = '#f87171'; ctx.beginPath(); safeArc(ctx, p.sx, p.sy - 24 - bob * 0.4, 1.7, 0, Math.PI * 2, 'arc:896'); ctx.fill(); }
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(p.sx - 4, p.sy - 14 - bob * 0.4); ctx.lineTo(p.sx - 6.5, p.sy - 8 + roll); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p.sx + 4, p.sy - 14 - bob * 0.4); ctx.lineTo(p.sx + 6.5, p.sy - 8 - roll); ctx.stroke();
        return;
      }
      const by = p.sy - bob;
      // legs with stride
      const stride = moving ? Math.sin(t / 150 + phase) * 3.4 : 0;
      ctx.strokeStyle = '#23202b'; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.sx - 1.6, by - 3); ctx.lineTo(p.sx - 1.6 + stride * 0.7, by + 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.sx + 1.6, by - 3); ctx.lineTo(p.sx + 1.6 - stride * 0.7, by + 2); ctx.stroke();
      // body tunic with shading
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(p.sx - 3.6, by - 3); ctx.lineTo(p.sx - 2.8, by - 11); ctx.lineTo(p.sx + 2.8, by - 11); ctx.lineTo(p.sx + 3.6, by - 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(p.sx + 0.4, by - 11, 3.2, 8);
      // swinging arm / tool
      const armSwing = moving ? Math.sin(t / 150 + phase) * 2.4 : (kind === 'worker' ? Math.sin(t / 240 + phase) * 4 : 1.2);
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.sx - 3.2, by - 10); ctx.lineTo(p.sx - 4.4, by - 5 + armSwing * 0.5); ctx.stroke();
      if (kind === 'worker' && !moving) { // hammer
        ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(p.sx + 3.2, by - 10); ctx.lineTo(p.sx + 6, by - 6 + armSwing); ctx.stroke();
        ctx.fillStyle = '#78716c'; ctx.fillRect(p.sx + 4.4, by - 9 + armSwing, 4, 3);
      } else if (kind === 'scientist' && !moving) { // datapad
        ctx.fillStyle = '#67e8f9'; ctx.fillRect(p.sx + 2.4, by - 10, 4.4, 5.4);
      } else if (kind === 'soldier') { // shield
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath(); safeEllipse(ctx, p.sx - 4.6, by - 7, 2.4, 4, 0, 0, Math.PI * 2, 'ellipse:925'); ctx.fill();
      }
      // head + hair/hat
      ctx.fillStyle = '#f2c29b';
      ctx.beginPath(); safeArc(ctx, p.sx, by - 13.4, 3.3, 0, Math.PI * 2, 'arc:929'); ctx.fill();
      if (kind === 'worker') { ctx.fillStyle = '#facc15'; ctx.beginPath(); safeArc(ctx, p.sx, by - 14, 3.8, Math.PI, 0, 'arc:930'); ctx.fill(); ctx.fillRect(p.sx - 4.4, by - 14.4, 8.8, 1.4); }
      else if (kind === 'scientist') { ctx.fillStyle = '#f8fafc'; ctx.beginPath(); safeArc(ctx, p.sx, by - 14.2, 3.5, Math.PI, 0, 'arc:931'); ctx.fill(); }
      else if (kind === 'soldier') { ctx.fillStyle = '#475569'; ctx.beginPath(); safeArc(ctx, p.sx, by - 14, 3.9, Math.PI, 0, 'arc:932'); ctx.fill(); ctx.fillRect(p.sx - 4.2, by - 14.2, 8.4, 1.3); }
      else { ctx.fillStyle = '#3f2d20'; ctx.beginPath(); safeArc(ctx, p.sx, by - 14.6, 3.3, Math.PI * 1.02, Math.PI * 1.98, 'arc:933'); ctx.fill(); }
    };

    /* ------------------------------ main loop ------------------------------ */
    const drawFrame = (now: number) => {
      const animated = animRef.current;
      const q = QUALITY_CFG[qualityRef.current];
      if (!animated && now - lastFrame < 300) return;
      const dtMs = now - lastNow; lastNow = now;
      if (dtMs > 0 && dtMs < 200) {
        const perf = perfRef.current;
        perf.ema = lerp(perf.ema, dtMs, 0.05);
        perf.scale = perf.ema > 30 ? 0.35 : perf.ema > 21 ? 0.65 : 1;
      }
      lastFrame = now;
      const s = stateRef.current;
      const r = canvas.getBoundingClientRect();
      const W = r.width, H = r.height;
      if (W === 0) return;
      const dpr = Math.min(q.dpr, window.devicePixelRatio || 1);
      const t = animated ? now : 2000;

      // smooth camera
      const cur = camCur.current, tgt = camTgt.current;
      if (!animated) { cur.x = tgt.x; cur.y = tgt.y; cur.zoom = tgt.zoom; }
      else {
        const k = 1 - Math.exp(-Math.max(1, dtMs) * 0.012);
        cur.x = lerp(cur.x, tgt.x, k); cur.y = lerp(cur.y, tgt.y, k); cur.zoom = lerp(cur.zoom, tgt.zoom, k);
      }

      // ---- day/night phase (120 s cycle) ----
      const phase = (t / 120000) % 1;
      const elev = -Math.cos(phase * Math.PI * 2); // -1 midnight … +1 noon
      const night = clamp(0.52 - elev * 0.62, 0, 1);
      const duskWarm = clamp(1 - Math.abs(elev) * 3.2, 0, 1) * (animated ? 1 : 0.4);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // sky
      const skyTop = mixHex('#04060f', '#27406e', 1 - night);
      const skyBot = mixHex('#0a1030', '#4a6fae', 1 - night);
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, skyTop); sky.addColorStop(0.75, skyBot); sky.addColorStop(1, mixHex(skyBot, '#f59e0b', duskWarm * 0.45));
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      // v7: generated sky panorama composited over the gradient; night/dusk tints still drive mood
      if (!skyImgRef.current) {
        const im = new Image();
        im.src = `${import.meta.env.BASE_URL}art/sky-empire.jpg`;
        skyImgRef.current = im;
      }
      const skyIm = skyImgRef.current;
      if (skyIm && skyIm.complete && skyIm.naturalWidth > 0) {
        const ir = skyIm.naturalWidth / skyIm.naturalHeight;
        let dw = W, dh = W / ir;
        if (dh < H) { dh = H; dw = H * ir; }
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.drawImage(skyIm, (W - dw) / 2, (H - dh) / 2, dw, dh);
        ctx.restore();
        ctx.fillStyle = `rgba(8,12,38,${(night * 0.5).toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
        if (duskWarm > 0.03) { ctx.fillStyle = `rgba(245,158,11,${(duskWarm * 0.1).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
      }

      // stars (fade in at night)
      if (night > 0.12) {
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 80; i++) {
          const sx = ((i * 173 + 41) % 1000) / 1000 * W - (cur.x * 0.015 % 40);
          const sy = ((i * 311 + 77) % 1000) / 1000 * H * 0.5;
          ctx.globalAlpha = night * (0.35 + 0.55 * Math.abs(Math.sin(t / 900 + i * 1.3)));
          ctx.fillRect(sx < 0 ? sx + W : sx, sy, i % 7 === 0 ? 2.4 : 1.3, i % 7 === 0 ? 2.4 : 1.3);
        }
        ctx.globalAlpha = 1;
      }
      // sun / moon arcs
      const orbX = ((phase + 0.25) % 1) * (W + 120) - 60;
      const orbY = H * 0.30 - Math.sin(((phase + 0.25) % 1) * Math.PI) * H * 0.16;
      const sunUp = elev > -0.15;
      const orbGrad = safeRadialGradient(ctx, orbX, orbY, 2, orbX, orbY, sunUp ? 52 : 34, 'radialGradient:992');
      orbGrad.addColorStop(0, sunUp ? 'rgba(253,224,71,0.95)' : 'rgba(196,181,253,0.9)');
      orbGrad.addColorStop(0.35, sunUp ? 'rgba(250,204,21,0.45)' : 'rgba(167,139,250,0.4)');
      orbGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = orbGrad;
      ctx.beginPath(); safeArc(ctx, orbX, orbY, sunUp ? 52 : 34, 0, Math.PI * 2, 'arc:997'); ctx.fill();
      ctx.fillStyle = sunUp ? '#fde68a' : '#ddd6fe';
      ctx.beginPath(); safeArc(ctx, orbX, orbY, sunUp ? 15 : 11, 0, Math.PI * 2, 'arc:999'); ctx.fill();
      if (!sunUp) { ctx.fillStyle = 'rgba(10,12,40,0.55)'; ctx.beginPath(); safeArc(ctx, orbX + 5, orbY - 3, 9, 0, Math.PI * 2, 'arc:1000'); ctx.fill(); }
      // v7: daytime birds gliding across on a slow cycle
      if (night < 0.55 && animated) {
        const bx0 = phase01(t / 28000) * (W + 260) - 130;
        const by0 = H * 0.15 + Math.sin(t / 3000) * 8;
        ctx.strokeStyle = 'rgba(226,232,255,0.7)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const px = bx0 - i * 27, py = by0 + (i % 2) * 9 - i * 2 + Math.sin(t / 500 + i * 1.7) * 2;
          const flap = Math.sin(t / 240 + i * 1.3) * 3.4;
          ctx.beginPath();
          ctx.moveTo(px - 6, py - flap);
          ctx.quadraticCurveTo(px, py + 2, px + 1, py);
          ctx.quadraticCurveTo(px + 3, py + 2, px + 7, py - flap);
          ctx.stroke();
        }
      }

      // distant mountain ridges (parallax)
      const ridge = (baseY: number, amp: number, seed: number, colr: string) => {
        ctx.fillStyle = colr;
        ctx.beginPath(); ctx.moveTo(-10, baseY);
        for (let i = 0; i <= 14; i++) {
          const px = (i / 14) * (W + 20) - 10;
          const py = baseY - hash2(i, seed, 3) * amp - Math.sin(i * 1.7 + seed) * amp * 0.2;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(W + 10, baseY); ctx.closePath(); ctx.fill();
      };
      ridge(H * 0.34, H * 0.10, 11, rgba('#1b2a52', 0.55 + night * 0.2));
      ridge(H * 0.40, H * 0.07, 23, rgba('#24365f', 0.5 + night * 0.2));

      /* ------------------------------ world ------------------------------ */
      ctx.translate(W / 2 + cur.x, H / 2 + cur.y);
      ctx.scale(cur.zoom, cur.zoom);
      const center = iso(GRID / 2 - 0.5, GRID / 2 - 0.5);

      // soft island grounding shadow
      const groundG = safeRadialGradient(ctx, center.sx, center.sy + 46, 10, center.sx, center.sy + 46, GRID * TW * 0.62, 'radialGradient:1022');
      groundG.addColorStop(0, 'rgba(0,0,0,0.5)'); groundG.addColorStop(0.7, 'rgba(0,0,0,0.28)'); groundG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = groundG;
      ctx.save(); ctx.translate(center.sx, center.sy + 46); ctx.scale(1, 0.55); ctx.translate(-center.sx, -(center.sy + 46));
      ctx.beginPath(); safeArc(ctx, center.sx, center.sy + 46, GRID * TW * 0.62, 0, Math.PI * 2, 'arc:1026'); ctx.fill(); ctx.restore();

      const occupied = new Set(s.buildings.map((b) => `${b.x},${b.y}`));

      // ---- tiles ----
      for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
        const { sx, sy } = iso(x, y);
        const terr = tileAt(s, x, y);
        const isRoad = ROAD_TILES.has(`${x},${y}`) && terr !== 'water' && terr !== 'mountain' && terr !== 'volcano' && !occupied.has(`${x},${y}`);
        const hv = hash2(x, y, 1);
        const texSet = isRoad ? TEX.road : TEX[terr];
        const tex = texSet[Math.floor(hv * texSet.length) % texSet.length];

        if (q.decor >= 1) {
          diamond(sx, sy, TW / 2, TH / 2);
          ctx.save(); ctx.clip();
          ctx.drawImage(tex, sx - TW / 2, sy - TH / 2, TW, TH);
          ctx.restore();
        } else {
          const [c1, c2] = TERRAIN_TINTS[terr];
          const grad = ctx.createLinearGradient(sx, sy - TH / 2, sx, sy + TH / 2);
          grad.addColorStop(0, c1); grad.addColorStop(1, c2);
          diamond(sx, sy, TW / 2, TH / 2);
          ctx.fillStyle = grad; ctx.fill();
        }
        // top-left light edge / bottom shade (fake AO bevel)
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(sx - TW / 2, sy); ctx.lineTo(sx, sy - TH / 2); ctx.lineTo(sx + TW / 2, sy); ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.20)';
        ctx.beginPath(); ctx.moveTo(sx - TW / 2, sy); ctx.lineTo(sx, sy + TH / 2); ctx.lineTo(sx + TW / 2, sy); ctx.stroke();

        const occ = occupied.has(`${x},${y}`);
        // ---- living water surface ----
        if (terr === 'water') {
          const wob = animated ? Math.sin(t / 900 + x * 1.3 + y * 0.7) * 2 : 0;
          const wg = ctx.createLinearGradient(sx - TW / 2, sy, sx + TW / 2, sy);
          wg.addColorStop(0, 'rgba(125,211,252,0)');
          wg.addColorStop(0.5, `rgba(125,211,252,${0.16 + 0.08 * Math.sin(t / 700 + x + y)})`);
          wg.addColorStop(1, 'rgba(125,211,252,0)');
          ctx.fillStyle = wg;
          diamond(sx, sy + wob * 0.3, TW / 2 - 3, TH / 2 - 2); ctx.fill();
          if (q.glints) { // sparkle glints
            const ph = hash2(x, y, 8);
            const a = Math.max(0, Math.sin(t / 420 + ph * 9));
            if (a > 0.72) {
              ctx.strokeStyle = `rgba(224,242,254,${a})`; ctx.lineWidth = 1.4;
              const gx = sx + (ph - 0.5) * 26, gy = sy + (hash2(x, y, 9) - 0.5) * 12;
              ctx.beginPath(); ctx.moveTo(gx - 5, gy); ctx.lineTo(gx + 5, gy); ctx.moveTo(gx, gy - 2.5); ctx.lineTo(gx, gy + 2.5); ctx.stroke();
            }
          }
          // shoreline foam against land neighbors
          const nearLand = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
            const nx = x + dx, ny = y + dy;
            return nx >= 0 && ny >= 0 && nx < GRID && ny < GRID && tileAt(s, nx, ny) !== 'water';
          });
          if (nearLand) {
            diamond(sx, sy, TW / 2 - 4, TH / 2 - 3);
            ctx.strokeStyle = `rgba(224,242,254,${0.20 + 0.12 * Math.sin(t / 650 + x * 2 + y)})`;
            ctx.lineWidth = 2; ctx.stroke();
          }
          // drifting current streaks — surface flow + depth cue
          if (q.decor >= 1) {
            const drift = phase01(t / 5200 + hash2(x, y, 11));
            ctx.strokeStyle = 'rgba(186,230,253,0.26)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
            for (let i = 0; i < 2; i++) {
              const off = phase01(drift + i * 0.5) - 0.5;
              const gx = sx + off * TW * 0.5, gy = sy + (i === 0 ? -3 : 4) + Math.sin(t / 800 + x + i) * 1.2;
              ctx.beginPath(); ctx.moveTo(gx - 7, gy); ctx.lineTo(gx + 7, gy); ctx.stroke();
            }
          }
          // wooden bridges where land meets across this water tile
          if (q.decor >= 1) {
            const bridge = (axis: 'x' | 'y') => {
              // half-vector toward each neighboring tile center in iso space
              const ax = axis === 'x' ? TW * 0.52 : -TW * 0.52;
              const ay = TH * 0.52;
              ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 11; ctx.lineCap = 'round';
              ctx.beginPath(); ctx.moveTo(sx - ax, sy - ay); ctx.lineTo(sx + ax, sy + ay); ctx.stroke();
              ctx.strokeStyle = '#8a5f36'; ctx.lineWidth = 7;
              ctx.beginPath(); ctx.moveTo(sx - ax, sy - ay - 1); ctx.lineTo(sx + ax, sy + ay - 1); ctx.stroke();
              ctx.strokeStyle = '#54371d'; ctx.lineWidth = 1.8;
              for (let i = -3; i <= 3; i++) {
                const px = sx + (ax * i) / 3.4, py = sy + (ay * i) / 3.4;
                // plank tick perpendicular-ish to the deck direction
                ctx.beginPath(); ctx.moveTo(px - 3, py - 2); ctx.lineTo(px + 3, py + 2); ctx.stroke();
              }
              ctx.fillStyle = '#4a3423';
              ctx.beginPath(); safeArc(ctx, sx - ax, sy - ay, 3, 0, Math.PI * 2, 'arc:1103'); safeArc(ctx, sx + ax, sy + ay, 3, 0, Math.PI * 2, 'arc:1103'); ctx.fill();
            };
            const land = (nx: number, ny: number) => nx >= 0 && ny >= 0 && nx < GRID && ny < GRID && tileAt(s, nx, ny) !== 'water';
            if (land(x - 1, y) && land(x + 1, y)) bridge('x');
            if (land(x, y - 1) && land(x, y + 1)) bridge('y');
          }
        } else if (q.decor >= 1) {
        // v7 beach fringe: sandy shore on land tiles bordering water
        if (terr !== 'mountain' && terr !== 'volcano') { // (water handled above; terr narrowed by TS)
          const nbW = (dx: number, dy: number) => x + dx >= 0 && y + dy >= 0 && x + dx < GRID && y + dy < GRID && tileAt(s, x + dx, y + dy) === 'water';
          ctx.strokeStyle = 'rgba(237,201,140,0.5)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
          const edge = (x1: number, y1: number, x2: number, y2: number) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
          if (nbW(1, 0)) edge(sx + TW / 2, sy, sx, sy + TH / 2);
          if (nbW(0, 1)) edge(sx, sy + TH / 2, sx - TW / 2, sy);
          if (nbW(-1, 0)) edge(sx - TW / 2, sy, sx, sy - TH / 2);
          if (nbW(0, -1)) edge(sx, sy - TH / 2, sx + TW / 2, sy);
        }
          /* ---- billboard terrain decor ---- */
          if (!occ && hv < 0.34 * (q.decor >= 2 ? 1 : 0.55) && terr === 'grass') {
            // little round tree
            const tx = sx + (hv * 37 % 18) - 9, ty = sy - 3;
            ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.beginPath(); safeEllipse(ctx, tx + 2, ty + 2, 8, 3, 0, 0, Math.PI * 2, 'ellipse:1114'); ctx.fill();
            ctx.fillStyle = '#5b4232'; ctx.fillRect(tx - 1.6, ty - 9, 3.2, 9);
            const sway = animated ? Math.sin(t / 900 + x + y) * 0.8 : 0;
            [[0, -16, 8], [-5, -12, 5.5], [5, -12, 6]].forEach(([dx, dy, r]) => {
              ctx.fillStyle = '#1e6b3d'; ctx.beginPath(); safeArc(ctx, tx + dx + sway, ty + dy, r, 0, Math.PI * 2, 'arc:1118'); ctx.fill();
              ctx.fillStyle = '#2c8a52'; ctx.beginPath(); safeArc(ctx, tx + dx - 2 + sway, ty + dy - 2, r * 0.62, 0, Math.PI * 2, 'arc:1119'); ctx.fill();
            });
          } else if (terr === 'forest' && !occ) {
            const n = q.decor >= 2 ? 3 : 2;
            for (let i = 0; i < n; i++) {
              const tx = sx - 16 + hash2(x, y, i + 2) * 32, ty = sy - 2 + hash2(x, y, i + 9) * 8;
              ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); safeEllipse(ctx, tx + 2, ty + 2, 9, 3.2, 0, 0, Math.PI * 2, 'ellipse:1125'); ctx.fill();
              ctx.fillStyle = '#4a3423'; ctx.fillRect(tx - 2, ty - 12, 4, 12);
              const sway = animated ? Math.sin(t / 800 + x * 2 + i) * 1 : 0;
              ctx.fillStyle = '#14532d'; ctx.beginPath(); safeArc(ctx, tx + sway, ty - 18, 10, 0, Math.PI * 2, 'arc:1128'); ctx.fill();
              ctx.fillStyle = '#1f7a44'; ctx.beginPath(); safeArc(ctx, tx - 3 + sway, ty - 21, 6.5, 0, Math.PI * 2, 'arc:1129'); ctx.fill();
              ctx.fillStyle = '#35a05f'; ctx.beginPath(); safeArc(ctx, tx - 4 + sway, ty - 23, 3.4, 0, Math.PI * 2, 'arc:1130'); ctx.fill();
            }
          } else if (terr === 'mountain') {
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.beginPath(); safeEllipse(ctx, sx + 3, sy + 5, 20, 7, 0, 0, Math.PI * 2, 'ellipse:1134'); ctx.fill();
            const peak = (dx: number, h: number, w: number) => {
              ctx.fillStyle = '#57534e';
              ctx.beginPath(); ctx.moveTo(sx + dx - w, sy + 3); ctx.lineTo(sx + dx, sy - h); ctx.lineTo(sx + dx + w, sy + 3); ctx.closePath(); ctx.fill();
              ctx.fillStyle = '#78716c';
              ctx.beginPath(); ctx.moveTo(sx + dx, sy - h); ctx.lineTo(sx + dx + w, sy + 3); ctx.lineTo(sx + dx, sy + 3); ctx.closePath(); ctx.fill();
              ctx.fillStyle = '#f8fafc';
              ctx.beginPath(); ctx.moveTo(sx + dx - w * 0.3, sy - h + 7); ctx.lineTo(sx + dx, sy - h); ctx.lineTo(sx + dx + w * 0.32, sy - h + 6); ctx.lineTo(sx + dx, sy - h + 10); ctx.closePath(); ctx.fill();
            };
            peak(-10, 24, 15); peak(9, 31, 17);
            if (q.decor >= 3) peak(0, 17, 11);
          } else if (terr === 'volcano') {
            ctx.fillStyle = '#3f0d08';
            ctx.beginPath(); ctx.moveTo(sx - 19, sy + 4); ctx.lineTo(sx, sy - 20); ctx.lineTo(sx + 19, sy + 4); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#571c11';
            ctx.beginPath(); ctx.moveTo(sx, sy - 20); ctx.lineTo(sx + 19, sy + 4); ctx.lineTo(sx, sy + 4); ctx.closePath(); ctx.fill();
            const lavaPulse = 0.75 + Math.sin(t / 500 + x) * 0.25;
            ctx.fillStyle = `rgba(249,115,22,${lavaPulse})`;
            ctx.beginPath(); safeEllipse(ctx, sx, sy - 17, 6, 3, 0, 0, Math.PI * 2, 'ellipse:1152'); ctx.fill();
            ctx.strokeStyle = `rgba(251,146,60,${0.8 * lavaPulse})`; ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(sx - 2, sy - 15); ctx.quadraticCurveTo(sx + 4, sy - 6, sx - 3, sy + 3); ctx.stroke();
          } else if (terr === 'crystal' && !occ) {
            const shard2 = (dx: number, h: number, c1: string, c2: string) => {
              ctx.fillStyle = c1;
              ctx.beginPath(); ctx.moveTo(sx + dx - 4, sy + 1); ctx.lineTo(sx + dx, sy - h); ctx.lineTo(sx + dx + 4, sy + 1); ctx.closePath(); ctx.fill();
              ctx.fillStyle = c2;
              ctx.beginPath(); ctx.moveTo(sx + dx, sy - h); ctx.lineTo(sx + dx + 4, sy + 1); ctx.lineTo(sx + dx, sy + 1); ctx.closePath(); ctx.fill();
            };
            shard2(-8, 13, '#0891b2', '#155e75'); shard2(2, 19, '#22d3ee', '#0ea5e9'); shard2(10, 11, '#67e8f9', '#0891b2');
            if (q.glints) {
              const a = Math.max(0, Math.sin(t / 380 + hv * 12));
              if (a > 0.75) { ctx.strokeStyle = `rgba(224,242,254,${a})`; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(sx - 2, sy - 20); ctx.lineTo(sx + 2, sy - 20); ctx.moveTo(sx, sy - 23); ctx.lineTo(sx, sy - 17); ctx.stroke(); }
            }
          } else if (terr === 'ruin' && !occ) {
            ctx.fillStyle = '#a8a29e'; ctx.fillRect(sx - 13, sy - 15, 5, 17); ctx.fillRect(sx + 7, sy - 11, 5, 13);
            ctx.fillStyle = '#8a8378'; ctx.fillRect(sx - 13, sy - 15, 5, 3);
            ctx.fillStyle = '#78716c'; ctx.fillRect(sx - 4, sy - 4, 12, 5);
            ctx.strokeStyle = 'rgba(87,83,78,0.9)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(sx - 13, sy - 12); ctx.lineTo(sx + 12, sy - 10); ctx.stroke();
          } else if (terr === 'alien' && !occ) {
            const pulse = 0.6 + 0.4 * Math.sin(t / 600 + x * 2 + y);
            ctx.fillStyle = `rgba(217,70,239,${pulse})`;
            ctx.beginPath(); safeArc(ctx, sx - 6, sy - 7, 3.4, 0, Math.PI * 2, 'arc:1176'); ctx.fill();
            ctx.fillStyle = `rgba(103,232,249,${pulse * 0.9})`;
            ctx.beginPath(); safeArc(ctx, sx + 7, sy - 4, 2.6, 0, Math.PI * 2, 'arc:1178'); ctx.fill();
            ctx.strokeStyle = 'rgba(240,171,252,0.5)'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(sx - 6, sy - 4); ctx.lineTo(sx - 6, sy + 2); ctx.moveTo(sx + 7, sy - 2); ctx.lineTo(sx + 7, sy + 2); ctx.stroke();
          } else if (terr === 'snow' && !occ && q.decor >= 2) {
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath(); ctx.moveTo(sx - 10, sy + 2); ctx.lineTo(sx - 6, sy - 9); ctx.lineTo(sx - 1, sy + 2); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(sx + 3, sy + 2); ctx.lineTo(sx + 8, sy - 6); ctx.lineTo(sx + 12, sy + 2); ctx.closePath(); ctx.fill();
          }
        }

        // ---- street lamps along roads (glow at night) ----
        if (isRoad && !occ && q.decor >= 1 && (x + y) % 3 === 0) {
          const lx = sx + 16, ly = sy - 4;
          ctx.strokeStyle = '#3f4756'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(lx, ly + 4); ctx.lineTo(lx, ly - 12); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(lx, ly - 12); ctx.lineTo(lx - 5, ly - 12); ctx.stroke();
          if (night > 0.25) {
            const lg = safeRadialGradient(ctx, lx - 5, ly - 11, 0, lx - 5, ly - 11, 13, 'radialGradient:1195');
            lg.addColorStop(0, `rgba(253,224,171,${0.55 * night})`); lg.addColorStop(1, 'rgba(253,224,171,0)');
            ctx.fillStyle = lg; ctx.beginPath(); safeArc(ctx, lx - 5, ly - 11, 13, 0, Math.PI * 2, 'arc:1197'); ctx.fill();
          }
          ctx.fillStyle = night > 0.25 ? '#fde68a' : '#cbd5e1';
          ctx.beginPath(); safeArc(ctx, lx - 5, ly - 11, 2.2, 0, Math.PI * 2, 'arc:1200'); ctx.fill();
        }

        // ---- waterfall over the front edge where land meets water below ----
        if ((terr === 'mountain' || terr === 'forest') && y + 1 < GRID && tileAt(s, x, y + 1) === 'water' && q.decor >= 1) {
          const fallGrad = ctx.createLinearGradient(0, sy + 6, 0, sy + 40);
          fallGrad.addColorStop(0, 'rgba(186,230,253,0.85)');
          fallGrad.addColorStop(0.8, 'rgba(125,211,252,0.45)');
          fallGrad.addColorStop(1, 'rgba(186,230,253,0)');
          ctx.fillStyle = fallGrad;
          const fxOff = animated ? Math.sin(t / 300 + x) * 1.2 : 0;
          ctx.fillRect(sx - 8 + fxOff, sy + 5, 5, 34);
          ctx.fillRect(sx + 3 - fxOff, sy + 5, 4, 28);
          ctx.fillStyle = 'rgba(224,242,254,0.75)';
          ctx.beginPath(); safeEllipse(ctx, sx - 5, sy + 38, 9, 3, 0, 0, Math.PI * 2, 'ellipse:1214'); ctx.fill();
        }

        // ---- cliff skirt on the island's front edges ----
        if ((x === GRID - 1 || y === GRID - 1) && terr !== 'water') {
          const drop = 30;
          const sg = ctx.createLinearGradient(0, sy, 0, sy + drop);
          sg.addColorStop(0, '#6b5a44'); sg.addColorStop(0.5, '#4d4030'); sg.addColorStop(1, '#2e2620');
          if (terr === 'snow') { sg.addColorStop(0, '#7fa8c9'); sg.addColorStop(0.5, '#55708e'); sg.addColorStop(1, '#33455c'); }
          if (terr === 'volcano') { sg.addColorStop(0, '#6e2a1a'); sg.addColorStop(0.5, '#4a1c11'); sg.addColorStop(1, '#2c120c'); }
          if (terr === 'alien') { sg.addColorStop(0, '#4c2685'); sg.addColorStop(0.5, '#33175e'); sg.addColorStop(1, '#1d0d38'); }
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(sx - TW / 2, sy); ctx.lineTo(sx, sy + TH / 2); ctx.lineTo(sx + TW / 2, sy);
          ctx.lineTo(sx + TW / 2, sy + drop - 8); ctx.lineTo(sx, sy + TH / 2 + drop); ctx.lineTo(sx - TW / 2, sy + drop - 8);
          ctx.closePath(); ctx.fill();
          // rock strata lines
          ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.4;
          [0.3, 0.55, 0.8].forEach((u) => {
            ctx.beginPath();
            ctx.moveTo(sx - TW / 2 + 4, sy + drop * u - 4);
            ctx.lineTo(sx, sy + TH / 2 + drop * u - 2);
            ctx.lineTo(sx + TW / 2 - 4, sy + drop * u - 4);
            ctx.stroke();
          });
          // hanging roots / vines on green tiles, glow crystals on alien
          if (terr === 'grass' || terr === 'forest') {
            ctx.strokeStyle = 'rgba(74,160,90,0.8)'; ctx.lineWidth = 1.6;
            for (let i = 0; i < 3; i++) {
              const vx = sx - 16 + hash2(x, y, i + 4) * 32;
              ctx.beginPath(); ctx.moveTo(vx, sy + 10); ctx.quadraticCurveTo(vx + 3, sy + 20, vx - 1, sy + 26 + hash2(x, y, i) * 6); ctx.stroke();
            }
          } else if (terr === 'alien') {
            ctx.fillStyle = 'rgba(217,70,239,0.85)';
            ctx.beginPath(); ctx.moveTo(sx - 3, sy + 16); ctx.lineTo(sx, sy + 28); ctx.lineTo(sx + 3, sy + 16); ctx.closePath(); ctx.fill();
          }
        }
      }

      // portal ground illumination (always, subtle; stronger at night)
      const portal = s.buildings.find((b) => b.typeId === 'portal' && b.status === 'active');
      if (portal) {
        const { sx, sy } = iso(portal.x, portal.y);
        const pg = safeRadialGradient(ctx, sx, sy, 4, sx, sy, 95, 'radialGradient:1257');
        pg.addColorStop(0, `rgba(192,38,211,${0.30 + night * 0.22 + Math.sin(t / 500) * 0.04})`);
        pg.addColorStop(1, 'rgba(192,38,211,0)');
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = pg;
        ctx.beginPath(); safeEllipse(ctx, sx, sy, 95, 48, 0, 0, Math.PI * 2, 'ellipse:1262'); ctx.fill();
        ctx.restore();
      }

      // selection / hover / placement
      const hover = hoverRef.current;
      if (hover && hover.x >= 0 && hover.x < GRID && hover.y >= 0 && hover.y < GRID) {
        const { sx, sy } = iso(hover.x, hover.y);
        const occH = s.buildings.some((b) => b.x === hover.x && b.y === hover.y);
        const ok = placeRef.current ? (!occH && isBuildableTerrain(tileAt(s, hover.x, hover.y))) : true;
        diamond(sx, sy, TW / 2, TH / 2);
        ctx.fillStyle = placeRef.current ? (ok ? 'rgba(74,222,128,0.32)' : 'rgba(248,113,113,0.38)') : 'rgba(255,255,255,0.13)';
        ctx.fill();
        ctx.strokeStyle = placeRef.current ? (ok ? '#4ade80' : '#f87171') : '#ffffff';
        ctx.lineWidth = 2; ctx.stroke();
        if (placeRef.current && ok) {
          ctx.globalAlpha = 0.62;
          drawBuilding(sx, sy, placeRef.current, 1, false, 1, t, night, q);
          ctx.globalAlpha = 1;
        }
      }

      // ---- buildings (depth sorted) ----
      const sorted = [...s.buildings].sort((a, b) => (a.x + a.y) - (b.x + b.y));
      // V9 district rings: animated dashed ground rings under district members
      {
        const dmap = districtBonusMap(s);
        if (dmap.size) {
          ctx.save();
          ctx.lineWidth = 1.6;
          for (const b of s.buildings) {
            if (!dmap.has(b.uid)) continue;
            const tp = iso(b.x, b.y);
            ctx.strokeStyle = DISTRICT_COLORS[DISTRICT_FAMILIES[b.typeId] ?? ''] ?? '#7dd3fc';
            ctx.globalAlpha = 0.55;
            ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t / 60;
            ctx.beginPath(); safeEllipse(ctx, tp.sx, tp.sy + 2, TW * 0.52, TH * 0.52, 0, 0, Math.PI * 2, 'district-ring'); ctx.stroke();
          }
          ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.restore();
        }
      }
      const prevStatus = prevStatusRef.current;
      for (let bi = 0; bi < sorted.length; bi++) {
        const b = sorted[bi];
        // construction/upgrade completion burst FX (visual only)
        if (prevStatus.get(b.uid) === 'constructing' && b.status === 'active' && animated) {
          const bp = iso(b.x, b.y);
          burstsRef.current.push({ x: bp.sx, y: bp.sy, t0: t, color: buildingDef(b.typeId).color, big: b.level >= 4 });
        }
        const { sx, sy } = iso(b.x, b.y);
        if (q.shadows) {
          const sh = safeRadialGradient(ctx, sx + 7, sy + 5, 2, sx + 7, sy + 5, 40, 'radialGradient:1296');
          sh.addColorStop(0, 'rgba(0,0,0,0.42)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = sh;
          ctx.save(); ctx.translate(sx + 7, sy + 5); ctx.scale(1, 0.5); ctx.translate(-(sx + 7), -(sy + 5));
          ctx.beginPath(); safeArc(ctx, sx + 7, sy + 5, 40, 0, Math.PI * 2, 'arc:1300'); ctx.fill(); ctx.restore();
        }
        if (b.uid === selRef.current) {
          diamond(sx, sy, TW / 2, TH / 2);
          const pulse = animated ? 0.65 + 0.35 * Math.sin(t / 250) : 1;
          ctx.strokeStyle = `rgba(250,204,21,${pulse})`; ctx.lineWidth = 3; ctx.stroke();
          diamond(sx, sy, TW / 2 - 6, TH / 2 - 4);
          ctx.strokeStyle = `rgba(250,204,21,${pulse * 0.4})`; ctx.lineWidth = 1.5; ctx.stroke();
        }
        const constructing = b.status === 'constructing';
        let prog = 1;
        if (constructing) {
          const total = buildSeconds(b.typeId, b.level) * 1000;
          prog = total > 0 ? 1 - Math.max(0, b.endsAt - Date.now()) / total : 1;
        }
        // v7 ambient-occlusion contact shadow grounds every structure
        ctx.fillStyle = 'rgba(6,10,26,0.22)';
        ctx.beginPath(); safeEllipse(ctx, sx + 3, sy + 5, TW * 0.52, TH * 0.52, 0, 0, Math.PI * 2, 'ao-shadow'); ctx.fill();
        drawBuilding(sx, sy, b.typeId, b.level, constructing, prog, t, night, q);
        // resource motes rising from producing buildings (collection shimmer)
        if (!constructing && q.particles > 0 && animated) {
          const bdef = buildingDef(b.typeId);
          if (bdef.production && Object.keys(bdef.production).length > 0) {
            for (let k = 0; k < 3; k++) {
              const u = phase01(t / 5200 + bi * 0.31 + k / 3);
              ctx.globalAlpha = (1 - u) * 0.75;
              ctx.fillStyle = bdef.color;
              ctx.beginPath(); safeArc(ctx, sx + Math.sin(u * 9 + bi * 2 + k) * 11, sy - 52 - b.level * 3 - u * 30, 2.1, 0, Math.PI * 2, 'arc:1324'); ctx.fill();
            }
            ctx.globalAlpha = 1;
          }
        }
        if (b.uid === selRef.current || b.typeId === 'core') {
          const labelY = sy - (b.typeId === 'core' ? 118 : 86) - Math.min(24, (b.level - 1) * 3);
          ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
          const label = `${buildingDef(b.typeId).name} Lv.${b.level}`;
          const wTxt = ctx.measureText(label).width + 14;
          ctx.fillStyle = 'rgba(5,8,22,0.82)';
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') ctx.roundRect(sx - wTxt / 2, labelY - 10, wTxt, 18, sanitizeRadius(9)); else ctx.rect(sx - wTxt / 2, labelY - 10, wTxt, 18);
          ctx.fill();
          ctx.strokeStyle = 'rgba(125,211,252,0.5)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = '#e0f2fe'; ctx.fillText(label, sx, labelY + 3);
        }
      }

      prevStatusRef.current = new Map(sorted.map((b) => [b.uid, b.status] as const));
      // completion bursts: expanding ring + rising sparks
      if (burstsRef.current.length) {
        burstsRef.current = burstsRef.current.filter((bu) => (t - bu.t0) < 950);
        for (const bu of burstsRef.current) {
          const u = Math.max(0, (t - bu.t0) / 950);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rgba(bu.color, (1 - u) * 0.9); ctx.lineWidth = 3 - u * 2;
          ctx.beginPath(); safeEllipse(ctx, bu.x, bu.y - 4, 14 + u * (bu.big ? 74 : 46), (14 + u * (bu.big ? 74 : 46)) * 0.5, 0, 0, Math.PI * 2, 'ellipse:1351'); ctx.stroke();
          ctx.fillStyle = bu.color;
          for (let k = 0; k < (bu.big ? 14 : 9); k++) {
            const a = (k / (bu.big ? 14 : 9)) * Math.PI * 2 + u;
            const rr = u * (bu.big ? 62 : 40);
            ctx.globalAlpha = (1 - u) * 0.9;
            ctx.beginPath(); safeArc(ctx, bu.x + Math.cos(a) * rr, bu.y - 6 - u * 34 + Math.sin(a) * rr * 0.4, 2.2, 0, Math.PI * 2, 'arc:1357'); ctx.fill();
          }
          ctx.globalAlpha = 1; ctx.restore();
        }
      }

      // v7 cloud shadows sweep the island — moving light and depth
      if (q.decor >= 1 && animated) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        for (let i = 0; i < 3; i++) {
          const cxx = center.sx + (phase01(t / 58000 + i / 3) - 0.35) * GRID * TW * 1.15;
          const cyy = center.sy + (phase01(t / 73000 + i * 0.37) - 0.35) * GRID * TH * 1.15;
          ctx.fillStyle = 'rgba(92,114,186,0.30)';
          ctx.beginPath(); safeEllipse(ctx, cxx, cyy, 150, 52, 0, 0, Math.PI * 2, 'cloud-shadow'); ctx.fill();
        }
        ctx.restore();
      }
      // ---- citizens ----
      const pop = Math.min(26, population(s) + 4);
      const walkers = walkersRef.current;
      while (walkers.length < pop) {
        const kinds: Walker['kind'][] = ['citizen', 'citizen', 'worker', 'scientist', 'soldier', 'robot'];
        walkers.push({
          x: 7 + Math.random() * 2, y: 7 + Math.random() * 2, tx: 7, ty: 8,
          speed: 0.55 + Math.random() * 0.85,
          color: ['#d97742', '#4a7dbb', '#5da860', '#c9a227', '#8a5fb0', '#b0503c'][Math.floor(Math.random() * 6)],
          kind: kinds[Math.floor(Math.random() * kinds.length)], phase: Math.random() * Math.PI * 2, pause: 0, rest: 0,
        });
      }
      if (animated) {
        for (const wk of walkers) {
          if (wk.pause > 0) { wk.pause -= dtMs; continue; }
          if (Math.hypot(wk.tx - wk.x, wk.ty - wk.y) < 0.09) {
            // work chunk: pause and "work" near structures, else stroll on
            wk.pause = 600 + Math.random() * 2600;
            wk.tx = wk.x; wk.ty = wk.y;
            if (Math.random() < 0.55) {
              wk.tx = Math.max(1, Math.min(GRID - 2, Math.round(wk.x + (Math.random() * 5 - 2.5))));
              wk.ty = Math.max(1, Math.min(GRID - 2, Math.round(wk.y + (Math.random() * 5 - 2.5))));
              if (s.buildings.some((b) => b.x === wk.tx && b.y === wk.ty)) { wk.tx = 7; wk.ty = 8; }
              wk.pause = 0;
            }
            continue;
          }
          const dx = wk.tx - wk.x, dy = wk.ty - wk.y, d = Math.hypot(dx, dy) || 1;
          const step = (wk.speed * dtMs / 1000) / d;
          wk.x += dx * step; wk.y += dy * step;
        }
      }
      const sortedWalkers = [...walkers].sort((a, b) => (a.x + a.y) - (b.x + b.y));
      for (const wk of sortedWalkers) {
        const moving = animated && wk.pause <= 0;
        drawPerson(wk.x, wk.y, wk.color, wk.phase, wk.kind, moving, t);
      }

      // ---- hover vehicles cruising the roads ----
      if (animated) {
        const vehs = vehiclesRef.current;
        if (!vehs.length) {
          vehs.push(
            { axis: 'x', pos: 2, dir: 1, speed: 1.7, color: '#38bdf8' },
            { axis: 'x', pos: 12.5, dir: -1, speed: 1.3, color: '#f59e0b' },
            { axis: 'y', pos: 3.5, dir: 1, speed: 1.45, color: '#a78bfa' },
          );
        }
        for (const v of vehs) {
          v.pos += v.dir * v.speed * (dtMs / 1000);
          if (v.pos > 14) { v.pos = 14; v.dir = -1; }
          if (v.pos < 1) { v.pos = 1; v.dir = 1; }
          const gx = v.axis === 'x' ? v.pos : 8;
          const gy = v.axis === 'x' ? 8 : v.pos;
          if (s.buildings.some((b) => Math.abs(b.x - gx) < 0.6 && Math.abs(b.y - gy) < 0.6)) continue;
          const p = iso(gx, gy);
          const vx = v.axis === 'x' ? TW / 2 : -TW / 2;
          const ang = Math.atan2(TH / 2 * v.dir, vx * v.dir);
          const hoverY = p.sy - 7 + Math.sin(t / 240 + v.pos) * 1.2;
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.beginPath(); safeEllipse(ctx, p.sx, p.sy + 2, 13, 4.5, 0, 0, Math.PI * 2, 'ellipse:1423'); ctx.fill();
          ctx.save(); ctx.translate(p.sx, hoverY); ctx.rotate(ang);
          ctx.fillStyle = v.color;
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-12, -5, 24, 10, sanitizeRadius(5)) : ctx.rect(-12, -5, 24, 10); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-3, -3.6, 10, 7.2, sanitizeRadius(3)) : ctx.rect(-3, -3.6, 10, 7.2); ctx.fill();
          ctx.fillStyle = '#fde68a';
          ctx.beginPath(); safeArc(ctx, 11, 0, 2.2, 0, Math.PI * 2, 'arc:1430'); ctx.fill();
          ctx.restore();
          if (night > 0.3) {
            const hg = safeRadialGradient(ctx, p.sx, hoverY, 0, p.sx, hoverY, 30, 'radialGradient:1433');
            hg.addColorStop(0, rgba(v.color, 0.20 * night)); hg.addColorStop(1, rgba(v.color, 0));
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = hg; ctx.beginPath(); safeArc(ctx, p.sx, hoverY, 30, 0, Math.PI * 2, 'arc:1436'); ctx.fill(); ctx.restore();
          }
        }
      }

      // ---- drones & starships ----
      if (animated) {
        for (let i = 0; i < 3; i++) {
          const p = iso(6 + i * 2, 6 + (i % 2) * 2);
          const dxp = p.sx + Math.sin(t / 700 + i * 2.1) * 32;
          const dyp = p.sy - 58 + Math.cos(t / 900 + i) * 8;
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.beginPath(); safeEllipse(ctx, dxp, dyp + 44, 7, 2.6, 0, 0, Math.PI * 2, 'ellipse:1448'); ctx.fill();
          ctx.fillStyle = '#dbe7f3';
          ctx.beginPath(); safeEllipse(ctx, dxp, dyp, 6.5, 3.2, 0, 0, Math.PI * 2, 'ellipse:1450'); ctx.fill();
          ctx.fillStyle = '#7c8aa0'; ctx.beginPath(); safeEllipse(ctx, dxp, dyp + 1.4, 5, 2, 0, 0, Math.PI * 2, 'ellipse:1451'); ctx.fill();
          ctx.strokeStyle = 'rgba(226,232,240,0.85)'; ctx.lineWidth = 1.3;
          const spin = Math.sin(t / 40 + i * 7) * 8;
          ctx.beginPath(); ctx.moveTo(dxp - 9, dyp - 3.5); ctx.lineTo(dxp + 9, dyp - 3.5); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(dxp - 3, dyp - 5 + spin * 0.12); ctx.lineTo(dxp + 3, dyp - 5 - spin * 0.12); ctx.stroke();
          ctx.save(); ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 5;
          ctx.fillStyle = '#22d3ee'; ctx.beginPath(); safeArc(ctx, dxp, dyp + 0.6, 1.6, 0, Math.PI * 2, 'arc:1457'); ctx.fill(); ctx.restore();
        }
        // periodic capital-ship flyby with engine trail
        const flyCycle = (t / 16000) % 1;
        if (flyCycle < 0.5) {
          const fx = iso(0, 0).sx - 260 + flyCycle * (GRID * TW * 1.15);
          const fy = center.sy - 185 + Math.sin(t / 600) * 9;
          ctx.save(); ctx.translate(fx, fy);
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-8, -6); ctx.lineTo(-16, -1); ctx.lineTo(-11, 3); ctx.lineTo(-14, 7); ctx.lineTo(2, 5); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(2, 5); ctx.lineTo(-11, 3); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#38bdf8'; ctx.beginPath(); safeArc(ctx, 3, -1, 3, 0, Math.PI * 2, 'arc:1468'); ctx.fill();
          const flame = 16 + Math.sin(t / 70) * 5;
          ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-15, -2); ctx.lineTo(-15 - flame, 1); ctx.lineTo(-15, 4); ctx.closePath(); ctx.fill();
          ctx.restore();
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const tg = safeRadialGradient(ctx, fx - 18, fy + 1, 0, fx - 18, fy + 1, 26, 'radialGradient:1473');
          tg.addColorStop(0, 'rgba(251,146,60,0.5)'); tg.addColorStop(1, 'rgba(251,146,60,0)');
          ctx.fillStyle = tg; ctx.beginPath(); safeArc(ctx, fx - 18, fy + 1, 26, 0, Math.PI * 2, 'arc:1475'); ctx.fill();
          ctx.restore();
        }
        // ambient particles: motes / embers / spores drifting over the island
        const pCount = Math.round(q.particles * perfRef.current.scale);
        for (let i = 0; i < pCount; i++) {
          const seed = i * 1.618;
          const px = center.sx + Math.sin(t / 1600 + seed) * 230 + Math.sin(seed * 7) * 120;
          const py = center.sy + Math.cos(t / 1900 + seed * 1.7) * 110 + ((i * 47) % 180) - 90;
          const nearVolcano = ((i % 4) === 0);
          ctx.fillStyle = nearVolcano ? 'rgba(251,146,60,0.85)' : 'rgba(253,224,171,0.75)';
          ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t / 700 + seed));
          ctx.beginPath(); safeArc(ctx, px, py - (nearVolcano ? (t / 60 + i * 13) % 40 : 0), nearVolcano ? 1.6 : 1.4, 0, Math.PI * 2, 'arc:1487'); ctx.fill();
        }
        ctx.globalAlpha = 1;
        // night fireflies
        if (night > 0.4) {
          ctx.fillStyle = '#fde68a';
          for (let i = 0; i < Math.round(16 * perfRef.current.scale); i++) {
            const fx = center.sx + Math.sin(t / 1200 + i * 1.9) * 250;
            const fy = center.sy + Math.cos(t / 1400 + i * 2.6) * 95 - 10;
            ctx.globalAlpha = night * (0.3 + 0.6 * Math.abs(Math.sin(t / 500 + i * 2)));
            ctx.beginPath(); safeArc(ctx, fx, fy, 1.7, 0, Math.PI * 2, 'arc:1497'); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }

      /* ---- night tint, then additive lighting pass (world space) ---- */
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (night > 0.04) {
        ctx.fillStyle = `rgba(8,12,44,${night * 0.30})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (duskWarm > 0.05) {
        const dg = ctx.createLinearGradient(0, H * 0.4, 0, H);
        dg.addColorStop(0, 'rgba(249,115,22,0)');
        dg.addColorStop(1, `rgba(249,115,22,${duskWarm * 0.16})`);
        ctx.fillStyle = dg; ctx.fillRect(0, 0, W, H);
      }
      if (q.pools && night > 0.08) {
        ctx.translate(W / 2 + cur.x, H / 2 + cur.y);
        ctx.scale(cur.zoom, cur.zoom);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const b of s.buildings) {
          if (b.status !== 'active') continue;
          const { sx, sy } = iso(b.x, b.y);
          const colr = buildingDef(b.typeId).color;
          const R = b.typeId === 'portal' ? 130 : b.typeId === 'shield' ? 95 : 62 + b.level * 3;
          const pg = safeRadialGradient(ctx, sx, sy - 6, 2, sx, sy - 6, R, 'radialGradient:1524');
          pg.addColorStop(0, rgba(colr, 0.20 * night * (b.typeId === 'portal' ? 1.5 : 1)));
          pg.addColorStop(1, rgba(colr, 0));
          ctx.fillStyle = pg;
          ctx.beginPath(); safeEllipse(ctx, sx, sy - 4, R, R * 0.52, 0, 0, Math.PI * 2, 'ellipse:1528'); ctx.fill();
        }
        ctx.restore();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      /* --------------------- weather & atmosphere (screen) --------------------- */
      const slice = Math.floor(t / 26000) % 5; // 0 clear · 1 rain · 2 snow · 3 ash · 4 fog bank
      if (animated && q.decor >= 1) {
        if (slice === 1) { // rain
          ctx.strokeStyle = 'rgba(147,197,253,0.4)'; ctx.lineWidth = 1.1;
          ctx.beginPath();
          const n = q.decor >= 2 ? 90 : 45;
          for (let i = 0; i < n; i++) {
            const rx = ((i * 97 + now / 2.6) % (W + 80)) - 40;
            const ry = ((i * 57 + now / 1.15) % (H + 40)) - 20;
            ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 13);
          }
          ctx.stroke();
        } else if (slice === 2) { // snow
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          const n = q.decor >= 2 ? 70 : 36;
          for (let i = 0; i < n; i++) {
            const sx2 = ((i * 83 + now / 9 + Math.sin(now / 700 + i) * 14) % (W + 20)) - 10;
            const sy2 = ((i * 41 + now / 22) % (H + 20)) - 10;
            ctx.globalAlpha = 0.35 + (i % 5) * 0.1;
            ctx.beginPath(); safeArc(ctx, sx2, sy2, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2, 'arc:1554'); ctx.fill();
          }
          ctx.globalAlpha = 1;
        } else if (slice === 3) { // ash / dust wind
          ctx.fillStyle = 'rgba(251,190,120,0.7)';
          const n = q.decor >= 2 ? 50 : 25;
          for (let i = 0; i < n; i++) {
            const sx2 = ((i * 61 + now / 6) % (W + 30)) - 15;
            const sy2 = ((i * 37 + Math.sin(now / 900 + i) * 18) % H);
            ctx.globalAlpha = 0.22 + (i % 4) * 0.1;
            ctx.beginPath(); safeArc(ctx, sx2, sy2 + H * 0.25, 1.5, 0, Math.PI * 2, 'arc:1564'); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        if (q.fog && (slice === 4 || night > 0.55)) { // drifting fog banks
          for (let i = 0; i < 5; i++) {
            const fx = (((t / (60 + i * 9)) + i * 310) % (W + 420)) - 210;
            const fy = H * (0.52 + i * 0.09) + Math.sin(t / 2400 + i * 2) * 10;
            const fg = safeRadialGradient(ctx, fx, fy, 4, fx, fy, 190, 'radialGradient:1572');
            fg.addColorStop(0, `rgba(203,213,225,${slice === 4 ? 0.13 : 0.07})`);
            fg.addColorStop(1, 'rgba(203,213,225,0)');
            ctx.fillStyle = fg;
            ctx.save(); ctx.translate(fx, fy); ctx.scale(1, 0.32); ctx.translate(-fx, -fy);
            ctx.beginPath(); safeArc(ctx, fx, fy, 190, 0, Math.PI * 2, 'arc:1577'); ctx.fill(); ctx.restore();
          }
        }
      }

      // cinematic vignette
      const vg = safeRadialGradient(ctx, W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.75, 'radialGradient:1583');
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(0,0,0,${0.30 + night * 0.14})`);
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    };
    // Safe wrapper: a single draw error must NEVER blank the city again.
    // The RAF loop is already rescheduled, the error is logged with its
    // message, and the player gets a visible recovery path (overlay) instead
    // of staring at an empty screen.
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      try {
        drawFrame(now);
        if (!readyRef.current) { readyRef.current = true; setReady(true); }
      } catch (err) {
        console.error('[MultiverseWar] Empire renderer error (city preserved in save):', err);
        if (!errRef.current) {
          errRef.current = err instanceof Error ? err.message : String(err);
          setRenderError(errRef.current);
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('wheel', onWheel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
          pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const p = localPos(e);
          dragRef.current = { sx: p.x, sy: p.y, tx: camTgt.current.x, ty: camTgt.current.y, moved: false };
        }}
        onPointerMove={(e) => {
          const p = localPos(e);
          pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          hoverRef.current = toGrid(p.x, p.y, p.w, p.h);
          // pinch zoom (two pointers)
          if (pointersRef.current.size === 2) {
            const pts = [...pointersRef.current.values()];
            const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            if (!pinchRef.current) pinchRef.current = { d, zoom: camTgt.current.zoom };
            else camTgt.current.zoom = clamp(pinchRef.current.zoom * (d / pinchRef.current.d), 0.42, 2.1);
            if (dragRef.current) dragRef.current.moved = true;
            return;
          }
          const d = dragRef.current;
          if (d) {
            const dx = p.x - d.sx, dy = p.y - d.sy;
            if (Math.hypot(dx, dy) > 6) d.moved = true;
            if (d.moved) {
              camTgt.current.x = d.tx + dx; camTgt.current.y = d.ty + dy;
              const tg = camTgt.current;
              const mx = GRID * TW * tg.zoom * 0.72, my = GRID * TH * tg.zoom * 0.85 + 160;
              tg.x = clamp(tg.x, -mx, mx); tg.y = clamp(tg.y, -my, my);
            }
          }
        }}
        onPointerUp={(e) => {
          pointersRef.current.delete(e.pointerId);
          if (pointersRef.current.size < 2) pinchRef.current = null;
          const d = dragRef.current; dragRef.current = null;
          if (!d || d.moved) return;
          const p = localPos(e);
          const g = toGrid(p.x, p.y, p.w, p.h);
          if (g.x >= 0 && g.x < GRID && g.y >= 0 && g.y < GRID) onTile(g.x, g.y);
        }}
        onPointerCancel={(e) => { pointersRef.current.delete(e.pointerId); pinchRef.current = null; dragRef.current = null; }}
        onPointerLeave={() => { hoverRef.current = null; }}
      />
      {ready && !renderError && (
        <div className="map-city-badge">🏛️ <b>{state.playerName}</b> — Capital · Commander Lv.{state.commanderLevel} · {state.buildings.length} structures</div>
      )}
      {!ready && !renderError && (
        <div className="map-loading"><div className="map-spinner" /><div><b>Building your empire…</b><small>Restoring your saved city</small></div></div>
      )}
      {renderError && (
        <div className="map-error">
          <b>⚠️ The city renderer hit an error</b>
          <span>Your save is safe — this is only a display issue.</span>
          <code>{renderError}</code>
          <button className="btn btn-primary btn-small" onClick={() => window.location.reload()}>↻ Reload city</button>
        </div>
      )}
      <div className="map-controls">
        <button title="Zoom in" onClick={() => { camTgt.current.zoom = clamp(camTgt.current.zoom * 1.22, 0.42, 2.1); }}>＋</button>
        <button title="Zoom out" onClick={() => { camTgt.current.zoom = clamp(camTgt.current.zoom * 0.82, 0.42, 2.1); }}>－</button>
        <button title="Reset camera" onClick={() => { camTgt.current = { x: 0, y: -252, zoom: 0.8 }; }}>⌂</button>
      </div>
      {placingTypeId && (
        <div className="map-placing-banner">Placing <b>{buildingDef(placingTypeId).name}</b> — click a free glowing tile. ESC / ✕ to cancel.</div>
      )}
    </div>
  );
}
