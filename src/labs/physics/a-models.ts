/**
 * Physics models for the labs-physics-a Conflict Labs (ice puck, fan cart, truck-vs-car collision).
 * Pure functions, SI units throughout (m, s, kg, N). Unit-tested in a-models.test.ts.
 */

export const G = 9.81;

/** Time for an object at speed v with constant acceleration a to cover distance d (Infinity if it never does). */
export function timeToTravel(v: number, a: number, d: number): number {
  if (d <= 0) return 0;
  const disc = v * v + 2 * a * d;
  if (disc < 0) return Infinity;
  const denom = v + Math.sqrt(disc);
  return denom > 0 ? (2 * d) / denom : Infinity;
}

/* ──────────────────────────── 1. Ice puck ──────────────────────────── */

export const PUCK = {
  /** kg — a regulation ice-hockey puck. */
  mass: 0.17,
  /** s — how long the stick stays in contact during the shove. */
  shoveTime: 0.15,
  /** m — distance from the start spot to the goal line. */
  goalLine: 24,
  /** m — how far the net "gives" while it stops the puck. */
  netDepth: 0.55,
};

export type PuckPhase = 'ready' | 'shove' | 'slide' | 'net' | 'stopped';

export interface PuckState {
  t: number;
  x: number;
  v: number;
  phase: PuckPhase;
  /** Total deceleration while the net is stopping the puck (m/s²). */
  netDecel: number;
  stoppedBy?: 'friction' | 'net';
}

export interface PuckParams {
  /** Launch speed given by the shove (m/s). */
  v0: number;
  /** Coefficient of kinetic friction between puck and surface. */
  mu: number;
}

export const puckReady = (): PuckState => ({ t: 0, x: 0, v: 0, phase: 'ready', netDecel: 0 });
export const puckLaunch = (): PuckState => ({ t: 0, x: 0, v: 0, phase: 'shove', netDecel: 0 });

/** Horizontal forces on the puck (N). `net` is signed (+ = direction of travel). */
export function puckForces(s: PuckState, p: PuckParams) {
  const m = PUCK.mass;
  const fr = p.mu * m * G;
  switch (s.phase) {
    case 'shove': {
      // The stick pushes just hard enough to beat friction and reach v0 at release.
      const net = (m * p.v0) / PUCK.shoveTime;
      return { push: net + fr, friction: fr, netPush: 0, net };
    }
    case 'slide':
      return { push: 0, friction: s.v > 0 ? fr : 0, netPush: 0, net: s.v > 0 && fr > 0 ? -fr : 0 };
    case 'net': {
      const total = m * s.netDecel;
      return { push: 0, friction: fr, netPush: Math.max(0, total - fr), net: -total };
    }
    default:
      return { push: 0, friction: 0, netPush: 0, net: 0 };
  }
}

/**
 * Advance the puck by dt. Uses exact constant-acceleration kinematics and splits the
 * step at every event (release, stop, entering the net), so results don't depend on dt.
 */
export function stepPuck(s0: PuckState, dt: number, p: PuckParams): PuckState {
  const s: PuckState = { ...s0 };
  let rem = dt;
  for (let guard = 0; rem > 1e-12 && guard < 12; guard++) {
    if (s.phase === 'ready' || s.phase === 'stopped') break;
    if (s.phase === 'shove') {
      const a = p.v0 / PUCK.shoveTime;
      const h = Math.min(rem, PUCK.shoveTime - s.t);
      s.x += s.v * h + 0.5 * a * h * h;
      s.v += a * h;
      s.t += h;
      rem -= h;
      if (s.t >= PUCK.shoveTime - 1e-12) {
        s.t = PUCK.shoveTime;
        s.v = p.v0;
        s.phase = 'slide';
      }
      continue;
    }
    if (s.phase === 'slide') {
      const a = -p.mu * G;
      const tStop = a < 0 ? s.v / -a : Infinity;
      const tNet = timeToTravel(s.v, a, PUCK.goalLine - s.x);
      const h = Math.min(rem, tStop, tNet);
      s.x += s.v * h + 0.5 * a * h * h;
      s.v = Math.max(0, s.v + a * h);
      s.t += h;
      rem -= h;
      if (h === tStop) {
        s.v = 0;
        s.phase = 'stopped';
        s.stoppedBy = 'friction';
      } else if (h === tNet) {
        s.x = PUCK.goalLine;
        s.phase = 'net';
        s.netDecel = (s.v * s.v) / (2 * PUCK.netDepth);
      }
      continue;
    }
    // In the net: the mesh pushes back hard and stops the puck within netDepth.
    const tStop = s.netDecel > 0 ? s.v / s.netDecel : 0;
    const h = Math.min(rem, tStop);
    s.x += s.v * h - 0.5 * s.netDecel * h * h;
    s.v = Math.max(0, s.v - s.netDecel * h);
    s.t += h;
    rem -= h;
    if (h === tStop) {
      s.v = 0;
      s.phase = 'stopped';
      s.stoppedBy = 'net';
    }
  }
  return s;
}

