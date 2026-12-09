/**
 * From posterior to report: marginals, ranked root causes (misconceptions + frontier gaps),
 * evidence attribution, and the three-tier summary statistics (traditional vs understanding
 * score, false positives, confidence calibration).
 */
import type { Item } from '../content/schema';
import type { CalibrationBin, Confidence, Diagnosis, ItemResponse, RootCause } from './types';
import type { CompiledModel, CompiledResponse } from './model';
import { compileResponse } from './model';
import type { InferenceConfig } from './params';
import { CONFIDENCE_PROBABILITY } from './params';
import { runGibbs, type Posterior } from './gibbs';
import { classifyResponse, downstreamConcepts, isAnswerCorrect, isFullyCorrect } from './classify';
import { mixSeed } from './rng';

/** Root-cause thresholds (see docs/ENGINE.md §6). */
export const ROOT_CAUSE_RULES = Object.freeze({
  misconceptionMin: 0.5,
  gapMaxMastery: 0.4,
  gapPrereqMin: 0.6,
  evidenceCount: 3,
});

export interface Inference {
  compiled: CompiledResponse[];
  post: Posterior;
}

/** Compile responses and run the sampler. Deterministic in (seed, responses). */
export function infer(model: CompiledModel, responses: readonly ItemResponse[], cfg: InferenceConfig, seed: number): Inference {
  const compiled: CompiledResponse[] = [];
  responses.forEach((r, i) => {
    const c = compileResponse(model, r, i);
    if (c) compiled.push(c);
  });
  const post = runGibbs(model, compiled, cfg, mixSeed(seed, responses.length, 0xd1a6));
  return { compiled, post };
}

/**
 * Mean log-likelihood-ratio contribution of each response to each latent variable it touches:
 *   LLR_j(v) = E_posterior[ log P(r_j | v = 1, rest) − log P(r_j | v = 0, rest) ].
 * Returned as Map<variable index, Map<itemId, LLR>> (repeat answers to an item are summed).
 */
export function evidenceLLR(model: CompiledModel, inf: Inference): Map<number, Map<string, number>> {
  const { post, compiled } = inf;
  const { samples, nSamples, nV } = post;
  const out = new Map<number, Map<string, number>>();
  const add = (v: number, itemId: string, llr: number) => {
    let m = out.get(v);
    if (!m) out.set(v, (m = new Map()));
    m.set(itemId, (m.get(itemId) ?? 0) + llr);
  };
  for (const cr of compiled) {
    const { concepts, tags } = cr.shape;
    const t = cr.table;
    const accC = new Float64Array(concepts.length);
    const accM = new Float64Array(tags.length);
    for (let s = 0; s < nSamples; s++) {
      const off = s * nV;
      let unmet = 0;
      for (const c of concepts) if (!samples[off + c]) unmet++;
      let mask = 0;
      for (let b = 0; b < tags.length; b++) if (samples[off + model.nC + tags[b]]) mask |= 1 << b;
      const K = unmet === 0 ? 1 : 0;
      for (let i = 0; i < concepts.length; i++) {
        if (unmet - (samples[off + concepts[i]] ? 0 : 1) === 0) accC[i] += t[(mask << 1) | 1] - t[mask << 1];
      }
      for (let b = 0; b < tags.length; b++) {
        const bit = 1 << b;
        accM[b] += t[((mask | bit) << 1) | K] - t[((mask & ~bit) << 1) | K];
      }
    }
    const id = cr.response.itemId;
    concepts.forEach((c, i) => add(c, id, accC[i] / Math.max(1, nSamples)));
    tags.forEach((m, b) => add(model.nC + m, id, accM[b] / Math.max(1, nSamples)));
  }
  return out;
}

function topEvidence(scores: Map<string, number> | undefined, sign: 1 | -1, k: number): string[] {
  if (!scores) return [];
  return [...scores.entries()]
    .map(([id, llr]) => [id, sign * llr] as const)
    .filter(([, s]) => s > 0.01)
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([id]) => id);
}

