import { describe, expect, it } from 'vitest';
import { bayes, couplingChain, eig, gibbsToy, signatureLikelihoods } from './engineMath';
import { calibrationError, interp, meanCurve, pooledCalibration } from './evalData';
import type { DomainEvaluation } from '../../data/evaluation';

describe('engineMath matches docs/ENGINE.md §3 worked likelihoods', () => {
  it('confident misconception signature ≈ 19× a guesser; "just guessing" < 1×', () => {
    const certain = signatureLikelihoods(4);
    expect(certain.holds).toBeCloseTo(0.354, 3);
    expect(certain.guessing).toBeCloseTo(0.018, 3);
    expect(certain.knows).toBeCloseTo(0.0012, 4);
    const unsure = signatureLikelihoods(2);
    expect(unsure.holds).toBeCloseTo(0.13, 2);
    expect(unsure.holds / unsure.guessing).toBeCloseTo(2.03, 1);
    const guess = signatureLikelihoods(1);
    expect(guess.holds / guess.guessing).toBeLessThan(1);
  });

  it('bayes, coupling and EIG behave', () => {
    expect(bayes(0.5, 2, 1)).toBeCloseTo(2 / 3, 6);
    const [a, b, c] = couplingChain(true);
    const [a0, b0, c0] = couplingChain(false);
    expect(a.p).toBeCloseTo(0.225, 6);
    expect(a0.p).toBeCloseTo(0.75, 6);
    expect(b.p).toBeLessThan(b0.p);
    expect(c.p).toBeLessThan(c0.p);
    expect(eig(0.5, 0.8, 0.08)).toBeGreaterThan(eig(0.5, 0.45, 0.3));
    expect(eig(0.99, 0.8, 0.08)).toBeLessThan(0.03);
  });

  it('toy Gibbs chains converge on the exact posterior', () => {
    const { exact, raw, runs } = gibbsToy(4, 4000, 0.3, 2);
    for (const r of runs) expect(Math.abs(r[r.length - 1] - exact)).toBeLessThan(0.02);
    for (const r of raw) expect(Math.abs(r[r.length - 1] - exact)).toBeLessThan(0.05);
  });
});

describe('evalData', () => {
  const d = (id: string, curve: [number, number, number, number][], cal: [number, number, number][]): DomainEvaluation =>
    ({
      domainId: id,
      recoveryCurve: curve.map(([items, adaptive, fixed, random]) => ({ items, adaptive, fixed, random })),
      calibration: cal.map(([predicted, observed, n]) => ({ predicted, observed, n })),
      summary: {} as DomainEvaluation['summary'],
    }) as DomainEvaluation;

  it('interpolates and averages curves on the union of x values', () => {
    const a = d('a', [[0, 0, 0, 0], [10, 1, 0.5, 0.5]], []);
    const b = d('b', [[0, 0, 0, 0], [5, 0.5, 0.25, 0.25], [10, 0.8, 0.6, 0.4]], []);
    expect(interp(a.recoveryCurve, 5, 'adaptive')).toBeCloseTo(0.5);
    const m = meanCurve([a, b]);
    expect(m.map((p) => p.items)).toEqual([0, 5, 10]);
    expect(m[2].adaptive).toBeCloseTo(0.9);
  });

  it('pools calibration bins weighted by n', () => {
    const a = d('a', [], [[0.1, 0.1, 100], [0.9, 0.8, 50]]);
    const b = d('b', [], [[0.1, 0.2, 100]]);
    const pooled = pooledCalibration([a, b]);
    expect(pooled[0]).toMatchObject({ predicted: 0.1, n: 200 });
    expect(pooled[0].observed).toBeCloseTo(0.15);
    expect(calibrationError(pooled)).toBeGreaterThan(0);
  });
});
