/**
 * Report view-model: pure derivations from a SavedSession + its Domain.
 * Kept free of React so it can be unit-tested and reused by the Sessions list.
 */
import type { Concept, Domain, Item, Misconception, Option } from '../../content/schema';
import { classifyResponse, downstreamConcepts } from '../../engine';
import type { CalibrationBin, Confidence, ItemResponse, ResponseClass, RootCause } from '../../engine/types';
import type { SavedSession } from '../../state/store';

export const CLASS_ORDER: ResponseClass[] = ['mastery', 'fragile', 'false-positive', 'misconception', 'gap'];

/** A text glyph per class so color is never the only signal. */
export const CLASS_GLYPH: Record<ResponseClass, string> = {
  mastery: '✓',
  fragile: '~',
  'false-positive': '!',
  misconception: '✕',
  gap: '?',
};

/** One-line plain-language meaning of each class. */
export const CLASS_MEANING: Record<ResponseClass, string> = {
  mastery: 'Right answer, right reason, and you knew it.',
  fragile: 'Right answer and reason, but you weren’t sure — the idea is there, it just needs roots.',
  'false-positive': 'Right answer for a different reason. A normal test counts this as correct.',
  misconception: 'A confident answer built on a sensible-but-different idea.',
  gap: 'Not there yet, and not tied to a specific idea — a foundation to grow.',
};

export const CONFIDENCE_WORDS: Record<Confidence, string> = {
  1: 'Just guessing',
  2: 'Unsure',
  3: 'Fairly sure',
  4: 'Certain',
};

/** Ideal accuracy for each confidence level (the calibration diagonal). */
export const IDEAL_ACCURACY: Record<Confidence, number> = { 1: 0.25, 2: 0.5, 3: 0.75, 4: 1 };

/** Guards the report against malformed or outdated stored data. */
export function isRenderableSession(s: SavedSession | undefined): s is SavedSession {
  const d = s?.diagnosis;
  return (
    !!s &&
    Array.isArray(s.responses) &&
    !!d &&
    typeof d.concepts === 'object' &&
    typeof d.misconceptions === 'object' &&
    Array.isArray(d.rootCauses) &&
    Array.isArray(d.classified) &&
    Array.isArray(d.calibration) &&
    typeof d.traditionalScore === 'number' &&
    typeof d.understandingScore === 'number'
  );
}

/** Content placeholders ("TODO") and empty strings are not shown to learners. */
export function hasText(s: string | undefined | null): s is string {
  return !!s && s.trim().length > 0 && !/^todo\b/i.test(s.trim());
}

