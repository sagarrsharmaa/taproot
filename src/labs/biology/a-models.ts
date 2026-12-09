/**
 * Population models for the labs-bio-a Conflict Labs (beetles, chance-vs-selection, giraffes).
 * Pure, seeded, framework-free functions — the React views animate these, and a-models.test.ts
 * checks the biology (individuals never change; selection is directional; drift is not;
 * acquired traits are never inherited).
 */
export type Rng = () => number;

/**
 * Deterministic PRNG — the same mulberry32 algorithm as SimKit's `mulberry32`, duplicated here so
 * this module stays free of React/CSS imports (runs in plain Node for tests and scripts).
 */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal deviate (Box–Muller), from a seeded uniform source. */
export function gaussian(rng: Rng): number {
  let u = 0;
  while (u <= 1e-12) u = rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** In-place Fisher–Yates shuffle with a seeded source. */
export function shuffle<T>(arr: T[], rng: Rng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

export function mean(xs: readonly number[]): number {
  if (xs.length === 0) return 0;
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

export function sd(xs: readonly number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  let s = 0;
  for (const x of xs) s += (x - m) * (x - m);
  return Math.sqrt(s / (xs.length - 1));
}

/* ═══════════════════════════ 1. Beetles ═══════════════════════════
 * Colour is a heritable quantitative trait g ∈ [0, 1] (0 = leaf green, 1 = bark brown).
 * An individual's colour is fixed at birth. Birds hunt by sight: the chance a beetle is the next
 * one spotted is proportional to exp(sharpness × |g − background|). Survivors reproduce
 * asexually back up to carrying capacity; each offspring inherits its parent's colour plus a
 * small random (undirected) mutation.
 */

export type Habitat = 'leaves' | 'bark';

export const BEETLE = {
  /** Carrying capacity — the habitat supports this many beetles each generation. */
  N: 60,
  /** Fraction of each generation the birds catch. */
  huntFraction: 0.5,
  /** How many a human "bird" catches per generation. */
  youCatch: 20,
  /** Bird eyesight: relative risk = exp(sharpness × mismatch). */
  sharpness: 8,
  /** Default mutation size (SD of offspring − parent colour). */
  mutationSd: 0.06,
  /** Background colour on the same 0–1 scale. */
  background: { leaves: 0.1, bark: 0.9 } as Record<Habitat, number>,
  /** Starting population (long history on leaves): mean and spread of colour. */
  startMean: 0.2,
  startSd: 0.16,
};

export interface Beetle {
  id: number;
  /** Colour, 0 = green … 1 = brown. Set at birth, never changes. */
  g: number;
  parentId: number | null;
  /** Generation it was born in. */
  gen: number;
}

export function initBeetles(seed: number, n = BEETLE.N): Beetle[] {
  const rng = makeRng(seed);
  const out: Beetle[] = [];
  for (let i = 0; i < n; i++) out.push({ id: i + 1, g: clamp01(BEETLE.startMean + BEETLE.startSd * gaussian(rng)), parentId: null, gen: 0 });
  return out;
}

/** How much a beetle stands out against the background (0 = invisible … 1 = maximally conspicuous). */
export function mismatch(g: number, habitat: Habitat): number {
  return Math.abs(g - BEETLE.background[habitat]);
}

export function predationWeight(g: number, habitat: Habitat, sharpness = BEETLE.sharpness): number {
  return Math.exp(sharpness * mismatch(g, habitat));
}

/**
 * Birds pick `k` victims one at a time, each pick weighted by conspicuousness among those left
 * (weighted sampling without replacement). Returns victim ids in the order they are caught.
 */
export function chooseVictims(pop: readonly Beetle[], k: number, habitat: Habitat, rng: Rng, sharpness = BEETLE.sharpness): number[] {
  const pool = pop.map((b) => ({ id: b.id, w: predationWeight(b.g, habitat, sharpness) }));
  const out: number[] = [];
  const n = Math.min(k, pool.length);
  for (let c = 0; c < n; c++) {
    let total = 0;
    for (const p of pool) total += p.w;
    let r = rng() * total;
    let idx = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].w;
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    out.push(pool[idx].id);
    pool.splice(idx, 1);
  }
  return out;
}

/**
 * Survivors refill the habitat to `n`. Every survivor gets ⌊n / s⌋ offspring; the remainder go to
 * randomly chosen survivors. Offspring colour = parent colour + N(0, mutationSd), clamped to [0, 1].
 */
export function reproduceBeetles(survivors: readonly Beetle[], n: number, mutationSd: number, rng: Rng, firstId: number, gen: number): Beetle[] {
  if (survivors.length === 0) return [];
  const per = Math.floor(n / survivors.length);
  const counts = survivors.map(() => per);
  const extra = shuffle(survivors.map((_, i) => i), rng).slice(0, n - per * survivors.length);
  for (const i of extra) counts[i]++;
  const kids: Beetle[] = [];
  let id = firstId;
  survivors.forEach((p, i) => {
    for (let c = 0; c < counts[i]; c++) kids.push({ id: id++, g: clamp01(p.g + mutationSd * gaussian(rng)), parentId: p.id, gen });
  });
  return kids;
}

export const COLOUR_BINS = 8;

/** Counts per colour bin (bin 0 = greenest). */
export function colourHistogram(pop: readonly Beetle[], bins = COLOUR_BINS): number[] {
  const h = new Array<number>(bins).fill(0);
  for (const b of pop) h[Math.min(bins - 1, Math.floor(b.g * bins))]++;
  return h;
}

/** Headless run of the beetle model (used by tests and as a reference). */
export function simulateBeetles(opts: { seed: number; generations: number; habitat: Habitat; mutationSd?: number; sharpness?: number }) {
  const rng = makeRng(opts.seed ^ 0x9e3779b9);
  let pop = initBeetles(opts.seed);
  let nextId = pop.length + 1;
  const means = [mean(pop.map((b) => b.g))];
  const k = Math.round(BEETLE.N * BEETLE.huntFraction);
  for (let gen = 1; gen <= opts.generations; gen++) {
    const victims = new Set(chooseVictims(pop, k, opts.habitat, rng, opts.sharpness));
    const survivors = pop.filter((b) => !victims.has(b.id));
    pop = reproduceBeetles(survivors, BEETLE.N, opts.mutationSd ?? BEETLE.mutationSd, rng, nextId, gen);
    nextId += pop.length;
    means.push(mean(pop.map((b) => b.g)));
  }
  return { pop, means };
}

/* ═══════════════════════ 2. Chance vs selection ═══════════════════════
 * Wright–Fisher model on five identical islands. Each island holds N mice; fur is dark or sandy.
 * Each generation N offspring are drawn; a parent is dark with probability
 * k / (k + (N − k)(1 − s)) — owls catch sandy mice on dark rock more often (selection coefficient s);
 * with owls off, s = 0 and only sampling luck (genetic drift) acts. Every offspring then mutates
 * (flips colour) with probability µ, in either direction — mutation is random.
 */

export const ISLANDS = {
  count: 5,
  generations: 50,
  mutationRate: 0.004,
  defaultN: 60,
  defaultS: 0.15,
  names: ['A', 'B', 'C', 'D', 'E'],
};

export interface IslandStep {
  dark: number;
  /** Mutations this generation: sandy → dark and dark → sandy. */
  toDark: number;
  toSandy: number;
}

export function islandGeneration(dark: number, n: number, s: number, mu: number, rng: Rng): IslandStep {
  const sandyW = (n - dark) * (1 - s);
  const pDark = dark + sandyW > 0 ? dark / (dark + sandyW) : 0;
  let next = 0;
  let toDark = 0;
  let toSandy = 0;
  for (let i = 0; i < n; i++) {
    let isDark = rng() < pDark;
    if (rng() < mu) {
      isDark = !isDark;
      if (isDark) toDark++;
      else toSandy++;
    }
    if (isDark) next++;
  }
  return { dark: next, toDark, toSandy };
}

/** Independent RNG stream per island (identical islands — only luck differs). */
export function islandRng(seed: number, island: number): Rng {
  return makeRng((seed * 7919 + island * 104729 + 17) >>> 0);
}

export function simulateIslands(opts: { seed: number; n: number; s: number; generations?: number; mu?: number }): number[][] {
  const gens = opts.generations ?? ISLANDS.generations;
  const out: number[][] = [];
  for (let i = 0; i < ISLANDS.count; i++) {
    const rng = islandRng(opts.seed, i);
    let k = Math.round(opts.n / 2);
    const traj = [k / opts.n];
    for (let g = 0; g < gens; g++) {
      k = islandGeneration(k, opts.n, opts.s, opts.mu ?? ISLANDS.mutationRate, rng).dark;
      traj.push(k / opts.n);
    }
    out.push(traj);
  }
  return out;
}

/** Plain-language verdict on how five islands ended up relative to where they started. */
export function islandsVerdict(finals: readonly number[], start = 0.5): { up: number; down: number; spread: number } {
  let up = 0;
  let down = 0;
  for (const f of finals) {
    if (f > start + 0.1) up++;
    else if (f < start - 0.1) down++;
  }
  return { up, down, spread: Math.max(...finals) - Math.min(...finals) };
}

/* ═══════════════════ 3a. Weismann's mice (1889) ═══════════════════
 * Tail length is a polygenic trait: a pup's genetic tail length is the mid-parent value plus a
 * little segregation noise. Cutting an adult's tail changes its body (phenotype) only — the
 * genetic value it passes on is untouched.
 */

export const MICE = {
  pairs: 3,
  /** Genetic mean tail length of laboratory mice, cm (adult tail ≈ body length, 7–10 cm). */
  tailMean: 8.6,
  tailSd: 0.35,
  segregationSd: 0.25,
  /** Length of the stub left after cutting, cm. */
  stub: 1.2,
  /** Weismann cut tails for five generations (901 offspring, none born tailless). */
  weismannGenerations: 5,
};

export interface Mouse {
  id: number;
  /** Genetic tail length (cm) — what the genes build. */
  tailGene: number;
  /** Has this mouse's tail been cut? (an acquired change to its body) */
  cut: boolean;
  gen: number;
}

export function initMice(seed: number): Mouse[] {
  const rng = makeRng(seed);
  return Array.from({ length: MICE.pairs * 2 }, (_, i) => ({ id: i + 1, tailGene: MICE.tailMean + MICE.tailSd * gaussian(rng), cut: false, gen: 0 }));
}

/** Visible tail length (cm). */
export function tailLength(m: Mouse): number {
  return m.cut ? Math.min(MICE.stub, m.tailGene) : m.tailGene;
}

/** Each consecutive pair has two pups. Pups' tail genes come from the parents' genes — never from the cut. */
export function breedMice(adults: readonly Mouse[], rng: Rng, firstId: number, gen: number): Mouse[] {
  const pups: Mouse[] = [];
  let id = firstId;
  for (let p = 0; p + 1 < adults.length; p += 2) {
    const mid = (adults[p].tailGene + adults[p + 1].tailGene) / 2;
    for (let c = 0; c < 2; c++) {
      // Mild regression toward the population mean keeps the polygenic trait stable over generations.
      const gene = mid + 0.15 * (MICE.tailMean - mid) + MICE.segregationSd * gaussian(rng);
      pups.push({ id: id++, tailGene: gene, cut: false, gen });
    }
  }
  return pups;
}

/* ═══════════════════ 3b. Giraffes: genotype vs phenotype ═══════════════════
 * Each giraffe carries a genetic neck length G (m). During life it stretches a little reaching for
 * leaves (an acquired change, P = G + stretch). Reach = shoulder height + P + head. With tall trees,
 * giraffes that can't reach the lowest leaves eat less and are less likely to survive the dry
 * season. Survivors breed back up to the herd size; calves inherit G (+ small random mutation) —
 * never the stretch.
 */

export type Trees = 'short' | 'tall';

export const GIRAFFE = {
  herd: 10,
  /** Height of the shoulder above ground (m). */
  shoulder: 2.9,
  /** Head adds this much reach above the top of the neck (m). */
  head: 0.35,
  startG: 1.55,
  startSd: 0.12,
  mutationSd: 0.03,
  /** Range of in-life stretch (m) — hugely exaggerated so it is visible (and so its NON-inheritance is obvious). */
  stretchMin: 0.12,
  stretchMax: 0.28,
  /** Lowest leaves (m above ground). */
  leafLine: { short: 2.4, tall: 5.2 } as Record<Trees, number>,
  /** Survival through the dry season for a giraffe that eats well / can't reach food. */
  survivalFed: 1,
  survivalHungry: 0.15,
};

export interface Giraffe {
  id: number;
  /** Genetic neck length (m) — inherited. */
  G: number;
  /** Stretch gained during this giraffe's life (m) — NOT inherited. */
  stretch: number;
  parentId: number | null;
  gen: number;
}

export function neckLength(g: Giraffe, stretched = true): number {
  return g.G + (stretched ? g.stretch : 0);
}

export function reach(g: Giraffe, stretched = true): number {
  return GIRAFFE.shoulder + neckLength(g, stretched) + GIRAFFE.head;
}

/** How well a giraffe can feed: smooth step from 0 (leaves out of reach) to 1. */
export function feeding(g: Giraffe, trees: Trees): number {
  const d = reach(g) - GIRAFFE.leafLine[trees];
  return 1 / (1 + Math.exp(-d / 0.05));
}

export function survivalChance(g: Giraffe, trees: Trees): number {
  const f = feeding(g, trees);
  return GIRAFFE.survivalHungry + (GIRAFFE.survivalFed - GIRAFFE.survivalHungry) * f;
}

function newStretch(rng: Rng): number {
  return GIRAFFE.stretchMin + (GIRAFFE.stretchMax - GIRAFFE.stretchMin) * rng();
}

export function initGiraffes(seed: number): Giraffe[] {
  const rng = makeRng(seed);
  return Array.from({ length: GIRAFFE.herd }, (_, i) => ({ id: i + 1, G: GIRAFFE.startG + GIRAFFE.startSd * gaussian(rng), stretch: newStretch(rng), parentId: null, gen: 0 }));
}

/** Who survives the dry season. Always keeps at least two (the best-fed) so the herd can continue. */
export function selectGiraffes(herd: readonly Giraffe[], trees: Trees, rng: Rng): Set<number> {
  const alive = new Set<number>();
  for (const g of herd) if (rng() < survivalChance(g, trees)) alive.add(g.id);
  if (alive.size < 2) {
    const ranked = [...herd].sort((a, b) => survivalChance(b, trees) - survivalChance(a, trees) || b.G - a.G);
    for (const g of ranked) {
      if (alive.size >= 2) break;
      alive.add(g.id);
    }
  }
  return alive;
}

/** Survivors refill the herd. Each calf inherits its parent's GENES (G + mutation); its stretch starts from scratch. */
export function breedGiraffes(survivors: readonly Giraffe[], rng: Rng, firstId: number, gen: number, n = GIRAFFE.herd): Giraffe[] {
  if (survivors.length === 0) return [];
  const per = Math.floor(n / survivors.length);
  const counts = survivors.map(() => per);
  const extra = shuffle(survivors.map((_, i) => i), rng).slice(0, n - per * survivors.length);
  for (const i of extra) counts[i]++;
  const calves: Giraffe[] = [];
  let id = firstId;
  survivors.forEach((p, i) => {
    for (let c = 0; c < counts[i]; c++) calves.push({ id: id++, G: p.G + GIRAFFE.mutationSd * gaussian(rng), stretch: newStretch(rng), parentId: p.id, gen });
  });
  return calves;
}

export function simulateGiraffes(opts: { seed: number; generations: number; trees: Trees }) {
  const rng = makeRng(opts.seed ^ 0x51ed27);
  let herd = initGiraffes(opts.seed);
  let nextId = herd.length + 1;
  const genes = [mean(herd.map((g) => g.G))];
  const necks = [mean(herd.map((g) => neckLength(g)))];
  for (let gen = 1; gen <= opts.generations; gen++) {
    const alive = selectGiraffes(herd, opts.trees, rng);
    herd = breedGiraffes(
      herd.filter((g) => alive.has(g.id)),
      rng,
      nextId,
      gen,
    );
    nextId += herd.length;
    genes.push(mean(herd.map((g) => g.G)));
    necks.push(mean(herd.map((g) => neckLength(g))));
  }
  return { herd, genes, necks };
}

/** Genetic neck length needed to reach the lowest leaves with an average stretch. */
export function neckNeeded(trees: Trees): number {
  return GIRAFFE.leafLine[trees] - GIRAFFE.shoulder - GIRAFFE.head - (GIRAFFE.stretchMin + GIRAFFE.stretchMax) / 2;
}
