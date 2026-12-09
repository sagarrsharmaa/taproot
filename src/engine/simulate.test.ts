import { describe, expect, it } from 'vitest';
import { DOMAINS } from '../content';
import type { Domain } from '../content/schema';
import {
  createSimulatedStudent,
  mulberry32,
  runSimulatedSession,
  sampleStudentProfile,
  simulateClass,
  STUDENT_NAMES,
} from './index';
import { compileModel, compileResponse, outcomeTable } from './model';
import { resolveParams } from './params';
import { exactMarginals } from './exact';
import { forcesFixture, tinyDomain } from './fixtures';

describe('simulated learners sample from the engine’s own generative model', () => {
  it('profile frequencies match the exact prior marginals', () => {
    const d = tinyDomain();
    const model = compileModel(d, resolveParams());
    const exact = exactMarginals(model, []);
    const rng = mulberry32(5);
    const N = 20000;
    const freq = new Map<string, number>();
    for (let i = 0; i < N; i++) {
      const p = sampleStudentProfile(d, rng);
      for (const id of [...p.mastered, ...p.misconceptions]) freq.set(id, (freq.get(id) ?? 0) + 1);
    }
    model.conceptIds.forEach((id, c) => expect(Math.abs((freq.get(id) ?? 0) / N - exact[c])).toBeLessThan(0.015));
    model.mcIds.forEach((id, m) => expect(Math.abs((freq.get(id) ?? 0) / N - exact[model.nC + m])).toBeLessThan(0.015));
  });

  it('conditioning on given mastery samples misconceptions from P(H | M) (holders of a blocker are rarer among masters)', () => {
    const d = tinyDomain();
    const all = d.concepts.map((c) => c.id);
    const rng = mulberry32(8);
    let held = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) if (sampleStudentProfile(d, rng, undefined, { mastered: all }).misconceptions.includes('t.m3')) held++;
    // exact: P(m3 | t.e mastered, ...) = .55·κ / (.55·κ + .45) with κ = 0.3
    const expected = (0.55 * 0.3) / (0.55 * 0.3 + 0.45);
    expect(Math.abs(held / N - expected)).toBeLessThan(0.03);
  });

  it('response frequencies match the likelihood model', () => {
    const d = tinyDomain();
    const model = compileModel(d, resolveParams());
    const item = d.items.find((i) => i.id === 't.q3')!; // tags m1 (reason) + m2 (both tiers)
    const shape = model.shapes.get(item.id)!;
    const { nO, nBins, probs } = outcomeTable(model.params, shape, true);
    // Learner: holds m2 only, knows every concept → bucket (mask m2 = bit 1) << 1 | K=1
    const bucket = ((1 << 1) << 1) | 1;
    const counts = new Float64Array(nO);
    const N = 30000;
    for (let i = 0; i < N; i++) {
      const s = createSimulatedStudent(d, { id: 's', name: 'S', seed: i, misconceptions: ['t.m2'], mastered: d.concepts.map((c) => c.id) });
      const r = s.respond(item);
      const a = shape.answers.ids.indexOf(r.answerId);
      const re = shape.reasons.ids.indexOf(r.reasonId);
      const bin = r.confidence >= 3 ? 1 : 0;
      counts[(a * shape.reasons.n + re) * nBins + bin]++;
    }
    for (let o = 0; o < nO; o++) expect(Math.abs(counts[o] / N - probs[bucket * nO + o])).toBeLessThan(0.012);
  });

  it('respond() is deterministic per (student seed, item) regardless of asking order', () => {
    const d = forcesFixture();
    const items = d.items.slice(0, 8);
    const a = createSimulatedStudent(d, { id: 's', name: 'S', seed: 12 });
    const b = createSimulatedStudent(d, { id: 's', name: 'S', seed: 12 });
    const ra = items.map((i) => a.respond(i));
    const rb = [...items].reverse().map((i) => b.respond(i)).reverse();
    expect(ra).toEqual(rb);
    expect(a.mastered).toEqual(b.mastered);
    expect(a.misconceptions).toEqual(b.misconceptions);
  });

  it('respects explicitly given ground truth', () => {
    const d = forcesFixture();
    const s = createSimulatedStudent(d, { id: 'x', name: 'X', seed: 1, misconceptions: ['f.mc.impetus'], mastered: ['f.force'] });
    expect(s.misconceptions).toEqual(['f.mc.impetus']);
    expect(s.mastered).toEqual(['f.force']);
  });

  it('runSimulatedSession returns responses, diagnosis and a per-step trace', () => {
    const d = forcesFixture();
    const s = createSimulatedStudent(d, { id: 'x', name: 'X', seed: 3, misconceptions: ['f.mc.bigger-pushes'] });
    const run = runSimulatedSession(d, s, { seed: 3 });
    expect(run.trace).toHaveLength(run.responses.length + 1);
    expect(run.trace[0]).toMatchObject({ answered: 0, itemId: null });
    run.trace.slice(1).forEach((t, i) => {
      expect(t.itemId).toBe(run.responses[i].itemId);
      expect(t.answered).toBe(i + 1);
      expect(t.eig).toBeGreaterThan(0);
      expect(Object.keys(t.misconceptions)).toHaveLength(d.misconceptions.length);
    });
    expect(run.trace.at(-1)!.misconceptions).toEqual(run.diagnosis.misconceptions);
    // the response for every responses[i] is compilable (valid option ids)
    const model = compileModel(d, resolveParams());
    for (const r of run.responses) {
      const c = compileResponse(model, r, 0)!;
      expect(c.answerIdx).toBeGreaterThanOrEqual(0);
      expect(c.reasonIdx).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('simulateClass', () => {
  const d = forcesFixture();

  it(
    'produces n realistic, deterministic records with diverse unique names',
    () => {
      const cls = simulateClass(d, 28, 7);
      expect(cls).toHaveLength(28);
      const names = cls.map((r) => r.student.name);
      expect(new Set(names).size).toBe(28);
      for (const n of names) expect(STUDENT_NAMES).toContain(n);
      expect(new Set(cls.map((r) => r.student.id)).size).toBe(28);
      for (const r of cls) {
        expect(r.responses.length).toBeGreaterThanOrEqual(6);
        expect(r.responses.length).toBeLessThanOrEqual(12);
        expect(r.diagnosis.classified).toHaveLength(r.responses.length);
      }
      // determinism without the memo: a structurally identical domain object recomputes the same class
      const again = simulateClass(structuredClone(d) as Domain, 28, 7);
      expect(again.map((r) => r.student)).toEqual(cls.map((r) => r.student));
      expect(again.map((r) => r.responses)).toEqual(cls.map((r) => r.responses));
    },
    60_000,
  );

  it(
    'has a realistic spread: varied scores, false positives, and hidden strugglers',
    () => {
      const cls = simulateClass(d, 28, 7);
      const trad = cls.map((r) => r.diagnosis.traditionalScore);
      expect(Math.max(...trad) - Math.min(...trad)).toBeGreaterThan(0.4);
      expect(cls.reduce((s, r) => s + r.diagnosis.falsePositives, 0)).toBeGreaterThan(5);
      const mcCounts = cls.map((r) => r.student.misconceptions.length);
      expect(Math.max(...mcCounts)).toBeGreaterThan(Math.min(...mcCounts));
      // diagnoses track ground truth at class level
      let tp = 0;
      let flagged = 0;
      for (const r of cls) {
        const roots = r.diagnosis.rootCauses.filter((x) => x.kind === 'misconception').map((x) => x.id);
        flagged += roots.length;
        tp += roots.filter((m) => r.student.misconceptions.includes(m)).length;
      }
      expect(tp / Math.max(1, flagged)).toBeGreaterThan(0.8);
    },
    60_000,
  );

  it(
    'profiles are correlated (ability): more mastery ↔ fewer misconceptions',
    () => {
      const cls = [...simulateClass(d, 28, 7), ...simulateClass(d, 28, 8)];
      const x = cls.map((r) => r.student.mastered.length);
      const y = cls.map((r) => r.student.misconceptions.length);
      const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
      const mx = mean(x);
      const my = mean(y);
      let sxy = 0;
      let sxx = 0;
      let syy = 0;
      for (let i = 0; i < x.length; i++) {
        sxy += (x[i] - mx) * (y[i] - my);
        sxx += (x[i] - mx) ** 2;
        syy += (y[i] - my) ** 2;
      }
      expect(sxy / Math.sqrt(sxx * syy)).toBeLessThan(-0.2);
    },
    60_000,
  );

  it('memoises results per domain object', () => {
    const a = simulateClass(d, 28, 7);
    const b = simulateClass(d, 28, 7);
    expect(b).not.toBe(a); // fresh array…
    expect(b[0]).toBe(a[0]); // …same records
  });

  it(
    'runs on every real content domain',
    () => {
      for (const dom of DOMAINS) {
        const cls = simulateClass(dom, 6, 1);
        expect(cls).toHaveLength(6);
      }
    },
    60_000,
  );
});
