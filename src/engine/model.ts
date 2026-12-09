/**
 * The generative model, compiled for speed.
 *
 *   H_m ~ Bernoulli(prevalence_m)                                   (misconceptions)
 *   M_c | pa(c), H ~ Bernoulli( base_c(pa) · (κ if a held m blocks c else 1) )   (noisy-AND)
 *   R_i | M, H   ~ mixture of "answer from a misconception" and "answer from knowledge"
 *
 * A response's likelihood depends on the latent state only through two summaries:
 *   K = 1 iff every concept the item draws on is mastered, and
 *   A = the held misconceptions that are tagged on some option of the item (a bitmask over the
 *       item's tags). So each observed response compiles to a tiny log-likelihood table indexed
 *   by (mask << 1) | K, which makes Gibbs updates and EIG computations a handful of lookups.
 * Full math in docs/ENGINE.md.
 */
import type { Domain, Item, Option } from '../content/schema';
import type { Confidence, ItemResponse } from './types';
import type { ConfidenceDist, ModelParams } from './params';
import { itemConceptIds } from './classify';
import { logit, sampleIndex, type Rng } from './rng';

const P_MIN = 1e-6;
const clampP = (p: number): number => Math.min(1 - P_MIN, Math.max(P_MIN, p));
/** Never let an item carry more than this many distinct misconception tags (table size 2^(n+1)). */
const MAX_TAGS = 12;

/** One tier (answers or reasons) of an item, in array form. */
export interface Tier {
  n: number;
  ids: string[];
  correct: Uint8Array;
  /** Position of the option's misconception within `ItemShape.tags`, or -1 if untagged. */
  tag: Int8Array;
}

/** The parts of an item the likelihood cares about. */
export interface ItemShape {
  item: Item;
  /** Concept indices the item draws on (primary + alsoTests). */
  concepts: number[];
  /** Misconception indices tagged on any option (bit b of a mask ↔ tags[b]). */
  tags: number[];
  answers: Tier;
  reasons: Tier;
}

export interface CompiledModel {
  domain: Domain;
  params: ModelParams;
  nC: number;
  nM: number;
  /** Total latent variables: concepts occupy [0, nC), misconceptions [nC, nC + nM). */
  nV: number;
  conceptIds: string[];
  mcIds: string[];
  conceptIndex: Map<string, number>;
  mcIndex: Map<string, number>;
  /** Concept indices in topological order (prerequisites first). */
  topo: number[];
  parents: number[][];
  children: number[][];
  /** Per concept: misconception indices that block it. */
  couplers: number[][];
  /** Per misconception: concept indices it blocks. */
  coupled: number[][];
  /** Flat nC × 8 table: log P(M_c = m | allPa, coupled) at c*8 + (allPa << 2) + (coupled << 1) + m. */
  conceptLogPrior: Float64Array;
  mcPrior: Float64Array;
  mcLogit: Float64Array;
  /** Shapes for every item in the domain (probe + transfer), by item id. */
  shapes: Map<string, ItemShape>;
}

// ---------------------------------------------------------------------------
// Compilation
// ---------------------------------------------------------------------------

