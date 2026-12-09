/**
 * Adaptive item selection by expected information gain (EIG).
 *
 * For a candidate item i with outcome space O (answer × reason × {low, high} confidence):
 *
 *   EIG(i) = Σ_v w_v · I(V; O_i) = Σ_v w_v · [ H(P(v)) − Σ_o P(o) · H(P(v | o)) ]
 *
 * where v ranges over all latent variables (misconceptions weighted 1.5×, concepts 1×) and
 * both P(o) and P(v | o) are estimated by importance-reweighting the CURRENT posterior samples
 * with the likelihood P(o | sample) — no extra MCMC per candidate. Because the likelihood only
 * depends on a sample's (K, A) bucket, samples are first aggregated per bucket, which makes the
 * whole computation O(S·V + |O|·|buckets|·V) per candidate.
 */
import type { Item } from '../content/schema';
import type { CompiledModel, ItemShape, OutcomeTable } from './model';
import { outcomeTable } from './model';
import type { Posterior } from './gibbs';

const LN2 = Math.LN2;

/** Binary entropy in bits. */
export function entropyBits(p: number): number {
  if (p <= 0 || p >= 1) return 0;
  return -(p * Math.log(p) + (1 - p) * Math.log(1 - p)) / LN2;
}

export interface EigResult {
  item: Item;
  /** Weighted expected information gain, bits. */
  eig: number;
  /** Unweighted mutual information I(v; outcome) per latent variable, bits. */
  gains: Float64Array;
}

/** Cache outcome tables per (model, shape, confidence-flag). */
const outcomeCache = new WeakMap<ItemShape, { conf: boolean; table: OutcomeTable }[]>();

function cachedOutcomes(model: CompiledModel, shape: ItemShape, useConfidence: boolean): OutcomeTable {
  let list = outcomeCache.get(shape);
  if (!list) outcomeCache.set(shape, (list = []));
  const hit = list.find((e) => e.conf === useConfidence);
  if (hit) return hit.table;
  const table = outcomeTable(model.params, shape, useConfidence);
  list.push({ conf: useConfidence, table });
  return table;
}

export function variableWeights(model: CompiledModel, misconceptionWeight = 1.5): Float64Array {
  const w = new Float64Array(model.nV);
  for (let v = 0; v < model.nV; v++) w[v] = v < model.nC ? 1 : misconceptionWeight;
  return w;
}

export function expectedInformationGain(
  model: CompiledModel,
  post: Posterior,
  item: Item,
  weights: Float64Array,
  useConfidence = true,
): EigResult {
  const shape = model.shapes.get(item.id);
  const nV = post.nV;
  const gains = new Float64Array(nV);
  if (!shape || post.nSamples === 0) return { item, eig: 0, gains };

  const { samples, nSamples } = post;
  const nT = shape.tags.length;
  const nB = 2 << nT;
  const counts = new Float64Array(nB);
  const sums = new Float64Array(nB * nV);
  const concepts = shape.concepts;
  const tagVars = shape.tags.map((m) => model.nC + m);

  for (let s = 0; s < nSamples; s++) {
    const off = s * nV;
    let K = 1;
    for (let i = 0; i < concepts.length; i++) if (!samples[off + concepts[i]]) K = 0;
    let mask = 0;
    for (let b = 0; b < nT; b++) if (samples[off + tagVars[b]]) mask |= 1 << b;
    const bucket = (mask << 1) | K;
    counts[bucket]++;
    const so = bucket * nV;
    for (let v = 0; v < nV; v++) sums[so + v] += samples[off + v];
  }

  const present: number[] = [];
  for (let b = 0; b < nB; b++) if (counts[b] > 0) present.push(b);
  const { nO, probs } = cachedOutcomes(model, shape, useConfidence);
  if (nO === 0) return { item, eig: 0, gains }; // degenerate item (an empty tier) carries no information

  const condEnt = new Float64Array(nV);
  for (let o = 0; o < nO; o++) {
    let Z = 0;
    for (const b of present) Z += counts[b] * probs[b * nO + o];
    if (Z <= 0) continue;
    const pO = Z / nSamples;
    for (let v = 0; v < nV; v++) {
      let num = 0;
      for (const b of present) num += sums[b * nV + v] * probs[b * nO + o];
      condEnt[v] += pO * entropyBits(num / Z);
    }
  }
  let eig = 0;
  for (let v = 0; v < nV; v++) {
    const g = Math.max(0, entropyBits(post.sampleMeans[v]) - condEnt[v]);
    gains[v] = g;
    eig += weights[v] * g;
  }
  return { item, eig, gains };
}

/**
 * Choose the most informative item. Near-ties (within max(1e-3, 1%) of the best) are broken in
 * favour of items whose primary concept has not been probed yet, then by content order.
 */
export function chooseByEig(results: EigResult[], probedConcepts: Set<string>): EigResult | null {
  if (!results.length) return null;
  let best = results[0];
  for (const r of results) if (r.eig > best.eig) best = r;
  const eps = Math.max(1e-3, 0.01 * best.eig);
  const tied = results.filter((r) => r.eig >= best.eig - eps);
  return tied.find((r) => !probedConcepts.has(r.item.conceptId)) ?? tied.find((r) => r === best) ?? best;
}
