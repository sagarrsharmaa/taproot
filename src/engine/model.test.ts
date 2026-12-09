import { describe, expect, it } from 'vitest';
import type { Domain } from '../content/schema';
import type { ItemResponse } from './types';
import { DEFAULT_INFERENCE, DEFAULT_PARAMS, resolveParams } from './params';
import { compileModel, compileResponse, conceptProb, outcomeTable, samplePrior } from './model';
import { infer } from './diagnose';
import { exactMarginals } from './exact';
import { mulberry32 } from './rng';
import { fixtureConcept, fixtureItem, fixtureMisconception, forcesFixture, randomDomain, tinyDomain } from './fixtures';

const maxAbsDiff = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
};

describe('noisy-AND prior over the prerequisite DAG', () => {
  const model = compileModel(tinyDomain(), resolveParams());
  const idx = (id: string) => model.conceptIndex.get(id)!;
  const none = new Uint8Array(model.nM);

  it('roots use pRoot; children use pBase / pLeak depending on prerequisites', () => {
    const all = new Uint8Array(model.nC).fill(1);
    const noneM = new Uint8Array(model.nC);
    expect(conceptProb(model, idx('t.a'), noneM, none)).toBeCloseTo(DEFAULT_PARAMS.pRoot);
    expect(conceptProb(model, idx('t.c'), all, none)).toBeCloseTo(DEFAULT_PARAMS.pBase);
    expect(conceptProb(model, idx('t.c'), noneM, none)).toBeCloseTo(DEFAULT_PARAMS.pLeak);
    // t.d needs BOTH t.b and t.c (AND, not OR)
    const partial = new Uint8Array(model.nC);
    partial[idx('t.b')] = 1;
    expect(conceptProb(model, idx('t.d'), partial, none)).toBeCloseTo(DEFAULT_PARAMS.pLeak);
    partial[idx('t.c')] = 1;
    expect(conceptProb(model, idx('t.d'), partial, none)).toBeCloseTo(DEFAULT_PARAMS.pBase);
  });

  it('a held misconception multiplies P(mastered) of the concepts it blocks by mcPenalty', () => {
    const all = new Uint8Array(model.nC).fill(1);
    const held = new Uint8Array(model.nM);
    held[model.mcIndex.get('t.m2')!] = 1; // blocks t.d and t.f
    expect(conceptProb(model, idx('t.d'), all, held)).toBeCloseTo(DEFAULT_PARAMS.pBase * DEFAULT_PARAMS.mcPenalty);
    expect(conceptProb(model, idx('t.f'), all, held)).toBeCloseTo(DEFAULT_PARAMS.pBase * DEFAULT_PARAMS.mcPenalty);
    expect(conceptProb(model, idx('t.c'), all, held)).toBeCloseTo(DEFAULT_PARAMS.pBase);
  });

  it('topological order puts every prerequisite first', () => {
    const f = compileModel(forcesFixture(), resolveParams());
    const pos = new Map(f.topo.map((c, i) => [c, i]));
    for (let c = 0; c < f.nC; c++) for (const p of f.parents[c]) expect(pos.get(p)!).toBeLessThan(pos.get(c)!);
  });

  it('mastery decays down the graph under the prior (deep concepts are rarer)', () => {
    const m = compileModel(tinyDomain(), resolveParams());
    const ex = exactMarginals(m, []);
    expect(ex[idx('t.a')]).toBeGreaterThan(ex[idx('t.c')]);
    expect(ex[idx('t.c')]).toBeGreaterThan(ex[idx('t.d')]);
    expect(ex[idx('t.d')]).toBeGreaterThan(ex[idx('t.f')]);
    // misconceptions are roots: their prior marginal is exactly the prevalence
    tinyDomain().misconceptions.forEach((mc, i) => expect(ex[m.nC + i]).toBeCloseTo(mc.prevalence, 10));
  });

  it('ancestral samples reproduce the exact prior marginals', () => {
    const ex = exactMarginals(model, []);
    const rng = mulberry32(42);
    const freq = new Float64Array(model.nV);
    const N = 40000;
    for (let s = 0; s < N; s++) {
      const { mastered, held } = samplePrior(model, rng);
      for (let c = 0; c < model.nC; c++) freq[c] += mastered[c];
      for (let mm = 0; mm < model.nM; mm++) freq[model.nC + mm] += held[mm];
    }
    for (let v = 0; v < model.nV; v++) expect(Math.abs(freq[v] / N - ex[v])).toBeLessThan(0.012);
  });

  it('is robust to cyclic or dangling prerequisites (content errors never hang the engine)', () => {
    const d = tinyDomain();
    const broken: Domain = {
      ...d,
      concepts: [
        fixtureConcept('t.a', ['t.f']), // closes a cycle a → c → e → f → a
        ...d.concepts.slice(1),
        fixtureConcept('t.z', ['missing', 't.z']),
      ],
    };
    const m = compileModel(broken, resolveParams());
    expect(m.topo).toHaveLength(m.nC);
    const pos = new Map(m.topo.map((c, i) => [c, i]));
    for (let c = 0; c < m.nC; c++) for (const p of m.parents[c]) expect(pos.get(p)!).toBeLessThan(pos.get(c)!);
    expect(() => infer(m, [], { chains: 1, burnIn: 5, samples: 5 }, 1)).not.toThrow();
  });
});