export function pct(p: number): string {
  return `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
}

/** Strip RichText markers for one-line previews. */
export function plain(s: string): string {
  return s
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncate(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…';
}

export type MasteryBand = 'solid' | 'growing' | 'notyet';

export function masteryBand(p: number): MasteryBand {
  if (p >= 0.8) return 'solid';
  if (p >= 0.5) return 'growing';
  return 'notyet';
}

export const BAND_META: Record<MasteryBand, { label: string; short: string; hex: string; css: string }> = {
  solid: { label: 'Solid', short: 'Solid', hex: '#3f8f5a', css: 'var(--c-mastery)' },
  growing: { label: 'Still growing', short: 'Growing', hex: '#d99a2b', css: 'var(--c-fragile)' },
  notyet: { label: 'Not rooted yet', short: 'Not yet', hex: '#7a8a99', css: 'var(--c-gap)' },
};

export interface ReviewRow {
  index: number;
  item: Item;
  response: ItemResponse;
  cls: ResponseClass;
  answer?: Option;
  reason?: Option;
  correctAnswer?: Option;
  correctReason?: Option;
  /** Misconception the learner's answer or reason points to, if any. */
  misconception?: Misconception;
}

export function buildReview(domain: Domain, session: SavedSession): ReviewRow[] {
  const clsById = new Map(session.diagnosis.classified.map((c) => [c.itemId, c.cls]));
  const rows: ReviewRow[] = [];
  session.responses.forEach((r) => {
    const item = domain.items.find((i) => i.id === r.itemId);
    if (!item) return; // content changed since this session — skip gracefully
    const answer = item.answers.find((o) => o.id === r.answerId);
    const reason = r.reasonId === 'other' ? undefined : item.reasons.find((o) => o.id === r.reasonId);
    const mcId = (r.reasonId === 'other' ? r.reasonMisconceptionId : reason?.misconceptionId) ?? answer?.misconceptionId;
    rows.push({
      index: rows.length + 1,
      item,
      response: r,
      cls: clsById.get(item.id) ?? classifyResponse(item, r),
      answer,
      reason,
      correctAnswer: item.answers.find((o) => o.correct),
      correctReason: item.reasons.find((o) => o.correct),
      misconception: mcId ? domain.misconceptions.find((m) => m.id === mcId) : undefined,
    });
  });
  return rows;
}

export function classCounts(rows: ReviewRow[]): Record<ResponseClass, number> {
  const out: Record<ResponseClass, number> = { mastery: 0, fragile: 0, 'false-positive': 0, misconception: 0, gap: 0 };
  for (const r of rows) out[r.cls]++;
  return out;
}

/**
 * Headline counts, taken from the engine's diagnosis (so they always match the big numbers,
 * even if some items have since been removed from the question bank).
 */
export function headlineCounts(session: SavedSession): { n: number; correct: number; understood: number; falsePositives: number } {
  const d = session.diagnosis;
  const n = d.classified.length || session.responses.length;
  return {
    n,
    correct: Math.round(d.traditionalScore * n),
    understood: Math.round(d.understandingScore * n),
    falsePositives: d.falsePositives,
  };
}

/** Class counts from the diagnosis (falls back to the review rows). */
export function diagnosisClassCounts(session: SavedSession, rows: ReviewRow[]): Record<ResponseClass, number> {
  const out: Record<ResponseClass, number> = { mastery: 0, fragile: 0, 'false-positive': 0, misconception: 0, gap: 0 };
  const src = session.diagnosis.classified.length ? session.diagnosis.classified : rows.map((r) => ({ cls: r.cls }));
  for (const c of src) out[c.cls]++;
  return out;
}

/** Share of responses the learner flagged as a guess or unsure (confidence 1–2). */
export function guessShare(session: SavedSession): number {
  const n = session.responses.length;
  return n ? session.responses.filter((r) => r.confidence <= 2).length / n : 0;
}

/** The one-sentence explanation of the grade/understanding gap. */
export function gapSentence(session: SavedSession, rows: ReviewRow[]): string {
  const { n, correct, falsePositives: fpN } = headlineCounts(session);
  // Most answers flagged as guesses: read them as gaps to grow, not firmly held ideas.
  const guessy = n > 0 && guessShare(session) >= 0.6;
  const guessNote = guessy ? ' You flagged most answers as guesses, so Taproot reads these as gaps to grow rather than firmly held ideas.' : '';
  if (fpN > 0) {
    const fpRows = rows.filter((r) => r.cls === 'false-positive');
    // "Rested on a misconception" only when the learner was actually sure of it.
    const fpGuessed = fpRows.length > 0 && fpRows.every((r) => r.response.confidence <= 2);
    const allMc = fpRows.length === fpN && fpRows.every((r) => !!r.misconception) && !fpGuessed;
    const what = allMc ? (fpN === 1 ? 'a misconception' : 'misconceptions') : fpN === 1 ? 'a reason that doesn’t hold up' : 'reasons that don’t hold up';
    const total = Math.max(correct, fpN);
    return `${fpN} of your ${total} correct answer${total === 1 ? '' : 's'} rested on ${what} — a normal test would have marked ${fpN === 1 ? 'it' : 'them'} right.${guessNote}`;
  }
  if (!n) return 'No answers were recorded in this session.';
  if (correct === 0) return `No answers landed this time — which tells us exactly where to start growing.${guessNote}`;
  if (correct === n) return `All ${n} answers were right, and every one came with sound reasoning — here your grade tells the truth.`;
  return `Every one of your ${correct} correct answer${correct === 1 ? '' : 's'} came with sound reasoning — here your grade tells the truth.${guessNote}`;
}

export interface RootCauseView {
  rank: number;
  cause: RootCause;
  title: string;
  misconception?: Misconception;
  concept?: Concept;
  /** Concepts this root holds back (direct + downstream), most foundational first. */
  blocked: Concept[];
  /** Concept the root is drawn on in the tree. */
  anchorConceptId?: string;
  evidence: ReviewRow[];
  /** Misconception id to open in the repair flow (gap causes borrow the nearest related one). */
  repairTarget?: string;
  /** For a gap with no likely related misconception: a conflict lab on the same ideas to explore. */
  relatedLabId?: string;
  repaired: boolean;
  repairStarted: boolean;
}

/** The most foundational concept a misconception blocks — where its rot is drawn. */
export function anchorConcept(m: Misconception, depths: Map<string, number>): string | undefined {
  const ids = m.conceptIds.filter((id) => depths.has(id));
  if (!ids.length) return undefined;
  return ids.reduce((best, id) => ((depths.get(id) ?? 0) < (depths.get(best) ?? 0) ? id : best), ids[0]);
}

export function buildRootCauses(
  domain: Domain,
  session: SavedSession,
  rows: ReviewRow[],
  depths: Map<string, number>,
): RootCauseView[] {
  const d = session.diagnosis;
  const conceptById = new Map(domain.concepts.map((c) => [c.id, c]));
  const byDepth = (a: Concept, b: Concept) => (depths.get(a.id) ?? 0) - (depths.get(b.id) ?? 0);
  return d.rootCauses.map((cause, i) => {
    const evidence = rows.filter((r) => cause.evidence.includes(r.item.id));
    if (cause.kind === 'misconception') {
      const m = domain.misconceptions.find((x) => x.id === cause.id);
      const blockedIds = new Set([...(m?.conceptIds ?? []), ...cause.blocks]);
      const rec = session.repairs[cause.id];
      return {
        rank: i + 1,
        cause,
        title: m?.name ?? cause.id,
        misconception: m,
        blocked: [...blockedIds].map((id) => conceptById.get(id)).filter((c): c is Concept => !!c).sort(byDepth),
        anchorConceptId: m ? anchorConcept(m, depths) : undefined,
        evidence,
        repairTarget: m ? m.id : undefined,
        repaired: !!rec?.transferPassed,
        repairStarted: !!rec && !rec.transferPassed,
      };
    }
    const concept = conceptById.get(cause.id);
    const blockedIds = new Set([cause.id, ...cause.blocks]);
    // A gap borrows the most likely misconception on this concept (or what it unlocks).
    const near = new Set([cause.id, ...downstreamConcepts(domain, [cause.id])]);
    const related = domain.misconceptions
      .filter((m) => m.conceptIds.some((c) => near.has(c)))
      .map((m) => ({ m, p: d.misconceptions[m.id] ?? 0, direct: m.conceptIds.includes(cause.id) ? 1 : 0 }))
      .filter((x) => x.p >= 0.25)
      .sort((a, b) => b.direct - a.direct || b.p - a.p);
    const target = related[0]?.m.id;
    const rec = target ? session.repairs[target] : undefined;
    // Nothing likely enough to "repair"? Offer a hands-on lab on the same ideas instead.
    const labMc = target
      ? undefined
      : domain.misconceptions
          .filter((m) => m.labId && m.conceptIds.some((c) => near.has(c)))
          .sort((a, b) => (b.conceptIds.includes(cause.id) ? 1 : 0) - (a.conceptIds.includes(cause.id) ? 1 : 0) || b.prevalence - a.prevalence)[0];
    return {
      rank: i + 1,
      cause,
      title: concept ? `Foundation: ${concept.name}` : cause.id,
      concept,
      blocked: [...blockedIds].map((id) => conceptById.get(id)).filter((c): c is Concept => !!c).sort(byDepth),
      anchorConceptId: concept?.id,
      evidence,
      repairTarget: target,
      relatedLabId: labMc?.labId,
      repaired: !!rec?.transferPassed,
      repairStarted: !!rec && !rec.transferPassed,
    };
  });
}

export interface CalibrationSummary {
  bins: (CalibrationBin & { label: string; ideal: number })[];
  sentence: string;
  advice: string;
  /** Overall direction of miscalibration. */
  tendency: 'over' | 'under' | 'good' | 'none';
}

export function summarizeCalibration(bins: CalibrationBin[]): CalibrationSummary {
  const full = ([1, 2, 3, 4] as Confidence[]).map((c) => {
    const b = bins.find((x) => x.confidence === c) ?? { confidence: c, n: 0, accuracy: 0 };
    return { ...b, label: CONFIDENCE_WORDS[c], ideal: IDEAL_ACCURACY[c] };
  });
  const used = full.filter((b) => b.n > 0);
  if (!used.length) return { bins: full, sentence: 'No confidence ratings were recorded.', advice: '', tendency: 'none' };

  const top = [...used].sort((a, b) => b.confidence - a.confidence)[0];
  const k = Math.round(top.accuracy * top.n);
  const sentence = `When you said “${top.label}”, you were fully right ${pct(top.accuracy)} of the time (${k} of ${top.n}).`;

  const n = used.reduce((s, b) => s + b.n, 0);
  const bias = used.reduce((s, b) => s + b.n * (b.ideal - b.accuracy), 0) / n;
  let tendency: CalibrationSummary['tendency'] = 'good';
  if (bias > 0.15) tendency = 'over';
  else if (bias < -0.15) tendency = 'under';

  const lowRight = used.filter((b) => b.confidence <= 2 && b.accuracy >= 0.6);
  let advice: string;
  if (top.confidence <= 2 && !lowRight.length)
    advice =
      'You told us honestly when you weren’t sure — that matters. It lets Taproot treat these as gaps to grow, not firmly held ideas. As ideas take root, your confidence will have something solid to stand on.';
  else if (tendency === 'over' && top.confidence >= 3)
    advice =
      'Feeling sure but landing wrong is the signature of a misconception: the idea works so well in everyday life that it feels certain. That is exactly what the repairs below target.';
  else if (tendency === 'under' || lowRight.length)
    advice = 'You know more than you think — some of your “unsure” answers were fully right. Repairs will help that knowledge take root.';
  else advice = 'Your confidence tracks your understanding well. Knowing what you know is a real skill.';
  return { bins: full, sentence, advice, tendency };
}

/** Concepts with P(mastered) ≥ 0.8, strongest first. */
export function strengths(domain: Domain, session: SavedSession): { concept: Concept; p: number }[] {
  return domain.concepts
    .map((concept) => ({ concept, p: session.diagnosis.concepts[concept.id] ?? 0 }))
    .filter((x) => x.p >= 0.8)
    .sort((a, b) => b.p - a.p);
}

/** Items answered that bear on a concept (primary or "also tests"). */
export function evidenceForConcept(rows: ReviewRow[], conceptId: string): ReviewRow[] {
  return rows.filter((r) => r.item.conceptId === conceptId || r.item.alsoTests?.includes(conceptId));
}

/** Repair progress over misconception root causes. */
export function repairProgress(session: SavedSession): { repaired: number; total: number } {
  const ids = session.diagnosis.rootCauses.filter((r) => r.kind === 'misconception').map((r) => r.id);
  return { repaired: ids.filter((id) => session.repairs[id]?.transferPassed).length, total: ids.length };
}

export function formatDate(ts: number, withTime = false): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      ...(withTime ? { timeStyle: 'short' } : {}),
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toDateString();
  }
}

export function isoDate(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Teacher export (CONTRACTS §5). */
export function exportPayload(session: SavedSession, studentName?: string) {
  const name = studentName?.trim();
  return { format: 'taproot-session/v1' as const, ...(name ? { studentName: name } : {}), session };
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
