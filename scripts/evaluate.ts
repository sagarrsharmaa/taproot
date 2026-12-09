/**
 * Taproot — simulated-learner validation of the diagnostic engine.
 *
 *   npm run evaluate                                   full run (300 learners/domain; ≈ 550–650 CPU-s, 91 s wall on 8 cores)
 *   npm run evaluate -- --quick                        smoke run (60 learners/domain, ~¼ of the work; writes to the OS temp dir, docs untouched)
 *   npm run evaluate -- --students=300 --robust=100 --population=2000 --workers=8 --no-docs --out=/tmp/x.json
 *
 * What it does (methodology in docs/EVALUATION.md):
 *  1. For every domain, sample N learners with a KNOWN hidden state (mastered concepts + held
 *     misconceptions) and put each one through four item-selection policies on IDENTICAL answers
 *     (the simulator gives every (learner, item) pair its own random stream, so a learner answers
 *     an item the same way whatever policy asked it — common random numbers):
 *       adaptive  — the engine default (expected-information-gain selection + early stopping)
 *       fixed     — `adaptive: false`, items in content order (the engine's fixed-form baseline)
 *       random    — a seeded random order driven here, scored with diagnose(domain, responses)
 *       balanced  — a 12-item fixed form assembled for coverage (a fair "traditional test")
 *  2. Scores misconception recovery (P ≥ 0.5 vs truth) after 0…12 items, root causes, concept
 *     mastery, calibration, and the traditional-score-vs-truth comparison.
 *  3. Repeats under MODEL MISMATCH (learners who answer differently from what the engine assumes,
 *     a shifted population, random "noise" responders, heterogeneous items) to show how the
 *     metrics degrade when the simulator is NOT the engine's own model.
 *
 * Output: src/data/evaluation-results.json in exactly the `EvaluationResults` shape
 * (src/data/evaluation.ts) plus an extra top-level `robustness` field, and the generated tables
 * in docs/EVALUATION.md (between `<!-- GEN:… -->` markers). Fully deterministic for a given seed.
 */
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism, tmpdir } from 'node:os';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMAINS } from '../src/content/index';
import type { Domain, Item } from '../src/content/schema';
import {
  DEFAULT_PARAMS,
  classifyResponse,
  createSession,
  createSimulatedStudent,
  diagnose,
  hashString,
  isAnswerCorrect,
  mixSeed,
  mulberry32,
  probeItems,
  runSimulatedSession,
  sampleStudentProfile,
  type Confidence,
  type ConfidenceDist,
  type Diagnosis,
  type ItemResponse,
  type ModelParams,
  type Rng,
  type StudentProfile,
} from '../src/engine/index';
import type { CalibrationPoint, DomainEvaluation, EvaluationResults, RecoveryPoint } from '../src/data/evaluation';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const SEED = 2026;
const MAX_ITEMS = 12;
const HELD = 0.5; // a misconception is "flagged" when P(held) ≥ 0.5
/** Item counts at which every policy's posterior is scored in the main run (adaptive is free at every k). */
const MAIN_STEPS = [0, 1, 2, 3, 4, 6, 8, 10, 12];
const ROBUST_STEPS = [8, 12];
/** Index of item count k in MAIN_STEPS (step arrays are stored per requested checkpoint). */
const stepOf = (k: number): number => {
  const i = MAIN_STEPS.indexOf(k);
  if (i < 0) throw new Error(`k=${k} is not a main checkpoint`);
  return i;
};
const BOOTSTRAP = 1000;
const HIDDEN_STRUGGLER_SCORE = 0.7;

type PolicyId = 'adaptive' | 'fixed' | 'random' | 'balanced';
const POLICIES: PolicyId[] = ['adaptive', 'fixed', 'random', 'balanced'];
const POLICY_LABEL: Record<PolicyId, string> = {
  adaptive: 'Adaptive (EIG)',
  fixed: 'Fixed (content order)',
  random: 'Random order',
  balanced: 'Balanced fixed form',
};

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Pull each confidence distribution 60% of the way towards uniform (confidence carries less signal). */
const flatten = (d: ConfidenceDist, a = 0.6): ConfidenceDist =>
  [0, 1, 2, 3].map((i) => (1 - a) * d[i] + a * 0.25) as unknown as ConfidenceDist;

const FLAT_CONFIDENCE: Partial<ModelParams> = {
  confKnow: flatten(DEFAULT_PARAMS.confKnow),
  confGuess: flatten(DEFAULT_PARAMS.confGuess),
  confMisconception: flatten(DEFAULT_PARAMS.confMisconception),
};

/** Per-item response parameters for the item-heterogeneity condition (means equal the engine's 0.10 / 0.80). */
const ITEM_SLIPS = [0.02, 0.06, 0.12, 0.2];
const ITEM_LAMBDAS = [0.6, 0.75, 0.88, 0.97];

interface Condition {
  id: string;
  label: string;
  description: string;
  /**
   * 'shifted' = learners' true states come from a different population than the engine's prior;
   * 'taught-class' = correlated, heterogeneous learners after instruction (the simulateClass generator).
   */
  population?: 'shifted' | 'taught-class';
  /** Learners' response-model parameters (what the engine assumes is DEFAULT_PARAMS). */
  response?: Partial<ModelParams>;
  /** Each item gets its own slip and λ (mean-preserving), drawn from ITEM_SLIPS × ITEM_LAMBDAS. */
  itemHeterogeneity?: boolean;
  /** Share of learners who answer every tier uniformly at random. */
  noiseShare?: number;
}

const CONDITIONS: Condition[] = [
  {
    id: 'matched',
    label: 'Matched model',
    description: 'Learners are drawn from, and answer by, exactly the model the engine assumes (reference row).',
  },
  {
    id: 'lambda-0.6',
    label: 'Weaker misconception grip (λ 0.6)',
    description: 'Learners who hold a misconception answer from it only 60% of the time (engine assumes 80%).',
    response: { lambda: 0.6 },
  },
  {
    id: 'lambda-0.95',
    label: 'Stronger grip (λ 0.95)',
    description: 'Learners answer from a held misconception 95% of the time (engine assumes 80%).',
    response: { lambda: 0.95 },
  },
  {
    id: 'slip-0.2',
    label: 'Careless knowers (slip 0.2)',
    description: 'Learners who know the concepts still pick a wrong option 20% of the time per tier (engine assumes 10%).',
    response: { slip: 0.2 },
  },
  {
    id: 'flat-confidence',
    label: 'Flatter confidence',
    description: 'Every confidence distribution is pulled 60% toward uniform, so confidence says much less than the engine expects.',
    response: FLAT_CONFIDENCE,
  },
  {
    id: 'noise-10',
    label: '10% noise responders',
    description: '10% of learners click every tier uniformly at random (their true misconceptions are still scored).',
    noiseShare: 0.1,
  },
  {
    id: 'item-heterogeneity',
    label: 'Heterogeneous items',
    description: 'Each item has its own slip (0.02–0.20) and misconception pull λ (0.60–0.97), mean-preserving; the engine assumes all items behave alike.',
    itemHeterogeneity: true,
  },
  {
    id: 'population-shift',
    label: 'Shifted population',
    description: 'True misconception prevalences are shifted (logit + N(0, 0.8²) per misconception) and the mastery structure differs (pRoot 0.6, pBase 0.65, leak 0.25, κ 0.5).',
    population: 'shifted',
  },
  {
    id: 'taught-class',
    label: 'Realistic taught class',
    description:
      'Correlated learners after instruction (the generator behind the teacher dashboard): a per-learner ability factor (mean +0.8 SD) raises mastery and lowers misconception odds, classes of 28 share a misconception climate and peer groups, and every learner has their own slip, λ and over/under-confidence.',
    population: 'taught-class',
  },
  {
    id: 'combined',
    label: 'Everything at once',
    description: 'Shifted population + λ 0.65, slip 0.18, lapse 0.05, flatter confidence + 10% noise responders (a deliberately hostile stress test).',
    population: 'shifted',
    response: { lambda: 0.65, slip: 0.18, lapse: 0.05, ...FLAT_CONFIDENCE },
    noiseShare: 0.1,
  },
];

// ---------------------------------------------------------------------------
// Small math helpers
// ---------------------------------------------------------------------------

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const logit = (p: number) => Math.log(p / (1 - p));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const r4 = (x: number) => (Number.isFinite(x) ? Math.round(x * 1e4) / 1e4 : 0);

function gaussian(rng: Rng): number {
  let u = 0;
  while (u <= 1e-12) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pearson(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 3) return NaN;
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : NaN;
}

/** Percentile bootstrap over learners (indices resampled with replacement). Returns [lo, hi] of the 95% CI. */
function bootstrapCI(n: number, stat: (idx: Int32Array) => number, seed: number): [number, number] {
  const rng = mulberry32(seed);
  const vals: number[] = [];
  const idx = new Int32Array(n);
  for (let b = 0; b < BOOTSTRAP; b++) {
    for (let i = 0; i < n; i++) idx[i] = Math.floor(rng() * n);
    const v = stat(idx);
    if (Number.isFinite(v)) vals.push(v);
  }
  vals.sort((a, b) => a - b);
  const q = (p: number) => vals[Math.min(vals.length - 1, Math.max(0, Math.round(p * (vals.length - 1))))];
  return [q(0.025), q(0.975)];
}

