// Canvas geometry safety layer (v5 "God Mode" Phase 1).
//
// Root cause of the reported crash
//   "Failed to execute 'arc' ... The radius provided (-0.74303) is negative"
// was a signed-modulo phase: `((t/1100 + i/3 + dx) % 1)` with dx = -19 yields
// a NEGATIVE phase in (-1, 0], so a particle radius `3 + ph*5` went below 0.
// Fixed at the source with phase01() below, plus defense-in-depth: every
// arc/ellipse/radial-gradient in the renderer now routes through these
// wrappers, which clamp invalid radii to 0 and emit a rate-limited diagnostic
// naming the callsite label instead of throwing and killing the frame.

/** Normalize any real number into [0, 1) — a safe animation phase. */
export function phase01(x: number): number {
  if (!Number.isFinite(x)) return 0;
  const m = x % 1;
  return m < 0 ? m + 1 : m;
}

/** A radius/gradient radius must be finite and >= 0 or the canvas throws. */
export function sanitizeRadius(r: number): number {
  return Number.isFinite(r) && r > 0 ? r : 0;
}

let invalidCount = 0;
const MAX_WARNINGS = 25;

/** Rate-limited diagnostic so a bad callsite is identifiable but never spams. */
export function reportInvalidGeometry(label: string, kind: string, value: number): void {
  invalidCount += 1;
  if (invalidCount <= MAX_WARNINGS) {
    // eslint-disable-next-line no-console
    console.warn(`[MultiverseWar] invalid canvas geometry clamped: ${kind} at ${label} (value=${value})`);
  }
}

export function invalidGeometryCount(): number {
  return invalidCount;
}

/** Test hook: reset the diagnostic counter between test cases. */
export function resetInvalidGeometryCount(): void {
  invalidCount = 0;
}

type Ctx2D = Pick<CanvasRenderingContext2D, 'arc' | 'ellipse' | 'createRadialGradient'>;

export function safeArc(
  ctx: Ctx2D, x: number, y: number, r: number,
  startAngle: number, endAngle: number, label = 'arc',
): void {
  const sr = sanitizeRadius(r);
  if (sr !== r) reportInvalidGeometry(label, 'arc radius', r);
  ctx.arc(x, y, sr, startAngle, endAngle);
}

export function safeEllipse(
  ctx: Ctx2D, x: number, y: number, rx: number, ry: number,
  rotation: number, startAngle: number, endAngle: number, label = 'ellipse',
): void {
  const srx = sanitizeRadius(rx);
  const sry = sanitizeRadius(ry);
  if (srx !== rx) reportInvalidGeometry(label, 'ellipse radiusX', rx);
  if (sry !== ry) reportInvalidGeometry(label, 'ellipse radiusY', ry);
  ctx.ellipse(x, y, srx, sry, rotation, startAngle, endAngle);
}

/**
 * v6 visual progression tier for a building level (0–5). Pure mapping so the
 * renderer can add *features* per tier (lights, conduit rings, drones, rune
 * wards, crown beacons) instead of merely scaling buildings up.
 */
export function visualTier(level: number): number {
  const l = Number.isFinite(level) ? level : 1;
  if (l >= 10) return 5;
  if (l >= 7) return 4;
  if (l >= 5) return 3;
  if (l >= 3) return 2;
  if (l >= 2) return 1;
  return 0;
}

export function safeRadialGradient(
  ctx: Ctx2D,
  x0: number, y0: number, r0: number,
  x1: number, y1: number, r1: number,
  label = 'radialGradient',
): CanvasGradient {
  const sr0 = sanitizeRadius(r0);
  const sr1raw = sanitizeRadius(r1);
  if (sr0 !== r0) reportInvalidGeometry(label, 'gradient inner radius', r0);
  if (sr1raw !== r1) reportInvalidGeometry(label, 'gradient outer radius', r1);
  // Outer < inner renders as a hard disc; normalize so intent survives.
  const sr1 = Math.max(sr0, sr1raw);
  return ctx.createRadialGradient(x0, y0, sr0, x1, y1, sr1);
}