describe('three-tier response model', () => {
  it('outcome probabilities sum to 1 for every (K, A) configuration, with and without the confidence split', () => {
    for (const d of [tinyDomain(), forcesFixture(), randomDomain(3)]) {
      const m = compileModel(d, resolveParams());
      for (const shape of m.shapes.values()) {
        for (const conf of [true, false]) {
          const { nO, probs } = outcomeTable(m.params, shape, conf);
          for (let b = 0; b < 2 << shape.tags.length; b++) {
            let s = 0;
            for (let o = 0; o < nO; o++) s += probs[b * nO + o];
            expect(s).toBeCloseTo(1, 10);
          }
        }
      }
    }
  });

  it('likelihood ordering matches intuition', () => {
    const m = compileModel(tinyDomain(), resolveParams());
    // t.q2: answers [m1, OK, -], reasons [m1, -, OK]; tags = [m1] → mask bit 0
    const lik = (r: Partial<ItemResponse>) => compileResponse(m, { itemId: 't.q2', answerId: 'b', reasonId: 'c', confidence: 4, ...r }, 0)!.table;
    const K1 = 1, K0 = 0, A = 1 << 1;
    const correct = lik({});
    expect(correct[K1]).toBeGreaterThan(correct[K0]); // knowing makes a confident correct answer likelier
    expect(correct[K1]).toBeGreaterThan(correct[A | K1]); // a held misconception makes it less likely
    // (tables hold LOG-likelihoods, so likelihood ratios are differences)
    const sig = lik({ answerId: 'a', reasonId: 'a', confidence: 4 });
    expect(sig[A | K0] - sig[K0]).toBeGreaterThan(Math.log(10)); // a confident two-tier signature is strong evidence
    const unsure = lik({ answerId: 'a', reasonId: 'a', confidence: 2 });
    expect(sig[A | K0] - sig[K0]).toBeGreaterThan(unsure[A | K0] - unsure[K0]); // confidence sharpens it
    expect(unsure[A | K0] - unsure[K0]).toBeGreaterThan(0); // …an unsure signature still points the same way
    // …but a "just guessing" signature is a guess, not a misconception (three-tier theory: misconceptions
    // are held with confidence) — exactly how classifyResponse labels it ('gap').
    const guess = lik({ answerId: 'a', reasonId: 'a', confidence: 1 });
    expect(guess[A | K0] - guess[K0]).toBeLessThan(0.25);
    // False-positive trap: t.q3 tags m1 ONLY in the reason tier (reason d), so a holder of m1
    // answers correctly from the knowledge model but gives the m1 reason. tags = [m1, m2].
    const fp = compileResponse(m, { itemId: 't.q3', answerId: 'a', reasonId: 'd', confidence: 4 }, 0)!.table;
    const M1 = 1 << 1; // mask with only m1 held
    expect(fp[M1 | K0] - fp[K1]).toBeGreaterThan(Math.log(5));
    expect(fp[M1 | K0] - fp[K0]).toBeGreaterThan(Math.log(5));
  });

  it('free-text "other" reasons: flagged → evidence for that misconception, unflagged → uninformative tier', () => {
    const m = compileModel(tinyDomain(), resolveParams());
    const base = { itemId: 't.q1', answerId: 'a', confidence: 3 as const };
    const plain = compileResponse(m, { ...base, reasonId: 'other', reasonText: 'idk' }, 0)!;
    expect(plain.reasonIdx).toBe(-1);
    // t.q1 has no tagged options at all; a flagged free-text reason adds a virtual tagged option.
    const flagged = compileResponse(m, { ...base, reasonId: 'other', reasonMisconceptionId: 't.m3' }, 0)!;
    expect(flagged.shape.tags).toEqual([m.mcIndex.get('t.m3')]);
    expect(flagged.table[(1 << 1) | 0]).toBeGreaterThan(flagged.table[0]);
    // On an item that already lists the misconception as a reason, it maps onto that option.
    const mapped = compileResponse(m, { itemId: 't.q2', answerId: 'a', reasonId: 'other', reasonMisconceptionId: 't.m1', confidence: 4 }, 0)!;
    expect(mapped.shape.reasons.ids[mapped.reasonIdx]).toBe('a');
  });

  it('responses to unknown items are ignored by inference', () => {
    const m = compileModel(tinyDomain(), resolveParams());
    expect(compileResponse(m, { itemId: 'nope', answerId: 'a', reasonId: 'a', confidence: 4 }, 0)).toBeNull();
  });
});