// ---------------------------------------------------------------------------
// Worker side: simulate learners and run every policy
// ---------------------------------------------------------------------------

interface Task {
  taskId: number;
  /** 'eval' = full policy runs; 'describe' = cheap population statistics (answers only, no inference). */
  kind: 'eval' | 'describe';
  conditionId: string;
  domainId: string;
  from: number;
  to: number;
  /** Item counts at which to score the posterior (and whether to keep full details). */
  steps: number[];
}

interface FinalStats {
  itemsAsked: number;
  stopReason?: string;
  askedIds: string[];
  /** Final P(held) per misconception (domain order). */
  mcP: number[];
  /** Final P(mastered) per concept (domain order). */
  conceptP: number[];
  /** Tier-1 accuracy over the asked items (what a traditional test would report). */
  traditional: number;
  /** Answer AND reason correct (the model-free two-tier score). */
  understanding: number;
  nCorrect: number;
  nFalsePositive: number;
  top1: { kind: 'misconception' | 'gap'; id: string; correct: boolean } | null;
  /** Misconception root causes reported to the learner. */
  reportedMc: string[];
}

interface PolicyRun {
  /** Per requested step: [tp, fp, fn, conceptCorrect, misconceptionBrierSum]. */
  steps: number[][];
  final: FinalStats;
}

interface StudentRecord {
  i: number;
  noise: boolean;
  truthMc: number[];
  truthMastered: number[];
  /** Full probe bank answered once (a long traditional test). */
  bank: { n: number; nCorrect: number; nFalsePositive: number };
  runs: Record<PolicyId, PolicyRun>;
}

/** Population statistics of a learner population on the traditional forms (no inference needed). */
interface PopulationStats {
  n: number;
  holders: number;
  hiddenBalanced: number;
  hiddenBank: number;
  sumMastered: number;
  sumMisconceptions: number;
  sumTraditional: number;
  balancedCorrect: number;
  balancedFalsePositive: number;
  bankCorrect: number;
  bankFalsePositive: number;
  /** Hidden strugglers (12-item form) put through a real adaptive session. */
  hiddenSessions: number;
  /** …of whom Taproot reported ≥ 1 misconception root cause the learner truly holds. */
  hiddenCaught: number;
  /** Misconception root causes reported to hidden strugglers: truly held / not held. */
  hiddenReportedTrue: number;
  hiddenReportedFalse: number;
  /** Misconceptions truly held by the hidden strugglers. */
  hiddenTrueMc: number;
}

interface TaskResult {
  taskId: number;
  records: StudentRecord[];
  population?: PopulationStats;
  ms: number;
}

interface Learner {
  respond(item: Item): ItemResponse;
}

const domainById = (id: string): Domain => {
  const d = DOMAINS.find((x) => x.id === id);
  if (!d) throw new Error(`unknown domain ${id}`);
  return d;
};

const conditionById = (id: string): Condition => {
  const c = CONDITIONS.find((x) => x.id === id);
  if (!c) throw new Error(`unknown condition ${id}`);
  return c;
};

/** The shifted population used by 'population-shift' and 'combined' (deterministic per domain). */
function shiftedPopulation(domain: Domain): Partial<ModelParams> {
  const rng = mulberry32(mixSeed(SEED, hashString(domain.id), 0x5f17));
  const prevalence: Record<string, number> = {};
  for (const m of domain.misconceptions) prevalence[m.id] = clamp(sigmoid(logit(m.prevalence) + 0.8 * gaussian(rng)), 0.05, 0.9);
  return { pRoot: 0.6, pBase: 0.65, pLeak: 0.25, mcPenalty: 0.5, prevalence };
}

/**
 * A fixed 12-item form assembled for coverage, the way a careful teacher would: greedily add the
 * item that covers the most not-yet-covered misconceptions (weight 2) and concepts (weight 1),
 * ties to content order; once everything is covered, start a second round.
 */
export function balancedForm(domain: Domain, length = MAX_ITEMS): Item[] {
  const probe = probeItems(domain);
  const tagsOf = (it: Item) => new Set([...it.answers, ...it.reasons].map((o) => o.misconceptionId).filter((m): m is string => !!m));
  const conceptsOf = (it: Item) => new Set([it.conceptId, ...(it.alsoTests ?? [])]);
  const form: Item[] = [];
  let mcs = new Set<string>();
  let concepts = new Set<string>();
  while (form.length < Math.min(length, probe.length)) {
    const gain = (it: Item) => {
      let g = 0;
      for (const m of tagsOf(it)) if (!mcs.has(m)) g += 2;
      for (const c of conceptsOf(it)) if (!concepts.has(c)) g += 1;
      return g;
    };
    const remaining = probe.filter((it) => !form.includes(it));
    let best = remaining[0];
    let bestGain = -1;
    for (const it of remaining) {
      const g = gain(it);
      if (g > bestGain) [best, bestGain] = [it, g];
    }
    if (bestGain <= 0 && (mcs.size || concepts.size)) {
      mcs = new Set();
      concepts = new Set();
      continue;
    }
    form.push(best);
    for (const m of tagsOf(best)) mcs.add(m);
    for (const c of conceptsOf(best)) concepts.add(c);
  }
  return form;
}

function noiseResponse(item: Item, seed: number): ItemResponse {
  const rng = mulberry32(mixSeed(seed, hashString(item.id), 0x4015e));
  const a = item.answers[Math.floor(rng() * item.answers.length)];
  const r = item.reasons[Math.floor(rng() * item.reasons.length)];
  return { itemId: item.id, answerId: a.id, reasonId: r.id, confidence: (1 + Math.floor(rng() * 4)) as Confidence };
}

const learnerSeed = (domain: Domain, i: number) => mixSeed(SEED, hashString(domain.id), i, 0x5eed);
const sessionSeed = (domain: Domain, i: number) => mixSeed(SEED, hashString(domain.id), i, 0x5e55);
const isNoise = (domain: Domain, cond: Condition, i: number) =>
  !!cond.noiseShare && mulberry32(mixSeed(SEED, hashString(domain.id), i, 0x401e))() < cond.noiseShare;

/** Tilt a confidence distribution towards over- (b > 0) or under-confidence (b < 0), as simulateClass does. */
function tiltConfidence(d: ConfidenceDist, b: number): ConfidenceDist {
  const w = d.map((p, k) => p * Math.exp(b * (k - 1.5)));
  const z = w.reduce((a, x) => a + x, 0);
  return [w[0] / z, w[1] / z, w[2] / z, w[3] / z];
}

const CLASS_SIZE = 28;

/**
 * A taught-class learner, generated exactly like the engine's simulateClass (src/engine/simulate.ts):
 * ability factor z ~ N(0.8, 1) raises mastery and lowers misconception odds; each class of 28 has
 * a misconception climate and 4 peer groups that share misconceptions; each learner has their own
 * slip, misconception grip λ and confidence style. The engine never sees any of these parameters.
 */
function taughtClassLearner(domain: Domain, i: number): { profile: StudentProfile; params: Partial<ModelParams> } {
  const mcs = domain.misconceptions;
  const crng = mulberry32(mixSeed(SEED, hashString(domain.id), Math.floor(i / CLASS_SIZE), 0xc1a55));
  const climate = mcs.map(() => 0.45 * gaussian(crng));
  const groupEffect = Array.from({ length: 4 }, () => mcs.map(() => 0.7 * gaussian(crng)));
  const g = groupEffect[i % 4];
  const srng = mulberry32(mixSeed(SEED, hashString(domain.id), i, 0x7a1));
  const z = 0.8 + gaussian(srng);
  const prevalence: Record<string, number> = {};
  mcs.forEach((m, j) => (prevalence[m.id] = clamp(sigmoid(logit(m.prevalence) + climate[j] + g[j] - 0.55 * z), 0.02, 0.95)));
  const tilt = 0.5 * gaussian(srng) + 0.15;
  const params: Partial<ModelParams> = {
    pRoot: clamp(sigmoid(logit(DEFAULT_PARAMS.pRoot) + 0.9 * z), 0.2, 0.97),
    pBase: clamp(sigmoid(logit(DEFAULT_PARAMS.pBase) + 0.9 * z), 0.25, 0.97),
    pLeak: clamp(sigmoid(logit(DEFAULT_PARAMS.pLeak) + 0.6 * z), 0.03, 0.4),
    slip: clamp(DEFAULT_PARAMS.slip * Math.exp(-0.3 * z + 0.25 * gaussian(srng)), 0.03, 0.25),
    lambda: clamp(DEFAULT_PARAMS.lambda + 0.07 * gaussian(srng), 0.6, 0.95),
    confKnow: tiltConfidence(DEFAULT_PARAMS.confKnow, tilt),
    confGuess: tiltConfidence(DEFAULT_PARAMS.confGuess, tilt),
    confMisconception: tiltConfidence(DEFAULT_PARAMS.confMisconception, tilt),
    prevalence,
  };
  return { profile: sampleStudentProfile(domain, srng, params), params };
}

