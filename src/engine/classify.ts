/**
 * Pure, model-free helpers: per-response classification, probe item list and graph traversal.
 */
import type { Domain, Item } from '../content/schema';
import type { ItemResponse, ResponseClass } from './types';

/** True when the learner's tier-1 answer is the correct option. */
export function isAnswerCorrect(item: Item, r: ItemResponse): boolean {
  return !!item.answers.find((o) => o.id === r.answerId)?.correct;
}

/**
 * True when the tier-2 reason is the correct option. A free-text reason ("other") cannot be
 * verified offline, so it never counts as correct here — the Probe screen should map a
 * free-text reason that is judged correct onto the item's correct reason id instead.
 */
export function isReasonCorrect(item: Item, r: ItemResponse): boolean {
  if (r.reasonId === 'other') return false;
  return !!item.reasons.find((o) => o.id === r.reasonId)?.correct;
}

/** Fully correct = right answer AND right reason (the three-tier notion of "understood"). */
export function isFullyCorrect(item: Item, r: ItemResponse): boolean {
  return isAnswerCorrect(item, r) && isReasonCorrect(item, r);
}

/** Misconception ids this single response expresses (answer tag, reason tag, free-text detection). */
export function expressedMisconceptions(item: Item, r: ItemResponse): string[] {
  const out = new Set<string>();
  const ans = item.answers.find((o) => o.id === r.answerId);
  if (ans?.misconceptionId) out.add(ans.misconceptionId);
  if (r.reasonId === 'other') {
    if (r.reasonMisconceptionId) out.add(r.reasonMisconceptionId);
  } else {
    const rea = item.reasons.find((o) => o.id === r.reasonId);
    if (rea?.misconceptionId) out.add(rea.misconceptionId);
  }
  return [...out];
}

/** Pure per-response classification (see ResponseClass docs in types.ts). */
export function classifyResponse(item: Item, r: ItemResponse): ResponseClass {
  const answerCorrect = isAnswerCorrect(item, r);
  const reasonCorrect = isReasonCorrect(item, r);
  const confident = r.confidence >= 3;
  if (answerCorrect && reasonCorrect) return confident ? 'mastery' : 'fragile';
  if (answerCorrect) return 'false-positive';
  const tiedToMc = expressedMisconceptions(item, r).length > 0;
  return tiedToMc && confident ? 'misconception' : 'gap';
}

/** Probe items only (excludes transfer-only items), in content order. */
export function probeItems(domain: Domain): Item[] {
  return domain.items.filter((i) => !i.transferOnly);
}

/** Transitive set of concepts that depend on any of `conceptIds` (not including them). */
export function downstreamConcepts(domain: Domain, conceptIds: string[]): string[] {
  const children = new Map<string, string[]>();
  for (const c of domain.concepts) {
    for (const p of c.prerequisites) {
      const list = children.get(p);
      if (list) list.push(c.id);
      else children.set(p, [c.id]);
    }
  }
  const start = new Set(conceptIds);
  const seen = new Set<string>();
  const stack = [...conceptIds];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const child of children.get(cur) ?? []) {
      if (!seen.has(child) && !start.has(child)) {
        seen.add(child);
        stack.push(child);
      }
    }
  }
  // Stable output: domain declaration order.
  return domain.concepts.map((c) => c.id).filter((id) => seen.has(id));
}

/** Concept ids an item draws on: primary concept first, then `alsoTests` (deduped). */
export function itemConceptIds(item: Item): string[] {
  return [...new Set([item.conceptId, ...(item.alsoTests ?? [])])];
}
