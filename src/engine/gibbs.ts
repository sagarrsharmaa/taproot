/**
 * Gibbs sampler over every latent variable (concept mastery M_c and misconceptions H_m).
 *
 * Each update draws a variable from its full conditional, which only involves its Markov
 * blanket: its own prior factor, the prior factors of its children (concepts) or of the
 * concepts it blocks (misconceptions), and the likelihood tables of the responses it touches.
 * Sufficient statistics (#unmastered parents, #held blockers, per-response K-count and A-mask)
 * are maintained incrementally, so one update costs O(Markov-blanket size) table lookups.
 *
 * Marginals are Rao–Blackwellised (the average of the conditional probabilities, not of the
 * 0/1 draws), which removes most Monte-Carlo noise. Raw joint samples are kept for item
 * selection (importance re-weighting) and evidence attribution.
 */
import type { CompiledModel, CompiledResponse } from './model';
import type { InferenceConfig } from './params';
import { mixSeed, mulberry32 } from './rng';

export interface Posterior {
  nC: number;
  nM: number;
  nV: number;
  nSamples: number;
  /** Joint samples, row-major nSamples × nV (concepts first, then misconceptions). */
  samples: Uint8Array;
  /** Rao–Blackwellised P(v = 1) for every latent variable. */
  marginals: Float64Array;
  /** Plain sample means (consistent with `samples`; used inside EIG computations). */
  sampleMeans: Float64Array;
  /** Max Gelman–Rubin R-hat across variables (1 = chains agree). NaN with a single chain. */
  rhat: number;
  /** Wall-clock milliseconds spent sampling. */
  ms: number;
}

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export function runGibbs(model: CompiledModel, responses: CompiledResponse[], cfg: InferenceConfig, seed: number): Posterior {
  const t0 = now();
  const { nC, nM, nV, parents, children, couplers, coupled, conceptLogPrior: lp, mcLogit, mcPrior, topo } = model;
  const nR = responses.length;

  // Response adjacency.
  const tables = responses.map((r) => r.table);
  const respConcepts = responses.map((r) => r.shape.concepts);
  const conceptResp: number[][] = Array.from({ length: nC }, () => []);
  const mcResp: number[][] = Array.from({ length: nM }, () => []); // flattened pairs [j, bit, j, bit, …]
  responses.forEach((r, j) => {
    for (const c of r.shape.concepts) conceptResp[c].push(j);
    r.shape.tags.forEach((m, b) => mcResp[m].push(j, 1 << b));
  });

  // Chain state + sufficient statistics.
  const x = new Uint8Array(nV);
  const unmetParents = new Int32Array(nC);
  const heldCouplers = new Int32Array(nC);
  const respUnmet = new Int32Array(nR);
  const respMask = new Int32Array(nR);

  const { chains, burnIn, samples: keep } = cfg;
  const nSamples = chains * keep;
  const samples = new Uint8Array(nSamples * nV);
  const rb = new Float64Array(nV);
  let row = 0;

  for (let k = 0; k < chains; k++) {
    const rng = mulberry32(mixSeed(seed, k, 0x51ed));

    // Initialise from the prior (ancestral sampling) → over-dispersed starting points.
    for (let m = 0; m < nM; m++) x[nC + m] = rng() < mcPrior[m] ? 1 : 0;
    for (const c of topo) {
      let allPa = 1;
      for (const p of parents[c]) if (!x[p]) allPa = 0;
      let cp = 0;
      for (const m of couplers[c]) if (x[nC + m]) cp = 1;
      x[c] = rng() < Math.exp(lp[c * 8 + (allPa << 2) + (cp << 1) + 1]) ? 1 : 0;
    }
    for (let c = 0; c < nC; c++) {
      let u = 0;
      for (const p of parents[c]) if (!x[p]) u++;
      unmetParents[c] = u;
      let h = 0;
      for (const m of couplers[c]) if (x[nC + m]) h++;
      heldCouplers[c] = h;
    }
    for (let j = 0; j < nR; j++) {
      let u = 0;
      for (const c of respConcepts[j]) if (!x[c]) u++;
      respUnmet[j] = u;
      let mask = 0;
      responses[j].shape.tags.forEach((m, b) => {
        if (x[nC + m]) mask |= 1 << b;
      });
      respMask[j] = mask;
    }

    const sweeps = burnIn + keep;
    for (let s = 0; s < sweeps; s++) {
      const record = s >= burnIn;

      // --- concepts, in topological order ---
      for (let ti = 0; ti < nC; ti++) {
        const c = topo[ti];
        const xc = x[c];
        const allPa = unmetParents[c] === 0 ? 1 : 0;
        const cp = heldCouplers[c] > 0 ? 1 : 0;
        const base = c * 8 + (allPa << 2) + (cp << 1);
        let d = lp[base + 1] - lp[base];
        const ch = children[c];
        for (let i = 0; i < ch.length; i++) {
          const dd = ch[i];
          // Children only feel M_c when all their OTHER prerequisites are mastered.
          if (unmetParents[dd] - (xc ? 0 : 1) === 0) {
            const off = dd * 8 + ((heldCouplers[dd] > 0 ? 1 : 0) << 1) + x[dd];
            d += lp[off + 4] - lp[off];
          }
        }
        const rs = conceptResp[c];
        for (let i = 0; i < rs.length; i++) {
          const j = rs[i];
          if (respUnmet[j] - (xc ? 0 : 1) === 0) {
            const t = tables[j];
            const mk = respMask[j] << 1;
            d += t[mk | 1] - t[mk];
          }
        }
        const p1 = 1 / (1 + Math.exp(-d));
        if (record) rb[c] += p1;
        const nx = rng() < p1 ? 1 : 0;
        if (nx !== xc) {
          x[c] = nx;
          const delta = nx ? -1 : 1;
          for (let i = 0; i < ch.length; i++) unmetParents[ch[i]] += delta;
          for (let i = 0; i < rs.length; i++) respUnmet[rs[i]] += delta;
        }
      }

      // --- misconceptions ---
      for (let m = 0; m < nM; m++) {
        const v = nC + m;
        const xv = x[v];
        let d = mcLogit[m];
        const cs = coupled[m];
        for (let i = 0; i < cs.length; i++) {
          const c = cs[i];
          // The penalty only switches if no OTHER held misconception already blocks c.
          if (heldCouplers[c] - xv === 0) {
            const off = c * 8 + ((unmetParents[c] === 0 ? 1 : 0) << 2) + x[c];
            d += lp[off + 2] - lp[off];
          }
        }
        const pairs = mcResp[m];
        for (let i = 0; i < pairs.length; i += 2) {
          const j = pairs[i];
          const bit = pairs[i + 1];
          const K = respUnmet[j] === 0 ? 1 : 0;
          const mk = respMask[j];
          const t = tables[j];
          d += t[((mk | bit) << 1) | K] - t[((mk & ~bit) << 1) | K];
        }
        const p1 = 1 / (1 + Math.exp(-d));
        if (record) rb[v] += p1;
        const nx = rng() < p1 ? 1 : 0;
        if (nx !== xv) {
          x[v] = nx;
          const delta = nx ? 1 : -1;
          for (let i = 0; i < cs.length; i++) heldCouplers[cs[i]] += delta;
          for (let i = 0; i < pairs.length; i += 2) respMask[pairs[i]] ^= pairs[i + 1];
        }
      }

      if (record) {
        samples.set(x, row * nV);
        row++;
      }
    }
  }

  const marginals = new Float64Array(nV);
  const sampleMeans = new Float64Array(nV);
  for (let v = 0; v < nV; v++) marginals[v] = rb[v] / nSamples;
  for (let s = 0; s < nSamples; s++) {
    const off = s * nV;
    for (let v = 0; v < nV; v++) sampleMeans[v] += samples[off + v];
  }
  for (let v = 0; v < nV; v++) sampleMeans[v] /= nSamples;

  return { nC, nM, nV, nSamples, samples, marginals, sampleMeans, rhat: maxRhat(samples, nV, chains, keep), ms: now() - t0 };
}