interface LearnerSpec {
  profile: StudentProfile;
  /** This learner's response-model parameters (undefined = exactly the engine's). */
  response?: Partial<ModelParams>;
  noise: boolean;
}

function learnerSpec(domain: Domain, cond: Condition, i: number): LearnerSpec {
  const noise = isNoise(domain, cond, i);
  if (cond.population === 'taught-class') {
    const { profile, params } = taughtClassLearner(domain, i);
    return { profile, response: { ...params, ...cond.response }, noise };
  }
  const pop = cond.population === 'shifted' ? shiftedPopulation(domain) : undefined;
  // Same learners (same rng stream) for every condition that keeps the engine's population → paired comparisons.
  const profile = sampleStudentProfile(domain, mulberry32(mixSeed(SEED, hashString(domain.id), i, pop ? 0x5f1 : 0x9e0)), pop);
  return { profile, response: cond.response, noise };
}

/** A fresh learner object (each policy gets its own so every item is that learner's first attempt). */
function makeLearner(domain: Domain, cond: Condition, i: number, spec: LearnerSpec): Learner {
  const seed = learnerSeed(domain, i);
  if (spec.noise) return { respond: (item) => noiseResponse(item, seed) };
  const base = { id: `${cond.id}-${domain.id}-${i}`, name: 'Learner', seed, misconceptions: spec.profile.misconceptions, mastered: spec.profile.mastered };
  if (!cond.itemHeterogeneity) return createSimulatedStudent(domain, { ...base, params: spec.response });
  const pool = new Map<number, Learner>();
  return {
    respond(item) {
      const h = hashString(`${item.id}#het`);
      const cell = (h % ITEM_SLIPS.length) * ITEM_LAMBDAS.length + ((h >>> 8) % ITEM_LAMBDAS.length);
      let l = pool.get(cell);
      if (!l) {
        const params = { ...spec.response, slip: ITEM_SLIPS[Math.floor(cell / ITEM_LAMBDAS.length)], lambda: ITEM_LAMBDAS[cell % ITEM_LAMBDAS.length] };
        pool.set(cell, (l = createSimulatedStudent(domain, { ...base, params })));
      }
      return l.respond(item);
    },
  };
}

function scoreStep(domain: Domain, truthMc: number[], truthMastered: number[], mcs: Record<string, number>, concepts: Record<string, number>): number[] {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let brier = 0;
  domain.misconceptions.forEach((m, j) => {
    const p = mcs[m.id] ?? 0;
    const y = truthMc[j];
    if (p >= HELD && y) tp++;
    else if (p >= HELD) fp++;
    else if (y) fn++;
    brier += (p - y) ** 2;
  });
  let cc = 0;
  domain.concepts.forEach((c, j) => {
    if ((concepts[c.id] ?? 0) > 0.5 === !!truthMastered[j]) cc++;
  });
  return [tp, fp, fn, cc, brier];
}

function finalStats(domain: Domain, d: Diagnosis, responses: ItemResponse[], truthMc: number[], truthMastered: number[], stopReason?: string): FinalStats {
  const items = new Map(domain.items.map((it) => [it.id, it]));
  const nCorrect = responses.filter((r) => {
    const it = items.get(r.itemId);
    return it ? isAnswerCorrect(it, r) : false;
  }).length;
  const top = d.rootCauses[0];
  let top1: FinalStats['top1'] = null;
  if (top) {
    const correct =
      top.kind === 'misconception'
        ? !!truthMc[domain.misconceptions.findIndex((m) => m.id === top.id)]
        : !truthMastered[domain.concepts.findIndex((c) => c.id === top.id)];
    top1 = { kind: top.kind, id: top.id, correct };
  }
  return {
    itemsAsked: responses.length,
    stopReason,
    askedIds: responses.map((r) => r.itemId),
    mcP: domain.misconceptions.map((m) => r4(d.misconceptions[m.id] ?? 0)),
    conceptP: domain.concepts.map((c) => r4(d.concepts[c.id] ?? 0)),
    traditional: d.traditionalScore,
    understanding: d.understandingScore,
    nCorrect,
    nFalsePositive: d.falsePositives,
    top1,
    reportedMc: d.rootCauses.filter((rc) => rc.kind === 'misconception').map((rc) => rc.id),
  };
}

type Marginals = { misconceptions: Record<string, number>; concepts: Record<string, number> };

/**
 * Score a completed response sequence at the requested item counts. Intermediate posteriors come
 * from a session fed the same responses (identical to diagnose() on the prefix: same seed → same
 * Gibbs chains, see src/engine/index.ts); the final diagnosis is passed in.
 */
function scoreSequence(
  domain: Domain,
  responses: ItemResponse[],
  final: Diagnosis,
  seed: number,
  steps: number[],
  truthMc: number[],
  truthMastered: number[],
  prior: Marginals,
  stopReason?: string,
): PolicyRun {
  const n = responses.length;
  const want = new Set(steps.map((k) => Math.min(k, n)));
  const post = new Map<number, Marginals>([
    [0, prior],
    [n, final],
  ]);
  const session = createSession(domain, { seed });
  for (let k = 0; k < n; k++) {
    if (k > 0 && want.has(k)) post.set(k, session.posterior());
    session.record(responses[k]);
  }
  const stepScores = steps.map((k) => {
    const m = post.get(Math.min(k, n))!;
    return scoreStep(domain, truthMc, truthMastered, m.misconceptions, m.concepts);
  });
  return { steps: stepScores, final: finalStats(domain, final, responses, truthMc, truthMastered, stopReason) };
}

/** A predetermined order (random / balanced form), driven here and diagnosed with diagnose(domain, responses). */
function runOrder(domain: Domain, order: Item[], learner: Learner, seed: number, steps: number[], truthMc: number[], truthMastered: number[], prior: Marginals): PolicyRun {
  const responses = order.slice(0, MAX_ITEMS).map((it) => learner.respond(it));
  return scoreSequence(domain, responses, diagnose(domain, responses, { seed }), seed, steps, truthMc, truthMastered, prior, 'max-items');
}

function evaluateStudent(domain: Domain, cond: Condition, i: number, steps: number[], balanced: Item[]): StudentRecord {
  const spec = learnerSpec(domain, cond, i);
  const { profile, noise } = spec;
  const truthMc = domain.misconceptions.map((m) => (profile.misconceptions.includes(m.id) ? 1 : 0));
  const truthMastered = domain.concepts.map((c) => (profile.mastered.includes(c.id) ? 1 : 0));
  const seed = sessionSeed(domain, i);
  const fresh = () => makeLearner(domain, cond, i, spec);

  // Adaptive: the engine default, exactly as the Probe screen runs it (early stopping on).
  const ad = runSimulatedSession(domain, fresh(), { seed, maxItems: MAX_ITEMS });
  const adSteps = steps.map((k) => {
    const t = ad.trace[Math.min(k, ad.trace.length - 1)]; // after an early stop the diagnosis is final
    return scoreStep(domain, truthMc, truthMastered, t.misconceptions, t.concepts);
  });
  const prior: Marginals = ad.trace[0]; // the 0-item posterior is the same for every policy (same seed)

  // Fixed: the engine's `adaptive: false` baseline (content order), run by the engine itself.
  const fx = runSimulatedSession(domain, fresh(), { seed, adaptive: false, maxItems: MAX_ITEMS, trace: false });
  const fixed = scoreSequence(domain, fx.responses, fx.diagnosis, seed, steps, truthMc, truthMastered, prior, fx.stopReason);

  const randomOrder = shuffle(probeItems(domain), mulberry32(mixSeed(SEED, hashString(domain.id), i, 0x7a4d)));
  const random = runOrder(domain, randomOrder, fresh(), seed, steps, truthMc, truthMastered, prior);
  const bal = runOrder(domain, balanced, fresh(), seed, steps, truthMc, truthMastered, prior);

  // The full probe bank answered once — a long traditional test, for reference.
  const bankLearner = fresh();
  const probe = probeItems(domain);
  let bankCorrect = 0;
  let bankFP = 0;
  for (const it of probe) {
    const r = bankLearner.respond(it);
    if (isAnswerCorrect(it, r)) bankCorrect++;
    if (classifyResponse(it, r) === 'false-positive') bankFP++;
  }

  return {
    i,
    noise,
    truthMc,
    truthMastered,
    bank: { n: probe.length, nCorrect: bankCorrect, nFalsePositive: bankFP },
    runs: {
      adaptive: { steps: adSteps, final: finalStats(domain, ad.diagnosis, ad.responses, truthMc, truthMastered, ad.stopReason) },
      fixed,
      random,
      balanced: bal,
    },
  };
}

