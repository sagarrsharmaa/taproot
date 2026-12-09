/**
 * Model for lab.bio.antibiotic — Lederberg & Lederberg (1952) replica plating.
 *
 * Biology (simplified but quantitatively honest):
 *  - Each founder cell spread on drug-free agar grows into a colony. Cell number follows a
 *    logistic curve: N(t) = K / (1 + (K − 1)·e^(−r(t − lag))), r = 1.0 h⁻¹ (doubling ≈ 42 min
 *    on agar), K = 10⁹ cells per colony.
 *  - Every cell division is a chance for a copying error. Streptomycin-resistance (rpsL) point
 *    mutations arise at roughly μ = 10⁻¹⁰ per division, independent of any antibiotic. A colony of
 *    N cells has undergone ≈ N divisions, so P(colony carries ≥ 1 resistant mutant by time t) =
 *    1 − exp(−μ·N(t)). We pre-draw each colony's threshold U ~ Exp(1): the first resistant cell arises
 *    when μ·N(t) reaches U. That makes the process deterministic per seed and monotone in time
 *    (grow longer → the same mutants plus possibly new ones).
 *  - The velvet copies every colony to the same spot on each replica plate (orientation-marked).
 *    We assume the velvet picks up cells from every part of a colony, so a colony's resistant cells
 *    travel with it (textbook simplification; the real experiment used dense lawns).
 *  - On streptomycin, susceptible cells are inhibited above their MIC (~8 µg/mL); rpsL mutants
 *    tolerate > 1000 µg/mL, so on the doses offered they grow normally.
 */

/**
 * Seeded PRNG — the same mulberry32 algorithm as SimKit's, re-stated here so this model stays
 * free of React/CSS imports (unit-testable in plain Node).
 */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const GROWTH = {
  /** Specific growth rate, per hour. */
  r: 1.0,
  /** Cells per colony at saturation. */
  K: 1e9,
  /** Resistance mutations per cell division (order of magnitude for rpsL / streptomycin). */
  mu: 1e-10,
  /** Hours a replica plate is incubated. */
  replicaHours: 18,
} as const;

/** Streptomycin doses offered (µg/mL). */
export const DOSES = [0, 2, 4, 8, 16, 32, 64, 128] as const;
/** Minimum inhibitory concentration for the susceptible (wild-type) strain, µg/mL. */
export const MIC_SUSCEPTIBLE = 8;
/** Usable area of the agar, as a fraction of the plate radius. */
export const AGAR_R = 0.84;

export interface Colony {
  id: number;
  /** Position in the unit disc (plate coordinates, +v = down). */
  u: number;
  v: number;
  /** Lag before exponential growth starts (h) — colonies don't all start at once. */
  lag: number;
  /** Visual size factor. */
  size: number;
  /** Hours after plating when the first resistant cell arises; null = not within the saturating growth. */
  tMut: number | null;
  /** Direction (radians) of the resistant sector, for the "show hidden genotypes" view. */
  sectorDir: number;
}

/** Logistic cell count of one colony at time t (h after plating). */
export function cellsAt(t: number, lag = 0): number {
  const { r, K } = GROWTH;
  const tt = Math.max(0, t - lag);
  return K / (1 + (K - 1) * Math.exp(-r * tt));
}

/** Inverse of cellsAt: time at which a colony reaches n cells (n in [1, K)). */
export function timeToReach(n: number, lag = 0): number {
  const { r, K } = GROWTH;
  if (n <= 1) return lag;
  if (n >= K) return Infinity;
  return lag + Math.log((n * (K - 1)) / (K - n)) / r;
}

/** Visual radius factor 0..~1.2 of a colony after t hours of growth from a single cell. */
export function colonyRadius(c: Colony, t: number): number {
  const x = (t - 7.5 - c.lag) / 17;
  if (x <= 0) return 0;
  return Math.pow(Math.min(1, x), 0.85) * c.size;
}

/** Visual radius factor of a colony on a replica plate, `h` hours after stamping (starts from many cells). */
export function replicaRadius(c: Colony, h: number): number {
  const x = (h - 2.5) / 13;
  if (x <= 0) return 0;
  return Math.pow(Math.min(1, x), 0.85) * c.size;
}

