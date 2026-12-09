/**
 * Taproot content schema — THE shared contract.
 *
 * Every domain (physics, math, biology) is a `Domain` object. Content authors,
 * the diagnostic engine, the labs and the UI all depend on these types.
 * Do not change field names without updating CONTRACTS.md.
 */

export type DomainId = 'physics' | 'math' | 'biology';

export interface Citation {
  /** Full human-readable reference, e.g. "Hestenes, D., Wells, M., & Swackhamer, G. (1992). Force Concept Inventory. The Physics Teacher, 30(3), 141–158." */
  label: string;
  /** Optional DOI / stable URL. Only include if you are confident it is correct. */
  url?: string;
}

/** A node in the prerequisite knowledge graph. */
export interface Concept {
  /** Stable id, e.g. "phys.inertia". Prefix = domain short code (phys / math / bio). */
  id: string;
  /** Short learner-facing name, e.g. "Inertia (Newton's 1st law)". */
  name: string;
  /** One-sentence learner-facing summary of what understanding this concept means. */
  summary: string;
  /** Concept ids (same domain) that must be understood first. Graph MUST be a DAG. */
  prerequisites: string[];
  /** Typical grade band where this is taught, e.g. "Grades 6–8". */
  gradeBand: string;
}

/**
 * A key idea a learner must express when teaching the concept back to Sprout.
 * `patterns` are case-insensitive JavaScript RegExp sources; the idea counts as
 * present if ANY pattern matches the learner's text.
 */
export interface KeyIdea {
  id: string;
  /** Canonical statement, e.g. "An object keeps moving at constant velocity unless a net force acts on it." */
  statement: string;
  /** Regex sources (no slashes/flags), e.g. ["keeps? (on )?moving", "no (net )?force.*(constant|same) (speed|velocity)"]. */
  patterns: string[];
}

/** A research-documented misconception (an alternative conception). */
export interface Misconception {
  /** Stable id, e.g. "phys.mc.impetus". */
  id: string;
  /** Short name, e.g. "Motion needs a force (impetus)". */
  name: string;
  /** How a student would actually say it, first person: "If nothing keeps pushing it, it slows down and stops." */
  studentVoice: string;
  /**
   * Respectful explanation: why this idea is SENSIBLE (where it comes from in everyday
   * experience) and where it breaks. 2–4 sentences. Never condescending.
   */
  explanation: string;
  /** Concepts whose mastery this misconception blocks. */
  conceptIds: string[];
  /** Prior probability a typical learner in the grade band holds it (0–1), informed by literature. */
  prevalence: number;
  /** At least one research source documenting this misconception. */
  sources: Citation[];
  /** Conflict lab that confronts it (see src/labs). Omit if none; repair then uses bridge + explain + check only. */
  labId?: string;
  /** A bridging analogy / anchoring intuition (Clement 1993 style) that leads from a correct intuition to the target idea. 2–4 sentences. */
  bridge: string;
  /** 2–4 key ideas the learner must articulate in the teach-back. */
  keyIdeas: KeyIdea[];
  /** Regex sources that detect this misconception in free text (case-insensitive). 2–6 patterns. */
  flagPatterns: string[];
  /** 3–5 probing questions Sprout (the novice protégé) asks, in Sprout's curious voice. */
  sproutQuestions: string[];
}

/** One selectable option in a tier (answer tier or reason tier). */
export interface Option {
  /** Unique within the item tier, e.g. "a", "b", "c", "d". */
  id: string;
  text: string;
  /** Exactly one option per tier is correct. */
  correct: boolean;
  /**
   * If this (incorrect) option is the signature of a known misconception, its id.
   * Incorrect options without a misconceptionId are treated as generic gaps/guesses.
   * Correct options never carry a misconceptionId.
   */
  misconceptionId?: string;
}

export type Representation = 'verbal' | 'visual' | 'numeric' | 'real-world';

/**
 * A three-tier diagnostic item — Treagust's (1988) two-tier format extended with a confidence
 * tier (Hasan et al. 1999; Peşman & Eryılmaz 2010; Caleon & Subramaniam 2010):
 *   Tier 1 — answer, Tier 2 — reason, Tier 3 — confidence (collected by the UI, 1–4).
 * A correct answer with a misconception reason is a FALSE POSITIVE: a traditional
 * test marks it right, Taproot does not.
 */
export interface Item {
  /** Stable id, e.g. "phys.q.puck-ice". */
  id: string;
  /** Primary concept assessed. */
  conceptId: string;
  /** Other concepts the item also draws on (optional). */
  alsoTests?: string[];
  representation: Representation;
  /** Question stem. Plain text; use "\n" for paragraph breaks and **double asterisks** for bold. */
  stem: string;
  /**
   * Optional inline SVG figure (a complete <svg ...>...</svg> string, viewBox-based,
   * no external refs, no scripts, max ~3 KB). Use currentColor / the palette in CONTRACTS.md.
   */
  figureSvg?: string;
  /** 3–4 answer options, exactly one correct. */
  answers: Option[];
  /** Prompt for the reason tier. Defaults to "Which reason best matches your thinking?" */
  reasonPrompt?: string;
  /** 3–4 reason options, exactly one correct. */
  reasons: Option[];
  /** Worked explanation shown in the review after the session (2–4 sentences). */
  explanation: string;
  /** If true, the item is reserved for post-repair transfer checks (not used in the initial probe). */
  transferOnly?: boolean;
}

export interface Domain {
  id: DomainId;
  /** e.g. "Forces & Motion" */
  name: string;
  /** e.g. "Physics" */
  subject: string;
  /** One-line hook shown on the domain card. */
  tagline: string;
  /** 2–3 sentences: why this domain is a famous trouble spot (with the research hook). */
  whyItMatters: string;
  gradeBand: string;
  /** Accent color hex for this domain (from the palette in CONTRACTS.md). */
  color: string;
  /** A single emoji used as a lightweight icon. */
  emoji: string;
  concepts: Concept[];
  misconceptions: Misconception[];
  items: Item[];
  /** Key references for the domain as a whole (concept inventories etc). */
  references: Citation[];
}