function describePopulation(domain: Domain, cond: Condition, from: number, to: number, balanced: Item[]): PopulationStats {
  const st: PopulationStats = {
    n: 0, holders: 0, hiddenBalanced: 0, hiddenBank: 0, sumMastered: 0, sumMisconceptions: 0, sumTraditional: 0,
    balancedCorrect: 0, balancedFalsePositive: 0, bankCorrect: 0, bankFalsePositive: 0,
    hiddenSessions: 0, hiddenCaught: 0, hiddenReportedTrue: 0, hiddenReportedFalse: 0, hiddenTrueMc: 0,
  };
  const probe = probeItems(domain);
  const inForm = new Set(balanced.map((it) => it.id));
  for (let i = from; i < to; i++) {
    const spec = learnerSpec(domain, cond, i);
    const learner = makeLearner(domain, cond, i, spec);
    let bal = 0;
    let bank = 0;
    for (const it of probe) {
      const r = learner.respond(it);
      const ok = isAnswerCorrect(it, r);
      const fp = classifyResponse(it, r) === 'false-positive';
      if (ok) bank++;
      if (fp) st.bankFalsePositive++;
      if (inForm.has(it.id)) {
        if (ok) bal++;
        if (fp) st.balancedFalsePositive++;
      }
    }
    st.n++;
    st.bankCorrect += bank;
    st.balancedCorrect += bal;
    st.sumTraditional += bal / balanced.length;
    st.sumMastered += spec.profile.mastered.length / domain.concepts.length;
    st.sumMisconceptions += spec.profile.misconceptions.length;
    if (spec.profile.misconceptions.length) {
      st.holders++;
      if (bank / probe.length >= HIDDEN_STRUGGLER_SCORE) st.hiddenBank++;
      if (bal / balanced.length >= HIDDEN_STRUGGLER_SCORE) {
        st.hiddenBalanced++;
        // A hidden struggler: does a real Taproot session find what the grade hides?
        const run = runSimulatedSession(domain, makeLearner(domain, cond, i, spec), { seed: sessionSeed(domain, i), maxItems: MAX_ITEMS, trace: false });
        const truth = new Set(spec.profile.misconceptions);
        const reported = run.diagnosis.rootCauses.filter((rc) => rc.kind === 'misconception').map((rc) => rc.id);
        const hits = reported.filter((id) => truth.has(id)).length;
        st.hiddenSessions++;
        st.hiddenTrueMc += truth.size;
        st.hiddenReportedTrue += hits;
        st.hiddenReportedFalse += reported.length - hits;
        if (hits > 0) st.hiddenCaught++;
      }
    }
  }
  return st;
}

function runTask(t: Task): TaskResult {
  const t0 = performance.now();
  const domain = domainById(t.domainId);
  const cond = conditionById(t.conditionId);
  const balanced = balancedForm(domain);
  if (t.kind === 'describe') return { taskId: t.taskId, records: [], population: describePopulation(domain, cond, t.from, t.to, balanced), ms: performance.now() - t0 };
  const records: StudentRecord[] = [];
  for (let i = t.from; i < t.to; i++) records.push(evaluateStudent(domain, cond, i, t.steps, balanced));
  return { taskId: t.taskId, records, ms: performance.now() - t0 };
}

if (!isMainThread && parentPort) {
  const port = parentPort;
  port.on('message', (t: Task) => port.postMessage(runTask(t)));
}

// ---------------------------------------------------------------------------
// Main thread: schedule, aggregate, write JSON + docs
// ---------------------------------------------------------------------------

interface Args {
  students: number;
  robust: number;
  population: number;
  workers: number;
  docs: boolean;
  out: string;
}

function parseArgs(argv: string[]): Args {
  const get = (name: string) => argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
  const num = (name: string, dflt: number) => {
    const v = Number(get(name));
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : dflt;
  };
  const quick = argv.includes('--quick');
  return {
    students: num('students', quick ? 60 : 300),
    robust: num('robust', quick ? 20 : 100),
    population: num('population', quick ? 400 : 2000),
    // The main thread only schedules and aggregates, so every core can run a worker.
    workers: num('workers', Math.max(1, Math.min(16, availableParallelism()))),
    // A quick run never overwrites the app's results or the doc tables unless asked to explicitly.
    docs: quick ? argv.includes('--docs') : !argv.includes('--no-docs'),
    out: get('out') ?? (quick ? join(tmpdir(), 'taproot-evaluation-quick.json') : resolve(ROOT, 'src/data/evaluation-results.json')),
  };
}

async function runPool(tasks: Task[], workers: number, onDone: (done: number) => void): Promise<Map<number, TaskResult>> {
  const results = new Map<number, TaskResult>();
  const queue = [...tasks];
  const n = Math.min(workers, tasks.length);
  await Promise.all(
    Array.from({ length: n }, () => {
      const w = new Worker(new URL(import.meta.url));
      return new Promise<void>((res, rej) => {
        const next = () => {
          const t = queue.shift();
          if (!t) {
            void w.terminate().then(() => res());
            return;
          }
          w.postMessage(t);
        };
        w.on('message', (r: TaskResult) => {
          results.set(r.taskId, r);
          onDone(results.size);
          next();
        });
        w.on('error', rej);
        next();
      });
    }),
  );
  return results;
}

// ---- aggregation ----------------------------------------------------------

interface Prf {
  precision: number;
  recall: number;
  f1: number;
}

function microPrf(recs: StudentRecord[], policy: PolicyId, stepIdx: number): Prf {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (const r of recs) {
    const s = r.runs[policy].steps[stepIdx];
    tp += s[0];
    fp += s[1];
    fn += s[2];
  }
  return {
    precision: tp + fp ? tp / (tp + fp) : 0,
    recall: tp + fn ? tp / (tp + fn) : 0,
    f1: 2 * tp + fp + fn ? (2 * tp) / (2 * tp + fp + fn) : 0,
  };
}

const pick = (recs: StudentRecord[], idx: Int32Array) => Array.from(idx, (i) => recs[i]);

interface PolicySummary extends Prf {
  brier: number;
  conceptMasteryAccuracy: number;
  taprootVsTruthR: number;
  top1RootCauseAccuracy: number;
  rootCauseCoverage: number;
  meanItemsAsked: number;
}

function policySummary(domain: Domain, recs: StudentRecord[], policy: PolicyId): PolicySummary {
  const last = recs[0].runs[policy].steps.length - 1;
  const prf = microPrf(recs, policy, last);
  const nC = domain.concepts.length;
  const nM = domain.misconceptions.length;
  let brier = 0;
  let cc = 0;
  let top1 = 0;
  let withTop = 0;
  for (const r of recs) {
    const f = r.runs[policy].final;
    f.mcP.forEach((p, j) => (brier += (p - r.truthMc[j]) ** 2));
    f.conceptP.forEach((p, j) => (cc += p > 0.5 === !!r.truthMastered[j] ? 1 : 0));
    if (f.top1) {
      withTop++;
      if (f.top1.correct) top1++;
    }
  }
  return {
    ...prf,
    brier: brier / (recs.length * nM),
    conceptMasteryAccuracy: cc / (recs.length * nC),
    taprootVsTruthR: pearson(
      recs.map((r) => mean(r.runs[policy].final.conceptP)),
      recs.map((r) => mean(r.truthMastered)),
    ),
    top1RootCauseAccuracy: withTop ? top1 / withTop : 0,
    rootCauseCoverage: withTop / recs.length,
    meanItemsAsked: mean(recs.map((r) => r.runs[policy].final.itemsAsked)),
  };
}

const truthFrac = (r: StudentRecord) => mean(r.truthMastered);
const hasMc = (r: StudentRecord) => r.truthMc.some((y) => y === 1);

/** Hidden strugglers on the 12-item balanced (traditional) form. */
function hiddenStrugglers(domain: Domain, recs: StudentRecord[]): { share: number; n: number; caught: number } {
  const mcIndex = new Map(domain.misconceptions.map((m, j) => [m.id, j]));
  const holders = recs.filter(hasMc);
  const hidden = holders.filter((r) => r.runs.balanced.final.traditional >= HIDDEN_STRUGGLER_SCORE);
  const caught = hidden.filter((r) => r.runs.adaptive.final.reportedMc.some((id) => r.truthMc[mcIndex.get(id) ?? -1] === 1)).length;
  return { share: holders.length ? hidden.length / holders.length : 0, n: hidden.length, caught: hidden.length ? caught / hidden.length : 0 };
}

/** Expected calibration error of the adaptive final misconception posteriors (10 bins, mean predicted vs observed). */
function eceOf(recs: StudentRecord[]): number {
  const bins = calibrationBins(recs);
  const n = bins.reduce((s, b) => s + b.n, 0);
  return bins.reduce((s, b) => s + b.n * Math.abs(b.meanPredicted - b.observed), 0) / Math.max(1, n);
}

