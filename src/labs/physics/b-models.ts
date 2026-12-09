/**
 * Pure physics for the labs-physics-b simulations (drop tower, vertical toss, curved exit).
 * Everything here is closed-form where possible, so the sims are exact and numerically stable
 * at any frame rate or playback speed. SI units throughout (m, s, kg, N).
 */

export const G = 9.81; // m/s² — Earth surface gravity
export const RHO_AIR = 1.225; // kg/m³ — sea-level air at 15 °C

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/* ════════════════════════ Drop tower ════════════════════════ */

export type DropEnv = 'vacuum' | 'air';
export type FallerKind = 'ball' | 'hammer' | 'feather' | 'sheet' | 'crumple';

export interface Faller {
  id: string;
  /** Learner-facing name, e.g. "10 kg ball". */
  name: string;
  kind: FallerKind;
  /** kg */
  mass: number;
  /** Drag coefficient × frontal area (m²). Quadratic drag: F = ½ ρ (CdA) v². */
  cdA: number;
  /** Visual half-size in px at the reference scale (purely cosmetic). */
  size: number;
}

export type DropPairId = 'balls' | 'hammer-feather' | 'paper';

export interface DropPair {
  id: DropPairId;
  label: string;
  /** Short chip label. */
  chip: string;
  heavy: Faller;
  light: Faller;
}

/** Iron (ρ ≈ 7 870 kg/m³) spheres: r = 3.1 cm and 6.7 cm, sphere Cd ≈ 0.47. */
const ball1: Faller = { id: 'ball1', name: '1 kg ball', kind: 'ball', mass: 1, cdA: 0.47 * Math.PI * 0.031 ** 2, size: 7.5 };
const ball10: Faller = { id: 'ball10', name: '10 kg ball', kind: 'ball', mass: 10, cdA: 0.47 * Math.PI * 0.067 ** 2, size: 15 };
/** Apollo 15: a 1.32 kg geologic hammer and a ~0.03 g falcon feather (terminal speed ≈ 0.7 m/s in air). */
const hammer: Faller = { id: 'hammer', name: 'Hammer', kind: 'hammer', mass: 1.32, cdA: 0.8 * 0.004, size: 15 };
const feather: Faller = { id: 'feather', name: 'Feather', kind: 'feather', mass: 0.00003, cdA: 0.00098, size: 15 };
/** An 80 gsm A4 sheet (5 g, 0.0624 m², flat-plate Cd ≈ 1.17) vs. the same sheet crumpled into a ~3 cm ball. */
const sheet: Faller = { id: 'sheet', name: 'Flat sheet', kind: 'sheet', mass: 0.005, cdA: 1.17 * 0.0624, size: 17 };
const crumple: Faller = { id: 'crumple', name: 'Crumpled sheet', kind: 'crumple', mass: 0.005, cdA: 0.6 * Math.PI * 0.03 ** 2, size: 8 };

export const DROP_PAIRS: Record<DropPairId, DropPair> = {
  balls: { id: 'balls', label: '1 kg and 10 kg iron balls', chip: '1 kg vs 10 kg', heavy: ball10, light: ball1 },
  'hammer-feather': { id: 'hammer-feather', label: 'Hammer and feather', chip: 'Hammer vs feather', heavy: hammer, light: feather },
  paper: { id: 'paper', label: 'Flat vs crumpled paper (same 5 g sheet)', chip: 'Flat vs crumpled paper', heavy: crumple, light: sheet },
};

/** Terminal speed in air (m/s): drag = weight ⇔ ½ ρ CdA v² = m g. */
export function terminalSpeed(f: Faller, g = G, rho = RHO_AIR): number {
  return Math.sqrt((2 * f.mass * g) / (rho * f.cdA));
}

/** ln(cosh x) without overflow for large |x|. */
export function logCosh(x: number): number {
  const ax = Math.abs(x);
  return ax + Math.log1p(Math.exp(-2 * ax)) - Math.LN2;
}

export interface FallSample {
  /** Distance fallen (m). */
  y: number;
  /** Downward speed (m/s). */
  v: number;
  /** Downward acceleration (m/s²). */
  a: number;
  /** Air drag as a fraction of weight (0…1). */
  drag: number;
}

