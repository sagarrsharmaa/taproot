/**
 * Simulated learners — sampled from EXACTLY the generative model the engine inverts
 * (same priors, same response model, same parameters unless deliberately overridden), so
 * evaluation measures inference quality rather than a convenient mismatch.
 */
import type { Domain, Item } from '../content/schema';
import type { ClassStudentRecord, Diagnosis, ItemResponse, SimulatedStudent } from './types';
import {
  DEFAULT_PARAMS,
  FAST_INFERENCE,
  resolveInference,
  resolveParams,
  type ConfidenceDist,
  type EngineOptions,
  type ModelParams,
} from './params';
import { buildShape, compileModel, logPrior, samplePrior, sampleResponse, type CompiledModel } from './model';
import { createEngineSession, type EngineSession, type SelectionInfo } from './session';
import { buildDiagnosis, infer } from './diagnose';
import { gaussian, hashString, logit, mixSeed, mulberry32, sampleIndex, shuffled, sigmoid, type Rng } from './rng';

export interface StudentProfile {
  /** Concept ids truly mastered. */
  mastered: string[];
  /** Misconception ids truly held. */
  misconceptions: string[];
}

const modelCache = new WeakMap<Domain, { key: string; model: CompiledModel }[]>();

function modelFor(domain: Domain, params?: Partial<ModelParams>): CompiledModel {
  const key = params ? JSON.stringify(params) : '';
  let list = modelCache.get(domain);
  if (!list) modelCache.set(domain, (list = []));
  const hit = list.find((e) => e.key === key);
  if (hit) return hit.model;
  const model = compileModel(domain, resolveParams(params));
  list.push({ key, model });
  if (list.length > 64) list.shift();
  return model;
}

const toMask = (ids: readonly string[], index: Map<string, number>, n: number): Uint8Array => {
  const out = new Uint8Array(n);
  for (const id of ids) {
    const i = index.get(id);
    if (i !== undefined) out[i] = 1;
  }
  return out;
};

const fromMask = (mask: ArrayLike<number>, ids: string[]): string[] => ids.filter((_, i) => mask[i]);

/**
 * Sample a ground-truth learner state from the model prior. Pass `given` to condition on a
 * known part of the state: fixed misconceptions → mastery is sampled from P(M | H); fixed
 * mastery → misconceptions are sampled EXACTLY from P(H | M) by enumeration (≤ 14 misconceptions).
 */
export function sampleStudentProfile(
  domain: Domain,
  rng: Rng,
  params?: Partial<ModelParams>,
  given: { misconceptions?: string[]; mastered?: string[] } = {},
): StudentProfile {
  const model = modelFor(domain, params);
  if (given.misconceptions && given.mastered) return { mastered: [...given.mastered], misconceptions: [...given.misconceptions] };
  if (given.mastered) {
    const mastered = toMask(given.mastered, model.conceptIndex, model.nC);
    return { mastered: [...given.mastered], misconceptions: fromMask(sampleHeldGivenMastery(model, mastered, rng), model.mcIds) };
  }
  const fixedHeld = given.misconceptions ? toMask(given.misconceptions, model.mcIndex, model.nM) : null;
  const { mastered, held } = samplePrior(model, rng, fixedHeld);
  return { mastered: fromMask(mastered, model.conceptIds), misconceptions: fromMask(held, model.mcIds) };
}

function sampleHeldGivenMastery(model: CompiledModel, mastered: Uint8Array, rng: Rng): Uint8Array {
  const { nM } = model;
  if (nM > 14) return samplePrior(model, rng).held; // enumeration too large: fall back to the prior
  const held = new Uint8Array(nM);
  const logw = new Float64Array(1 << nM);
  let max = -Infinity;
  for (let s = 0; s < 1 << nM; s++) {
    for (let m = 0; m < nM; m++) held[m] = (s >> m) & 1;
    logw[s] = logPrior(model, mastered, held);
    if (logw[s] > max) max = logw[s];
  }
  for (let s = 0; s < logw.length; s++) logw[s] = Math.exp(logw[s] - max);
  const pick = sampleIndex(logw, rng);
  for (let m = 0; m < nM; m++) held[m] = (pick >> m) & 1;
  return held;
}

export interface SimulatedStudentOptions {
  id: string;
  name: string;
  seed: number;
  /** Ground-truth misconceptions; sampled from the prior when omitted. */
  misconceptions?: string[];
  /** Ground-truth mastered concepts; sampled from the model (given the misconceptions) when omitted. */
  mastered?: string[];
  /** Response-model parameters for THIS learner (e.g. to test robustness to model mismatch). */
  params?: Partial<ModelParams>;
}

export interface EngineSimulatedStudent extends SimulatedStudent {
  /** The learner's own response-model parameters. */
  readonly params: ModelParams;
}