/** Top-1 baseline without any answers: always name the most prevalent misconception (its true rate in the sample). */
function top1PriorBaseline(domain: Domain, recs: StudentRecord[]): number {
  let best = 0;
  domain.misconceptions.forEach((m, j) => {
    if (m.prevalence > domain.misconceptions[best].prevalence) best = j;
  });
  return recs.filter((r) => r.truthMc[best] === 1).length / Math.max(1, recs.length);
}

function calibrationBins(recs: StudentRecord[]): (CalibrationPoint & { meanPredicted: number })[] {
  const bins = Array.from({ length: 10 }, () => ({ sumP: 0, hits: 0, n: 0 }));
  for (const r of recs) {
    r.runs.adaptive.final.mcP.forEach((p, j) => {
      const b = Math.min(9, Math.floor(p * 10));
      bins[b].sumP += p;
      bins[b].hits += r.truthMc[j];
      bins[b].n++;
    });
  }
  return bins
    .map((b, k) => ({ predicted: r4(0.05 + 0.1 * k), observed: b.n ? r4(b.hits / b.n) : 0, n: b.n, meanPredicted: b.n ? b.sumP / b.n : 0 }))
    .filter((b) => b.n > 0);
}

interface DomainAnalysis {
  domain: Domain;
  recs: StudentRecord[];
  evaluation: DomainEvaluation;
  policies: Record<PolicyId, PolicySummary>;
  extras: {
    priorBrier: number;
    ece: number;
    top1Baseline: number;
    f1At8: Record<PolicyId, Prf>;
    f1At6: Record<PolicyId, Prf>;
    diffAt8: Record<'fixed' | 'random' | 'balanced', { diff: number; ci: [number, number] }>;
    diffFinal: Record<'fixed' | 'random' | 'balanced', { diff: number; ci: [number, number] }>;
    f1FinalCI: [number, number];
    rTraditional: number;
    rTraditionalCI: [number, number];
    rTraditionalFixed: number;
    rUnderstanding: number;
    rTaprootSameAnswers: number;
    rTaprootSameAnswersCI: [number, number];
    rTaprootAdaptive: number;
    rBank: number;
    rDiffCI: [number, number];
    falsePositiveShare: number;
    falsePositiveShareBank: number;
    hidden: { share: number; n: number; caught: number };
    stopReasons: Record<string, number>;
    perMisconception: {
      id: string;
      name: string;
      prior: number;
      truthRate: number;
      probeItems: number;
      probedRate: number;
      recall: number;
      precision: number;
      f1: number;
    }[];
    top1Kinds: { misconception: number; gap: number; misconceptionCorrect: number; gapCorrect: number };
    /** Population statistics: engine prior (pre-instruction) vs a taught class. */
    population: { prior: PopulationStats; taught: PopulationStats };
    /** Hidden strugglers in the taught-class condition and the share Taproot flags (adaptive). */
    taughtHidden: { share: number; n: number; caught: number };
  };
}

function analyzeDomain(
  domain: Domain,
  recs: StudentRecord[],
  population: { prior: PopulationStats; taught: PopulationStats },
): DomainAnalysis {
  const policies = Object.fromEntries(POLICIES.map((p) => [p, policySummary(domain, recs, p)])) as Record<PolicyId, PolicySummary>;
  const ad = policies.adaptive;
  const bins = calibrationBins(recs);
  const ece = eceOf(recs);
  const priorBrier =
    recs.reduce((s, r) => s + domain.misconceptions.reduce((t, m, j) => t + (m.prevalence - r.truthMc[j]) ** 2, 0), 0) /
    (recs.length * domain.misconceptions.length);

  const recoveryCurve: RecoveryPoint[] = MAIN_STEPS.map((k, si) => ({
    items: k,
    adaptive: r4(microPrf(recs, 'adaptive', si).f1),
    fixed: r4(microPrf(recs, 'fixed', si).f1),
    random: r4(microPrf(recs, 'random', si).f1),
  }));

  // Traditional test = the 12-item balanced fixed form; Taproot scored on the SAME answers.
  const truth = recs.map(truthFrac);
  const trad = recs.map((r) => r.runs.balanced.final.traditional);
  const tapSame = recs.map((r) => mean(r.runs.balanced.final.conceptP));
  const rTraditional = pearson(trad, truth);
  const rTaprootSameAnswers = pearson(tapSame, truth);
  const seedBase = mixSeed(SEED, hashString(domain.id), 0xb007);
  const rCI = (xs: number[], salt: number) => bootstrapCI(recs.length, (idx) => pearson(Array.from(idx, (i) => xs[i]), Array.from(idx, (i) => truth[i])), seedBase + salt);
  const rDiffCI = bootstrapCI(
    recs.length,
    (idx) => pearson(Array.from(idx, (i) => tapSame[i]), Array.from(idx, (i) => truth[i])) - pearson(Array.from(idx, (i) => trad[i]), Array.from(idx, (i) => truth[i])),
    seedBase + 3,
  );

  const fp = recs.reduce((s, r) => s + r.runs.balanced.final.nFalsePositive, 0) / Math.max(1, recs.reduce((s, r) => s + r.runs.balanced.final.nCorrect, 0));
  const fpBank = recs.reduce((s, r) => s + r.bank.nFalsePositive, 0) / Math.max(1, recs.reduce((s, r) => s + r.bank.nCorrect, 0));
  const hidden = hiddenStrugglers(domain, recs);

  const diffAt = (k: number) =>
    Object.fromEntries(
      (['fixed', 'random', 'balanced'] as const).map((b, bi) => [
        b,
        {
          diff: microPrf(recs, 'adaptive', stepOf(k)).f1 - microPrf(recs, b, stepOf(k)).f1,
          ci: bootstrapCI(
            recs.length,
            (idx) => microPrf(pick(recs, idx), 'adaptive', stepOf(k)).f1 - microPrf(pick(recs, idx), b, stepOf(k)).f1,
            seedBase + 10 * k + bi,
          ),
        },
      ]),
    ) as DomainAnalysis['extras']['diffAt8'];

  const stopReasons: Record<string, number> = {};
  for (const r of recs) {
    const s = r.runs.adaptive.final.stopReason ?? 'unknown';
    stopReasons[s] = (stopReasons[s] ?? 0) + 1;
  }

  const probe = probeItems(domain);
  const tagged = (it: Item, id: string) => [...it.answers, ...it.reasons].some((o) => o.misconceptionId === id);
  const perMisconception = domain.misconceptions.map((m, j) => {
    let tp = 0;
    let fpN = 0;
    let fn = 0;
    let truthN = 0;
    let probed = 0;
    const items = new Map(probe.map((it) => [it.id, it]));
    for (const r of recs) {
      const f = r.runs.adaptive.final;
      const pred = f.mcP[j] >= HELD;
      const y = r.truthMc[j] === 1;
      if (y) truthN++;
      if (pred && y) tp++;
      else if (pred) fpN++;
      else if (y) fn++;
      if (f.askedIds.some((id) => {
        const it = items.get(id);
        return it ? tagged(it, m.id) : false;
      })) probed++;
    }
    return {
      id: m.id,
      name: m.name,
      prior: m.prevalence,
      truthRate: truthN / recs.length,
      probeItems: probe.filter((it) => tagged(it, m.id)).length,
      probedRate: probed / recs.length,
      recall: tp + fn ? tp / (tp + fn) : 0,
      precision: tp + fpN ? tp / (tp + fpN) : 0,
      f1: 2 * tp + fpN + fn ? (2 * tp) / (2 * tp + fpN + fn) : 0,
    };
  });

  const top1Kinds = { misconception: 0, gap: 0, misconceptionCorrect: 0, gapCorrect: 0 };
  for (const r of recs) {
    const t = r.runs.adaptive.final.top1;
    if (!t) continue;
    top1Kinds[t.kind]++;
    if (t.correct) top1Kinds[t.kind === 'misconception' ? 'misconceptionCorrect' : 'gapCorrect']++;
  }

  const evaluation: DomainEvaluation = {
    domainId: domain.id,
    recoveryCurve,
    summary: {
      misconceptionPrecision: r4(ad.precision),
      misconceptionRecall: r4(ad.recall),
      misconceptionF1: r4(ad.f1),
      conceptMasteryAccuracy: r4(ad.conceptMasteryAccuracy),
      traditionalVsTruthR: r4(rTraditional),
      taprootVsTruthR: r4(rTaprootSameAnswers),
      // Class properties, not engine properties: measured in a taught class (see notes / docs).
      falsePositiveShare: r4(population.taught.balancedFalsePositive / Math.max(1, population.taught.balancedCorrect)),
      hiddenStrugglerShare: r4(population.taught.hiddenBalanced / Math.max(1, population.taught.holders)),
      meanItemsAsked: r4(ad.meanItemsAsked),
      brier: r4(ad.brier),
      top1RootCauseAccuracy: r4(ad.top1RootCauseAccuracy),
    },
    calibration: bins.map(({ predicted, observed, n }) => ({ predicted, observed, n })),
  };

  const at = (k: number) => Object.fromEntries(POLICIES.map((p) => [p, microPrf(recs, p, stepOf(k))])) as Record<PolicyId, Prf>;
  return {
    domain,
    recs,
    evaluation,
    policies,
    extras: {
      priorBrier,
      ece,
      top1Baseline: top1PriorBaseline(domain, recs),
      f1At8: at(8),
      f1At6: at(6),
      diffAt8: diffAt(8),
      diffFinal: diffAt(MAX_ITEMS),
      f1FinalCI: bootstrapCI(recs.length, (idx) => microPrf(pick(recs, idx), 'adaptive', stepOf(MAX_ITEMS)).f1, seedBase + 7),
      rTraditional,
      rTraditionalCI: rCI(trad, 1),
      rTraditionalFixed: pearson(recs.map((r) => r.runs.fixed.final.traditional), truth),
      rUnderstanding: pearson(recs.map((r) => r.runs.balanced.final.understanding), truth),
      rTaprootSameAnswers,
      rTaprootSameAnswersCI: rCI(tapSame, 2),
      rTaprootAdaptive: ad.taprootVsTruthR,
      rBank: pearson(recs.map((r) => r.bank.nCorrect / r.bank.n), truth),
      rDiffCI,
      falsePositiveShare: fp,
      falsePositiveShareBank: fpBank,
      hidden,
      stopReasons,
      perMisconception,
      top1Kinds,
      population,
      taughtHidden: {
        share: population.taught.hiddenBalanced / Math.max(1, population.taught.holders),
        n: population.taught.hiddenSessions,
        caught: population.taught.hiddenCaught / Math.max(1, population.taught.hiddenSessions),
      },
    },
  };
}

