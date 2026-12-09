/**
 * Diagnostic engine public types — shared contract between the engine,
 * the UI screens, the teacher dashboard and the evaluation harness.
 */
import type { Domain, Item } from '../content/schema';

/** Tier-3 confidence: 1 = "just guessing", 2 = "unsure", 3 = "fairly sure", 4 = "certain". */
export type Confidence = 1 | 2 | 3 | 4;

export interface ItemResponse {
  itemId: string;
  answerId: string;
  /** Reason option id, or "other" when the learner wrote their own reason. */
  reasonId: string;
  /** Free-text reason when reasonId === "other". */
  reasonText?: string;
  /** When reasonId === "other": misconception id detected in reasonText (by flagPatterns or AI), if any. */
  reasonMisconceptionId?: string;
  confidence: Confidence;
  /** Milliseconds spent on the item (optional, informational). */
  timeMs?: number;
}

/**
 * Per-response classification (the "four-quadrant + false positive" view):
 * - mastery:        correct answer, correct reason, confident (3–4)
 * - fragile:        correct answer, correct reason, NOT confident (1–2)  → knowledge exists but is shaky
 * - false-positive: correct answer, WRONG reason                          → a traditional test is fooled
 * - misconception:  wrong answer and/or reason tied to a misconception, confident (3–4)
 * - gap:            wrong, and either unconfident or not tied to a known misconception
 */
export type ResponseClass = 'mastery' | 'fragile' | 'false-positive' | 'misconception' | 'gap';

export interface RootCause {
  kind: 'misconception' | 'gap';
  /** Misconception id (kind = misconception) or concept id (kind = gap). */
  id: string;
  /** Posterior probability that this root cause is present (0–1). */
  probability: number;
  /** Downstream concept ids this root cause blocks (transitively), for "fixing this unlocks N concepts". */
  blocks: string[];
  /** Ranking score (probability × impact). Higher = fix first. */
  score: number;
  /** Item ids that provided the strongest evidence. */
  evidence: string[];
}

export interface CalibrationBin {
  confidence: Confidence;
  n: number;
  /** Fraction of responses at this confidence level that were fully correct (answer + reason). */
  accuracy: number;
}

export interface Diagnosis {
  domainId: string;
  /** P(mastered) per concept id (every concept in the domain). */
  concepts: Record<string, number>;
  /**
   * P(rooted) per concept id: mastered AND no misconception coupled to the concept is held.
   * This is what learner-facing views should display as "understanding" — a concept that is
   * known but undermined by an active misconception is not yet rooted. Optional for
   * backward compatibility with sessions saved before it existed.
   */
  rooted?: Record<string, number>;
  /** P(held) per misconception id (every misconception in the domain). */
  misconceptions: Record<string, number>;
  /** Ranked root causes, most important first. Only causes with probability >= 0.5 are included. */
  rootCauses: RootCause[];
  classified: { itemId: string; cls: ResponseClass }[];
  /** Fraction of tier-1 answers correct — what a traditional multiple-choice test would report. 0–1. */
  traditionalScore: number;
  /** Fraction of responses classified "mastery" or "fragile" (correct answer AND correct reason). 0–1. */
  understandingScore: number;
  calibration: CalibrationBin[];
  /** Number of false-positive responses (right answer, wrong reason). */
  falsePositives: number;
  /** Brier-style calibration error 0–1 (0 = perfectly calibrated). */
  calibrationError: number;
}

export interface SessionProgress {
  answered: number;
  /** Maximum items this session will ask. */
  max: number;
  /** 0–1: how certain the engine currently is about the top root cause / overall state. */
  certainty: number;
}

export interface DiagnosticSession {
  readonly domain: Domain;
  readonly responses: ItemResponse[];
  /** Adaptive selection: next most-informative unanswered item, or null when the stopping rule fires. */
  nextItem(): Item | null;
  record(response: ItemResponse): void;
  diagnosis(): Diagnosis;
  progress(): SessionProgress;
}

export interface SessionOptions {
  /** Seed for deterministic sampling (default 1). */
  seed?: number;
  /** Hard cap on items asked (default 12). */
  maxItems?: number;
  /** Minimum items before early stopping is allowed (default 6). */
  minItems?: number;
  /** If false, items are asked in a fixed order (used as a baseline in evaluation). Default true. */
  adaptive?: boolean;
}

/** A simulated learner with a known ground-truth state (used for evaluation + the demo class). */
export interface SimulatedStudent {
  id: string;
  name: string;
  /** Ground truth: concept ids truly mastered. */
  mastered: string[];
  /** Ground truth: misconception ids truly held. */
  misconceptions: string[];
  /** Generates this student's response to an item (stochastic, seeded). */
  respond(item: Item): ItemResponse;
}

/** A completed simulated class used by the teacher dashboard. */
export interface ClassStudentRecord {
  student: Pick<SimulatedStudent, 'id' | 'name' | 'mastered' | 'misconceptions'>;
  responses: ItemResponse[];
  diagnosis: Diagnosis;
}