describe('Gibbs sampler vs exact enumeration', () => {
  const cases: { name: string; domain: Domain; responses: ItemResponse[] }[] = [
    { name: 'prior only', domain: tinyDomain(), responses: [] },
    {
      name: 'mixed evidence',
      domain: tinyDomain(),
      responses: [
        { itemId: 't.q2', answerId: 'a', reasonId: 'a', confidence: 4 },
        { itemId: 't.q3', answerId: 'a', reasonId: 'b', confidence: 3 },
        { itemId: 't.q5', answerId: 'a', reasonId: 'b', confidence: 2 },
        { itemId: 't.q1', answerId: 'a', reasonId: 'b', confidence: 4 },
      ],
    },
    {
      name: 'conflicting evidence + free text',
      domain: tinyDomain(),
      responses: [
        { itemId: 't.q4', answerId: 'c', reasonId: 'b', confidence: 4 },
        { itemId: 't.q7', answerId: 'a', reasonId: 'a', confidence: 4 },
        { itemId: 't.q6', answerId: 'a', reasonId: 'other', reasonMisconceptionId: 't.m2', confidence: 3 },
        { itemId: 't.q2', answerId: 'b', reasonId: 'c', confidence: 1 },
      ],
    },
  ];
  for (let s = 1; s <= 3; s++) {
    const domain = randomDomain(s, { concepts: 9, misconceptions: 5, items: 10 });
    const rng = mulberry32(s);
    const responses = domain.items.slice(0, 7).map((it) => ({
      itemId: it.id,
      answerId: it.answers[Math.floor(rng() * it.answers.length)].id,
      reasonId: it.reasons[Math.floor(rng() * it.reasons.length)].id,
      confidence: (1 + Math.floor(rng() * 4)) as 1 | 2 | 3 | 4,
    }));
    cases.push({ name: `random domain ${s}`, domain, responses });
  }

  it.each(cases)('$name: marginals within 0.03 of exact, chains converge', ({ domain, responses }) => {
    const m = compileModel(domain, resolveParams());
    const exact = exactMarginals(m, responses);
    const { post } = infer(m, responses, DEFAULT_INFERENCE, 11);
    expect(maxAbsDiff(post.marginals, exact)).toBeLessThan(0.03);
    expect(post.rhat).toBeLessThan(1.1);
  });

  it('respects parameter overrides end-to-end (model mismatch knob)', () => {
    const d = tinyDomain();
    const responses: ItemResponse[] = [{ itemId: 't.q2', answerId: 'a', reasonId: 'a', confidence: 4 }];
    const strong = exactMarginals(compileModel(d, resolveParams()), responses);
    const weak = exactMarginals(compileModel(d, resolveParams({ lambda: 0.3, prevalence: { 't.m1': 0.1 } })), responses);
    const m1 = compileModel(d, resolveParams()).nC; // index of t.m1
    expect(strong[m1]).toBeGreaterThan(weak[m1]);
  });

  it('misconception fixture helper sanity', () => {
    expect(fixtureMisconception('x', ['c'], 0.3).prevalence).toBe(0.3);
    expect(fixtureItem('i', 'c', [true, null], [true, 'x']).reasons[1].misconceptionId).toBe('x');
  });
});