/**
 * State of an object dropped from rest at t = 0. Exact solution of m dv/dt = mg − ½ρCdA v²:
 * v = vₜ tanh(gt/vₜ), y = (vₜ²/g) ln cosh(gt/vₜ). In vacuum: v = gt, y = ½gt².
 */
export function fallAt(f: Faller, env: DropEnv, t: number, g = G): FallSample {
  if (t <= 0) return { y: 0, v: 0, a: g, drag: 0 };
  if (env === 'vacuum') return { y: 0.5 * g * t * t, v: g * t, a: g, drag: 0 };
  const vt = terminalSpeed(f, g);
  const x = (g * t) / vt;
  const th = Math.tanh(x);
  return { y: ((vt * vt) / g) * logCosh(x), v: vt * th, a: g * (1 - th * th), drag: th * th };
}

/** Time (s) to fall height h from rest. Inverts the closed form: t = (vₜ/g)·acosh(exp(gh/vₜ²)). */
export function landingTime(f: Faller, env: DropEnv, h: number, g = G): number {
  if (h <= 0) return 0;
  if (env === 'vacuum') return Math.sqrt((2 * h) / g);
  const vt = terminalSpeed(f, g);
  const u = (h * g) / (vt * vt);
  // acosh(eᵘ) = u + ln(1 + √(1 − e^(−2u)))  — stable for huge u (feathers!)
  return (vt / g) * (u + Math.log1p(Math.sqrt(-Math.expm1(-2 * u))));
}

/** Speed (m/s) at the moment of landing. */
export function landingSpeed(f: Faller, env: DropEnv, h: number, g = G): number {
  return fallAt(f, env, landingTime(f, env, h, g), g).v;
}

export type DropPredictionId = 'heavy-first' | 'heavy-10x' | 'together';

/**
 * Where the LIGHT object "should" be according to a prediction (distance fallen, m), for the
 * 1 kg vs 10 kg vacuum drop. null = the prediction agrees with physics (no separate ghost).
 */
export function dropGhostY(predictionId: string | undefined, t: number, h: number, g = G): number | null {
  if (t <= 0) return predictionId === 'heavy-first' || predictionId === 'heavy-10x' ? 0 : null;
  if (predictionId === 'heavy-first') return Math.min(h, 0.5 * 0.72 * g * t * t); // "a bit behind"
  if (predictionId === 'heavy-10x') return Math.min(h, (0.5 * g * t * t) / 10); // Aristotle: 10× heavier, 10× faster
  return null;
}

/* ════════════════════════ Vertical toss ════════════════════════ */

export interface TossSample {
  /** Height above the release point (m). */
  y: number;
  /** Velocity (m/s), + up. */
  v: number;
  /** Acceleration (m/s²), + up. Always −g in free flight. */
  a: number;
}

/** Ball thrown straight up at v0 from y = 0 (no air resistance). Valid for 0 ≤ t ≤ flight time. */
export function tossAt(v0: number, t: number, g = G): TossSample {
  const tc = clamp(t, 0, tossFlightTime(v0, g));
  return { y: v0 * tc - 0.5 * g * tc * tc, v: v0 - g * tc, a: -g };
}

export const tossTopTime = (v0: number, g = G) => v0 / g;
export const tossMaxHeight = (v0: number, g = G) => (v0 * v0) / (2 * g);
export const tossFlightTime = (v0: number, g = G) => (2 * v0) / g;

export type TossPredictionId = 'zero-stopped' | 'down-g' | 'zero-balanced';

/** Predictions that claim a = 0 at the top imply the ball would hang there (v stops changing). */
export function tossGhostHangs(predictionId: string | undefined): boolean {
  return predictionId === 'zero-stopped' || predictionId === 'zero-balanced';
}

/* ════════════════════════ Circular motion & exit paths ════════════════════════ */

export interface Vec {
  x: number;
  y: number;
}

