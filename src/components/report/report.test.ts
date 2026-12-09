import { describe, expect, it } from 'vitest';
import { DOMAINS } from '../../content';
import type { Concept } from '../../content/schema';
import { forcesFixture } from '../../engine/fixtures';
import { simulateDemo, rankDemoMisconceptions } from '../../state/demo';
import type { SavedSession } from '../../state/store';
import {
  buildReview,
  buildRootCauses,
  diagnosisClassCounts,
  exportPayload,
  gapSentence,
  hasText,
  headlineCounts,
  masteryBand,
  summarizeCalibration,
} from './model';
import { ancestorsOf, chooseSplit, computeDepths, descendantsOf, layoutTree, wrapLabel } from './treeLayout';

const C = (id: string, prerequisites: string[] = []): Concept => ({ id, name: id, summary: '', prerequisites, gradeBand: '' });

describe('tree layout', () => {
  it('computes longest-path depths and survives cycles', () => {
    const d = computeDepths([C('a'), C('b', ['a']), C('c', ['a', 'b']), C('x', ['y']), C('y', ['x'])]);
    expect(d.get('a')).toBe(0);
    expect(d.get('b')).toBe(1);
    expect(d.get('c')).toBe(2);
    expect(Number.isFinite(d.get('x'))).toBe(true);
  });

  it('balances roots and canopy, ties favouring roots', () => {
    expect(chooseSplit([2, 6, 2, 1, 2, 1])).toBe(1);
    expect(chooseSplit([1, 2, 5, 4, 1])).toBe(2);
    expect(chooseSplit([2, 2, 1, 1, 3, 1, 1])).toBe(3);
  });

  for (const domain of DOMAINS) {
    it(`lays out ${domain.id}: roots below ground, canopy above, no overlapping nodes`, () => {
      const L = layoutTree(domain.concepts);
      expect(L.nodes).toHaveLength(domain.concepts.length);
      for (const n of L.nodes) {
        expect(n.x).toBeGreaterThanOrEqual(0);
        expect(n.x).toBeLessThanOrEqual(L.width);
        if (n.underground) expect(n.y).toBeGreaterThan(L.groundY);
        else expect(n.y).toBeLessThan(L.groundY);
        // Every prerequisite sits lower in the picture than what it supports.
        for (const p of n.concept.prerequisites) expect(L.byId.get(p)!.y).toBeGreaterThan(n.y);
      }
      // Foundational concepts are underground.
      for (const n of L.nodes.filter((x) => x.depth === 0)) expect(n.underground).toBe(true);
      // Nodes in the same row keep a readable gap.
      for (const layer of L.layers) {
        const xs = layer.map((id) => L.byId.get(id)!.x).sort((a, b) => a - b);
        for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(100);
      }
      const edgeCount = domain.concepts.reduce((s, c) => s + c.prerequisites.length, 0);
      expect(L.edges).toHaveLength(edgeCount);
      for (const e of L.edges) for (const d of e.paths) expect(d).not.toMatch(/NaN/);
    });
  }

  it('finds ancestors and descendants', () => {
    const cs = [C('a'), C('b', ['a']), C('c', ['b']), C('d')];
    expect([...ancestorsOf(cs, 'c')].sort()).toEqual(['a', 'b']);
    expect([...descendantsOf(cs, 'a')].sort()).toEqual(['b', 'c']);
  });

  it('wraps labels, preferring to break before a parenthetical', () => {
    expect(wrapLabel("Newton's 2nd law (F = ma)", 17)).toEqual(["Newton's 2nd law", '(F = ma)']);
    expect(wrapLabel('Short', 17)).toEqual(['Short']);
    const long = wrapLabel('A very long concept name that keeps going and going', 12, 2);
    expect(long).toHaveLength(2);
    expect(long[1].endsWith('…')).toBe(true);
  });
});

