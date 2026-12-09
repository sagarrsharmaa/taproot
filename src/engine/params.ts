/**
 * Model + inference parameters. Every number in the generative model lives here so that the
 * engine, the simulator and the evaluation harness agree — and so a test (or the evaluation
 * agent) can deliberately MIS-specify the simulator to measure robustness to model mismatch.
 * See docs/ENGINE.md for the meaning of each symbol.
 */
import type { SessionOptions } from './types';

/** A distribution over tier-3 confidence levels 1–4 (index 0 = "just guessing"). */
export type ConfidenceDist = readonly [number, number, number, number];

export interface ModelParams {
  /** P(M_c = 1) for a concept with no prerequisites (a root of the graph). */
  pRoot: number;
  /** Noisy-AND: P(M_c = 1 | every prerequisite mastered). */
  pBase: number;
  /** Noisy-AND leak: P(M_c = 1 | some prerequisite NOT mastered). */
  pLeak: number;
  /** Multiplier on P(M_c = 1) when a held misconception lists c in its conceptIds. */
  mcPenalty: number;
  /** P(answer "from the misconception") when the learner holds a misconception tagged on the item. */
  lambda: number;
  /** P(wrong option | the learner knows the item's concepts), per tier. */
  slip: number;
  /** Guessing attraction weights (learner does not know the concepts). */
  attractCorrect: number;
  attractMisconception: number;
  attractOther: number;
  /** Lapse: with this probability an option is picked uniformly at random (robustness floor). */
  lapse: number;
  /** Confidence likelihoods: knowing / not knowing (guessing) / answering from a misconception. */
  confKnow: ConfidenceDist;
  confGuess: ConfidenceDist;
  confMisconception: ConfidenceDist;
  /** Optional per-misconception prior overrides (default: Misconception.prevalence). */
  prevalence?: Readonly<Record<string, number>>;
}

export const DEFAULT_PARAMS: Readonly<ModelParams> = Object.freeze({
  pRoot: 0.7,
  pBase: 0.75,
  pLeak: 0.15,
  mcPenalty: 0.3,
  lambda: 0.8,
  slip: 0.1,
  attractCorrect: 1,
  attractMisconception: 1.5,
  attractOther: 1,
  lapse: 0.02,
  confKnow: [0.05, 0.15, 0.4, 0.4] as ConfidenceDist,
  confGuess: [0.35, 0.35, 0.2, 0.1] as ConfidenceDist,
  confMisconception: [0.05, 0.15, 0.35, 0.45] as ConfidenceDist,
});

export interface InferenceConfig {
  /** Independent Gibbs chains (different seeds, prior-sampled initial states). */
  chains: number;
  /** Sweeps discarded per chain. */
  burnIn: number;
  /** Sweeps kept per chain (each sweep updates every latent variable once). */
  samples: number;
}

export const DEFAULT_INFERENCE: Readonly<InferenceConfig> = Object.freeze({ chains: 4, burnIn: 200, samples: 500 });

/** Lighter inference used for intermediate item-selection steps in bulk simulations. */
export const FAST_INFERENCE: Readonly<InferenceConfig> = Object.freeze({ chains: 2, burnIn: 120, samples: 300 });

export type SelectionPolicy = 'eig' | 'fixed' | 'random';

/**
 * Engine-level session options: a strict superset of the public `SessionOptions`, so
 * `createSession(domain, { seed })` keeps working while the evaluation harness can reach
 * every knob.
 */
export interface EngineOptions extends SessionOptions {
  /** Override any generative-model parameter (the engine's beliefs about learners). */
  params?: Partial<ModelParams>;
  /** Gibbs sampler budget. */
  inference?: Partial<InferenceConfig>;
  /** Item-selection policy. Overrides `adaptive` when given (`adaptive: false` ≡ 'fixed'). */
  policy?: SelectionPolicy;
  /** Early stop when the best item's expected information gain falls below this (bits). Default 0.03. */
  eigThreshold?: number;
  /** Early stop when every measurable misconception marginal is outside [low, high]. Default [0.12, 0.88]. */
  decisiveBand?: readonly [number, number];
  /** Allow early stopping after `minItems` (default true for 'eig', always off for 'fixed'/'random'). */
  earlyStop?: boolean;
  /** EIG weight of misconception variables relative to concept variables (default 1.5). */
  misconceptionWeight?: number;
  /** Include the high/low confidence split in the EIG outcome space (default true). */
  eigUsesConfidence?: boolean;
}

export function resolveParams(overrides?: Partial<ModelParams>): ModelParams {
  return { ...DEFAULT_PARAMS, ...(overrides ?? {}) };
}

export function resolveInference(overrides?: Partial<InferenceConfig>): InferenceConfig {
  const cfg = { ...DEFAULT_INFERENCE, ...(overrides ?? {}) };
  return {
    chains: Math.max(1, Math.floor(cfg.chains)),
    burnIn: Math.max(0, Math.floor(cfg.burnIn)),
    samples: Math.max(1, Math.floor(cfg.samples)),
  };
}

/** Map tier-3 confidence to a stated probability of being fully correct (for the Brier score). */
export const CONFIDENCE_PROBABILITY: Readonly<Record<1 | 2 | 3 | 4, number>> = Object.freeze({ 1: 0.25, 2: 0.5, 3: 0.75, 4: 0.95 });
