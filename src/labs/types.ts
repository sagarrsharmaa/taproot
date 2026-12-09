/**
 * Conflict Lab contract (Predict → Observe → Explain; Posner et al. 1982, White & Gunstone 1992).
 * The Repair screen owns the stage machine; a lab only supplies text + an interactive Simulation.
 */
import type { ComponentType } from 'react';
import type { DomainId } from '../content/schema';

export interface PredictionOption {
  id: string;
  text: string;
  correct: boolean;
  /** If choosing this option reveals a misconception, its id. */
  misconceptionId?: string;
}

export interface SimulationProps {
  /**
   * 'predict' — show the setup (static or a looping idle state). The learner must NOT be able
   *             to see the outcome yet. Controls that would reveal the answer are disabled.
   * 'observe' — fully interactive: the learner runs the experiment, changes parameters, replays.
   */
  mode: 'predict' | 'observe';
  /**
   * Call ONCE when the learner has observed the key phenomenon (e.g. ran the decisive trial).
   * The shell enables "Continue" only after this fires. Safe to call more than once.
   */
  onObserved: () => void;
  /** Id of the prediction option the learner chose (lets the sim draw a "your prediction" ghost). */
  predictionId?: string;
}

export interface LabDefinition {
  /** e.g. "lab.phys.ice-puck" — must match Misconception.labId in content. */
  id: string;
  domain: DomainId;
  title: string;
  /** One-line hook for the lab gallery card. */
  tagline: string;
  /** Misconceptions this lab confronts. */
  misconceptionIds: string[];
  /** 2–3 sentences describing the experimental setup (shown above the simulation). */
  setup: string;
  prediction: {
    prompt: string;
    /** 3–4 options, exactly one correct; wrong ones should map to misconceptions where possible. */
    options: PredictionOption[];
  };
  /** What the learner should try during Observe (1–2 sentences, imperative). */
  observeInstructions: string;
  /** What happened and why — shown after observing (2–4 sentences, uses **bold** for the key idea). */
  reveal: string;
  /** Prompt for the learner's own explanation, e.g. "Why did both balls land together?" */
  explainPrompt: string;
  Simulation: ComponentType<SimulationProps>;
}