export function compileModel(domain: Domain, params: ModelParams): CompiledModel {
  const conceptIds = domain.concepts.map((c) => c.id);
  const mcIds = domain.misconceptions.map((m) => m.id);
  const conceptIndex = new Map(conceptIds.map((id, i) => [id, i] as const));
  const mcIndex = new Map(mcIds.map((id, i) => [id, i] as const));
  const nC = conceptIds.length;
  const nM = mcIds.length;

  // Prerequisite DAG (defensively dropping unknown ids, self-loops and cycle-closing edges).
  const rawParents = domain.concepts.map((c, i) => [
    ...new Set(c.prerequisites.map((p) => conceptIndex.get(p)).filter((p): p is number => p !== undefined && p !== i)),
  ]);
  const parents: number[][] = Array.from({ length: nC }, () => []);
  const color = new Uint8Array(nC);
  const topo: number[] = [];
  const visit = (u: number) => {
    color[u] = 1;
    for (const p of rawParents[u]) {
      if (color[p] === 1) continue; // back edge → would close a cycle; ignore it
      parents[u].push(p);
      if (color[p] === 0) visit(p);
    }
    color[u] = 2;
    topo.push(u);
  };
  for (let c = 0; c < nC; c++) if (color[c] === 0) visit(c);
  const children: number[][] = Array.from({ length: nC }, () => []);
  for (let c = 0; c < nC; c++) for (const p of parents[c]) children[p].push(c);

  // Misconception ↔ concept coupling.
  const couplers: number[][] = Array.from({ length: nC }, () => []);
  const coupled: number[][] = Array.from({ length: nM }, () => []);
  domain.misconceptions.forEach((m, mi) => {
    for (const cid of new Set(m.conceptIds)) {
      const c = conceptIndex.get(cid);
      if (c === undefined) continue;
      couplers[c].push(mi);
      coupled[mi].push(c);
    }
  });

  // Noisy-AND prior tables.
  const conceptLogPrior = new Float64Array(nC * 8);
  for (let c = 0; c < nC; c++) {
    const isRoot = parents[c].length === 0;
    for (let allPa = 0; allPa < 2; allPa++) {
      const base = isRoot ? params.pRoot : allPa ? params.pBase : params.pLeak;
      for (let cp = 0; cp < 2; cp++) {
        const p = clampP(base * (cp ? params.mcPenalty : 1));
        const idx = c * 8 + (allPa << 2) + (cp << 1);
        conceptLogPrior[idx] = Math.log(1 - p);
        conceptLogPrior[idx + 1] = Math.log(p);
      }
    }
  }

  const mcPrior = new Float64Array(nM);
  const mcLogit = new Float64Array(nM);
  domain.misconceptions.forEach((m, mi) => {
    const p = clampP(params.prevalence?.[m.id] ?? m.prevalence);
    mcPrior[mi] = p;
    mcLogit[mi] = logit(p);
  });

  const model: CompiledModel = {
    domain,
    params,
    nC,
    nM,
    nV: nC + nM,
    conceptIds,
    mcIds,
    conceptIndex,
    mcIndex,
    topo,
    parents,
    children,
    couplers,
    coupled,
    conceptLogPrior,
    mcPrior,
    mcLogit,
    shapes: new Map(),
  };
  for (const item of domain.items) model.shapes.set(item.id, buildShape(model, item));
  return model;
}

/**
 * Build an item shape. `extraReason` appends a virtual reason option (used when a free-text
 * "other" reason was mapped to a misconception that no listed reason option carries).
 */
export function buildShape(model: CompiledModel, item: Item, extraReason?: Option): ItemShape {
  const concepts = itemConceptIds(item)
    .map((id) => model.conceptIndex.get(id))
    .filter((c): c is number => c !== undefined);
  const reasonsOpts = extraReason ? [...item.reasons, extraReason] : item.reasons;
  const tagSet: number[] = [];
  for (const o of [...item.answers, ...reasonsOpts]) {
    const m = o.misconceptionId !== undefined && !o.correct ? model.mcIndex.get(o.misconceptionId) : undefined;
    if (m !== undefined && !tagSet.includes(m) && tagSet.length < MAX_TAGS) tagSet.push(m);
  }
  tagSet.sort((a, b) => a - b);
  const tier = (opts: Option[]): Tier => {
    const n = opts.length;
    const correct = new Uint8Array(n);
    const tag = new Int8Array(n).fill(-1);
    opts.forEach((o, i) => {
      correct[i] = o.correct ? 1 : 0;
      const m = o.misconceptionId !== undefined && !o.correct ? model.mcIndex.get(o.misconceptionId) : undefined;
      if (m !== undefined) tag[i] = tagSet.indexOf(m);
    });
    return { n, ids: opts.map((o) => o.id), correct, tag };
  };
  return { item, concepts, tags: tagSet, answers: tier(item.answers), reasons: tier(reasonsOpts) };
}

