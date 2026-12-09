/**
 * Shape of src/data/evaluation-results.json, produced by `npm run evaluate`
 * (scripts/evaluate.ts) and rendered on the Evidence page.
 */
import raw from './evaluation-results.json';

export interface RecoveryPoint {
  /** Number of items asked so far. */
  items: number;
  /** Mean misconception-recovery F1 (vs ground truth) at this point, per item-selection policy. */
  adaptive: number;
  fixed: number;
  random: number;
}

export interface CalibrationPoint {
  /** Bin center of predicted P(held), e.g. 0.05, 0.15 … 0.95. */
  predicted: number;
  /** Observed frequency the misconception was truly held among cases in this bin. */
  observed: number;
  n: number;
}

export interface DomainEvaluation {
  domainId: string;
  recoveryCurve: RecoveryPoint[];
  summary: {
    misconceptionPrecision: number;
    misconceptionRecall: number;
    misconceptionF1: number;
    /** Accuracy of (P(mastered) > 0.5) vs ground-truth mastery, across concepts. */
    conceptMasteryAccuracy: number;
    /** Pearson r between traditional score and true fraction of concepts mastered. */
    traditionalVsTruthR: number;
    /** Pearson r between Taproot's mean P(mastered) and the true fraction mastered. */
    taprootVsTruthR: number;
    /** Share of correct tier-1 answers that were false positives (wrong reason). */
    falsePositiveShare: number;
    /** Share of students holding ≥1 misconception who still scored ≥ 70% traditionally ("hidden strugglers"). */
    hiddenStrugglerShare: number;
    meanItemsAsked: number;
    /** Brier score of misconception posteriors vs truth (lower is better). */
    brier: number;
    /** Root-cause top-1 accuracy: the #1 ranked root cause is one the student truly has. */
    top1RootCauseAccuracy: number;
  };
  calibration: CalibrationPoint[];
}

/** Optional robustness block written by scripts/evaluate.ts (model-mismatch conditions). */
export interface RobustnessCondition {
  id: string;
  label: string;
  description?: string;
  /** f1 arrays are misconception F1 after [8, 12] items per policy; balanced = 12-item coverage-balanced fixed form. */
  perDomain: { domainId: string; f1: Record<'adaptive' | 'fixed' | 'random' | 'balanced', number[]> }[];
  mean: { f1: Record<'adaptive' | 'fixed' | 'random' | 'balanced', number[]> };
}

export interface EvaluationResults {
  robustness?: { description?: string; studentsPerDomain?: number; checkpoints?: number[]; conditions: RobustnessCondition[] };
  generatedAt: string;
  isPlaceholder?: boolean;
  config: { studentsPerDomain: number; maxItems: number; seed: number; notes: string };
  perDomain: DomainEvaluation[];
  headline: {
    /** Mean F1 after 8 items, adaptive vs fixed order, across domains. */
    f1At8Adaptive: number;
    f1At8Fixed: number;
    falsePositiveShare: number;
    hiddenStrugglerShare: number;
    top1RootCauseAccuracy: number;
    traditionalVsTruthR: number;
    taprootVsTruthR: number;
  };
}

export const evaluation = raw as EvaluationResults;