/** Position on a circle (world coords, y up). Motion is counter-clockwise. */
export const onCircle = (c: Vec, r: number, theta: number): Vec => ({ x: c.x + r * Math.cos(theta), y: c.y + r * Math.sin(theta) });
/** Unit tangent for counter-clockwise motion at angle θ. */
export const tangentAt = (theta: number): Vec => ({ x: -Math.sin(theta), y: Math.cos(theta) });
/** Unit outward radial direction at angle θ. */
export const radialAt = (theta: number): Vec => ({ x: Math.cos(theta), y: Math.sin(theta) });

/** Centripetal force (N) needed for uniform circular motion: F = m v² / r. */
export const centripetalForce = (m: number, v: number, r: number) => (m * v * v) / r;

export type ExitPathId = 'tangent' | 'curve' | 'radial' | 'spiral';

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const inside = (p: Vec, b: Bounds) => p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY;

/**
 * A candidate path after leaving a circle of radius r (centre c) at angle θ, moving CCW.
 *  - tangent: Newton — straight line along the velocity at release (the real path).
 *  - curve:   "curved memory" — keeps turning the same way, curvature fading (κ = e^(−s/1.3r)/r).
 *  - radial:  "centrifugal" — flies straight out along the radius.
 *  - spiral:  outward push while still circling — an Archimedean spiral R = r(1 + 0.34 φ), ~200° of it.
 * The polyline is clipped to `b` (the visible table) and to `maxLen` metres.
 */
export function exitPath(id: ExitPathId, c: Vec, r: number, theta: number, b: Bounds, maxLen = 40): Vec[] {
  const p0 = onCircle(c, r, theta);
  const pts: Vec[] = [p0];
  const ds = Math.max(0.01, r / 40);
  if (id === 'tangent' || id === 'radial') {
    const d = id === 'tangent' ? tangentAt(theta) : radialAt(theta);
    // walk to the boundary in one step (exact), then clip
    let tMax = maxLen;
    if (d.x > 1e-9) tMax = Math.min(tMax, (b.maxX - p0.x) / d.x);
    if (d.x < -1e-9) tMax = Math.min(tMax, (b.minX - p0.x) / d.x);
    if (d.y > 1e-9) tMax = Math.min(tMax, (b.maxY - p0.y) / d.y);
    if (d.y < -1e-9) tMax = Math.min(tMax, (b.minY - p0.y) / d.y);
    tMax = Math.max(0, tMax);
    pts.push({ x: p0.x + d.x * tMax, y: p0.y + d.y * tMax });
    return pts;
  }
  if (id === 'curve') {
    let heading = theta + Math.PI / 2;
    let p = p0;
    const L = 1.3 * r;
    for (let s = 0; s < maxLen; s += ds) {
      const k = Math.exp(-s / L) / r;
      const mid = heading + (k * ds) / 2;
      p = { x: p.x + Math.cos(mid) * ds, y: p.y + Math.sin(mid) * ds };
      heading += k * ds;
      if (!inside(p, b)) break;
      pts.push(p);
    }
    return pts;
  }
  // spiral
  let len = 0;
  let prev = p0;
  const dphi = ds / (r * 2);
  for (let phi = dphi; phi < Math.PI * 1.15 && len < maxLen; phi += dphi) {
    const R = r * (1 + 0.34 * phi);
    const p = onCircle(c, R, theta + phi);
    if (!inside(p, b)) break;
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    pts.push(p);
    prev = p;
  }
  return pts;
}

/** Signed angle (deg) between two direction vectors, a→b. */
export function angleBetweenDeg(a: Vec, b: Vec): number {
  return (Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) * 180) / Math.PI;
}

/** Distance along a ray from p (unit direction d) to the edge of bounds b. */
export function rayToEdge(p: Vec, d: Vec, b: Bounds): number {
  let t = Infinity;
  if (d.x > 1e-9) t = Math.min(t, (b.maxX - p.x) / d.x);
  if (d.x < -1e-9) t = Math.min(t, (b.minX - p.x) / d.x);
  if (d.y > 1e-9) t = Math.min(t, (b.maxY - p.y) / d.y);
  if (d.y < -1e-9) t = Math.min(t, (b.minY - p.y) / d.y);
  return Number.isFinite(t) ? Math.max(0, t) : 0;
}