/** Gelman–Rubin potential scale reduction, maximised over variables (binary indicators). */
function maxRhat(samples: Uint8Array, nV: number, chains: number, n: number): number {
  if (chains < 2 || n < 2) return NaN;
  let worst = 1;
  const means = new Float64Array(chains);
  for (let v = 0; v < nV; v++) {
    let W = 0;
    let grand = 0;
    for (let k = 0; k < chains; k++) {
      let s = 0;
      for (let i = 0; i < n; i++) s += samples[(k * n + i) * nV + v];
      const mu = s / n;
      means[k] = mu;
      grand += mu;
      W += (mu * (1 - mu) * n) / (n - 1);
    }
    W /= chains;
    grand /= chains;
    let B = 0;
    for (let k = 0; k < chains; k++) B += (means[k] - grand) ** 2;
    B = (B * n) / (chains - 1);
    if (W < 1e-12) {
      if (B > 1e-12) worst = Math.max(worst, 10);
      continue;
    }
    const varHat = ((n - 1) / n) * W + B / n;
    worst = Math.max(worst, Math.sqrt(varHat / W));
  }
  return worst;
}

/** Convenience: posterior marginals as id-keyed records. */
export function marginalRecords(model: CompiledModel, post: Posterior): { concepts: Record<string, number>; misconceptions: Record<string, number> } {
  const concepts: Record<string, number> = {};
  const misconceptions: Record<string, number> = {};
  model.conceptIds.forEach((id, c) => (concepts[id] = post.marginals[c]));
  model.mcIds.forEach((id, m) => (misconceptions[id] = post.marginals[model.nC + m]));
  return { concepts, misconceptions };
}
