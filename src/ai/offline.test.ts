import { describe, expect, it } from 'vitest';
import { analyzeTeachBack, classifyReasonOffline, sproutOpeningOffline, sproutReplyOffline, type OfflineTurn } from './offline';
import { matchPattern, normalizeForCompare, safeRe } from './text';
import type { SproutContext, SproutTurn } from './types';
import { domain, heavier, impetus, items } from './fixtures';

const ctx: SproutContext = { domain, misconception: impetus };
const ctxHeavy: SproutContext = { domain, misconception: heavier };

/** Drive a whole conversation through the offline engine, like the UI would. */
function converse(c: SproutContext, inputs: string[], opts: Parameters<typeof sproutReplyOffline>[3] = {}) {
  const history: SproutTurn[] = [{ role: 'sprout', text: sproutOpeningOffline(c) }];
  const turns: OfflineTurn[] = [];
  for (const text of inputs) {
    const r = sproutReplyOffline(c, history, text, opts);
    history.push({ role: 'learner', text }, { role: 'sprout', text: r.reply });
    turns.push(r);
  }
  return { history, turns, last: turns[turns.length - 1] };
}

function sentenceCount(s: string): number {
  // Count sentence-ending punctuation outside of quotes.
  const unquoted = s.replace(/“[^”]*”/g, 'Q');
  return (unquoted.match(/[.!?…]+(\s|$)/g) ?? []).length;
}

describe('safeRe', () => {
  it('compiles case-insensitive patterns and never throws on bad sources', () => {
    expect(safeRe('friction').test('FRICTION matters')).toBe(true);
    expect(() => safeRe('(unclosed')).not.toThrow();
    expect(safeRe('(unclosed').test('anything (unclosed')).toBe(false);
  });
});

describe('negation-aware matching', () => {
  it('ignores negated key ideas', () => {
    expect(matchPattern('keeps? (on )?moving', 'it does not keep moving').negated).toBe(true);
    expect(matchPattern('keeps? (on )?moving', "it won't keep moving").negated).toBe(true);
    expect(matchPattern('keeps? (on )?moving', 'with no friction it keeps moving').negated).toBe(false);
    expect(matchPattern('keeps? (on )?moving', "if you don't push it, it keeps moving").negated).toBe(false);
  });

  it('ignores negated, attributed or rejected misconception statements', () => {
    expect(analyzeTeachBack(heavier, 'Heavier objects fall faster').flagged).toBe(true);
    expect(analyzeTeachBack(heavier, "Heavier objects don't fall faster").flagged).toBe(false);
    expect(analyzeTeachBack(heavier, "It's a myth that heavy things fall faster").flagged).toBe(false);
    expect(analyzeTeachBack(heavier, 'You think heavier balls hit the ground first, but no').flagged).toBe(false);
    expect(analyzeTeachBack(heavier, 'That heavier things fall faster is wrong').flagged).toBe(false);
    expect(analyzeTeachBack(heavier, "It's a myth that heavy things fall faster").rejected).toBe(true);
  });

  it('keeps negation that is part of the pattern itself', () => {
    // "won'?t stop" is a key idea whose pattern already contains the negation.
    expect(analyzeTeachBack(impetus, "the puck won't stop on ice").ideas).toContain('k-keeps');
  });
});

describe('sproutOpening', () => {
  it('voices the misconception and is deterministic', () => {
    const a = sproutOpeningOffline(ctx);
    expect(a).toContain(impetus.studentVoice.replace(/\.$/, ''));
    expect(a).toBe(sproutOpeningOffline(ctx));
    expect(a).toMatch(/Sprout/);
  });
});

describe('coverage', () => {
  it('accumulates key ideas cumulatively across learner turns', () => {
    const { turns } = converse(ctx, [
      'Things only stop because of friction.',
      'hmm',
      'On ice the puck keeps sliding at the same speed.',
    ]);
    expect(turns[0].coveredKeyIdeas).toEqual(['k-friction']);
    expect(turns[0].newlyCovered).toEqual(['k-friction']);
    expect(turns[1].coveredKeyIdeas).toEqual(['k-friction']); // monotonic: nothing lost
    expect(turns[2].coveredKeyIdeas).toEqual(['k-keeps', 'k-friction']); // in keyIdeas order
    expect(turns[2].understood).toBe(false);
  });

  it('merges prior coverage (e.g. from Claude) monotonically', () => {
    const r = sproutReplyOffline(ctx, [{ role: 'sprout', text: sproutOpeningOffline(ctx) }], 'hmm', { priorCovered: ['k-change', 'bogus'] });
    expect(r.coveredKeyIdeas).toEqual(['k-change']);
  });

  it('does not double-count when the UI already appended the learner message to history', () => {
    const opening: SproutTurn = { role: 'sprout', text: sproutOpeningOffline(ctx) };
    const msg = 'idk';
    const a = sproutReplyOffline(ctx, [opening], msg);
    const b = sproutReplyOffline(ctx, [opening, { role: 'learner', text: msg }], msg);
    expect(b).toEqual(a);
  });

  it('grows proportionally to coverage and reaches 4 only when understood', () => {
    const { turns } = converse(ctx, ['friction slows it down', 'it keeps moving forever', 'a force changes its motion']);
    expect(turns.map((t) => t.growth)).toEqual([1, 3, 4]);
    expect(turns.every((t, i) => i === 0 || t.growth >= turns[i - 1].growth)).toBe(true);
  });
});