/** Full run (for axis sizing and tests). */
export function simulatePuck(p: PuckParams, dt = 1 / 120, maxT = 90) {
  let s = puckLaunch();
  const samples: [number, number][] = [[0, 0]];
  while (s.phase !== 'stopped' && s.t < maxT) {
    s = stepPuck(s, dt, p);
    samples.push([s.t, s.v]);
  }
  return { final: s, samples, duration: s.t };
}

/** What each prediction option says the puck's speed does on frictionless ice. */
export type PuckPrediction = 'fades' | 'constant' | 'stops-now';

export function puckGhost(pred: string | undefined, v0: number, t: number): { v: number; x: number } | null {
  const tau = PUCK.shoveTime;
  if (t <= tau) {
    const a = v0 / tau;
    return { v: a * t, x: 0.5 * a * t * t };
  }
  const xr = 0.5 * v0 * tau;
  const u = t - tau;
  const decay = (T: number) => (u < T ? { v: v0 * (1 - u / T), x: xr + v0 * (u - (u * u) / (2 * T)) } : { v: 0, x: xr + (v0 * T) / 2 });
  switch (pred) {
    case 'fades':
      return decay(3);
    case 'stops-now':
      return decay(0.4);
    case 'constant': {
      const x = xr + v0 * u;
      return x < PUCK.goalLine ? { v: v0, x } : null; // the real puck shows what the net does
    }
    default:
      return null;
  }
}

/* ──────────────────────────── 2. Fan (thrust) cart ──────────────────────────── */

export const CART = {
  /** s — length of one recorded run. */
  runTime: 5,
  /** kg/m — quadratic drag coefficient of the optional drag sail (F = b·v²). */
  dragB: 0.35,
  /** kg — cart + fan with no extra blocks. */
  baseMass: 0.5,
  blockMass: 0.25,
  /** m — drawn cart length. */
  length: 0.5,
};

export interface CartState {
  t: number;
  x: number;
  v: number;
  fanOn: boolean;
  /** Time the fan was switched off (if it was). */
  tOff?: number;
}

export interface CartParams {
  /** Fan thrust (N). */
  F: number;
  /** Total mass (kg). */
  m: number;
  /** Drag sail fitted? */
  drag: boolean;
}

export const cartStart = (): CartState => ({ t: 0, x: 0, v: 0, fanOn: true });

export function cartForces(s: CartState, p: CartParams) {
  const thrust = s.fanOn ? p.F : 0;
  const drag = p.drag ? CART.dragB * s.v * Math.abs(s.v) : 0;
  const net = thrust - drag;
  return { thrust, drag, net, a: net / p.m };
}

/** Advance the cart by dt with midpoint (RK2) sub-steps — exact for constant force. */
export function stepCart(s0: CartState, dt: number, p: CartParams): CartState {
  const s: CartState = { ...s0 };
  const n = Math.max(1, Math.ceil(dt / (1 / 480)));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const a1 = cartForces(s, p).a;
    const vMid = s.v + 0.5 * h * a1;
    const a2 = cartForces({ ...s, v: vMid }, p).a;
    s.x += s.v * h + 0.5 * a1 * h * h;
    s.v += a2 * h;
    s.t += h;
  }
  return s;
}

export type CartPrediction = 'levels-off' | 'steady-rise' | 'rise-fall';

