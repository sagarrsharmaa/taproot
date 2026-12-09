/**
 * AI layer — PUBLIC API (stable).
 *
 * Taproot works fully offline: Sprout's teach-back dialogue and free-text reason
 * classification run on deterministic engines (./offline). When the learner/teacher
 * enables Claude and adds their own API key (Settings), the same calls are answered by
 * Claude (./claude) — and on ANY error, refusal or timeout they silently fall back to
 * the offline engine. Nothing here ever throws to the UI.
 */
import type { Domain, Item } from '../content/schema';
import { getSettings } from '../state/store';
import type { ReasonClassification, SproutContext, SproutResult, SproutTurn } from './types';
import { classifyReasonOffline, sproutOpeningOffline, sproutReplyOffline, type LabHint } from './offline';
import { classifyReasonClaude, mergeSprout, sproutTurnClaude } from './claude';
import { cleanText, safeRe } from './text';

export * from './types';
export { safeRe };
export { AI_MODELS, modelLabel, resolveModel, type AiModelOption } from './models';
export { analyzeTeachBack, type SproutMove, type OfflineTurn, type TextAnalysis } from './offline';
export { testConnection, CLAUDE_TIMEOUT_MS, type ConnectionResult, type ConnectionErrorKind } from './claude';

/** True when the user enabled Claude AND supplied a key. */
export function aiAvailable(): boolean {
  const s = getSettings();
  return !!(s.enabled && s.apiKey && s.apiKey.trim());
}

/** Sprout's opening line for a misconception (offline, instant, deterministic). */
export function sproutOpening(ctx: SproutContext): string {
  return sproutOpeningOffline(ctx);
}

/**
 * Next Sprout turn. Uses Claude when available; falls back to the offline engine on any error.
 * `history` = previous turns; if it already ends with `learnerText`, that turn isn't double-counted.
 */
export async function sproutReply(ctx: SproutContext, history: SproutTurn[], learnerText: string): Promise<SproutResult> {
  const prior = withoutEcho(history, learnerText);
  const priorLearner = prior.filter((t) => t.role === 'learner').map((t) => t.text);
  const remembered = coverageMemory.get(convoKey(ctx.misconception.id, priorLearner));
  const lab = labHintFromSummary(ctx.labSummary);

  const offline = sproutReplyOffline(ctx, prior, learnerText, { priorCovered: remembered, lab });
  let result: SproutResult = {
    reply: offline.reply,
    coveredKeyIdeas: offline.coveredKeyIdeas,
    misconceptionDetected: offline.misconceptionDetected,
    understood: offline.understood,
    growth: offline.growth,
    source: 'offline',
  };

  if (aiAvailable()) {
    try {
      // Claude sees what was credited BEFORE this message, then judges the latest one itself.
      const creditedBefore = offline.coveredKeyIdeas.filter((id) => !offline.newlyCovered.includes(id));
      const claude = await sproutTurnClaude(ctx, prior, learnerText, creditedBefore, getSettings());
      result = mergeSprout(ctx, offline.coveredKeyIdeas, claude);
    } catch {
      /* silent fallback: the offline result stands */
    }
  }

  remember(convoKey(ctx.misconception.id, [...priorLearner, learnerText]), result.coveredKeyIdeas);
  return result;
}

/** Classify a free-text reason ("my reason isn't listed") for an item. Never throws. */
export async function classifyReason(domain: Domain, item: Item, text: string): Promise<ReasonClassification> {
  let offline: ReasonClassification;
  try {
    offline = classifyReasonOffline(domain, item, text);
  } catch {
    offline = { correct: false, confidence: 0.1, source: 'offline' };
  }
  if (!aiAvailable() || !text.trim()) return offline;
  try {
    return await classifyReasonClaude(domain, item, text, getSettings());
  } catch {
    return offline;
  }
}

/* ------------------------------------------------------------- internals */

function withoutEcho(history: SproutTurn[], learnerText: string): SproutTurn[] {
  const last = history[history.length - 1];
  return last && last.role === 'learner' && last.text.trim() === learnerText.trim() ? history.slice(0, -1) : history;
}

/**
 * Coverage memory keyed by (misconception, learner turns so far), so key ideas credited by
 * Claude stay credited even if a later turn falls back to the offline engine (monotonic growth).
 */
const coverageMemory = new Map<string, string[]>();
const MEMORY_LIMIT = 300;

function convoKey(misconceptionId: string, learnerTexts: string[]): string {
  return [misconceptionId, ...learnerTexts.map((t) => t.trim())].join('␞');
}

function remember(key: string, covered: string[]) {
  coverageMemory.delete(key);
  coverageMemory.set(key, covered);
  if (coverageMemory.size > MEMORY_LIMIT) {
    const oldest = coverageMemory.keys().next().value;
    if (oldest !== undefined) coverageMemory.delete(oldest);
  }
}

/**
 * What the learner's conflict lab showed, so offline Sprout can say "…but then how come, in your
 * experiment, …?". The Repair screen passes `labSummary` like:
 *   In the lab the learner predicted "…" (…); the experiment showed "It keeps sliding at the same speed."
 * Anything else simply yields no hint (Sprout then refers to the experiment generically).
 */
export function labHintFromSummary(summary: string | undefined): LabHint | null {
  if (!summary) return null;
  const m = /experiment showed\s*["“]([^"”]{3,200})["”]/i.exec(cleanText(summary));
  return m ? { observation: m[1].trim() } : null;
}