export function buildDiagnosis(model: CompiledModel, responses: readonly ItemResponse[], inf: Inference): Diagnosis {
  const { domain, nC } = model;
  const P = inf.post.marginals;
  const concepts: Record<string, number> = {};
  const misconceptions: Record<string, number> = {};
  model.conceptIds.forEach((id, c) => (concepts[id] = P[c]));
  model.mcIds.forEach((id, m) => (misconceptions[id] = P[nC + m]));

  // Rooted = mastered AND no coupled misconception held (estimated from the joint samples).
  const rooted: Record<string, number> = {};
  {
    const { samples, nSamples, nV } = inf.post;
    const blockers: number[][] = Array.from({ length: nC }, () => []);
    model.coupled.forEach((cs, m) => cs.forEach((c) => blockers[c].push(m)));
    model.conceptIds.forEach((id, c) => {
      if (!nSamples) return void (rooted[id] = P[c]);
      let k = 0;
      for (let s = 0; s < nSamples; s++) {
        const off = s * nV;
        if (!samples[off + c]) continue;
        let ok = true;
        for (const m of blockers[c]) if (samples[off + nC + m]) { ok = false; break; }
        if (ok) k++;
      }
      rooted[id] = Math.min(P[c], k / nSamples);
    });
  }

  const llr = evidenceLLR(model, inf);
  const { misconceptionMin, gapMaxMastery, gapPrereqMin, evidenceCount } = ROOT_CAUSE_RULES;
  const rootCauses: RootCause[] = [];

  // --- Misconceptions: P(held) ≥ 0.5 AND at least one response actually probed them. ---
  const probedMc = new Set<number>();
  for (const cr of inf.compiled) for (const m of cr.shape.tags) probedMc.add(m);
  const heldBlockers = new Set<number>(); // concepts blocked by a held misconception
  domain.misconceptions.forEach((mc, m) => {
    const p = P[nC + m];
    if (p < misconceptionMin || !probedMc.has(m)) return;
    const targets = model.coupled[m].map((c) => model.conceptIds[c]);
    targets.forEach((id) => heldBlockers.add(model.conceptIndex.get(id)!));
    const blocks = orderedUnique(model, [...targets, ...downstreamConcepts(domain, targets)]);
    rootCauses.push({
      kind: 'misconception',
      id: mc.id,
      probability: p,
      blocks,
      score: p * (1 + blocks.length),
      evidence: topEvidence(llr.get(nC + m), 1, evidenceCount),
    });
  });

  // --- Frontier gaps: unmastered, prerequisites mastered, evidenced, not explained by a held misconception. ---
  const directEvidence = new Set<number>();
  for (const cr of inf.compiled) for (const c of cr.shape.concepts) directEvidence.add(c);
  for (let c = 0; c < nC; c++) {
    const pm = P[c];
    if (pm >= gapMaxMastery) continue;
    if (!model.parents[c].every((p) => P[p] >= gapPrereqMin)) continue;
    if (heldBlockers.has(c)) continue;
    const id = model.conceptIds[c];
    const down = downstreamConcepts(domain, [id]);
    const downIdx = down.map((d) => model.conceptIndex.get(d)!);
    const hasDownstreamEvidence = downIdx.some((d) => directEvidence.has(d));
    if (!directEvidence.has(c) && !hasDownstreamEvidence) continue;
    const blocks = [id, ...down];
    const evidence = topEvidence(llr.get(c), -1, evidenceCount);
    if (evidence.length < evidenceCount) {
      // Fill with downstream items that were answered wrongly, strongest first.
      const extra = new Map<string, number>();
      for (const d of downIdx) {
        for (const [itemId, v] of llr.get(d) ?? []) if (-v > 0.01 && !evidence.includes(itemId)) extra.set(itemId, Math.max(extra.get(itemId) ?? 0, -v));
      }
      evidence.push(...topEvidence(extra, 1, evidenceCount - evidence.length));
    }
    rootCauses.push({ kind: 'gap', id, probability: 1 - pm, blocks, score: (1 - pm) * (1 + blocks.length), evidence });
  }

  rootCauses.sort((a, b) => b.score - a.score || b.probability - a.probability || a.id.localeCompare(b.id));

  return { domainId: domain.id, concepts, rooted, misconceptions, rootCauses, ...summarizeResponses(model, responses) };
}

function orderedUnique(model: CompiledModel, ids: string[]): string[] {
  const set = new Set(ids);
  return model.conceptIds.filter((id) => set.has(id));
}

/** The model-free three-tier statistics (exactly as documented in types.ts). */
export function summarizeResponses(
  model: CompiledModel,
  responses: readonly ItemResponse[],
): Pick<Diagnosis, 'classified' | 'traditionalScore' | 'understandingScore' | 'calibration' | 'falsePositives' | 'calibrationError'> {
  const known: { item: Item; r: ItemResponse }[] = [];
  for (const r of responses) {
    const shape = model.shapes.get(r.itemId);
    if (shape) known.push({ item: shape.item, r });
  }
  const classified = known.map(({ item, r }) => ({ itemId: r.itemId, cls: classifyResponse(item, r) }));
  const n = known.length;
  const traditional = known.filter(({ item, r }) => isAnswerCorrect(item, r)).length;
  const understood = classified.filter((c) => c.cls === 'mastery' || c.cls === 'fragile').length;
  const calibration: CalibrationBin[] = ([1, 2, 3, 4] as Confidence[]).map((confidence) => {
    const at = known.filter(({ r }) => r.confidence === confidence);
    const ok = at.filter(({ item, r }) => isFullyCorrect(item, r)).length;
    return { confidence, n: at.length, accuracy: at.length ? ok / at.length : 0 };
  });
  let brier = 0;
  for (const { item, r } of known) {
    const conf = Math.min(4, Math.max(1, Math.round(r.confidence))) as Confidence;
    const diff = CONFIDENCE_PROBABILITY[conf] - (isFullyCorrect(item, r) ? 1 : 0);
    brier += diff * diff;
  }
  return {
    classified,
    traditionalScore: n ? traditional / n : 0,
    understandingScore: n ? understood / n : 0,
    calibration,
    falsePositives: classified.filter((c) => c.cls === 'false-positive').length,
    calibrationError: n ? brier / n : 0,
  };
}