export function createSimulatedStudent(domain: Domain, opts: SimulatedStudentOptions): EngineSimulatedStudent {
  const model = modelFor(domain, opts.params);
  const profile = sampleStudentProfile(domain, mulberry32(mixSeed(opts.seed, 0x9a0f11e)), opts.params, {
    misconceptions: opts.misconceptions,
    mastered: opts.mastered,
  });
  const masteredMask = toMask(profile.mastered, model.conceptIndex, model.nC);
  const heldMask = toMask(profile.misconceptions, model.mcIndex, model.nM);
  const asked = new Map<string, number>();
  const p = model.params;
  return {
    id: opts.id,
    name: opts.name,
    mastered: profile.mastered,
    misconceptions: profile.misconceptions,
    params: p,
    respond(item: Item): ItemResponse {
      const shape = model.shapes.get(item.id) ?? buildShape(model, item);
      const k = asked.get(item.id) ?? 0;
      asked.set(item.id, k + 1);
      // Per-(student, item, repeat) stream: the same learner answers the same item the same way
      // regardless of the order items are asked in (common random numbers across policies).
      const rng = mulberry32(mixSeed(opts.seed, hashString(item.id), k));
      const s = sampleResponse(p, shape, masteredMask, heldMask, rng);
      const median = s.mode === 'misconception' ? 17000 : s.K ? 21000 : 26000;
      const timeMs = Math.round(Math.min(120000, Math.max(3000, median * Math.exp(0.35 * gaussian(rng)))));
      return { itemId: item.id, answerId: s.answerId, reasonId: s.reasonId, confidence: s.confidence, timeMs };
    },
  };
}

// ---------------------------------------------------------------------------
// Simulated sessions (used by tests, the evaluation harness and the demo class)
// ---------------------------------------------------------------------------

export interface TraceStep {
  /** Items answered so far (0 = before the first item). */
  answered: number;
  /** Item answered at this step (null for step 0). */
  itemId: string | null;
  /** Posterior P(held) per misconception after this step. */
  misconceptions: Record<string, number>;
  /** Posterior P(mastered) per concept after this step. */
  concepts: Record<string, number>;
  /** 1 − mean normalised entropy of measurable misconception marginals. */
  certainty: number;
  /** EIG (bits) of the item chosen at this step (adaptive policy only). */
  eig?: number;
}

export interface SimulatedSessionResult {
  responses: ItemResponse[];
  diagnosis: Diagnosis;
  /** Posterior after every step (empty when opts.trace === false). */
  trace: TraceStep[];
  /** Why the session ended. */
  stopReason?: SelectionInfo['stopReason'];
}

/** Ask → respond → record until the session stops (with a hard iteration guard). */
function driveSession(
  session: EngineSession,
  student: Pick<SimulatedStudent, 'respond'>,
  guard: number,
  onStep?: (item: Item, eig: number | undefined) => void,
): void {
  for (let i = 0; i < guard; i++) {
    const item = session.nextItem();
    if (!item) return;
    const sel = session.lastSelection();
    const eig = sel?.policy === 'eig' ? sel.eig : undefined;
    session.record(student.respond(item));
    onStep?.(item, eig);
  }
}

export function runSimulatedSession(
  domain: Domain,
  student: Pick<SimulatedStudent, 'respond'>,
  opts: EngineOptions & { trace?: boolean } = {},
): SimulatedSessionResult {
  const session = createEngineSession(domain, opts);
  const wantTrace = opts.trace !== false;
  const trace: TraceStep[] = [];
  const snap = (itemId: string | null, eig?: number) => {
    const post = session.posterior();
    trace.push({
      answered: session.responses.length,
      itemId,
      misconceptions: post.misconceptions,
      concepts: post.concepts,
      certainty: session.progress().certainty,
      ...(eig !== undefined ? { eig } : {}),
    });
  };
  if (wantTrace) snap(null);
  driveSession(session, student, domain.items.length + 1, (item, eig) => {
    if (wantTrace) snap(item.id, eig);
  });
  return {
    responses: [...session.responses],
    diagnosis: session.diagnosis(),
    trace,
    stopReason: session.lastSelection()?.stopReason,
  };
}

// ---------------------------------------------------------------------------
// A realistic demo class
// ---------------------------------------------------------------------------

