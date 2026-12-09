/**
 * Diagnostic engine — PUBLIC API (stable). Everything outside src/engine imports from here.
 *
 * A Bayesian network over the prerequisite knowledge graph: latent concept mastery (noisy-AND
 * over prerequisites) and latent misconceptions, a three-tier response model, Gibbs sampling
 * for inference, expected-information-gain item selection, and root-cause ranking.
 * The math is written up in docs/ENGINE.md.
 *
 * Modules:
 *   rng.ts       seeded PRNG + seed mixing
 *   params.ts    DEFAULT_PARAMS / inference budgets / engine options
 *   model.ts     compiled generative model (priors, response likelihood tables, sampling)
 *   gibbs.ts     Gibbs sampler (Rao–Blackwellised marginals, R-hat)
 *   select.ts    expected information gain by posterior importance re-weighting
 *   diagnose.ts  root causes, evidence attribution, three-tier statistics
 *   session.ts   adaptive session + stopping rule
 *   simulate.ts  simulated learners / sessions / classes drawn from the same model
 *   exact.ts     brute-force exact inference (validation only)
 */
import type { Domain } from '../content/schema';
import type { Diagnosis, ItemResponse } from './types';
import { compileModel } from './model';
import { resolveInference, resolveParams, type EngineOptions } from './params';
import { buildDiagnosis, infer } from './diagnose';
import { createEngineSession, type EngineSession } from './session';

export * from './types';

export {
  classifyResponse,
  probeItems,
  downstreamConcepts,
  isAnswerCorrect,
  isReasonCorrect,
  isFullyCorrect,
  expressedMisconceptions,
  itemConceptIds,
} from './classify';
export {
  DEFAULT_PARAMS,
  DEFAULT_INFERENCE,
  FAST_INFERENCE,
  CONFIDENCE_PROBABILITY,
  resolveParams,
  resolveInference,
  type ModelParams,
  type InferenceConfig,
  type EngineOptions,
  type SelectionPolicy,
  type ConfidenceDist,
} from './params';
export { mulberry32, mixSeed, hashString, type Rng } from './rng';
export {
  createSimulatedStudent,
  sampleStudentProfile,
  runSimulatedSession,
  simulateClass,
  STUDENT_NAMES,
  type StudentProfile,
  type SimulatedStudentOptions,
  type EngineSimulatedStudent,
  type TraceStep,
  type SimulatedSessionResult,
  type ClassProfileOptions,
} from './simulate';
export {
  type EngineSession,
  type SelectionInfo,
  type SelectionTarget,
  type PosteriorSummary,
} from './session';
export { ROOT_CAUSE_RULES } from './diagnose';
export { exactMarginals, EXACT_MAX_VARIABLES } from './exact';
export { compileModel, type CompiledModel } from './model';

/**
 * Start a diagnostic session. Adaptive (EIG) by default; `adaptive: false` asks items in
 * content order (the evaluation baseline). Accepts the extra EngineOptions knobs
 * (params, inference, policy, thresholds) but `createSession(domain, { seed })` is all the UI needs.
 */
export function createSession(domain: Domain, opts: EngineOptions = {}): EngineSession {
  return createEngineSession(domain, opts);
}

/**
 * Diagnose a completed list of responses (e.g. a saved or imported session).
 * Deterministic: the same (responses, seed) always gives the same Diagnosis, and it equals
 * `createSession(domain, { seed }).diagnosis()` after recording the same responses.
 */
export function diagnose(domain: Domain, responses: ItemResponse[], opts: EngineOptions = {}): Diagnosis {
  const model = compileModel(domain, resolveParams(opts.params));
  return buildDiagnosis(model, responses, infer(model, responses, resolveInference(opts.inference), opts.seed ?? 1));
}