// ---- robustness -------------------------------------------------------------

interface RobustDomainRow {
  domainId: string;
  f1: Record<PolicyId, number[]>;
  precision: number;
  recall: number;
  brier: number;
  /** Expected calibration error of the misconception posteriors. */
  ece: number;
  conceptMasteryAccuracy: number;
  top1RootCauseAccuracy: number;
  taprootVsTruthR: number;
  traditionalVsTruthR: number;
  meanItemsAsked: number;
  hiddenStrugglersCaught: number;
}

type RobustMetrics = Omit<RobustDomainRow, 'domainId'>;

interface RobustCondition {
  id: string;
  label: string;
  description: string;
  perDomain: RobustDomainRow[];
  mean: RobustMetrics;
}

function robustRow(domain: Domain, recs: StudentRecord[], stepIdx: number[]): RobustDomainRow {
  const ad = policySummary(domain, recs, 'adaptive');
  const truth = recs.map(truthFrac);
  return {
    domainId: domain.id,
    f1: Object.fromEntries(POLICIES.map((p) => [p, stepIdx.map((si) => r4(microPrf(recs, p, si).f1))])) as Record<PolicyId, number[]>,
    precision: r4(ad.precision),
    recall: r4(ad.recall),
    brier: r4(ad.brier),
    ece: r4(eceOf(recs)),
    conceptMasteryAccuracy: r4(ad.conceptMasteryAccuracy),
    top1RootCauseAccuracy: r4(ad.top1RootCauseAccuracy),
    taprootVsTruthR: r4(pearson(recs.map((r) => mean(r.runs.balanced.final.conceptP)), truth)),
    traditionalVsTruthR: r4(pearson(recs.map((r) => r.runs.balanced.final.traditional), truth)),
    meanItemsAsked: r4(ad.meanItemsAsked),
    hiddenStrugglersCaught: r4(hiddenStrugglers(domain, recs).caught),
  };
}

function meanRow(rows: RobustDomainRow[]): RobustMetrics {
  const m = (f: (r: RobustDomainRow) => number) => r4(mean(rows.map(f)));
  return {
    f1: Object.fromEntries(POLICIES.map((p) => [p, rows[0].f1[p].map((_, i) => m((r) => r.f1[p][i]))])) as Record<PolicyId, number[]>,
    precision: m((r) => r.precision),
    recall: m((r) => r.recall),
    brier: m((r) => r.brier),
    ece: m((r) => r.ece),
    conceptMasteryAccuracy: m((r) => r.conceptMasteryAccuracy),
    top1RootCauseAccuracy: m((r) => r.top1RootCauseAccuracy),
    taprootVsTruthR: m((r) => r.taprootVsTruthR),
    traditionalVsTruthR: m((r) => r.traditionalVsTruthR),
    meanItemsAsked: m((r) => r.meanItemsAsked),
    hiddenStrugglersCaught: m((r) => r.hiddenStrugglersCaught),
  };
}

// ---- markdown ----------------------------------------------------------------