/** Diverse first names (many cultures), used for simulated classes. */
export const STUDENT_NAMES: readonly string[] = [
  'Aarav', 'Abena', 'Adaeze', 'Aiyana', 'Amara', 'Ana', 'Ananya', 'Arjun', 'Astrid', 'Ayesha',
  'Bilal', 'Bruna', 'Camila', 'Chen', 'Chidi', 'Dariush', 'Diego', 'Elif', 'Emma', 'Emre',
  'Esperanza', 'Ethan', 'Ezra', 'Fatima', 'Freya', 'Grace', 'Hamza', 'Hana', 'Hiroshi', 'Imani',
  'Ines', 'Isha', 'Ivan', 'Jamal', 'Ji-woo', 'Jonah', 'Kai', 'Keanu', 'Kenji', 'Kofi',
  'Kwame', 'Lars', 'Leila', 'Leilani', 'Liam', 'Linh', 'Lucía', 'Malia', 'Malik', 'Mariam',
  'Mateo', 'Maya', 'Mei', 'Minh', 'Nadia', 'Ngozi', 'Nikolai', 'Noah', 'Nour', 'Olga',
  'Oluwaseun', 'Omar', 'Pedro', 'Priya', 'Rafael', 'Rohan', 'Sami', 'Seo-yeon', 'Sipho', 'Sofia',
  'Sven', 'Tariq', 'Thandiwe', 'Tomás', 'Valentina', 'Wei', 'Yara', 'Yuna', 'Yusuf', 'Zara',
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Tilt a confidence distribution towards over- (b > 0) or under-confidence (b < 0). */
function tiltConfidence(d: ConfidenceDist, b: number): ConfidenceDist {
  const w = d.map((p, i) => p * Math.exp(b * (i - 1.5)));
  const z = w.reduce((a, x) => a + x, 0);
  return [w[0] / z, w[1] / z, w[2] / z, w[3] / z];
}

const classCache = new WeakMap<Domain, Map<string, ClassStudentRecord[]>>();

/** Default class ability mean: a class that has been taught the topic (see ClassProfileOptions). */
const CLASS_ABILITY_MEAN = 0.8;

export interface ClassProfileOptions {
  /** Mean of the latent ability factor (0 = the content's raw literature priors; default 0.8 = a taught class). */
  abilityMean?: number;
  /** Spread of the ability factor (default 1). */
  abilitySd?: number;
}

/**
 * Simulate a class of `n` learners through real adaptive sessions. Profiles are correlated the
 * way real classes are: a per-student ability factor (raises mastery, lowers misconception
 * odds), a class-wide misconception climate, and peer-group clusters that share misconceptions.
 * Learners also differ in carefulness (slip), misconception "grip" (λ) and confidence style.
 * The engine diagnoses everyone with its DEFAULT parameters — it never sees the individual
 * parameters — so the dashboard shows honest, imperfect inference. Results are memoised.
 */
export function simulateClass(domain: Domain, n = 28, seed = 7, profile: ClassProfileOptions = {}): ClassStudentRecord[] {
  const abilityMean = profile.abilityMean ?? CLASS_ABILITY_MEAN;
  const abilitySd = profile.abilitySd ?? 1;
  const key = `${n}|${seed}|${abilityMean}|${abilitySd}`;
  let perDomain = classCache.get(domain);
  if (!perDomain) classCache.set(domain, (perDomain = new Map()));
  const hit = perDomain.get(key);
  if (hit) return hit.slice();

  const rng = mulberry32(mixSeed(seed, hashString(domain.id), 0xc1a55));
  const mcs = domain.misconceptions;
  const climate = mcs.map(() => 0.45 * gaussian(rng));
  const nGroups = Math.max(2, Math.round(n / 7));
  const groupEffect = Array.from({ length: nGroups }, () => mcs.map(() => 0.7 * gaussian(rng)));
  const groups = shuffled(
    Array.from({ length: n }, (_, i) => i % nGroups),
    rng,
  );
  const pool = shuffled(STUDENT_NAMES, rng);
  const initials = 'ABCDEFGHJKLMNPRSTVW';
  const engineModel = modelFor(domain);

  const records: ClassStudentRecord[] = [];
  for (let i = 0; i < n; i++) {
    const srng = mulberry32(mixSeed(seed, i, 0x5eed));
    const z = abilityMean + abilitySd * gaussian(srng); // ability
    const g = groups[i];
    const prevalence: Record<string, number> = {};
    mcs.forEach((m, j) => {
      prevalence[m.id] = clamp(sigmoid(logit(m.prevalence) + climate[j] + groupEffect[g][j] - 0.55 * z), 0.02, 0.95);
    });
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
    const truth = sampleStudentProfile(domain, srng, params);
    const base = pool[i % pool.length];
    const name = i < pool.length ? base : `${base} ${initials[Math.floor(i / pool.length) % initials.length]}.`;
    const student = createSimulatedStudent(domain, {
      id: `s${i + 1}`,
      name,
      seed: mixSeed(seed, i, 0x57d),
      misconceptions: truth.misconceptions,
      mastered: truth.mastered,
      params,
    });
    // Item selection uses a lighter sampler; the final diagnosis uses the full default budget.
    const sessionSeed = mixSeed(seed, i, 0x5e5);
    const session = createEngineSession(domain, { seed: sessionSeed, inference: FAST_INFERENCE });
    driveSession(session, student, domain.items.length + 1);
    const responses = [...session.responses];
    records.push({
      student: { id: student.id, name: student.name, mastered: student.mastered, misconceptions: student.misconceptions },
      responses,
      diagnosis: buildDiagnosis(engineModel, responses, infer(engineModel, responses, resolveInference(), sessionSeed)),
    });
  }
  perDomain.set(key, records);
  return records.slice();
}
