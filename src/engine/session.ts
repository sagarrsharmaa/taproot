/**
 * Adaptive diagnostic session: Gibbs posterior after every response, next item by expected
 * information gain, principled stopping rule. Posterior + selection are cached per response
 * state, so calling nextItem()/progress()/diagnosis() repeatedly (e.g. from React renders) is free.
 */
import type { Domain, Item } from '../content/schema';
import type { Diagnosis, DiagnosticSession, ItemResponse, SessionProgress } from './types';
import { compileModel, type CompiledModel } from './model';
import {
  resolveInference,
  resolveParams,
  type EngineOptions,
  type InferenceConfig,
  type SelectionPolicy,
} from './params';
import { buildDiagnosis, infer, type Inference } from './diagnose';
import { chooseByEig, entropyBits, expectedInformationGain, variableWeights, type EigResult } from './select';
import { probeItems } from './classify';
import { marginalRecords } from './gibbs';
import { mixSeed, mulberry32, shuffled } from './rng';

export interface SelectionTarget {
  kind: 'misconception' | 'concept';
  id: string;
  /** Expected bits of information about this variable from the item. */
  gain: number;
}

/** Why the engine picked (or stopped) — handy for an "Why this question?" affordance. */
export interface SelectionInfo {
  policy: SelectionPolicy;
  /** Picked item id, or null when the session stopped. */
  itemId: string | null;
  /** Weighted EIG of the picked item (bits); 0 for non-adaptive policies. */
  eig: number;
  /** Latent variables the picked item is expected to inform most. */
  targets: SelectionTarget[];
  /** Every candidate's EIG, best first (adaptive policy only). */
  ranking: { itemId: string; eig: number }[];
  /** Why the session stopped, when it did. */
  stopReason?: 'max-items' | 'exhausted' | 'low-information' | 'decisive';
}

export interface PosteriorSummary {
  concepts: Record<string, number>;
  misconceptions: Record<string, number>;
  /** Max Gelman–Rubin R-hat across variables (convergence check, ≈1 is good). */
  rhat: number;
  /** Milliseconds the sampler took. */
  ms: number;
}

/** The public DiagnosticSession plus engine extras (all optional to use). */
export interface EngineSession extends DiagnosticSession {
  /** Current posterior marginals + sampler diagnostics. */
  posterior(): PosteriorSummary;
  /** Details of the most recent nextItem() decision. */
  lastSelection(): SelectionInfo | null;
  /** True once nextItem() has returned null. */
  readonly finished: boolean;
}

export interface ResolvedSessionOptions {
  seed: number;
  maxItems: number;
  minItems: number;
  policy: SelectionPolicy;
  earlyStop: boolean;
  eigThreshold: number;
  decisiveBand: readonly [number, number];
  misconceptionWeight: number;
  eigUsesConfidence: boolean;
  inference: InferenceConfig;
}

export function resolveSessionOptions(opts: EngineOptions = {}): ResolvedSessionOptions {
  const policy: SelectionPolicy = opts.policy ?? (opts.adaptive === false ? 'fixed' : 'eig');
  const maxItems = Math.max(0, Math.floor(opts.maxItems ?? 12));
  return {
    seed: opts.seed ?? 1,
    maxItems,
    minItems: Math.max(0, Math.floor(opts.minItems ?? 6)),
    policy,
    earlyStop: opts.earlyStop ?? policy === 'eig',
    eigThreshold: opts.eigThreshold ?? 0.03,
    decisiveBand: opts.decisiveBand ?? [0.12, 0.88],
    misconceptionWeight: opts.misconceptionWeight ?? 1.5,
    eigUsesConfidence: opts.eigUsesConfidence ?? true,
    inference: resolveInference(opts.inference),
  };
}

/** Misconceptions that at least one probe item can provide direct evidence about. */
export function measurableMisconceptions(model: CompiledModel, probe: Item[]): number[] {
  const set = new Set<number>();
  for (const it of probe) for (const m of model.shapes.get(it.id)?.tags ?? []) set.add(m);
  return [...set].sort((a, b) => a - b);
}

/** 1 − mean normalised (binary) entropy of the measurable misconception marginals. */
export function certaintyOf(model: CompiledModel, marginals: Float64Array, measurable: number[]): number {
  const ids = measurable.length ? measurable : Array.from({ length: model.nM }, (_, m) => m);
  if (!ids.length) return 1;
  let h = 0;
  for (const m of ids) h += entropyBits(marginals[model.nC + m]);
  return Math.min(1, Math.max(0, 1 - h / ids.length));
}

function responseKey(responses: readonly ItemResponse[]): string {
  let k = String(responses.length);
  for (const r of responses) k += `|${r.itemId}:${r.answerId}:${r.reasonId}:${r.reasonMisconceptionId ?? ''}:${r.confidence}`;
  return k;
}

