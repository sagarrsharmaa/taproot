import { describe, expect, it } from 'vitest';
import { analyzeTeachBack } from '../../ai';
import { impetus } from '../../ai/fixtures';
import type { Domain, Item } from '../../content/schema';
import { bareText, detectMisconceptions, gradeTransfer, pickTransferItems, spottedKeyIdeas, stripMd } from './checks';

const item = (id: string, over: Partial<Item> = {}): Item => ({
  id,
  conceptId: 'test.inertia',
  representation: 'verbal',
  stem: 'stem',
  answers: [
    { id: 'a', text: 'right', correct: true },
    { id: 'b', text: 'wrong', correct: false, misconceptionId: impetus.id },
  ],
  reasons: [
    { id: 'a', text: 'right reason', correct: true },
    { id: 'b', text: 'mc reason', correct: false, misconceptionId: impetus.id },
    { id: 'c', text: 'other wrong reason', correct: false },
  ],
  explanation: 'because',
  ...over,
});

describe('detectMisconceptions', () => {
  it('flags an explanation that still voices the misconception', () => {
    expect(detectMisconceptions('It stopped because the force from the shove runs out.', [impetus]).map((m) => m.id)).toEqual([impetus.id]);
  });
  it('does not flag a negated statement of the misconception', () => {
    expect(detectMisconceptions('It does not need a force to keep moving; friction slows it.', [impetus])).toEqual([]);
  });
  it('does not flag a correct explanation or very short text', () => {
    expect(detectMisconceptions('No friction, so it keeps sliding at the same speed.', [impetus])).toEqual([]);
    expect(detectMisconceptions('ok', [impetus])).toEqual([]);
  });
});

describe('spottedKeyIdeas', () => {
  it('finds key ideas expressed in the text', () => {
    const ids = spottedKeyIdeas('There is no friction so it keeps sliding forever.', impetus).map((k) => k.id);
    expect(ids).toContain('k-keeps');
    expect(ids).toContain('k-friction');
  });
  it('does not credit a key idea the learner negates', () => {
    expect(spottedKeyIdeas('On the carpet it does not keep moving.', impetus).map((k) => k.id)).not.toContain('k-keeps');
  });
});

describe('explain checks agree with Sprout (normalised, negation- and attribution-aware)', () => {
  const sprout = (text: string) => analyzeTeachBack(impetus, text);
  const cases = [
    'It dosent need a force to keep moving, fricton slows it down.',
    'Things dont need a push to keep going.',
    "It's NOT because the push runs out, it stops because of friction.",
    'Sprout thinks the force runs out, but friction is what slows it down.',
    'It stopped because the force from the shove runs out.',
    'With no fricton it will keep sliding, a force is only needed to acelerate it.',
  ];
  it.each(cases)('%s', (text) => {
    expect(detectMisconceptions(text, [impetus]).length > 0).toBe(sprout(text).flagged);
    expect(spottedKeyIdeas(text, impetus).map((k) => k.id)).toEqual(sprout(text).ideas);
  });
  it('handles typos and dropped apostrophes like Sprout does', () => {
    expect(detectMisconceptions('It dosent need a force to keep moving, fricton slows it down.', [impetus])).toEqual([]);
    expect(spottedKeyIdeas('It dosent need a force to keep moving, fricton slows it down.', impetus).map((k) => k.id)).toContain('k-friction');
    expect(spottedKeyIdeas('A force is only needed to acelerate it.', impetus).map((k) => k.id)).toContain('k-change');
  });
  it('ignores a misconception that is rejected or attributed to someone else', () => {
    expect(detectMisconceptions("It's NOT because the push runs out, it stops because of friction.", [impetus])).toEqual([]);
    expect(detectMisconceptions('Sprout thinks the force runs out, but friction is what slows it down.', [impetus])).toEqual([]);
  });
});

describe('gradeTransfer', () => {
  const it1 = item('t1');
  it('passes only with right answer + right reason', () => {
    expect(gradeTransfer(it1, { itemId: 't1', answerId: 'a', reasonId: 'a', confidence: 4 }).passed).toBe(true);
    expect(gradeTransfer(it1, { itemId: 't1', answerId: 'a', reasonId: 'b', confidence: 4 }).passed).toBe(false);
    expect(gradeTransfer(it1, { itemId: 't1', answerId: 'a', reasonId: 'b', confidence: 4 }).cls).toBe('false-positive');
    expect(gradeTransfer(it1, { itemId: 't1', answerId: 'b', reasonId: 'a', confidence: 4 }).passed).toBe(false);
  });
  it('treats a written reason as passing only when judged correct and untagged', () => {
    const r = { itemId: 't1', answerId: 'a', reasonId: 'other', reasonText: 'no net force', confidence: 3 as const };
    expect(gradeTransfer(it1, r).passed).toBe(false);
    expect(gradeTransfer(it1, r, true).passed).toBe(true);
    expect(gradeTransfer(it1, { ...r, reasonMisconceptionId: impetus.id }, true).passed).toBe(false);
  });
});

describe('pickTransferItems', () => {
  const domain = {
    items: [item('seen'), item('probe'), item('transfer', { transferOnly: true }), item('other-concept', { conceptId: 'x', answers: [{ id: 'a', text: 'r', correct: true }] , reasons: [{ id: 'a', text: 'r', correct: true }] })],
  } as unknown as Domain;
  it('prefers transfer-only items, then unseen tagged items, then seen ones last', () => {
    expect(pickTransferItems(domain, impetus, ['seen']).map((i) => i.id)).toEqual(['transfer', 'probe', 'seen']);
  });
});

describe('text helpers', () => {
  it('strips markdown and trailing punctuation', () => {
    expect(stripMd('It **keeps** going\nforever.')).toBe('It keeps going forever.');
    expect(bareText('It *stops*.')).toBe('It stops');
  });
});