describe('report model', () => {
  it('hides placeholder text and bands mastery', () => {
    expect(hasText('TODO')).toBe(false);
    expect(hasText('  ')).toBe(false);
    expect(hasText('Real words')).toBe(true);
    expect(masteryBand(0.85)).toBe('solid');
    expect(masteryBand(0.6)).toBe('growing');
    expect(masteryBand(0.2)).toBe('notyet');
  });

  it('summarizes calibration in plain language', () => {
    const s = summarizeCalibration([
      { confidence: 4, n: 5, accuracy: 0.4 },
      { confidence: 3, n: 2, accuracy: 0.5 },
      { confidence: 1, n: 1, accuracy: 0 },
    ]);
    expect(s.sentence).toBe('When you said “Certain”, you were fully right 40% of the time (2 of 5).');
    expect(s.tendency).toBe('over');
    expect(s.bins).toHaveLength(4);
  });

  it('builds a coherent report from a real demo run on a realistic domain', () => {
    const domain = forcesFixture();
    const run = simulateDemo(domain);
    const session: SavedSession = {
      id: 'demo_test',
      domainId: 'physics',
      createdAt: 0,
      responses: run.responses,
      diagnosis: run.diagnosis,
      repairs: {},
    };
    const rows = buildReview(domain, session);
    expect(rows).toHaveLength(run.responses.length);
    const counts = diagnosisClassCounts(session, rows);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(run.responses.length);
    const h = headlineCounts(session);
    expect(h.correct - h.understood).toBe(h.falsePositives);
    expect(gapSentence(session, rows)).toMatch(/correct answer/);

    const roots = buildRootCauses(domain, session, rows, computeDepths(domain.concepts));
    expect(roots.length).toBe(run.diagnosis.rootCauses.length);
    for (const r of roots) {
      expect(r.anchorConceptId).toBeTruthy();
      expect(r.blocked.length).toBeGreaterThan(0);
    }
    // The demo is chosen to be illustrative: hidden misconceptions + at least one false positive.
    expect(run.truth.misconceptions.length).toBeGreaterThanOrEqual(2);
    expect(run.diagnosis.falsePositives).toBeGreaterThanOrEqual(1);
    const found = run.truth.misconceptions.filter((id) => roots.some((r) => r.cause.id === id));
    expect(found.length).toBeGreaterThanOrEqual(2);
  });

  it('is deterministic and ranks detectable, prevalent misconceptions first', () => {
    const domain = forcesFixture();
    const a = simulateDemo(domain);
    const b = simulateDemo(domain);
    expect(a.responses).toEqual(b.responses);
    expect(a.truth).toEqual(b.truth);
    const ranked = rankDemoMisconceptions(domain);
    expect(ranked[0]).toBe('f.mc.bigger-pushes'); // highest prevalence (0.65)
  });

  it('reads mostly-guessed answers as gaps, not misconceptions', () => {
    const domain = DOMAINS.find((d) => d.id === 'physics')!;
    const items = domain.items.filter((it) => !it.transferOnly).slice(0, 4);
    // Right answer + misconception-tagged reason (a false positive), but flagged as a guess.
    const responses = items.map((it) => ({
      itemId: it.id,
      answerId: it.answers.find((o) => o.correct)!.id,
      reasonId: (it.reasons.find((o) => o.misconceptionId) ?? it.reasons.find((o) => !o.correct)!).id,
      confidence: 1 as const,
    }));
    const session: SavedSession = {
      id: 's_guess',
      domainId: 'physics',
      createdAt: 0,
      responses,
      diagnosis: {
        domainId: 'physics',
        concepts: {},
        misconceptions: {},
        rootCauses: [],
        classified: responses.map((r) => ({ itemId: r.itemId, cls: 'false-positive' as const })),
        traditionalScore: 1,
        understandingScore: 0,
        calibration: [{ confidence: 1, n: 4, accuracy: 0 }],
        falsePositives: 4,
        calibrationError: 0,
      },
      repairs: {},
    };
    const sentence = gapSentence(session, buildReview(domain, session));
    expect(sentence).not.toMatch(/misconception/);
    expect(sentence).toMatch(/guesses/);
    expect(summarizeCalibration(session.diagnosis.calibration).advice).toMatch(/honestly/);
  });

  it('offers a related lab for a foundation gap with nothing likely to repair', () => {
    const domain = DOMAINS.find((d) => d.id === 'biology')!;
    const gapId = domain.concepts.find((c) => c.prerequisites.length === 0)!.id;
    const session: SavedSession = {
      id: 's_gap',
      domainId: 'biology',
      createdAt: 0,
      responses: [],
      diagnosis: {
        domainId: 'biology',
        concepts: {},
        misconceptions: Object.fromEntries(domain.misconceptions.map((m) => [m.id, 0.05])),
        rootCauses: [{ kind: 'gap', id: gapId, probability: 0.7, blocks: [], score: 1, evidence: [] }],
        classified: [],
        traditionalScore: 0,
        understandingScore: 0,
        calibration: [],
        falsePositives: 0,
        calibrationError: 0,
      },
      repairs: {},
    };
    const [root] = buildRootCauses(domain, session, [], computeDepths(domain.concepts));
    expect(root.repairTarget).toBeUndefined();
    expect(root.relatedLabId).toMatch(/^lab\.bio\./);
  });

  it('exports the teacher format from CONTRACTS §5', () => {
    const session = { id: 's1' } as SavedSession;
    expect(exportPayload(session, '  Sam ')).toEqual({ format: 'taproot-session/v1', studentName: 'Sam', session });
    expect(exportPayload(session, '   ')).toEqual({ format: 'taproot-session/v1', session });
  });
});