export function createEngineSession(domain: Domain, opts: EngineOptions = {}): EngineSession {
  const o = resolveSessionOptions(opts);
  const model = compileModel(domain, resolveParams(opts.params));
  const probe = probeItems(domain);
  const cap = Math.min(o.maxItems, probe.length);
  const measurable = measurableMisconceptions(model, probe);
  const weights = variableWeights(model, o.misconceptionWeight);
  const responses: ItemResponse[] = [];

  let infCache: { key: string; inf: Inference } | null = null;
  let selCache: { key: string; item: Item | null; info: SelectionInfo } | null = null;
  let diagCache: { key: string; d: Diagnosis } | null = null;
  let finished = false;

  const inference = (): Inference => {
    const key = responseKey(responses);
    if (infCache?.key !== key) infCache = { key, inf: infer(model, responses, o.inference, o.seed) };
    return infCache.inf;
  };

  const decisive = (marginals: Float64Array): boolean => {
    if (!measurable.length) return false;
    const [lo, hi] = o.decisiveBand;
    return measurable.every((m) => {
      const p = marginals[model.nC + m];
      return p < lo || p > hi;
    });
  };

  const targetsOf = (r: EigResult): SelectionTarget[] =>
    Array.from(r.gains, (g, v) => ({ v, w: g * weights[v], g }))
      .filter((t) => t.w > 0.005)
      .sort((a, b) => b.w - a.w)
      .slice(0, 3)
      .map(({ v, g }) =>
        v < model.nC
          ? { kind: 'concept' as const, id: model.conceptIds[v], gain: g }
          : { kind: 'misconception' as const, id: model.mcIds[v - model.nC], gain: g },
      );

  const select = (): { item: Item | null; info: SelectionInfo } => {
    const answered = new Set(responses.map((r) => r.itemId));
    const remaining = probe.filter((it) => !answered.has(it.id));
    const stop = (stopReason: SelectionInfo['stopReason'], ranking: SelectionInfo['ranking'] = []) => ({
      item: null,
      info: { policy: o.policy, itemId: null, eig: 0, targets: [], ranking, stopReason },
    });
    if (responses.length >= cap) return stop('max-items');
    if (!remaining.length) return stop('exhausted');

    if (o.policy === 'fixed') {
      const item = remaining[0];
      return { item, info: { policy: 'fixed', itemId: item.id, eig: 0, targets: [], ranking: [] } };
    }
    if (o.policy === 'random') {
      const item = shuffled(remaining, mulberry32(mixSeed(o.seed, responses.length, 0x7a4d)))[0];
      return { item, info: { policy: 'random', itemId: item.id, eig: 0, targets: [], ranking: [] } };
    }

    const { post } = inference();
    const canStop = o.earlyStop && responses.length >= o.minItems;
    if (canStop && decisive(post.marginals)) return stop('decisive');
    const results = remaining.map((it) => expectedInformationGain(model, post, it, weights, o.eigUsesConfidence));
    const ranking = results
      .map((r) => ({ itemId: r.item.id, eig: r.eig }))
      .sort((a, b) => b.eig - a.eig);
    const probedConcepts = new Set<string>();
    for (const r of responses) {
      const sh = model.shapes.get(r.itemId);
      if (sh) probedConcepts.add(sh.item.conceptId);
    }
    const best = chooseByEig(results, probedConcepts);
    if (!best) return stop('exhausted', ranking);
    if (canStop && best.eig < o.eigThreshold) return stop('low-information', ranking);
    return { item: best.item, info: { policy: 'eig', itemId: best.item.id, eig: best.eig, targets: targetsOf(best), ranking } };
  };

  const session: EngineSession = {
    domain,
    responses,
    get finished() {
      return finished;
    },
    nextItem() {
      const key = responseKey(responses);
      if (selCache?.key !== key) selCache = { key, ...select() };
      finished = selCache.item === null;
      return selCache.item;
    },
    record(response: ItemResponse) {
      responses.push(response);
      finished = false;
    },
    diagnosis() {
      const key = responseKey(responses);
      if (diagCache?.key !== key) diagCache = { key, d: buildDiagnosis(model, responses, inference()) };
      return diagCache.d;
    },
    progress(): SessionProgress {
      const { post } = inference();
      return { answered: responses.length, max: cap, certainty: certaintyOf(model, post.marginals, measurable) };
    },
    posterior() {
      const { post } = inference();
      return { ...marginalRecords(model, post), rhat: post.rhat, ms: post.ms };
    },
    lastSelection() {
      return selCache?.info ?? null;
    },
  };
  return session;
}