/** Speed the learner's chosen prediction implies, for acceleration a = F/m. */
export function cartGhostV(pred: string | undefined, a: number, t: number): number | null {
  switch (pred) {
    case 'levels-off':
      return a * 1.0 * (1 - Math.exp(-t / 0.35));
    case 'steady-rise':
      return a * t;
    case 'rise-fall': {
      const tp = 1.2;
      return t <= tp ? a * t : a * tp * Math.max(0, 1 - (t - tp) / 2.5);
    }
    default:
      return null;
  }
}

/** Ghost trajectory sampled every `dt` (positions by trapezoid integration). */
export function cartGhostPath(pred: string | undefined, a: number, T = CART.runTime, dt = 1 / 60) {
  if (cartGhostV(pred, a, 0) === null) return null;
  const pts: { t: number; v: number; x: number }[] = [];
  let x = 0;
  let prev = 0;
  for (let i = 0; i * dt <= T + 1e-9; i++) {
    const t = i * dt;
    const v = cartGhostV(pred, a, t) ?? 0;
    if (i > 0) x += 0.5 * (v + prev) * dt;
    pts.push({ t, v, x });
    prev = v;
  }
  return pts;
}

/* ──────────────────────────── 3. Truck vs. car ──────────────────────────── */

/**
 * Both vehicles carry identical progressive spring bumpers. When the bumper plates touch,
 * the two springs are squeezed in series by the total overlap s (each by s/2), and ONE contact
 * force F(s, ṡ) = (k·s + k3·s³)(1 + λ·ṡ) — never negative — is applied to BOTH bodies:
 * −F on the truck, +F on the car. Nothing else is assumed; the equal-and-opposite pair is the
 * single interaction, and momentum conservation falls out of the integration.
 */
export const CRASH = {
  /** N/m — linear stiffness of the two bumpers in series. */
  k: 260_000,
  /** N/m³ — progressive (hardening) term so bumpers never bottom out. */
  k3: 210_000,
  /** s/m — Hunt–Crossley damping (makes the bump realistically inelastic, force stays ≥ 0). */
  lambda: 0.05,
  /** m — natural length of each spring bumper. */
  bumper: 1.25,
  /** s — integration step. */
  dt: 2e-5,
  /** s — trajectory sample spacing. */
  sampleDt: 5e-4,
  /** s — how long to keep recording after the vehicles separate. */
  after: 0.4,
};

export interface CrashParams {
  /** Truck mass (kg). */
  mt: number;
  /** Car mass (kg). */
  mc: number;
  /** Truck speed to the right (m/s, ≥ 0). */
  vt: number;
  /** Car speed to the left, toward the truck (m/s, ≥ 0). */
  vc: number;
}

export interface CrashSample {
  t: number;
  /** Truck body front (m). Truck occupies [xt − length, xt]; its bumper plate rests at xt + bumper. */
  xt: number;
  /** Car body front (m). Car occupies [xc, xc + length]; its plate rests at xc − bumper. */
  xc: number;
  /** Signed velocities (m/s, + = right). */
  vt: number;
  vc: number;
  /** Contact force magnitude (N): the truck pushes the car with +F, the car pushes the truck with −F. */
  F: number;
  /** Total spring overlap (m); each bumper is squeezed by s/2. */
  s: number;
  /** Crash-dummy head offset relative to its seat (m, + = right). */
  headT: number;
  headC: number;
}

export interface CrashResult {
  params: CrashParams;
  samples: CrashSample[];
  /** First and last contact times (s). Undefined if the vehicles never touch. */
  tContact?: number;
  tSeparate?: number;
  duration: number;
  peakF: number;
  peakS: number;
  /** Velocities after the crash (m/s, signed). */
  vtAfter: number;
  vcAfter: number;
  /** Peak accelerations magnitudes (m/s²). */
  peakAt: number;
  peakAc: number;
  /** Total momentum before/after (kg·m/s) — conservation check. */
  pBefore: number;
  pAfter: number;
}

export function crashForce(s: number, sDot: number): number {
  if (s <= 0) return 0;
  const f = (CRASH.k * s + CRASH.k3 * s * s * s) * (1 + CRASH.lambda * sDot);
  return f > 0 ? f : 0;
}

