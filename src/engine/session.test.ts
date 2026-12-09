import { describe, expect, it } from 'vitest';
import { DOMAINS } from '../content';
import type { Domain } from '../content/schema';
import { createSession, createSimulatedStudent, diagnose, probeItems, type EngineSession } from './index';
import type { Diagnosis } from './types';
import { forcesFixture, tinyDomain } from './fixtures';

function runToEnd(session: EngineSession, domain: Domain, seed: number, misconceptions?: string[]) {
  const student = createSimulatedStudent(domain, { id: 's', name: 'S', seed, misconceptions });
  const asked: string[] = [];
  for (let guard = 0; guard < 100; guard++) {
    const item = session.nextItem();
    if (!item) break;
    asked.push(item.id);
    session.record(student.respond(item));
  }
  return asked;
}

function checkDiagnosisInvariants(domain: Domain, d: Diagnosis, answeredIds: string[]) {
  expect(d.domainId).toBe(domain.id);
  expect(Object.keys(d.concepts).sort()).toEqual(domain.concepts.map((c) => c.id).sort());
  expect(Object.keys(d.misconceptions).sort()).toEqual(domain.misconceptions.map((m) => m.id).sort());
  for (const p of [...Object.values(d.concepts), ...Object.values(d.misconceptions)]) {
    expect(p).toBeGreaterThanOrEqual(0);
    expect(p).toBeLessThanOrEqual(1);
  }
  const conceptIds = new Set(domain.concepts.map((c) => c.id));
  for (let i = 0; i < d.rootCauses.length; i++) {
    const rc = d.rootCauses[i];
    expect(rc.probability).toBeGreaterThanOrEqual(0.5);
    expect(rc.score).toBeCloseTo(rc.probability * (1 + rc.blocks.length), 10);
    if (i > 0) expect(rc.score).toBeLessThanOrEqual(d.rootCauses[i - 1].score);
    for (const b of rc.blocks) expect(conceptIds.has(b)).toBe(true);
    expect(rc.evidence.length).toBeLessThanOrEqual(3);
    for (const e of rc.evidence) expect(answeredIds).toContain(e);
    if (rc.kind === 'misconception') {
      expect(d.misconceptions[rc.id]).toBeCloseTo(rc.probability, 10);
      const mc = domain.misconceptions.find((m) => m.id === rc.id)!;
      for (const c of mc.conceptIds) expect(rc.blocks).toContain(c);
    } else {
      expect(1 - d.concepts[rc.id]).toBeCloseTo(rc.probability, 10);
      expect(rc.blocks[0]).toBe(rc.id);
    }
  }
  expect(d.traditionalScore).toBeGreaterThanOrEqual(d.understandingScore);
  expect(d.classified).toHaveLength(answeredIds.length);
}