// ---------------------------------------------------------------------------
// Response model
// ---------------------------------------------------------------------------

/**
 * P(option | state) for one tier, written into `out`.
 *  - misconception mode: uniform over options tagged with a misconception in A (bitmask); if
 *    the tier carries no such option, fall back to the knowledge model.
 *  - knowledge mode, K = 1: correct w.p. 1 − slip, otherwise a uniform wrong option.
 *  - knowledge mode, K = 0: guess with attraction weights (correct / misconception-tagged / other).
 * A lapse floor mixes in a uniform pick everywhere.
 */
export function tierProbs(t: Tier, K: number, maskA: number, mcMode: boolean, p: ModelParams, out: Float64Array): void {
  const n = t.n;
  if (n === 0) return;
  let filled = false;
  if (mcMode && maskA !== 0) {
    let nS = 0;
    for (let o = 0; o < n; o++) if (t.tag[o] >= 0 && (maskA >> t.tag[o]) & 1) nS++;
    if (nS > 0) {
      for (let o = 0; o < n; o++) out[o] = t.tag[o] >= 0 && (maskA >> t.tag[o]) & 1 ? 1 / nS : 0;
      filled = true;
    }
  }
  if (!filled) {
    if (K) {
      let nCor = 0;
      for (let o = 0; o < n; o++) nCor += t.correct[o];
      const nW = n - nCor;
      for (let o = 0; o < n; o++) {
        if (nCor === 0) out[o] = 1 / n;
        else if (nW === 0) out[o] = 1 / nCor;
        else out[o] = t.correct[o] ? (1 - p.slip) / nCor : p.slip / nW;
      }
    } else {
      let total = 0;
      for (let o = 0; o < n; o++) {
        const w = t.correct[o] ? p.attractCorrect : t.tag[o] >= 0 ? p.attractMisconception : p.attractOther;
        out[o] = w;
        total += w;
      }
      for (let o = 0; o < n; o++) out[o] = total > 0 ? out[o] / total : 1 / n;
    }
  }
  if (p.lapse > 0) for (let o = 0; o < n; o++) out[o] = (1 - p.lapse) * out[o] + p.lapse / n;
}

const confDist = (p: ModelParams, mcMode: boolean, K: number): ConfidenceDist =>
  mcMode ? p.confMisconception : K ? p.confKnow : p.confGuess;

/** A response bound to the model: its item shape, observed option indices and likelihood table. */
export interface CompiledResponse {
  /** Index into the session's response array. */
  index: number;
  response: ItemResponse;
  shape: ItemShape;
  /** Observed answer option index, or -1 if unknown (uninformative). */
  answerIdx: number;
  /** Observed reason option index, or -1 if uninformative (free text with no detected misconception). */
  reasonIdx: number;
  /** Confidence index 0–3. */
  confIdx: number;
  /** log P(response | K, A) at index (mask << 1) | K. */
  table: Float64Array;
}

/** Compile one observed response. Returns null when the item is not part of the domain. */
export function compileResponse(model: CompiledModel, r: ItemResponse, index: number): CompiledResponse | null {
  let shape = model.shapes.get(r.itemId);
  if (!shape) return null;
  const answerIdx = shape.answers.ids.indexOf(r.answerId);
  let reasonIdx = -1;
  if (r.reasonId === 'other') {
    // Free-text reason: informative only if it was mapped onto a known misconception.
    const m = r.reasonMisconceptionId !== undefined ? model.mcIndex.get(r.reasonMisconceptionId) : undefined;
    if (m !== undefined) {
      const tagPos = shape.tags.indexOf(m);
      const existing = tagPos >= 0 ? findTagged(shape.reasons, tagPos) : -1;
      if (existing >= 0) reasonIdx = existing;
      else {
        shape = buildShape(model, shape.item, { id: 'other', text: r.reasonText ?? '', correct: false, misconceptionId: r.reasonMisconceptionId });
        reasonIdx = shape.reasons.ids.indexOf('other');
      }
    }
  } else {
    reasonIdx = shape.reasons.ids.indexOf(r.reasonId);
  }
  const confIdx = Math.min(3, Math.max(0, Math.round(r.confidence) - 1));
  return { index, response: r, shape, answerIdx, reasonIdx, confIdx, table: likelihoodTable(model.params, shape, answerIdx, reasonIdx, confIdx) };
}