/** Drawn vehicle sizes grow gently with mass so the mass difference is visible. */
export const truckLength = (mt: number) => 5.4 + (4.6 * (mt - 1000)) / 19000;
export const carLength = (mc: number) => 3.8 + (1.0 * (mc - 600)) / 1900;

/** Initial gap between bumper plates: long enough to see the approach, short enough to stay in view. */
export function crashGap(p: CrashParams) {
  return Math.min(6, Math.max(2, 0.45 * (p.vt + p.vc)));
}

/** Starting body-front positions: placed so that, at constant speed, the plates would meet at x = 0. */
export function crashStart(p: CrashParams): { xt: number; xc: number } {
  const vRel = p.vt + p.vc;
  const gap = crashGap(p);
  const shareT = vRel > 0 ? p.vt / vRel : 0.5;
  return { xt: -gap * shareT - CRASH.bumper, xc: gap * (1 - shareT) + CRASH.bumper };
}

export function simulateCollision(p: CrashParams): CrashResult {
  const { dt, sampleDt, bumper } = CRASH;
  const vRel = p.vt + p.vc;
  const start = crashStart(p);
  let xt = start.xt;
  let xc = start.xc;
  let vt = p.vt;
  let vc = -p.vc;
  // Crash-dummy heads: damped spring (3 Hz, ζ = 0.35) driven by the vehicle's acceleration.
  const w = 2 * Math.PI * 3;
  const z = 0.35;
  let hT = 0,
    hTv = 0,
    hC = 0,
    hCv = 0;

  const samples: CrashSample[] = [];
  let t = 0;
  let tContact: number | undefined;
  let tSeparate: number | undefined;
  let peakF = 0;
  let peakS = 0;
  let nextSample = 0;
  const pBefore = p.mt * vt + p.mc * vc;
  const tMax = 4;
  const overlap = () => xt - xc + 2 * bumper;
  let F = 0;

  while (t <= tMax + 1e-12) {
    const s = overlap();
    F = crashForce(s, vt - vc);
    if (t >= nextSample - 1e-12) {
      samples.push({ t, xt, xc, vt, vc, F, s: Math.max(0, s), headT: hT, headC: hC });
      nextSample += sampleDt;
    }
    if (F > 0 && tContact === undefined) tContact = t;
    if (tContact !== undefined && tSeparate === undefined && s <= 0 && t > tContact) tSeparate = t;
    if (tSeparate !== undefined && t >= tSeparate + CRASH.after) break;
    if (tContact === undefined && vRel <= 0 && t > 0.5) break;
    peakF = Math.max(peakF, F);
    peakS = Math.max(peakS, s);

    const at = -F / p.mt;
    const ac = F / p.mc;
    // Semi-implicit (symplectic) Euler: the same F enters both bodies, so Σp is conserved exactly.
    vt += at * dt;
    vc += ac * dt;
    xt += vt * dt;
    xc += vc * dt;
    hTv += (-at - 2 * z * w * hTv - w * w * hT) * dt;
    hT += hTv * dt;
    hCv += (-ac - 2 * z * w * hCv - w * w * hC) * dt;
    hC += hCv * dt;
    t += dt;
  }
  const last = samples[samples.length - 1];
  return {
    params: p,
    samples,
    tContact,
    tSeparate,
    duration: last.t,
    peakF,
    peakS: Math.max(0, peakS),
    vtAfter: vt,
    vcAfter: vc,
    peakAt: peakF / p.mt,
    peakAc: peakF / p.mc,
    pBefore,
    pAfter: p.mt * vt + p.mc * vc,
  };
}

/** Linearly interpolated trajectory sample at sim time t. */
export function crashSampleAt(r: CrashResult, t: number): CrashSample {
  const { samples } = r;
  const f = Math.max(0, Math.min(samples.length - 1, t / CRASH.sampleDt));
  const i = Math.floor(f);
  const j = Math.min(samples.length - 1, i + 1);
  const u = f - i;
  const a = samples[i];
  const b = samples[j];
  const L = (k: keyof CrashSample) => a[k] + (b[k] - a[k]) * u;
  return { t: L('t'), xt: L('xt'), xc: L('xc'), vt: L('vt'), vc: L('vc'), F: L('F'), s: L('s'), headT: L('headT'), headC: L('headC') };
}

export type CrashPrediction = 'truck-harder' | 'equal' | 'no-pushback';