describe('misconception detection & conflict', () => {
  it('flags the misconception in the latest message and raises a conflict', () => {
    const { last } = converse(ctx, ['The force from the push runs out, so it stops.']);
    expect(last.misconceptionDetected).toBe(true);
    expect(last.move).toBe('conflict');
    expect(last.understood).toBe(false);
    expect(last.reply).toMatch(/\b(agree|think so too|right all along|thought too|not just me|favorite idea)\b/i);
    expect(last.reply).toMatch(/but/i);
  });

  it('uses what the experiment showed when lab info is available', () => {
    const { last } = converse(ctx, ['the push wears off'], { lab: { observation: 'The puck kept gliding at the same speed until it hit the wall.' } });
    expect(last.move).toBe('conflict');
    expect(last.reply).toMatch(/experiment/i);
    expect(last.reply).toMatch(/puck kept gliding/);
  });

  it('treats agreeing with Sprout’s opening as endorsing the misconception', () => {
    const { last } = converse(ctx, ['yeah you are right']);
    expect(last.misconceptionDetected).toBe(true);
    expect(last.move).toBe('conflict');
  });

  it('only flags the LATEST message (earlier flags do not stick)', () => {
    const { turns } = converse(ctx, ['you need a push to keep it moving', 'friction slows it down']);
    expect(turns[0].misconceptionDetected).toBe(true);
    expect(turns[1].misconceptionDetected).toBe(false);
    expect(turns[1].move).toBe('paraphrase');
  });

  it('responds to a rejection of the misconception with curiosity, not a flag', () => {
    const { last } = converse(ctxHeavy, ["It's a myth that heavy things fall faster"]);
    expect(last.misconceptionDetected).toBe(false);
    expect(last.move).toBe('deny');
  });
});

describe('understood state', () => {
  it('celebrates once every key idea is covered without the misconception', () => {
    const { last, turns } = converse(ctx, [
      'Things only stop because of friction.',
      'On ice it keeps sliding at the same speed.',
      'You only need a force to change the speed or direction.',
    ]);
    expect(last.understood).toBe(true);
    expect(last.growth).toBe(4);
    expect(last.move).toBe('celebrate');
    expect(last.coveredKeyIdeas).toHaveLength(3);
    expect(turns[1].move).toBe('paraphrase');
    expect(last.reply).toMatch(/get it|got it/i);
  });

  it('is not understood when the latest message re-expresses the misconception', () => {
    const { last } = converse(ctx, [
      'friction slows it',
      'it keeps moving at the same speed',
      'a force is needed to change its motion',
      'but honestly it still needs a push to keep moving',
    ]);
    expect(last.coveredKeyIdeas).toHaveLength(3);
    expect(last.misconceptionDetected).toBe(true);
    expect(last.understood).toBe(false);
    expect(last.growth).toBe(3);
    expect(last.move).toBe('relapse');
  });

  it('covering everything in one message while ALSO stating the misconception is not understood', () => {
    const { last } = converse(ctx, ['Friction slows it, it keeps moving at the same speed and a force changes its motion, but the push runs out']);
    expect(last.coveredKeyIdeas).toHaveLength(3);
    expect(last.understood).toBe(false);
    expect(last.move).toBe('mixed');
  });

  it('keeps chatting warmly after understanding (and stays understood)', () => {
    const { last } = converse(ctx, ['friction slows it', 'it keeps moving forever', 'a force changes its motion', 'yay', 'bye']);
    expect(last.understood).toBe(true);
    expect(last.move).toBe('post-understood');
  });
});

describe('reply policy for unproductive turns', () => {
  it('escalates hints: bridge, then cloze, then the full statement', () => {
    const { turns } = converse(ctx, ['it is about energy', 'something with energy maybe', 'energy goes away I guess', 'the energy thing again']);
    const moves = turns.map((t) => t.move);
    expect(moves[0]).toMatch(/scaffold|near-miss/);
    expect(moves.slice(1)).toEqual(['hint-bridge', 'hint-cloze', 'hint-statement']);
    expect(turns[1].reply).toContain('air-hockey');
    expect(turns[3].reply).toContain('An object keeps moving at a constant velocity unless a net force acts on it.');
  });

  it('asks about uncovered ideas after a paraphrase, never about covered ones', () => {
    const { turns } = converse(ctx, ['friction slows things down']);
    expect(turns[0].move).toBe('paraphrase');
    expect(turns[0].targetIdeaId).toBe('k-keeps');
    expect(turns[0].reply).toMatch(/\?$/);
  });
});

