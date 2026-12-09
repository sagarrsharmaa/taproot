import { describe, expect, it } from 'vitest';
import {
  CART,
  CRASH,
  G,
  PUCK,
  cartGhostPath,
  cartStart,
  crashSampleAt,
  puckForces,
  puckGhost,
  simulateCollision,
  simulatePuck,
  stepCart,
  timeToTravel,
} from './a-models';

describe('timeToTravel', () => {
  it('handles constant speed, braking and never-arriving cases', () => {
    expect(timeToTravel(2, 0, 10)).toBeCloseTo(5);
    expect(timeToTravel(4, -1, 6)).toBeCloseTo(2); // 4t − t²/2 = 6 → t = 2
    expect(timeToTravel(1, -1, 10)).toBe(Infinity);
  });
});

describe('ice puck', () => {
  it('keeps its launch speed on frictionless ice until the net stops it', () => {
    const run = simulatePuck({ v0: 4, mu: 0 });
    const afterRelease = run.samples.filter(([t]) => t > PUCK.shoveTime + 1e-9 && t < 5.5);
    expect(afterRelease.length).toBeGreaterThan(100);
    for (const [, v] of afterRelease) expect(v).toBeCloseTo(4, 10);
    expect(run.final.stoppedBy).toBe('net');
    expect(run.final.x).toBeCloseTo(PUCK.goalLine + PUCK.netDepth, 6);
  });

  it('stops after v0²/(2μg) with friction, independent of the time step', () => {
    const v0 = 3;
    const mu = 0.1;
    const expectX = 0.5 * v0 * PUCK.shoveTime + (v0 * v0) / (2 * mu * G);
    const expectT = PUCK.shoveTime + v0 / (mu * G);
    for (const dt of [1 / 30, 1 / 120, 1 / 1000]) {
      const run = simulatePuck({ v0, mu }, dt);
      expect(run.final.stoppedBy).toBe('friction');
      expect(run.final.x).toBeCloseTo(expectX, 9);
      expect(run.final.t).toBeCloseTo(expectT, 9);
    }
  });

  it('has zero net force while sliding on frictionless ice', () => {
    const f = puckForces({ t: 1, x: 4, v: 4, phase: 'slide', netDecel: 0 }, { v0: 4, mu: 0 });
    expect(f.net).toBe(0);
  });

  it('ghost predictions stop where they say they will', () => {
    expect(puckGhost('fades', 4, 20)?.v).toBe(0);
    expect(puckGhost('stops-now', 4, 2)?.v).toBe(0);
    expect(puckGhost('constant', 4, 2)?.v).toBe(4);
  });
});

describe('fan cart', () => {
  it('a constant force gives a linearly rising speed v = (F/m)·t', () => {
    const p = { F: 0.4, m: 1, drag: false };
    let s = cartStart();
    for (let i = 0; i < 300; i++) s = stepCart(s, 1 / 60, p);
    expect(s.t).toBeCloseTo(5, 9);
    expect(s.v).toBeCloseTo(0.4 * 5, 9);
    expect(s.x).toBeCloseTo(0.5 * 0.4 * 25, 6);
  });

  it('keeps a constant speed once the fan is switched off', () => {
    const p = { F: 0.6, m: 0.5, drag: false };
    let s = cartStart();
    for (let i = 0; i < 120; i++) s = stepCart(s, 1 / 60, p);
    const v = s.v;
    s = { ...s, fanOn: false, tOff: s.t };
    for (let i = 0; i < 120; i++) s = stepCart(s, 1 / 60, p);
    expect(s.v).toBeCloseTo(v, 12);
  });

  it('with the drag sail, approaches the terminal speed √(F/b)', () => {
    const p = { F: 0.4, m: 1, drag: true };
    let s = cartStart();
    for (let i = 0; i < 60 * 30; i++) s = stepCart(s, 1 / 60, p);
    expect(s.v).toBeCloseTo(Math.sqrt(0.4 / CART.dragB), 4);
  });

  it('ghost paths integrate their speed curves', () => {
    const g = cartGhostPath('steady-rise', 0.5);
    expect(g).not.toBeNull();
    expect(g![g!.length - 1].x).toBeCloseTo(0.5 * 0.5 * 25, 3);
    expect(cartGhostPath('unknown', 0.5)).toBeNull();
  });
});

describe('truck vs. car collision', () => {
  const cases = [
    { mt: 9000, mc: 1200, vt: 12, vc: 0 },
    { mt: 20000, mc: 2500, vt: 20, vc: 15 },
    { mt: 2000, mc: 600, vt: 1, vc: 0 },
    { mt: 9000, mc: 1200, vt: 0, vc: 15 },
    { mt: 1200, mc: 1200, vt: 10, vc: 10 },
  ];

  it.each(cases)('conserves momentum, never pulls, and loses (not gains) energy: %o', (p) => {
    const r = simulateCollision(p);
    expect(r.tContact).toBeDefined();
    expect(r.tSeparate).toBeDefined();
    expect(Math.abs(r.pAfter - r.pBefore)).toBeLessThan(1e-6 * Math.max(1, Math.abs(r.pBefore) + p.mt + p.mc));
    for (const s of r.samples) expect(s.F).toBeGreaterThanOrEqual(0);
    const keBefore = 0.5 * p.mt * p.vt ** 2 + 0.5 * p.mc * p.vc ** 2;
    const keAfter = 0.5 * p.mt * r.vtAfter ** 2 + 0.5 * p.mc * r.vcAfter ** 2;
    expect(keAfter).toBeLessThanOrEqual(keBefore * (1 + 1e-6));
    // Bumpers never bottom out (each spring squeezed < 85 % of its length).
    expect(r.peakS / 2).toBeLessThan(0.85 * CRASH.bumper);
  });

  it('gives the lighter car the bigger acceleration and velocity change, in the ratio of the masses', () => {
    const p = cases[0];
    const r = simulateCollision(p);
    const dvTruck = Math.abs(r.vtAfter - p.vt);
    const dvCar = Math.abs(r.vcAfter - -p.vc);
    expect(dvCar / dvTruck).toBeCloseTo(p.mt / p.mc, 4);
    expect(r.peakAc / r.peakAt).toBeCloseTo(p.mt / p.mc, 9);
    expect(r.vcAfter).toBeGreaterThan(r.vtAfter); // they separate
  });

  it('interpolates samples smoothly', () => {
    const r = simulateCollision(cases[0]);
    const mid = crashSampleAt(r, (r.tContact! + r.tSeparate!) / 2);
    expect(mid.F).toBeGreaterThan(0);
    expect(mid.s).toBeGreaterThan(0);
  });

  it('never collides when nothing moves', () => {
    const r = simulateCollision({ mt: 9000, mc: 1200, vt: 0, vc: 0 });
    expect(r.tContact).toBeUndefined();
  });
});
