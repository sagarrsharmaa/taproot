/**
 * Statistical recovery tests: simulated learners drawn from the generative model, diagnosed by
 * the engine. All seeded → deterministic. These are the claims the Evidence page rests on.
 */
import { describe, expect, it } from 'vitest';
import { DOMAINS } from '../content';
import type { Domain } from '../content/schema';
import {
  createSimulatedStudent,
  mixSeed,
  mulberry32,
  probeItems,
  runSimulatedSession,
  sampleStudentProfile,
  type EngineOptions,
  type ModelParams,
} from './index';
import { forcesFixture, randomDomain } from './fixtures';

const SLOW = 120_000;

function f1(pred: string[], truth: string[]): number {
  if (!pred.length && !truth.length) return 1;
  const tp = pred.filter((p) => truth.includes(p)).length;
  return (2 * tp) / (pred.length + truth.length);
}

const heldAt = (mcs: Record<string, number>, t = 0.5) =>
  Object.entries(mcs)
    .filter(([, p]) => p >= t)
    .map(([id]) => id);

/** Mean misconception F1 after `k` items for each policy, same simulated students for every policy. */
function compareAt(
  domain: Domain,
  k: number,
  students: number,
  simParams?: Partial<ModelParams>,
  engine: EngineOptions = {},
): Record<'eig' | 'fixed' | 'random', number> {
  const sums = { eig: 0, fixed: 0, random: 0 };
  for (let i = 0; i < students; i++) {
    const profile = sampleStudentProfile(domain, mulberry32(mixSeed(2026, i)), simParams);
    for (const policy of ['eig', 'fixed', 'random'] as const) {
      const student = createSimulatedStudent(domain, { id: `s${i}`, name: 'S', seed: 500 + i, ...profile, params: simParams });
      const run = runSimulatedSession(domain, student, { ...engine, seed: i + 1, policy, maxItems: k, earlyStop: false, trace: false });
      sums[policy] += f1(heldAt(run.diagnosis.misconceptions), profile.misconceptions);
    }
  }
  return { eig: sums.eig / students, fixed: sums.fixed / students, random: sums.random / students };
}

describe('planted misconception is recovered', () => {
  const domain = forcesFixture();

  it(
    'realistic learner (mastery sampled given the misconception): P(held) > 0.7 in ≥ 80% of sessions',
    () => {
      let hit = 0;
      let total = 0;
      for (const m of domain.misconceptions) {
        for (let seed = 1; seed <= 10; seed++) {
          const student = createSimulatedStudent(domain, { id: 's', name: 'S', seed, misconceptions: [m.id] });
          const run = runSimulatedSession(domain, student, { seed, trace: false });
          if (run.diagnosis.misconceptions[m.id] > 0.7) hit++;
          total++;
        }
      }
      expect(hit / total).toBeGreaterThanOrEqual(0.8);
    },
    SLOW,
  );

  it(
    'otherwise-competent learner (only the blocked concepts unmastered): P(held) > 0.7 in ≥ 80% and it is a root cause',
    () => {
      let hit = 0;
      let rooted = 0;
      let total = 0;
      for (const m of domain.misconceptions) {
        const blocked = new Set(m.conceptIds);
        const mastered = domain.concepts.map((c) => c.id).filter((c) => !blocked.has(c));
        for (let seed = 1; seed <= 10; seed++) {
          const student = createSimulatedStudent(domain, { id: 's', name: 'S', seed, misconceptions: [m.id], mastered });
          const run = runSimulatedSession(domain, student, { seed, trace: false });
          if (run.diagnosis.misconceptions[m.id] > 0.7) hit++;
          if (run.diagnosis.rootCauses.some((r) => r.kind === 'misconception' && r.id === m.id)) rooted++;
          total++;
        }
      }
      expect(hit / total).toBeGreaterThanOrEqual(0.8);
      expect(rooted / total).toBeGreaterThanOrEqual(0.8);
    },
    SLOW,
  );
});