const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '–');
const f3 = (x: number) => (Number.isFinite(x) ? x.toFixed(3) : '–');
const pct = (x: number) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '–');
const sgn = (x: number) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(2)}`;
const ci = (c: [number, number]) => `[${f2(c[0])}, ${f2(c[1])}]`;
const sci = (c: [number, number]) => `[${sgn(c[0])}, ${sgn(c[1])}]`;
const table = (head: string[], rows: (string | number)[][]) =>
  [`| ${head.join(' | ')} |`, `|${head.map((h, i) => (i === 0 ? '---' : '---:')).join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

function mdHeadline(results: EvaluationResults, an: DomainAnalysis[]): string {
  const h = results.headline;
  const m = (f: (a: DomainAnalysis) => number) => mean(an.map(f));
  return table(
    ['Headline (mean of the three domains)', 'Taproot', 'Comparison'],
    [
      ['Misconception F1 after 8 items', f2(h.f1At8Adaptive), `${f2(h.f1At8Fixed)} content order · ${f2(m((a) => a.extras.f1At8.random.f1))} random · ${f2(m((a) => a.extras.f1At8.balanced.f1))} balanced form`],
      ['Final misconception precision · recall (adaptive)', `${f2(m((a) => a.policies.adaptive.precision))} · ${f2(m((a) => a.policies.adaptive.recall))}`, `after ${f2(m((a) => a.policies.adaptive.meanItemsAsked))} items on average (cap 12)`],
      [
        'Top-1 root cause is truly present',
        pct(h.top1RootCauseAccuracy),
        `${pct(m((a) => a.extras.top1Baseline))} for "always name the most prevalent misconception"; a root cause is reported for ${pct(m((a) => a.policies.adaptive.rootCauseCoverage))} of learners`,
      ],
      ['Correlation with true fraction of concepts mastered (same 12 answers)', `r = ${f2(h.taprootVsTruthR)}`, `r = ${f2(h.traditionalVsTruthR)} for the traditional score`],
      ['Brier score of misconception posteriors (lower is better)', f3(m((a) => a.policies.adaptive.brier)), `${f3(m((a) => a.extras.priorBrier))} using the prior prevalence alone; expected calibration error ${f3(m((a) => a.extras.ece))}`],
      ['Concept-mastery accuracy (P > 0.5 vs truth)', pct(m((a) => a.policies.adaptive.conceptMasteryAccuracy)), ''],
      ['Correct tier-1 answers that were false positives (taught class)', pct(h.falsePositiveShare), `right answer, wrong reason on the 12-item form; ${pct(m((a) => popFp(a.extras.population.prior)))} in the pre-instruction population`],
      ['Hidden strugglers (taught class: ≥ 70% traditional score yet ≥ 1 misconception)', pct(h.hiddenStrugglerShare), `of misconception holders; Taproot flags a true misconception in ${pct(m((a) => a.extras.taughtHidden.caught))} of them`],
    ],
  );
}

function mdPerDomain(an: DomainAnalysis[]): string {
  const rows: (string | number)[][] = [];
  const add = (label: string, f: (a: DomainAnalysis) => string) => rows.push([label, ...an.map(f)]);
  add('Learners simulated', (a) => String(a.recs.length));
  add('Concepts · misconceptions · probe items', (a) => `${a.domain.concepts.length} · ${a.domain.misconceptions.length} · ${probeItems(a.domain).length}`);
  add('Mean true misconceptions per learner', (a) => f2(mean(a.recs.map((r) => r.truthMc.reduce((s, y) => s + y, 0)))));
  add('Misconception F1 after 8 items: adaptive / content order / random / balanced', (a) =>
    POLICIES.map((p) => f2(a.extras.f1At8[p].f1)).join(' / '),
  );
  add('Final misconception precision · recall · F1 (adaptive)', (a) => `${f2(a.policies.adaptive.precision)} · ${f2(a.policies.adaptive.recall)} · **${f2(a.policies.adaptive.f1)}** ${ci(a.extras.f1FinalCI)}`);
  add('Mean items asked (adaptive, cap 12)', (a) => f2(a.policies.adaptive.meanItemsAsked));
  add('Top-1 root cause truly present (no-answer baseline)', (a) => `${pct(a.policies.adaptive.top1RootCauseAccuracy)} (${pct(a.extras.top1Baseline)})`);
  add('Concept-mastery accuracy', (a) => pct(a.policies.adaptive.conceptMasteryAccuracy));
  add('Brier (engine vs prior alone)', (a) => `${f3(a.policies.adaptive.brier)} vs ${f3(a.extras.priorBrier)}`);
  add('Expected calibration error', (a) => f3(a.extras.ece));
  add('r with truth: traditional score', (a) => `${f2(a.extras.rTraditional)} ${ci(a.extras.rTraditionalCI)}`);
  add('r with truth: Taproot, same answers', (a) => `**${f2(a.extras.rTaprootSameAnswers)}** ${ci(a.extras.rTaprootSameAnswersCI)}`);
  add('False-positive share of correct answers (taught class · pre-instruction)', (a) => `${pct(popFp(a.extras.population.taught))} · ${pct(popFp(a.extras.population.prior))}`);
  add('Hidden strugglers, taught class (share of holders) · flagged by Taproot', (a) => `${pct(popHidden(a.extras.population.taught))} · ${pct(a.extras.taughtHidden.caught)}`);
  return table(['Metric', ...an.map((a) => a.domain.name)], rows);
}

function mdCurve(an: DomainAnalysis[]): string {
  const ks = MAIN_STEPS;
  const rows: string[][] = [];
  for (const a of an) {
    for (const p of POLICIES) {
      rows.push([`${a.domain.name} · ${POLICY_LABEL[p]}`, ...ks.map((k) => f2(microPrf(a.recs, p, stepOf(k)).f1))]);
    }
  }
  return table(['Misconception F1 after k items', ...ks.map((k) => `k=${k}`)], rows);
}

function mdPolicies(an: DomainAnalysis[]): string {
  const rows: string[][] = [];
  for (const a of an) {
    for (const p of POLICIES) {
      const s = a.policies[p];
      const d = p === 'adaptive' ? '—' : `${sgn(a.extras.diffAt8[p].diff)} ${sci(a.extras.diffAt8[p].ci)}`;
      const df = p === 'adaptive' ? '—' : `${sgn(a.extras.diffFinal[p].diff)} ${sci(a.extras.diffFinal[p].ci)}`;
      rows.push([
        `${a.domain.name} · ${POLICY_LABEL[p]}`,
        f2(s.meanItemsAsked),
        f2(s.f1),
        f3(s.brier),
        pct(s.conceptMasteryAccuracy),
        f2(s.taprootVsTruthR),
        pct(s.top1RootCauseAccuracy),
        d,
        df,
      ]);
    }
  }
  return table(['Policy', 'Items', 'Final F1', 'Brier', 'Concept acc.', 'r (posterior)', 'Top-1', 'Adaptive − this, F1@8 [95% CI]', 'Adaptive − this, final F1 [95% CI]'], rows);
}

function mdCalibration(an: DomainAnalysis[]): string {
  const pooled = Array.from({ length: 10 }, (_, k) => ({ center: 0.05 + 0.1 * k, sumP: 0, hits: 0, n: 0 }));
  for (const a of an)
    for (const r of a.recs)
      r.runs.adaptive.final.mcP.forEach((p, j) => {
        const b = pooled[Math.min(9, Math.floor(p * 10))];
        b.sumP += p;
        b.hits += r.truthMc[j];
        b.n++;
      });
  return table(
    ['Predicted P(held) bin', 'Mean predicted', 'Observed frequency', 'n (learner × misconception)'],
    pooled.filter((b) => b.n).map((b) => [`${(b.center - 0.05).toFixed(1)}–${(b.center + 0.05).toFixed(1)}`, f2(b.sumP / b.n), f2(b.hits / b.n), String(b.n)]),
  );
}

function mdPerMisconception(an: DomainAnalysis[]): string {
  const rows: string[][] = [];
  for (const a of an)
    for (const m of a.extras.perMisconception)
      rows.push([`\`${m.id}\``, f2(m.prior), f2(m.truthRate), String(m.probeItems), pct(m.probedRate), f2(m.recall), f2(m.precision), f2(m.f1)]);
  return table(['Misconception', 'Prior', 'True rate', 'Probe items tagging it', 'Sessions that probed it', 'Recall', 'Precision', 'F1'], rows);
}

function mdTraditional(an: DomainAnalysis[]): string {
  const rows: string[][] = an.map((a) => [
    a.domain.name,
    f2(a.extras.rTraditionalFixed),
    f2(a.extras.rTraditional),
    f2(a.extras.rBank),
    f2(a.extras.rUnderstanding),
    `**${f2(a.extras.rTaprootSameAnswers)}**`,
    f2(a.extras.rTaprootAdaptive),
    sci(a.extras.rDiffCI),
    `${pct(a.extras.falsePositiveShare)} / ${pct(a.extras.falsePositiveShareBank)}`,
  ]);
  return table(
    [
      'Domain',
      'Tier-1 score, 12 items content order',
      'Tier-1 score, 12-item balanced form',
      `Tier-1 score, full bank (~30 items)`,
      'Two-tier score (answer + reason), balanced form',
      'Taproot posterior, balanced form',
      'Taproot posterior, adaptive session',
      'Taproot − tier-1 (balanced) [95% CI]',
      'False-positive share: balanced / full bank',
    ],
    rows,
  );
}

function mdRobustness(conds: RobustCondition[], nRobust: number): string {
  const rows = conds.map((c) => {
    const m = c.mean;
    const ref = conds[0].mean;
    const d = m.f1.adaptive[0] - ref.f1.adaptive[0];
    return [
      c.id === 'matched' ? `**${c.label}**` : c.label,
      `${f2(m.f1.adaptive[0])}${c.id === 'matched' ? '' : ` (${sgn(d)})`}`,
      f2(m.f1.fixed[0]),
      f2(m.f1.random[0]),
      f2(m.f1.balanced[0]),
      f2(m.f1.adaptive[1]),
      `${f2(m.precision)} · ${f2(m.recall)}`,
      `${f3(m.brier)} · ${f3(m.ece)}`,
      pct(m.top1RootCauseAccuracy),
      pct(m.conceptMasteryAccuracy),
      `${f2(m.taprootVsTruthR)} vs ${f2(m.traditionalVsTruthR)}`,
      f2(m.meanItemsAsked),
    ];
  });
  const head = [
    `Condition (${nRobust} learners × 3 domains)`,
    'F1@8 adaptive (Δ vs matched)',
    'F1@8 content order',
    'F1@8 random',
    'F1@8 balanced',
    'Final F1 adaptive',
    'Precision · recall',
    'Brier · ECE',
    'Top-1',
    'Concept acc.',
    'r: Taproot vs traditional',
    'Items',
  ];
  return table(head, rows);
}

function mdRobustnessPerDomain(conds: RobustCondition[]): string {
  const domains = conds[0].perDomain.map((d) => d.domainId);
  const rows = conds.map((c) => [
    c.label,
    ...domains.map((id) => {
      const r = c.perDomain.find((d) => d.domainId === id)!;
      return `${f2(r.f1.adaptive[0])} / ${f2(r.f1.random[0])} / ${f2(r.f1.balanced[0])}`;
    }),
  ]);
  return table(['F1@8: adaptive / random / balanced', ...domains.map((id) => DOMAINS.find((d) => d.id === id)?.name ?? id)], rows);
}

const popFp = (p: PopulationStats) => p.balancedFalsePositive / Math.max(1, p.balancedCorrect);
const popHidden = (p: PopulationStats) => p.hiddenBalanced / Math.max(1, p.holders);

function mdPopulation(an: DomainAnalysis[]): string {
  const rows: string[][] = [];
  for (const a of an) {
    for (const [label, p] of [['pre-instruction (engine prior)', a.extras.population.prior], ['taught class', a.extras.population.taught]] as const) {
      rows.push([
        `${a.domain.name} · ${label}`,
        String(p.n),
        pct(p.sumMastered / p.n),
        f2(p.sumMisconceptions / p.n),
        pct(p.holders / p.n),
        pct(p.sumTraditional / p.n),
        pct(popFp(p)),
        pct(p.bankFalsePositive / Math.max(1, p.bankCorrect)),
        pct(popHidden(p)),
        pct(p.hiddenBank / Math.max(1, p.holders)),
        p.hiddenSessions ? `${pct(p.hiddenCaught / p.hiddenSessions)} (n = ${p.hiddenSessions})` : '–',
        p.hiddenReportedTrue + p.hiddenReportedFalse ? pct(p.hiddenReportedTrue / (p.hiddenReportedTrue + p.hiddenReportedFalse)) : '–',
        p.hiddenTrueMc ? pct(p.hiddenReportedTrue / p.hiddenTrueMc) : '–',
      ]);
    }
  }
  return table(
    [
      'Population',
      'Learners',
      'Concepts truly mastered',
      'Misconceptions held (mean)',
      'Hold ≥ 1',
      'Mean traditional score (12-item form)',
      'False-positive share (12-item form)',
      'False-positive share (full bank)',
      'Hidden strugglers (12-item form)',
      'Hidden strugglers (full bank)',
      'Hidden strugglers Taproot flags (≥ 1 true misconception reported)',
      'Precision of those reports',
      'Recall of their misconceptions',
    ],
    rows,
  );
}

function mdConfig(args: Args, seconds: number, cpuSeconds: number, an: DomainAnalysis[]): string {
  const forms = an.map((a) => `- **${a.domain.name}** balanced form: ${balancedForm(a.domain).map((it) => `\`${it.id}\``).join(', ')}`);
  const stops = an.map((a) => `${a.domain.name}: ${Object.entries(a.extras.stopReasons).map(([k, v]) => `${k} ${pct(v / a.recs.length)}`).join(', ')}`);
  return [
    `- Generated ${new Date().toISOString().slice(0, 10)} by \`npm run evaluate\`: ${Math.round(seconds)} s wall clock, ${Math.round(cpuSeconds)} CPU-seconds on ${args.workers} worker threads (wall time scales with free cores). Seed ${SEED}; deterministic.`,
    `- ${args.students} simulated learners per domain for the main results; ${args.robust} per domain per robustness condition; ${args.population} per domain per population for the answer-only population statistics; ${BOOTSTRAP} bootstrap resamples for every 95% CI (percentile, resampling learners).`,
    `- Engine: default parameters and default Gibbs budget (4 chains × 200 burn-in + 500 kept sweeps), adaptive cap 12 items, minimum 6, early stopping on.`,
    `- Adaptive stop reasons — ${stops.join(' · ')}.`,
    ...forms,
  ].join('\n');
}

