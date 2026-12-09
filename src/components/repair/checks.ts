/**
 * Small, deterministic text checks used by the repair flow (offline, instant).
 * - detectMisconceptions: does a free-text explanation still voice a misconception?
 * - spottedKeyIdeas: which key ideas does it already express?
 * - pickTransferItems / gradeTransfer: choose + grade the post-repair transfer check.
 */
import { analyzeTeachBack } from '../../ai';
import { itemsForMisconception } from '../../content';
import type { Domain, Item, KeyIdea, Misconception } from '../../content/schema';
import { classifyResponse, type ItemResponse, type ResponseClass } from '../../engine';

/*
 * Both checks reuse Sprout's own text analysis (`analyzeTeachBack`), so the explain step and the
 * teach-back always agree: learner text is normalised first ("dont" → "don't", "acelerate" →
 * "accelerate", "fricton" → "friction"), negated uses don't count ("it does NOT need a push to keep
 * going"), and a misconception that is only mentioned to be rejected or attributed to someone else
 * ("it's NOT because the push runs out", "Sprout thinks…", "…is a myth") is not flagged.
 */

/** Misconceptions (from `candidates`) the text still voices, un-negated and in the learner's own voice. */
export function detectMisconceptions(text: string, candidates: Misconception[]): Misconception[] {
  const t = text.trim();
  if (t.length < 4) return [];
  return candidates.filter((m) => analyzeTeachBack(m, t).flagged);
}

/** Key ideas of `misconception` that `text` already expresses (negation-aware, same rules as Sprout). */
export function spottedKeyIdeas(text: string, misconception: Misconception | undefined): KeyIdea[] {
  if (!misconception) return [];
  const t = text.trim();
  if (t.length < 4) return [];
  const ids = new Set(analyzeTeachBack(misconception, t).ideas);
  return misconception.keyIdeas.filter((k) => ids.has(k.id));
}

/**
 * Ordered pool of transfer items for a misconception, best first:
 * 1. transfer-only items tagged with the misconception,
 * 2. probe items tagged with it that the learner has NOT seen,
 * 3. unseen items on the concepts it blocks,
 * 4. (last resort) tagged items the learner already saw.
 */
export function pickTransferItems(domain: Domain, misconception: Misconception, seenItemIds: Iterable<string>): Item[] {
  const seen = new Set(seenItemIds);
  const tagged = itemsForMisconception(domain, misconception.id);
  const out: Item[] = [];
  const push = (it: Item) => {
    if (!out.some((o) => o.id === it.id)) out.push(it);
  };
  tagged.filter((it) => it.transferOnly).forEach(push);
  tagged.filter((it) => !it.transferOnly && !seen.has(it.id)).forEach(push);
  domain.items
    .filter((it) => !seen.has(it.id) && (misconception.conceptIds.includes(it.conceptId) || it.alsoTests?.some((c) => misconception.conceptIds.includes(c))))
    .forEach(push);
  tagged.filter((it) => seen.has(it.id)).forEach(push);
  return out;
}

export interface TransferGrade {
  passed: boolean;
  cls: ResponseClass;
  answerCorrect: boolean;
  reasonCorrect: boolean;
  /** Misconception id voiced by the answer or reason, if any. */
  misconceptionId?: string;
}

/**
 * Pass = correct answer AND correct reason AND no misconception tag.
 * A written ("other") reason passes only if `otherReasonCorrect` says so (e.g. Claude judged it correct).
 */
export function gradeTransfer(item: Item, r: ItemResponse, otherReasonCorrect = false): TransferGrade {
  const ans = item.answers.find((o) => o.id === r.answerId);
  const rea = r.reasonId === 'other' ? undefined : item.reasons.find((o) => o.id === r.reasonId);
  const answerCorrect = !!ans?.correct;
  const reasonCorrect = r.reasonId === 'other' ? otherReasonCorrect && !r.reasonMisconceptionId : !!rea?.correct;
  const misconceptionId = ans?.misconceptionId ?? rea?.misconceptionId ?? r.reasonMisconceptionId;
  let cls = classifyResponse(item, r);
  if (r.reasonId === 'other' && answerCorrect && reasonCorrect) cls = r.confidence >= 3 ? 'mastery' : 'fragile';
  return { passed: answerCorrect && reasonCorrect && !misconceptionId, cls, answerCorrect, reasonCorrect, misconceptionId };
}

/** Plain-text version of a short content string (drops **bold** / *italic* / `code` markers). */
export function stripMd(s: string): string {
  return s
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s*\n+\s*/g, ' ')
    .trim();
}

/** stripMd + drop trailing sentence punctuation, for quoting inside a sentence. */
export function bareText(s: string): string {
  return stripMd(s).replace(/[.!?…]+$/, '');
}