function findTagged(t: Tier, tagPos: number): number {
  for (let o = 0; o < t.n; o++) if (t.tag[o] === tagPos) return o;
  return -1;
}

/** log-likelihood table of one observation over every (K, A) configuration. */
export function likelihoodTable(p: ModelParams, shape: ItemShape, a: number, r: number, c: number): Float64Array {
  const nT = shape.tags.length;
  const table = new Float64Array(2 << nT);
  const pa = new Float64Array(Math.max(1, shape.answers.n));
  const pr = new Float64Array(Math.max(1, shape.reasons.n));
  for (let mask = 0; mask < 1 << nT; mask++) {
    const lam = mask !== 0 ? p.lambda : 0;
    for (let K = 0; K < 2; K++) {
      tierProbs(shape.answers, K, mask, false, p, pa);
      tierProbs(shape.reasons, K, mask, false, p, pr);
      const know = (a >= 0 ? pa[a] : 1) * (r >= 0 ? pr[r] : 1) * confDist(p, false, K)[c];
      let mc = 0;
      if (lam > 0) {
        tierProbs(shape.answers, K, mask, true, p, pa);
        tierProbs(shape.reasons, K, mask, true, p, pr);
        mc = (a >= 0 ? pa[a] : 1) * (r >= 0 ? pr[r] : 1) * p.confMisconception[c];
      }
      table[(mask << 1) | K] = Math.log(Math.max(1e-300, lam * mc + (1 - lam) * know));
    }
  }
  return table;
}

/** Outcome distribution for a not-yet-asked item, used by expected-information-gain selection. */
export interface OutcomeTable {
  /** Outcomes per bucket: nA × nR × nBins. Outcome o = ((a · nR) + r) · nBins + bin. */
  nO: number;
  nBins: number;
  /** P(outcome | bucket) at bucket · nO + o, bucket = (mask << 1) | K. */
  probs: Float64Array;
}

export function outcomeTable(p: ModelParams, shape: ItemShape, useConfidence: boolean): OutcomeTable {
  const nA = shape.answers.n;
  const nR = shape.reasons.n;
  const nBins = useConfidence ? 2 : 1;
  const nO = nA * nR * nBins;
  const nT = shape.tags.length;
  const probs = new Float64Array((2 << nT) * nO);
  const paK = new Float64Array(nA);
  const prK = new Float64Array(nR);
  const paM = new Float64Array(nA);
  const prM = new Float64Array(nR);
  const bins = (d: ConfidenceDist): number[] => (useConfidence ? [d[0] + d[1], d[2] + d[3]] : [1]);
  for (let mask = 0; mask < 1 << nT; mask++) {
    const lam = mask !== 0 ? p.lambda : 0;
    for (let K = 0; K < 2; K++) {
      tierProbs(shape.answers, K, mask, false, p, paK);
      tierProbs(shape.reasons, K, mask, false, p, prK);
      tierProbs(shape.answers, K, mask, true, p, paM);
      tierProbs(shape.reasons, K, mask, true, p, prM);
      const bK = bins(confDist(p, false, K));
      const bM = bins(p.confMisconception);
      const off = ((mask << 1) | K) * nO;
      for (let a = 0; a < nA; a++)
        for (let r = 0; r < nR; r++)
          for (let b = 0; b < nBins; b++)
            probs[off + (a * nR + r) * nBins + b] = lam * paM[a] * prM[r] * bM[b] + (1 - lam) * paK[a] * prK[r] * bK[b];
    }
  }
  return { nO, nBins, probs };
}