function writeDocs(path: string, blocks: Record<string, string>): boolean {
  if (!existsSync(path)) return false;
  let doc = readFileSync(path, 'utf8');
  for (const [name, body] of Object.entries(blocks)) {
    const re = new RegExp(`(<!-- GEN:${name}:start -->)[\\s\\S]*?(<!-- GEN:${name}:end -->)`);
    if (re.test(doc)) doc = doc.replace(re, `$1\n${body}\n$2`);
  }
  writeFileSync(path, doc);
  return true;
}

// ---- main ----------------------------------------------------------------------

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const t0 = performance.now();
  const cpu0 = process.cpuUsage();
  const tasks: Task[] = [];
  const chunk = 10;
  const push = (kind: Task['kind'], conditionId: string, domainId: string, n: number, steps: number[], size = chunk) => {
    for (let from = 0; from < n; from += size) tasks.push({ taskId: tasks.length, kind, conditionId, domainId, from, to: Math.min(n, from + size), steps });
  };
  // Heaviest batches first so the pool drains evenly.
  for (const d of DOMAINS) push('eval', 'matched', d.id, args.students, MAIN_STEPS);
  for (const c of CONDITIONS.slice(1)) for (const d of DOMAINS) push('eval', c.id, d.id, args.robust, ROBUST_STEPS);
  for (const c of ['matched', 'taught-class']) for (const d of DOMAINS) push('describe', c, d.id, args.population, [], 500);

  console.log(
    `[evaluate] ${DOMAINS.length} domains × ${args.students} learners (+ ${CONDITIONS.length - 1} mismatch conditions × ${args.robust}) on ${args.workers} workers…`,
  );
  let lastLog = 0;
  const results = await runPool(tasks, args.workers, (done) => {
    const now = performance.now();
    if (now - lastLog > 5000 || done === tasks.length) {
      lastLog = now;
      console.log(`[evaluate]   ${done}/${tasks.length} batches · ${((now - t0) / 1000).toFixed(0)} s`);
    }
  });

  const collect = (conditionId: string, domainId: string) =>
    tasks
      .filter((t) => t.kind === 'eval' && t.conditionId === conditionId && t.domainId === domainId)
      .flatMap((t) => results.get(t.taskId)!.records)
      .sort((a, b) => a.i - b.i);
  const populationOf = (conditionId: string, domainId: string): PopulationStats => {
    const parts = tasks
      .filter((t) => t.kind === 'describe' && t.conditionId === conditionId && t.domainId === domainId)
      .map((t) => results.get(t.taskId)!.population!);
    const out = { ...parts[0] };
    for (const p of parts.slice(1)) for (const k of Object.keys(out) as (keyof PopulationStats)[]) out[k] += p[k];
    return out;
  };

  // Main results.
  const analyses = DOMAINS.map((d) =>
    analyzeDomain(d, collect('matched', d.id), { prior: populationOf('matched', d.id), taught: populationOf('taught-class', d.id) }),
  );
  const perDomain = analyses.map((a) => a.evaluation);
  const avg = (f: (d: DomainEvaluation) => number) => r4(mean(perDomain.map(f)));
  const f1At = (k: number, p: 'adaptive' | 'fixed') => r4(mean(perDomain.map((d) => d.recoveryCurve.find((pt) => pt.items === k)?.[p] ?? NaN)));

  // Robustness: matched row = the first `robust` learners of the main run (same learners → paired).
  const matchedIdx = ROBUST_STEPS.map(stepOf);
  const robustIdx = ROBUST_STEPS.map((_, i) => i);
  const conditions: RobustCondition[] = CONDITIONS.map((c) => {
    const rows = DOMAINS.map((d) =>
      c.id === 'matched' ? robustRow(d, collect('matched', d.id).slice(0, args.robust), matchedIdx) : robustRow(d, collect(c.id, d.id), robustIdx),
    );
    return { id: c.id, label: c.label, description: c.description, perDomain: rows, mean: meanRow(rows) };
  });

  const seconds = (performance.now() - t0) / 1000;
  const cpu = process.cpuUsage(cpu0);
  const cpuSeconds = (cpu.user + cpu.system) / 1e6;
  const results_: EvaluationResults & { robustness: unknown } = {
    generatedAt: new Date().toISOString(),
    isPlaceholder: false,
    config: {
      studentsPerDomain: args.students,
      maxItems: MAX_ITEMS,
      seed: SEED,
      notes:
        `Simulated learners with a known hidden state, sampled from the engine's generative model (${args.students} per subject, seed ${SEED}). ` +
        `**Adaptive** = the engine default (information-gain selection, early stopping; curves hold the final diagnosis after an early stop). ` +
        `**Fixed** = the same items in content order; **random** = a seeded random order. A misconception counts as found when P(held) ≥ 0.5; ` +
        `precision, recall and F1 are pooled over learners. The grade-vs-understanding correlation scores the **same** 12 answers (a coverage-balanced fixed form) ` +
        `both ways. False positives and hidden strugglers describe the class rather than the engine, so they are measured on that 12-item form in a simulated **taught** class ` +
        `(${args.population} correlated, heterogeneous learners per subject); the engine-prior population resembles pre-instruction learners. ` +
        `Robustness under model mismatch and a classroom pilot plan are in docs/EVALUATION.md.`,
    },
    perDomain,
    headline: {
      f1At8Adaptive: f1At(8, 'adaptive'),
      f1At8Fixed: f1At(8, 'fixed'),
      falsePositiveShare: avg((d) => d.summary.falsePositiveShare),
      hiddenStrugglerShare: avg((d) => d.summary.hiddenStrugglerShare),
      top1RootCauseAccuracy: avg((d) => d.summary.top1RootCauseAccuracy),
      traditionalVsTruthR: avg((d) => d.summary.traditionalVsTruthR),
      taprootVsTruthR: avg((d) => d.summary.taprootVsTruthR),
    },
    robustness: {
      description:
        'Each condition simulates learners whose behaviour or population differs from what the engine assumes; the engine always diagnoses with its default parameters. ' +
        `f1 arrays are misconception F1 after [${ROBUST_STEPS.join(', ')}] items per policy (balanced = 12-item coverage-balanced fixed form). The matched row reuses the first learners of the main run, ` +
        'and conditions that keep the engine population use the same learners, so differences are paired.',
      studentsPerDomain: args.robust,
      checkpoints: ROBUST_STEPS,
      conditions,
    },
  };

  writeFileSync(args.out, JSON.stringify(results_, null, 2) + '\n');
  console.log(`[evaluate] wrote ${args.out}`);

  if (args.docs) {
    const docPath = resolve(ROOT, 'docs/EVALUATION.md');
    const ok = writeDocs(docPath, {
      headline: mdHeadline(results_, analyses),
      'per-domain': mdPerDomain(analyses),
      curve: mdCurve(analyses),
      policies: mdPolicies(analyses),
      traditional: mdTraditional(analyses),
      population: mdPopulation(analyses),
      calibration: mdCalibration(analyses),
      'per-misconception': mdPerMisconception(analyses),
      robustness: mdRobustness(conditions, args.robust),
      'robustness-domains': mdRobustnessPerDomain(conditions),
      config: mdConfig(args, seconds, cpuSeconds, analyses),
    });
    console.log(ok ? `[evaluate] refreshed generated tables in ${docPath}` : `[evaluate] ${docPath} not found — skipped docs`);
  }

  // Console summary.
  console.log('');
  console.log(mdHeadline(results_, analyses));
  console.log('');
  console.log(mdRobustness(conditions, args.robust));
  console.log(`\n[evaluate] done in ${seconds.toFixed(1)} s (${cpuSeconds.toFixed(0)} CPU-s on ${args.workers} workers)`);
}

if (isMainThread) {
  main().catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
}