describe('DiagnosticSession contract', () => {
  const domain = forcesFixture();

  it('is deterministic for a given seed (items, responses and diagnosis)', () => {
    const a = createSession(domain, { seed: 3 });
    const b = createSession(domain, { seed: 3 });
    const askedA = runToEnd(a, domain, 21);
    const askedB = runToEnd(b, domain, 21);
    expect(askedA).toEqual(askedB);
    expect(a.responses).toEqual(b.responses);
    expect(a.diagnosis()).toEqual(b.diagnosis());
  });

  it('session.diagnosis() equals diagnose() on the same responses and seed', () => {
    const s = createSession(domain, { seed: 9 });
    runToEnd(s, domain, 4);
    expect(diagnose(domain, s.responses, { seed: 9 })).toEqual(s.diagnosis());
  });

  it('different seeds give nearly the same posterior (Monte-Carlo error is small)', () => {
    const s = createSession(domain, { seed: 1 });
    runToEnd(s, domain, 8);
    const d1 = diagnose(domain, s.responses, { seed: 1 });
    const d2 = diagnose(domain, s.responses, { seed: 2 });
    for (const id of Object.keys(d1.misconceptions)) expect(Math.abs(d1.misconceptions[id] - d2.misconceptions[id])).toBeLessThan(0.05);
    for (const id of Object.keys(d1.concepts)) expect(Math.abs(d1.concepts[id] - d2.concepts[id])).toBeLessThan(0.05);
  });

  it('nextItem() is idempotent until a response is recorded and never repeats an item', () => {
    const s = createSession(domain, { seed: 5 });
    const first = s.nextItem();
    expect(s.nextItem()).toBe(first);
    const asked = runToEnd(s, domain, 2);
    expect(new Set([first!.id, ...asked]).size).toBe(asked.length);
    expect(asked[0]).toBe(first!.id);
  });

  it('respects maxItems and only stops early after minItems', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = createSession(domain, { seed, maxItems: 9, minItems: 5 });
      const asked = runToEnd(s, domain, seed);
      expect(asked.length).toBeLessThanOrEqual(9);
      expect(asked.length).toBeGreaterThanOrEqual(5);
      expect(s.nextItem()).toBeNull();
      expect(s.finished).toBe(true);
      const why = s.lastSelection()!.stopReason;
      if (asked.length < 9) expect(['low-information', 'decisive']).toContain(why);
      else expect(why).toBe('max-items');
    }
  });

  it('adaptive: false asks probe items in content order and never stops early', () => {
    const s = createSession(domain, { seed: 1, adaptive: false });
    const asked = runToEnd(s, domain, 1);
    expect(asked).toEqual(probeItems(domain).slice(0, 12).map((i) => i.id));
  });

  it('random policy is a seeded permutation of probe items', () => {
    const a = runToEnd(createSession(domain, { seed: 4, policy: 'random' }), domain, 1);
    const b = runToEnd(createSession(domain, { seed: 4, policy: 'random' }), domain, 1);
    expect(a).toEqual(b);
    expect(a).toHaveLength(12);
    expect(a).not.toEqual(probeItems(domain).slice(0, 12).map((i) => i.id));
  });

  it('progress(): answered/max/certainty, and certainty grows with evidence', () => {
    const s = createSession(domain, { seed: 2 });
    const p0 = s.progress();
    expect(p0).toMatchObject({ answered: 0, max: 12 });
    runToEnd(s, domain, 6, ['f.mc.impetus']);
    const p1 = s.progress();
    expect(p1.answered).toBe(s.responses.length);
    expect(p1.certainty).toBeGreaterThan(p0.certainty);
    expect(p1.certainty).toBeLessThanOrEqual(1);
    expect(p0.certainty).toBeGreaterThanOrEqual(0);
  });

  it('exposes why each item was chosen (EIG + target variables)', () => {
    const s = createSession(domain, { seed: 1 });
    const item = s.nextItem()!;
    const sel = s.lastSelection()!;
    expect(sel.itemId).toBe(item.id);
    expect(sel.eig).toBeGreaterThan(0);
    expect(sel.ranking[0].eig).toBeCloseTo(Math.max(...sel.ranking.map((r) => r.eig)));
    expect(sel.targets.length).toBeGreaterThan(0);
    const post = s.posterior();
    expect(post.rhat).toBeLessThan(1.1);
  });

  it('diagnosis invariants hold across many simulated learners', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const s = createSession(domain, { seed });
      const asked = runToEnd(s, domain, 100 + seed);
      checkDiagnosisInvariants(domain, s.diagnosis(), asked);
    }
  });

  it('works on a tiny domain with fewer probe items than maxItems', () => {
    const d = tinyDomain();
    const s = createSession(d, { seed: 1 });
    const asked = runToEnd(s, d, 1);
    expect(asked.length).toBeLessThanOrEqual(probeItems(d).length);
    expect(s.progress().max).toBe(probeItems(d).length);
    checkDiagnosisInvariants(d, s.diagnosis(), asked);
  });

  it('handles a domain with no items', () => {
    const d: Domain = { ...tinyDomain(), items: [] };
    const s = createSession(d);
    expect(s.nextItem()).toBeNull();
    expect(s.progress()).toMatchObject({ answered: 0, max: 0 });
    expect(s.diagnosis().rootCauses).toEqual([]);
  });
});

describe('real content (whatever is authored so far)', () => {
  for (const domain of DOMAINS) {
    it(`${domain.id}: full adaptive session + diagnosis is valid`, () => {
      const s = createSession(domain, { seed: 1 });
      const asked = runToEnd(s, domain, 1);
      const n = probeItems(domain).length;
      expect(asked.length).toBeLessThanOrEqual(Math.min(12, n));
      expect(asked.length).toBeGreaterThanOrEqual(Math.min(6, n));
      checkDiagnosisInvariants(domain, s.diagnosis(), asked);
    });
  }
});