describe('short / idk / off-topic inputs', () => {
  const kind = (s: string) => expect(s).not.toMatch(/\b(wrong|stupid|dumb|bad|incorrect)\b/i);

  it.each([
    ['', 'nudge-empty'],
    ['   ', 'nudge-empty'],
    ['asdfghjkl', 'nudge-empty'],
    ['ok', 'nudge-short'],
    ['hmm', 'nudge-short'],
    ['idk', 'idk'],
    ["I don't know", 'idk'],
    ['I like pizza and video games and football', 'offtopic'],
    ['this is so boring', 'frustrated'],
    ['just tell me the answer', 'asked-sprout'],
    ['what do you think?', 'asked-sprout'],
    ['why do you think that?', 'asked-sprout'],
  ])('handles %j kindly (%s)', (input, move) => {
    const { last } = converse(ctx, [input]);
    expect(last.move).toBe(move);
    expect(last.reply.trim().length).toBeGreaterThan(10);
    expect(last.misconceptionDetected).toBe(false);
    expect(last.coveredKeyIdeas).toEqual([]);
    kind(last.reply);
  });

  it('gives a hint (not just a question) when the learner says idk', () => {
    const { last } = converse(ctx, ['idk']);
    expect(last.reply).toMatch(/“/); // quotes the bridge
  });
});

describe('no repeats & determinism', () => {
  const stuck = [
    'ok', 'idk', 'hmm', 'no', 'I like pizza', 'this is stupid', 'just tell me', 'why do you think that?',
    'dunno', 'something about pushing', 'pushing', 'what happens on ice?', 'ugh', 'idk', 'no idea', 'hmm',
    'the push runs out', 'it needs a force to keep going', 'yes', 'maybe', 'lol', 'i dont know', 'whatever', 'ok',
  ];

  it('never repeats a Sprout line within a long conversation', () => {
    const { history } = converse(ctx, stuck);
    const lines = history.filter((t) => t.role === 'sprout').map((t) => normalizeForCompare(t.text));
    expect(new Set(lines).size).toBe(lines.length);
  });

  it('never repeats in a mixed, productive conversation either', () => {
    const { history } = converse(ctxHeavy, ['heavy falls faster', 'idk', 'they land at the same time', 'hmm', 'ok', 'air resistance slows feathers', 'thanks', 'bye', 'yay']);
    const lines = history.filter((t) => t.role === 'sprout').map((t) => normalizeForCompare(t.text));
    expect(new Set(lines).size).toBe(lines.length);
  });

  it('is fully deterministic', () => {
    const a = converse(ctx, stuck).history;
    const b = converse(ctx, stuck).history;
    expect(a).toEqual(b);
  });

  it('keeps lines short: at most ~3 sentences plus a quoted hint, and at most one 🌱', () => {
    const { turns } = converse(ctx, [...stuck, 'friction slows it', 'it keeps moving', 'a force changes its motion', 'bye']);
    for (const t of turns) {
      expect(sentenceCount(t.reply)).toBeLessThanOrEqual(4);
      expect(t.reply.length).toBeLessThanOrEqual(320);
      expect((t.reply.match(/🌱/gu) ?? []).length).toBeLessThanOrEqual(1);
    }
  });
});

describe('robustness to unfinished content', () => {
  it('works with placeholder (TODO) content without throwing', () => {
    const stub = {
      ...impetus,
      id: 'stub.mc',
      explanation: 'TODO',
      bridge: 'TODO',
      keyIdeas: [{ id: 'k1', statement: 'TODO', patterns: ['todo'] }],
      flagPatterns: ['todo'],
      sproutQuestions: ['TODO?'],
    };
    const c: SproutContext = { domain, misconception: stub };
    const { turns } = converse(c, ['hello', 'idk', 'something', 'hmm', 'ok']);
    for (const t of turns) expect(t.reply.length).toBeGreaterThan(5);
  });
});

describe('classifyReasonOffline', () => {
  const item = items[0];
  it('detects a misconception in free text (item-relevant first)', () => {
    const r = classifyReasonOffline(domain, item, 'because the push wears off after a while');
    expect(r.misconceptionId).toBe('test.mc.impetus');
    expect(r.correct).toBe(false);
    expect(r.confidence).toBeGreaterThan(0.6);
    expect(r.source).toBe('offline');
  });

  it('recognises correct reasoning', () => {
    const r = classifyReasonOffline(domain, item, 'no friction so nothing changes its velocity, it keeps sliding at constant speed');
    expect(r.correct).toBe(true);
    expect(r.misconceptionId).toBeUndefined();
  });

  it('returns a low-confidence unclear result for vague text', () => {
    const r = classifyReasonOffline(domain, item, 'I just guessed honestly');
    expect(r.correct).toBe(false);
    expect(r.misconceptionId).toBeUndefined();
    expect(r.confidence).toBeLessThanOrEqual(0.25);
  });

  it('does not flag a reason that rejects the misconception', () => {
    const r = classifyReasonOffline(domain, item, "it's not true that the force runs out");
    expect(r.misconceptionId).toBeUndefined();
  });
});
