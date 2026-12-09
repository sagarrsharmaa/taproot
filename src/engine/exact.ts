/**
 * Exact posterior marginals by brute-force enumeration of all 2^V latent states.
 * Only feasible for small models (V ≤ 22); used to validate the Gibbs sampler in tests and in
 * the evaluation write-up ("the sampler matches exact inference to within ±0.02").
 */
import type { ItemResponse } from './types';
import { compileResponse, logPrior, type CompiledModel, type CompiledResponse } from './model';

export const EXACT_MAX_VARIABLES = 22;

export function exactMarginals(model: CompiledModel, responses: readonly ItemResponse[] | CompiledResponse[]): Float64Array {
  const { nC, nM, nV } = model;
  if (nV > EXACT_MAX_VARIABLES) throw new Error(`exactMarginals: ${nV} variables is too many to enumerate`);
  const compiled: CompiledResponse[] = [];
  (responses as (ItemResponse | CompiledResponse)[]).forEach((r, i) => {
    const c = 'table' in r ? r : compileResponse(model, r, i);
    if (c) compiled.push(c);
  });
  const mastered = new Uint8Array(nC);
  const held = new Uint8Array(nM);
  const acc = new Float64Array(nV);
  let maxLp = -Infinity;
  let Z = 0;
  for (let s = 0; s < 2 ** nV; s++) {
    for (let c = 0; c < nC; c++) mastered[c] = (s >> c) & 1;
    for (let m = 0; m < nM; m++) held[m] = (s >> (nC + m)) & 1;
    let lp = logPrior(model, mastered, held);
    for (const cr of compiled) {
      let K = 1;
      for (const c of cr.shape.concepts) if (!mastered[c]) K = 0;
      let mask = 0;
      cr.shape.tags.forEach((m, b) => {
        if (held[m]) mask |= 1 << b;
      });
      lp += cr.table[(mask << 1) | K];
    }
    if (lp > maxLp) {
      const scale = Math.exp(maxLp - lp);
      Z *= scale;
      for (let v = 0; v < nV; v++) acc[v] *= scale;
      maxLp = lp;
    }
    const w = Math.exp(lp - maxLp);
    Z += w;
    for (let v = 0; v < nV; v++) if ((s >> v) & 1) acc[v] += w;
  }
  for (let v = 0; v < nV; v++) acc[v] /= Z;
  return acc;
}