describe('no false alarms for a learner who understands everything', () => {
  it(
    'full mastery, no misconceptions → no misconception root causes in ≥ 80% of sessions',
    () => {
      const domain = forcesFixture();
      const all = domain.concepts.map((c) => c.id);
      let clean = 0;
      const N = 30;
      for (let seed = 1; seed <= N; seed++) {
        const student = createSimulatedStudent(domain, { id: 's', name: 'S', seed, misconceptions: [], mastered: all });
        const run = runSimulatedSession(domain, student, { seed, trace: false });
        if (!run.diagnosis.rootCauses.some((r) => r.kind === 'misconception')) clean++;
        // and the engine sees the mastery
        const meanMastery = all.reduce((s, c) => s + run.diagnosis.concepts[c], 0) / all.length;
        expect(meanMastery).toBeGreaterThan(0.6);
      }
      expect(clean / N).toBeGreaterThanOrEqual(0.8);
    },
    SLOW,
  );
});

describe('adaptive (EIG) selection beats a fixed-form test', () => {
  it(
    'mean misconception F1 after 6 items over 50 simulated students: adaptive > fixed order',
    () => {
      const r = compareAt(forcesFixture(), 6, 50);
      expect(r.eig).toBeGreaterThan(r.fixed + 0.1);
      expect(r.eig).toBeGreaterThan(r.random);
    },
    SLOW,
  );

  it(
    'holds on random domains too',
    () => {
      for (const s of [1, 2]) {
        const r = compareAt(randomDomain(s, { concepts: 10, misconceptions: 6, items: 24 }), 6, 25);
        expect(r.eig).toBeGreaterThan(r.fixed);
      }
    },
    SLOW,
  );

  it(
    'is robust to model mismatch (simulated learners slip more, cling less to misconceptions, lapse more)',
    () => {
      const mismatch: Partial<ModelParams> = { lambda: 0.6, slip: 0.18, lapse: 0.05, pLeak: 0.25, attractMisconception: 2 };
      const r = compareAt(forcesFixture(), 6, 40, mismatch);
      expect(r.eig).toBeGreaterThan(r.fixed);
      expect(r.eig).toBeGreaterThan(0.6);
    },
    SLOW,
  );

  // Real content is authored in parallel. Once a domain is complete enough to be meaningful,
  // the same claim must hold on it.
  for (const domain of DOMAINS) {
    const probe = probeItems(domain);
    const coverage = domain.misconceptions.every(
      (m) => probe.filter((it) => [...it.answers, ...it.reasons].some((o) => o.misconceptionId === m.id)).length >= 2,
    );
    const ready = probe.length >= 18 && coverage;
    it.skipIf(!ready)(
      `${domain.id} content: adaptive ≥ fixed order at 6 items`,
      () => {
        const r = compareAt(domain, 6, 30);
        expect(r.eig).toBeGreaterThanOrEqual(r.fixed - 0.02);
      },
      SLOW,
    );
  }
});

describe('posterior calibration (students drawn from the prior)', () => {
  it(
    'misconception posteriors are calibrated: predicted ≈ observed in coarse bins, Brier well below the prior',
    () => {
      const domain = forcesFixture();
      const bins = [0, 0.2, 0.5, 0.8, 1.0001];
      const pred = new Array(bins.length - 1).fill(0);
      const obs = new Array(bins.length - 1).fill(0);
      const cnt = new Array(bins.length - 1).fill(0);
      let brier = 0;
      let brierPrior = 0;
      let n = 0;
      for (let i = 0; i < 60; i++) {
        const profile = sampleStudentProfile(domain, mulberry32(mixSeed(77, i)));
        const student = createSimulatedStudent(domain, { id: 's', name: 'S', seed: 900 + i, ...profile });
        const run = runSimulatedSession(domain, student, { seed: i, trace: false });
        for (const m of domain.misconceptions) {
          const p = run.diagnosis.misconceptions[m.id];
          const y = profile.misconceptions.includes(m.id) ? 1 : 0;
          const b = bins.findIndex((lo, j) => p >= lo && p < bins[j + 1]);
          pred[b] += p;
          obs[b] += y;
          cnt[b]++;
          brier += (p - y) ** 2;
          brierPrior += (m.prevalence - y) ** 2;
          n++;
        }
      }
      for (let b = 0; b < cnt.length; b++) {
        if (cnt[b] < 25) continue;
        expect(Math.abs(pred[b] / cnt[b] - obs[b] / cnt[b])).toBeLessThan(0.12);
      }
      expect(brier / n).toBeLessThan(0.6 * (brierPrior / n));
    },
    SLOW,
  );
});
