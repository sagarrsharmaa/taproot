/**
 * Small, exact computations behind the "Inside the engine" widgets. Every number is derived from
 * the engine's real DEFAULT_PARAMS (src/engine/params.ts) — nothing on the page is hard-coded.
 */
import { DEFAULT_PARAMS, mulberry32, type ModelParams } from '../../engine';
import type { Confidence } from '../../engine/types';

const P: ModelParams = { ...DEFAULT_PARAMS };

/** Lapse floor applied to a per-tier option probability (n options). */
const lapse = (p: number, n: number, params = P) => (1 - params.lapse) * p + params.lapse / n;

/**
 * A 3-option item tagged with misconception m on both tiers (one correct option, one m-tagged
 * distractor, one plain distractor per tier). Probability of picking the m-tagged option in ONE tier:
 */
export function tierProbs(params = P) {
  const n = 3;
  const mcMode = lapse(1, n, params); // answering from the misconception: the only tagged option
  const guessW = params.attractCorrect + params.attractMisconception + params.attractOther;
  const guessMc = lapse(params.attractMisconception / guessW, n, params);
  const guessCorrect = lapse(params.attractCorrect / guessW, n, params);
  const knowWrongEach = lapse(params.slip / 2, n, params);
  const knowCorrect = lapse(1 - params.slip, n, params);
  return { mcMode, guessMc, guessCorrect, knowWrongEach, knowCorrect };
}

/**
 * Likelihood of "misconception answer AND misconception reason at confidence k" under:
 * holds it (H=1, K=0), guessing (H=0, K=0) and knows it (H=0, K=1). Matches docs/ENGINE.md §3.
 */
export function signatureLikelihoods(k: Confidence, params = P) {
  const t = tierProbs(params);
  const i = k - 1;
  const holds = params.lambda * t.mcMode ** 2 * params.confMisconception[i] + (1 - params.lambda) * t.guessMc ** 2 * params.confGuess[i];
  const guessing = t.guessMc ** 2 * params.confGuess[i];
  const knows = t.knowWrongEach ** 2 * params.confKnow[i];
  return { holds, guessing, knows };
}

/** Posterior P(holds) after one response, from a prior and the two likelihoods. */
export function bayes(prior: number, l1: number, l0: number): number {
  const num = prior * l1;
  const den = num + (1 - prior) * l0;
  return den > 0 ? num / den : prior;
}

/**
 * Misconception coupling: an illustrative chain Inertia → Newton's 2nd law → Projectile motion,
 * with the misconception blocking the first two (all other prerequisites assumed mastered).
 */
export function couplingChain(held: boolean, params = P) {
  const k = held ? params.mcPenalty : 1;
  const a = params.pBase * k; // Inertia: prerequisites mastered, blocked by the misconception
  const b = (a * params.pBase + (1 - a) * params.pLeak) * k; // 2nd law: needs Inertia, also blocked
  const c = b * params.pBase + (1 - b) * params.pLeak; // Projectile motion: needs the 2nd law
  return [
    { name: 'Inertia', blocked: true, p: a },
    { name: 'Newton’s 2nd law', blocked: true, p: b },
    { name: 'Projectile motion', blocked: false, p: c },
  ];
}

const H2 = (p: number) => (p <= 0 || p >= 1 ? 0 : -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p)));

/** Expected information gain (bits) about one binary variable from a yes/no observation. */
export function eig(prior: number, pIfHeld: number, pIfNot: number): number {
  const ps = prior * pIfHeld + (1 - prior) * pIfNot;
  const post1 = ps > 0 ? (prior * pIfHeld) / ps : prior;
  const post0 = 1 - ps > 0 ? (prior * (1 - pIfHeld)) / (1 - ps) : prior;
  return Math.max(0, H2(prior) - (ps * H2(post1) + (1 - ps) * H2(post0)));
}

export const binaryEntropy = H2;

/**
 * Gibbs on a toy network (one misconception H, one concept M, one observed confident
 * misconception answer). Returns the running Rao–Blackwellised estimate of P(H=1 | answer)
 * for several chains, plus the exact answer by enumeration.
 */
export function gibbsToy(chains = 4, sweeps = 120, prior = 0.5, k: Confidence = 3, params = P) {
  const t = tierProbs(params);
  const i = k - 1;
  // Likelihood of the observed response for each (H, M):
  const L = (h: number, m: number) => {
    const fromKnowledge = m ? t.knowWrongEach ** 2 * params.confKnow[i] : t.guessMc ** 2 * params.confGuess[i];
    return h ? params.lambda * t.mcMode ** 2 * params.confMisconception[i] + (1 - params.lambda) * fromKnowledge : fromKnowledge;
  };
  const pM = (h: number) => params.pRoot * (h ? params.mcPenalty : 1);
  const joint = (h: number, m: number) => (h ? prior : 1 - prior) * (m ? pM(h) : 1 - pM(h)) * L(h, m);
  const z = joint(0, 0) + joint(0, 1) + joint(1, 0) + joint(1, 1);
  const exact = (joint(1, 0) + joint(1, 1)) / z;

  const condH = (m: number) => joint(1, m) / (joint(1, m) + joint(0, m));
  const condM = (h: number) => joint(h, 1) / (joint(h, 1) + joint(h, 0));
  const runs: number[][] = [];
  const raw: number[][] = [];
  for (let c = 0; c < chains; c++) {
    const rng = mulberry32(1000 + c * 7919);
    // Over-dispersed starts: alternate extreme initial states.
    let h = c % 2;
    let m = c < 2 ? 1 : 0;
    let sum = 0;
    let draws = 0;
    const est: number[] = [];
    const rawEst: number[] = [];
    for (let s = 1; s <= sweeps; s++) {
      m = rng() < condM(h) ? 1 : 0;
      const ph = condH(m);
      h = rng() < ph ? 1 : 0;
      sum += ph; // Rao–Blackwellised: average the conditional, not the 0/1 draw
      draws += h;
      est.push(sum / s);
      rawEst.push(draws / s);
    }
    runs.push(est);
    raw.push(rawEst);
  }
  return { exact, runs, raw };
}
