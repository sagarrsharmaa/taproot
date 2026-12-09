import { describe, expect, it } from 'vitest';
import { BALANCE, circleDistortion, restAngle, scaleVerdict, settleBeam, shapeVerdict, stepBeam, type BeamState } from './b-models';

/** Runs the beam until it settles (or `maxT` seconds pass) at 60 fps; returns the time taken. */
function runUntilRest(s: BeamState, mL: number, mR: number, held = false, maxT = 30): number {
  let t = 0;
  while (t < maxT) {
    stepBeam(s, mL, mR, held, 1 / 60);
    t += 1 / 60;
    if (settleBeam(s, mL, mR, held)) return t;
  }
  return Infinity;
}

describe('pan balance model', () => {
  it('rests level only when both pans hold the same weight (8 + 4 = 7 + 5)', () => {
    expect(restAngle(12, 7 + 5)).toBe(0);
    expect(restAngle(12, 12 + 5)).toBeGreaterThan(0); // the "12 goes in the box" answer tips right
    expect(restAngle(12, 17 + 5)).toBeGreaterThan(0);
  });

  it('rest angle follows tan θ = L·Δm / (M·d) until it reaches the end-stops', () => {
    const { ARM, MD, MAX_TILT } = BALANCE;
    expect(restAngle(12, 13)).toBeCloseTo(Math.atan(ARM / MD), 12); // 1 kg ≈ 5.7°
    expect(restAngle(13, 12)).toBeCloseTo(-Math.atan(ARM / MD), 12);
    expect(restAngle(12, 17)).toBe(MAX_TILT);
    expect(restAngle(17, 12)).toBe(-MAX_TILT);
  });

  it('a released beam swings, then settles at its rest angle', () => {
    for (const box of [6, 7, 8, 9]) {
      const s: BeamState = { theta: 0, omega: 0 };
      const t = runUntilRest(s, 12, box + 5);
      expect(t).toBeLessThan(6); // a learner should not wait long to see "level"
      expect(s.theta).toBe(restAngle(12, box + 5));
      expect(s.omega).toBe(0);
    }
  });

  it('overshoots like a real (under-damped) balance before settling', () => {
    const s: BeamState = { theta: 0, omega: 0 };
    const goal = restAngle(12, 13);
    let peak = 0;
    for (let i = 0; i < 120; i++) {
      stepBeam(s, 12, 13, false, 1 / 60);
      peak = Math.max(peak, s.theta);
    }
    expect(peak).toBeGreaterThan(goal * 1.2);
  });

  it('stays exactly level when balanced, and when held by the arrest', () => {
    const s: BeamState = { theta: 0, omega: 0 };
    for (let i = 0; i < 300; i++) stepBeam(s, 12, 12, false, 1 / 60);
    expect(s.theta).toBe(0);
    const h: BeamState = { theta: 0.2, omega: 0 };
    runUntilRest(h, 12, 20, true);
    expect(h.theta).toBe(0);
  });

  it('never passes the end-stops and comes to rest on one when the imbalance is large', () => {
    const s: BeamState = { theta: 0, omega: 0 };
    let maxAbs = 0;
    for (let i = 0; i < 600; i++) {
      stepBeam(s, 12, 25, false, 1 / 60);
      maxAbs = Math.max(maxAbs, Math.abs(s.theta));
    }
    expect(maxAbs).toBeLessThanOrEqual(BALANCE.MAX_TILT + 1e-12);
    expect(settleBeam(s, 12, 25, false)).toBe(true);
    expect(s.theta).toBe(BALANCE.MAX_TILT);
  });

  it('is frame-rate independent (30 fps and 144 fps agree)', () => {
    const a: BeamState = { theta: 0, omega: 0 };
    const b: BeamState = { theta: 0, omega: 0 };
    for (let i = 0; i < 30; i++) stepBeam(a, 12, 13, false, 1 / 30);
    for (let i = 0; i < 144; i++) stepBeam(b, 12, 13, false, 1 / 144);
    expect(a.theta).toBeCloseTo(b.theta, 3);
  });

  it('taking the same weight off both pans keeps it level (x + 5 = 12 → x = 7)', () => {
    for (let n = 5; n >= 0; n--) expect(restAngle(7 + n, 12 - (5 - n))).toBe(0);
    expect(restAngle(7 + 4, 12)).toBeGreaterThan(0); // one side only: it tips
  });
});

describe('scaling verdicts', () => {
  it('multiplying by less than 1 shrinks, by 1 keeps, by more than 1 grows', () => {
    expect(scaleVerdict(0.5)).toBe('shorter');
    expect(scaleVerdict(0)).toBe('shorter');
    expect(scaleVerdict(1)).toBe('same');
    expect(scaleVerdict(1.5)).toBe('longer');
    expect(scaleVerdict(1 / 0.5)).toBe('longer'); // ÷ 0.5 = × 2
  });
});

describe('stretch verdicts', () => {
  it('only the multiplicative height keeps the 4 × 6 shape', () => {
    expect(shapeVerdict(6, 9)).toBe('same');
    expect(shapeVerdict(6, 8)).toBe('wider'); // add 2: squashed
    expect(shapeVerdict(2, 3)).toBe('same');
    expect(shapeVerdict(2, 4)).toBe('taller'); // take 2: stretched
    expect(shapeVerdict(8, 12)).toBe('same');
    expect(shapeVerdict(8, 10)).toBe('wider');
  });

  it('circles stay round only for same-shape sizes', () => {
    expect(circleDistortion(6, 9)).toBeCloseTo(1, 12);
    expect(circleDistortion(6, 8)).toBeCloseTo(1.125, 12); // sun 12.5% wider than tall
  });
});

describe('pan balance timing', () => {
  it('swings from the end-stop to level within a few seconds when the box reaches 7', () => {
    const s: BeamState = { theta: BALANCE.MAX_TILT, omega: 0 };
    const t = runUntilRest(s, 12, 12);
    expect(t).toBeLessThan(5);
    expect(s.theta).toBe(0);
  });
});