export function isResistantAt(c: Colony, t: number): boolean {
  return c.tMut !== null && c.tMut <= t + 1e-9;
}

/** Total cells on the master plate at time t. */
export function totalCells(colonies: Colony[], t: number): number {
  let s = 0;
  for (const c of colonies) s += cellsAt(t, c.lag);
  return s;
}

/** Number of colonies visible (above ~0.1 mm) at time t. */
export function visibleColonies(colonies: Colony[], t: number): number {
  return colonies.filter((c) => colonyRadius(c, t) > 0.05).length;
}

/**
 * Relative growth (0..1) of a transferred colony on streptomycin at `dose` µg/mL.
 * Susceptible cells are progressively inhibited and fail to grow at/above the MIC.
 */
export function drugGrowth(dose: number, resistant: boolean): number {
  if (resistant || dose <= 0) return 1;
  const x = dose / MIC_SUSCEPTIBLE;
  return x >= 1 ? 0 : 1 - x * x;
}

export function isSelective(dose: number): boolean {
  return drugGrowth(dose, false) === 0;
}

export interface Spot {
  /** 1-based label used on every plate. */
  n: number;
  colony: Colony;
}

/** Colonies that carry resistance at stamping time, numbered clockwise from the orientation mark. */
export function resistantSpots(colonies: Colony[], tStamp: number): Spot[] {
  return colonies
    .filter((c) => isResistantAt(c, tStamp))
    .map((c) => ({ c, a: (Math.atan2(c.u, -c.v) + 2 * Math.PI) % (2 * Math.PI) }))
    .sort((p, q) => p.a - q.a)
    .map((p, i) => ({ n: i + 1, colony: p.c }));
}

/**
 * Lay out a master plate: ~50–60 founder cells, Poisson-disc spaced, each with its own lag,
 * size and pre-drawn mutation threshold. Deterministic for a given seed.
 */
export function makePlate(seed: number): Colony[] {
  const rnd = mulberry32(seed * 7919 + 17);
  const target = 50 + Math.floor(rnd() * 11);
  const minD = 0.135;
  const pts: { u: number; v: number }[] = [];
  let tries = 0;
  while (pts.length < target && tries < 6000) {
    tries++;
    const a = rnd() * Math.PI * 2;
    const rr = AGAR_R * Math.sqrt(rnd());
    const u = rr * Math.cos(a);
    const v = rr * Math.sin(a);
    if (pts.every((p) => (p.u - u) ** 2 + (p.v - v) ** 2 >= minD * minD)) pts.push({ u, v });
  }
  return pts.map((p, id) => {
    const lag = -0.8 + rnd() * 2.2;
    const size = 0.78 + rnd() * 0.42;
    const U = -Math.log(1 - rnd()); // Exp(1) threshold
    const nMut = U / GROWTH.mu;
    const tMut = nMut < GROWTH.K * 0.999 ? timeToReach(nMut, lag) : null;
    return { id, u: p.u, v: p.v, lag, size, tMut, sectorDir: rnd() * Math.PI * 2 };
  });
}

/**
 * Where colonies WOULD appear on replica plate `plateIndex` if the drug created mutations
 * wherever it happened to strike ("mutation on demand"): independent random spots per plate.
 */
export function onDemandSpots(seed: number, plateIndex: number, count: number): { u: number; v: number }[] {
  const rnd = mulberry32(seed * 104729 + plateIndex * 7907 + 3);
  const out: { u: number; v: number }[] = [];
  let tries = 0;
  while (out.length < count && tries < 2000) {
    tries++;
    const a = rnd() * Math.PI * 2;
    const rr = AGAR_R * 0.92 * Math.sqrt(rnd());
    const u = rr * Math.cos(a);
    const v = rr * Math.sin(a);
    if (out.every((p) => (p.u - u) ** 2 + (p.v - v) ** 2 >= 0.06)) out.push({ u, v });
  }
  return out;
}

/** Expected number of resistant colonies after t hours: Σ 1 − exp(−μ N_i(t)). */
export function expectedResistant(colonies: Colony[], t: number): number {
  return colonies.reduce((s, c) => s + 1 - Math.exp(-GROWTH.mu * cellsAt(t, c.lag)), 0);
}
