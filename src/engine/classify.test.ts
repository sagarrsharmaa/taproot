import { describe, expect, it } from 'vitest';
import { classifyResponse, diagnose, downstreamConcepts, probeItems } from './index';
import type { Confidence, ItemResponse } from './types';
import { fixtureItem, forcesFixture, tinyDomain } from './fixtures';

// answers: a = misconception m1, b = correct, c = untagged
// reasons: a = misconception m1, b = untagged, c = correct
const item = fixtureItem('q', 'c1', ['m1', true, null], ['m1', null, true]);
const r = (answerId: string, reasonId: string, confidence: Confidence, extra: Partial<ItemResponse> = {}): ItemResponse => ({
  itemId: 'q',
  answerId,
  reasonId,
  confidence,
  ...extra,
});

describe('classifyResponse', () => {
  it.each([
    ['right answer + right reason, confident', r('b', 'c', 4), 'mastery'],
    ['right answer + right reason, confidence 3', r('b', 'c', 3), 'mastery'],
    ['right answer + right reason, unsure', r('b', 'c', 2), 'fragile'],
    ['right answer + right reason, guessing', r('b', 'c', 1), 'fragile'],
    ['right answer + misconception reason (false positive)', r('b', 'a', 4), 'false-positive'],
    ['right answer + untagged wrong reason (still a false positive)', r('b', 'b', 1), 'false-positive'],
    ['right answer + unverified free-text reason', r('b', 'other', 3, { reasonText: 'because' }), 'false-positive'],
    ['misconception answer, confident', r('a', 'a', 4), 'misconception'],
    ['misconception answer + correct reason, confident', r('a', 'c', 3), 'misconception'],
    ['untagged answer + misconception reason, confident', r('c', 'a', 3), 'misconception'],
    ['misconception answer, unconfident → gap', r('a', 'a', 2), 'gap'],
    ['untagged wrong answer + untagged reason, confident → gap', r('c', 'b', 4), 'gap'],
    ['wrong answer + free-text reason flagged as misconception, confident', r('c', 'other', 4, { reasonMisconceptionId: 'm1' }), 'misconception'],
    ['wrong answer + free-text reason not flagged', r('c', 'other', 4), 'gap'],
    ['unknown answer id is treated as wrong', r('zz', 'c', 4), 'gap'],
  ] as const)('%s', (_label, response, expected) => {
    expect(classifyResponse(item, response)).toBe(expected);
  });
});

describe('graph helpers', () => {
  it('downstreamConcepts is transitive, excludes the inputs and follows declaration order', () => {
    const d = tinyDomain();
    expect(downstreamConcepts(d, ['t.a'])).toEqual(['t.c', 't.d', 't.e', 't.f']);
    expect(downstreamConcepts(d, ['t.b'])).toEqual(['t.d', 't.f']);
    expect(downstreamConcepts(d, ['t.c', 't.d'])).toEqual(['t.e', 't.f']);
    expect(downstreamConcepts(d, ['t.f'])).toEqual([]);
  });

  it('probeItems excludes transfer-only items and keeps content order', () => {
    const d = tinyDomain();
    expect(probeItems(d).map((i) => i.id)).toEqual(['t.q1', 't.q2', 't.q3', 't.q4', 't.q5', 't.q6']);
  });
});

describe('three-tier summary statistics', () => {
  const d = forcesFixture();
  // f.q.inertia-1: answers [imp, OK, -], reasons [imp, OK, -]
  // f.q.third-1:   answers [bp, OK, -],  reasons [OK, bp, -]
  // f.q.mass-1:    answers [hf, OK, -],  reasons [OK, -, hf]
  // f.q.force-1:   answers [-, OK, -],   reasons [OK, -, -]
  const responses: ItemResponse[] = [
    { itemId: 'f.q.inertia-1', answerId: 'b', reasonId: 'b', confidence: 4 }, // mastery
    { itemId: 'f.q.third-1', answerId: 'b', reasonId: 'b', confidence: 4 }, // false positive
    { itemId: 'f.q.mass-1', answerId: 'a', reasonId: 'c', confidence: 3 }, // misconception
    { itemId: 'f.q.force-1', answerId: 'b', reasonId: 'a', confidence: 1 }, // fragile
    { itemId: 'not-an-item', answerId: 'a', reasonId: 'a', confidence: 4 }, // ignored
  ];
  const dx = diagnose(d, responses);

  it('classifies every known response and ignores unknown items', () => {
    expect(dx.classified).toEqual([
      { itemId: 'f.q.inertia-1', cls: 'mastery' },
      { itemId: 'f.q.third-1', cls: 'false-positive' },
      { itemId: 'f.q.mass-1', cls: 'misconception' },
      { itemId: 'f.q.force-1', cls: 'fragile' },
    ]);
  });

  it('traditional vs understanding score and false positives', () => {
    expect(dx.traditionalScore).toBeCloseTo(3 / 4);
    expect(dx.understandingScore).toBeCloseTo(2 / 4);
    expect(dx.falsePositives).toBe(1);
  });

  it('calibration bins and Brier calibration error', () => {
    expect(dx.calibration).toEqual([
      { confidence: 1, n: 1, accuracy: 1 },
      { confidence: 2, n: 0, accuracy: 0 },
      { confidence: 3, n: 1, accuracy: 0 },
      { confidence: 4, n: 2, accuracy: 0.5 },
    ]);
    // stated p: .95 (correct), .95 (wrong), .75 (wrong), .25 (correct)
    const brier = ((0.95 - 1) ** 2 + 0.95 ** 2 + 0.75 ** 2 + (0.25 - 1) ** 2) / 4;
    expect(dx.calibrationError).toBeCloseTo(brier, 10);
  });

  it('an empty session is well-defined', () => {
    const empty = diagnose(d, []);
    expect(empty.traditionalScore).toBe(0);
    expect(empty.understandingScore).toBe(0);
    expect(empty.calibrationError).toBe(0);
    expect(empty.rootCauses).toEqual([]);
    expect(Object.keys(empty.concepts)).toHaveLength(d.concepts.length);
    expect(Object.keys(empty.misconceptions)).toHaveLength(d.misconceptions.length);
    for (const m of d.misconceptions) expect(empty.misconceptions[m.id]).toBeCloseTo(m.prevalence, 1);
  });
});
