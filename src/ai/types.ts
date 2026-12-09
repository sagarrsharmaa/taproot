/**
 * AI layer contract. Taproot works FULLY OFFLINE (deterministic fallbacks);
 * Claude is an optional enhancement when the learner/teacher adds their own API key.
 */
import type { Domain, Item, Misconception } from '../content/schema';

export type AiSource = 'claude' | 'offline';

/** One turn in the teach-back conversation with Sprout. */
export interface SproutTurn {
  role: 'sprout' | 'learner';
  text: string;
}

export interface SproutContext {
  domain: Domain;
  misconception: Misconception;
  /** Optional: what the learner predicted / wrote in the lab, for continuity. */
  labSummary?: string;
}

export interface SproutResult {
  /** Sprout's next message (1–3 short sentences, curious novice voice). */
  reply: string;
  /** Key idea ids (Misconception.keyIdeas[].id) the learner has covered SO FAR (cumulative). */
  coveredKeyIdeas: string[];
  /** True if the learner's latest message itself expressed the misconception. */
  misconceptionDetected: boolean;
  /** True once the learner has covered every key idea without re-expressing the misconception. */
  understood: boolean;
  /** 0–4 visual growth stage for the Sprout avatar (0 = seed, 4 = flowering). */
  growth: 0 | 1 | 2 | 3 | 4;
  source: AiSource;
}

export interface ReasonClassification {
  /** Misconception id the free-text reason expresses, if any. */
  misconceptionId?: string;
  /** True if the free-text reason is essentially the correct reasoning. */
  correct: boolean;
  confidence: number;
  source: AiSource;
}

export interface AiSettings {
  /** User-provided Anthropic API key (stored only in this browser's localStorage). */
  apiKey?: string;
  model: string;
  enabled: boolean;
}

export interface AiApi {
  /** True when the user enabled Claude AND supplied a key. */
  aiAvailable(): boolean;
  /** Sprout's opening line for a misconception (offline, instant). */
  sproutOpening(ctx: SproutContext): string;
  /** Next Sprout turn. Uses Claude when available; falls back to the offline engine on any error. */
  sproutReply(ctx: SproutContext, history: SproutTurn[], learnerText: string): Promise<SproutResult>;
  /** Classify a free-text reason ("my reason isn't listed") for an item. */
  classifyReason(domain: Domain, item: Item, text: string): Promise<ReasonClassification>;
}