/** Bucket index (mask << 1) | K of an item for a given latent state. */
export function itemBucket(shape: ItemShape, mastered: ArrayLike<number>, held: ArrayLike<number>): number {
  let K = 1;
  for (const c of shape.concepts) if (!mastered[c]) K = 0;
  let mask = 0;
  for (let b = 0; b < shape.tags.length; b++) if (held[shape.tags[b]]) mask |= 1 << b;
  return (mask << 1) | K;
}

/** Sample a full three-tier response from the generative model (used by simulated learners). */
export function sampleResponse(
  p: ModelParams,
  shape: ItemShape,
  mastered: ArrayLike<number>,
  held: ArrayLike<number>,
  rng: Rng,
): { answerId: string; reasonId: string; confidence: Confidence; mode: 'misconception' | 'knowledge'; K: boolean } {
  const bucket = itemBucket(shape, mastered, held);
  const K = bucket & 1;
  const mask = bucket >> 1;
  const mcMode = mask !== 0 && rng() < p.lambda;
  const pa = new Float64Array(shape.answers.n);
  const pr = new Float64Array(shape.reasons.n);
  tierProbs(shape.answers, K, mask, mcMode, p, pa);
  tierProbs(shape.reasons, K, mask, mcMode, p, pr);
  const a = sampleIndex(pa, rng);
  const r = sampleIndex(pr, rng);
  const c = sampleIndex(confDist(p, mcMode, K), rng);
  return {
    answerId: shape.answers.ids[a] ?? '',
    reasonId: shape.reasons.ids[r] ?? '',
    confidence: (c + 1) as Confidence,
    mode: mcMode ? 'misconception' : 'knowledge',
    K: K === 1,
  };
}

// ---------------------------------------------------------------------------
// Prior helpers
// ---------------------------------------------------------------------------

/** P(M_c = 1 | current parents and misconceptions). */
export function conceptProb(model: CompiledModel, c: number, mastered: ArrayLike<number>, held: ArrayLike<number>): number {
  let allPa = 1;
  for (const p of model.parents[c]) if (!mastered[p]) allPa = 0;
  let cp = 0;
  for (const m of model.couplers[c]) if (held[m]) cp = 1;
  return Math.exp(model.conceptLogPrior[c * 8 + (allPa << 2) + (cp << 1) + 1]);
}

/**
 * Ancestral sample from the prior. Misconceptions are drawn first (or taken from `fixedHeld`),
 * then concepts in topological order.
 */
export function samplePrior(
  model: CompiledModel,
  rng: Rng,
  fixedHeld?: ArrayLike<number> | null,
): { mastered: Uint8Array; held: Uint8Array } {
  const held = new Uint8Array(model.nM);
  for (let m = 0; m < model.nM; m++) held[m] = fixedHeld ? (fixedHeld[m] ? 1 : 0) : rng() < model.mcPrior[m] ? 1 : 0;
  const mastered = new Uint8Array(model.nC);
  for (const c of model.topo) mastered[c] = rng() < conceptProb(model, c, mastered, held) ? 1 : 0;
  return { mastered, held };
}

/** log P(M, H) under the prior (used by exact enumeration and conditional profile sampling). */
export function logPrior(model: CompiledModel, mastered: ArrayLike<number>, held: ArrayLike<number>): number {
  let lp = 0;
  for (let m = 0; m < model.nM; m++) lp += Math.log(held[m] ? model.mcPrior[m] : 1 - model.mcPrior[m]);
  for (let c = 0; c < model.nC; c++) {
    let allPa = 1;
    for (const p of model.parents[c]) if (!mastered[p]) allPa = 0;
    let cp = 0;
    for (const m of model.couplers[c]) if (held[m]) cp = 1;
    lp += model.conceptLogPrior[c * 8 + (allPa << 2) + (cp << 1) + (mastered[c] ? 1 : 0)];
  }
  return lp;
}
