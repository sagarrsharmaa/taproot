/**
 * Pure models for the labs-math-b simulations (no React), so they can be unit-tested.
 */

/* ───────── pan balance ───────── */

/** Balance parameters (SI units). Sensitivity: tan θ = ARM·Δm / MD → 1 kg tips the beam ≈ 5.7°. */
export const BALANCE = {
  G: 9.81, // m/s²
  ARM: 0.2, // m, pivot → pan hook
  MD: 2.0, // kg·m, beam mass × depth of its centre of mass below the knife edge
  I_BEAM: 0.25, // kg·m², beam about the knife edge
  PAN_MASS: 0.5, // kg, each pan
  DAMP: 3.0, // N·m·s/rad, knife-edge friction + air (damping ratio ≈ 0.3: two or three visible swings)
  MAX_TILT: (14 * Math.PI) / 180, // rad, end-stops
  RESTITUTION: 0.3, // bounce off an end-stop
  ARREST_K: 90, // 1/s², stiffness of the arrest that holds the beam level
} as const;

export interface BeamState {
  theta: number; // rad, + = right pan down
  omega: number; // rad/s
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Angle where the beam comes to rest for pan loads mL, mR (kg), limited by the end-stops. */
export function restAngle(mL: number, mR: number): number {
  return clamp(Math.atan((BALANCE.ARM * (mR - mL)) / BALANCE.MD), -BALANCE.MAX_TILT, BALANCE.MAX_TILT);
}

/**
 * Advances the beam by dt seconds (mutates `s`). Damped physical pendulum with hanging pans:
 *   (I₀ + (m_L + m_R + 2·m_pan)·L²)·θ'' = g·L·(m_R − m_L)·cos θ − M·g·d·sin θ − c·θ'
 * Semi-implicit Euler at ≤ 1/480 s sub-steps (stable: ω₀·h ≈ 0.01). End-stops reflect with
 * restitution. When `held`, the arrest pulls the beam back to level (critically damped).
 */
export function stepBeam(s: BeamState, mL: number, mR: number, held: boolean, dt: number): void {
  const { G, ARM, MD, I_BEAM, PAN_MASS, DAMP, MAX_TILT, RESTITUTION, ARREST_K } = BALANCE;
  const n = Math.max(1, Math.ceil(dt * 480));
  const h = dt / n;
  const inertia = I_BEAM + (mL + mR + 2 * PAN_MASS) * ARM * ARM;
  for (let i = 0; i < n; i++) {
    const a = held
      ? -ARREST_K * s.theta - 2 * Math.sqrt(ARREST_K) * s.omega
      : (G * ARM * (mR - mL) * Math.cos(s.theta) - MD * G * Math.sin(s.theta) - DAMP * s.omega) / inertia;
    s.omega += a * h;
    s.theta += s.omega * h;
    if (s.theta > MAX_TILT) {
      s.theta = MAX_TILT;
      if (s.omega > 0) s.omega = -s.omega * RESTITUTION;
    } else if (s.theta < -MAX_TILT) {
      s.theta = -MAX_TILT;
      if (s.omega < 0) s.omega = -s.omega * RESTITUTION;
    }
  }
}

/**
 * True when the beam has visibly come to rest (within 0.15° and barely moving); snaps it onto
 * its goal angle so the readout says exactly "level".
 */
export function settleBeam(s: BeamState, mL: number, mR: number, held: boolean): boolean {
  const goal = held ? 0 : restAngle(mL, mR);
  const pinned = Math.abs(goal) >= BALANCE.MAX_TILT - 1e-9 && Math.abs(s.theta - goal) < 1e-3 && Math.abs(s.omega) < 0.02;
  if ((Math.abs(s.theta - goal) < 2.5e-3 && Math.abs(s.omega) < 0.02) || pinned) {
    s.theta = goal;
    s.omega = 0;
    return true;
  }
  return false;
}

/* ───────── scaling ───────── */

export type ScaleVerdict = 'shorter' | 'same' | 'longer';

/** What multiplying by `factor` does to a positive quantity. */
export function scaleVerdict(factor: number): ScaleVerdict {
  if (Math.abs(factor - 1) < 1e-9) return 'same';
  return factor < 1 ? 'shorter' : 'longer';
}

/* ───────── stretch ───────── */

export const PHOTO = { W: 4, H: 6 } as const;
export type ShapeVerdict = 'same' | 'taller' | 'wider';

/** Compares a resized w × h photo with the original 4 × 6 shape (height ÷ width = 1.5). */
export function shapeVerdict(w: number, h: number): ShapeVerdict {
  const r = h / w;
  const r0 = PHOTO.H / PHOTO.W;
  if (Math.abs(r - r0) < 1e-9) return 'same';
  return r > r0 ? 'taller' : 'wider';
}

/** Horizontal ÷ vertical stretch of the picture: 1 means circles stay round. */
export function circleDistortion(w: number, h: number): number {
  return w / PHOTO.W / (h / PHOTO.H);
}
