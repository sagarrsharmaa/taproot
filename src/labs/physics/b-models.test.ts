import { describe, expect, it } from 'vitest';
import {
  DROP_PAIRS,
  G,
  angleBetweenDeg,
  centripetalForce,
  dropGhostY,
  exitPath,
  fallAt,
  landingTime,
  logCosh,
  onCircle,
  rayToEdge,
  tangentAt,
  terminalSpeed,
  tossAt,
  tossFlightTime,
  tossMaxHeight,
  tossTopTime,
  type Bounds,
} from './b-models';

/** Brute-force RK4 integration of m dv/dt = mg − ½ρCdA v² for cross-checking the closed form. */
function integrateFall(mass: number, cdA: number, h: number) {
  const k = (0.5 * 1.225 * cdA) / mass;
  let y = 0;
  let v = 0;
  let t = 0;
  const dt = 1e-4;
  const acc = (vv: number) => G - k * vv * Math.abs(vv);
  while (y < h) {
    const k1v = acc(v);
    const k1y = v;
    const k2v = acc(v + (dt / 2) * k1v);
    const k2y = v + (dt / 2) * k1v;
    const k3v = acc(v + (dt / 2) * k2v);
    const k3y = v + (dt / 2) * k2v;
    const k4v = acc(v + dt * k3v);
    const k4y = v + dt * k3v;
    v += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    y += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
    t += dt;
  }
  return t;
}

describe('drop tower', () => {
  it('in a vacuum every object falls identically (y = ½gt²)', () => {
    for (const pair of Object.values(DROP_PAIRS)) {
      expect(landingTime(pair.heavy, 'vacuum', 20)).toBeCloseTo(landingTime(pair.light, 'vacuum', 20), 12);
      expect(fallAt(pair.light, 'vacuum', 1.5).y).toBeCloseTo(0.5 * G * 1.5 * 1.5, 10);
      expect(fallAt(pair.heavy, 'vacuum', 1.5).a).toBe(G);
    }
    expect(landingTime(DROP_PAIRS.balls.heavy, 'vacuum', 20)).toBeCloseTo(Math.sqrt(40 / G), 10);
  });

  it('closed-form air drop matches brute-force RK4 integration', () => {
    for (const f of [DROP_PAIRS.balls.light, DROP_PAIRS.paper.heavy, DROP_PAIRS['hammer-feather'].heavy]) {
      expect(landingTime(f, 'air', 20)).toBeCloseTo(integrateFall(f.mass, f.cdA, 20), 3);
    }
  });

  it('is numerically stable for a feather (huge gt/vt) and inverts cleanly', () => {
    const f = DROP_PAIRS['hammer-feather'].light;
    const T = landingTime(f, 'air', 40);
    expect(Number.isFinite(T)).toBe(true);
    expect(fallAt(f, 'air', T).y).toBeCloseTo(40, 6);
    expect(fallAt(f, 'air', T).v).toBeCloseTo(terminalSpeed(f), 6);
    expect(logCosh(1000)).toBeCloseTo(1000 - Math.LN2, 9);
  });

  it('has realistic terminal speeds', () => {
    expect(terminalSpeed(DROP_PAIRS['hammer-feather'].light)).toBeGreaterThan(0.4);
    expect(terminalSpeed(DROP_PAIRS['hammer-feather'].light)).toBeLessThan(1.2);
    expect(terminalSpeed(DROP_PAIRS.paper.light)).toBeLessThan(1.5); // flat sheet ~1 m/s
    expect(terminalSpeed(DROP_PAIRS.paper.heavy)).toBeGreaterThan(5); // crumpled ~7 m/s
    expect(terminalSpeed(DROP_PAIRS.balls.light)).toBeGreaterThan(80);
  });

  it('in air: dense balls land almost together, feather and flat paper lag far behind', () => {
    const b = DROP_PAIRS.balls;
    const gap = landingTime(b.light, 'air', 20) - landingTime(b.heavy, 'air', 20);
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(0.02);
    const hf = DROP_PAIRS['hammer-feather'];
    expect(landingTime(hf.light, 'air', 20)).toBeGreaterThan(10 * landingTime(hf.heavy, 'air', 20));
    const p = DROP_PAIRS.paper;
    expect(p.light.mass).toBe(p.heavy.mass);
    expect(landingTime(p.light, 'air', 20)).toBeGreaterThan(3 * landingTime(p.heavy, 'air', 20));
  });

  it('ghosts only exist for wrong predictions', () => {
    expect(dropGhostY('together', 1, 20)).toBeNull();
    expect(dropGhostY(undefined, 1, 20)).toBeNull();
    expect(dropGhostY('heavy-10x', 2, 20)).toBeCloseTo((0.5 * G * 4) / 10);
    expect(dropGhostY('heavy-first', 2, 20)!).toBeLessThan(0.5 * G * 4);
  });
});

describe('vertical toss', () => {
  it('velocity is zero at the top but acceleration is still −g', () => {
    const v0 = 12;
    const top = tossAt(v0, tossTopTime(v0));
    expect(top.v).toBeCloseTo(0, 12);
    expect(top.a).toBe(-G);
    expect(top.y).toBeCloseTo(tossMaxHeight(v0), 12);
  });
  it('v–t is a straight line with slope −g, symmetric about the top', () => {
    const v0 = 15;
    const ts = [0, 0.3, 0.9, 1.4, 2.2, 3];
    for (let i = 1; i < ts.length; i++) {
      const slope = (tossAt(v0, ts[i]).v - tossAt(v0, ts[i - 1]).v) / (ts[i] - ts[i - 1]);
      expect(slope).toBeCloseTo(-G, 10);
    }
    const T = tossFlightTime(v0);
    expect(tossAt(v0, T).y).toBeCloseTo(0, 10);
    expect(tossAt(v0, T).v).toBeCloseTo(-v0, 10);
    expect(tossAt(v0, T + 5).y).toBeCloseTo(0, 10); // clamped after landing
  });
});

describe('curved exit', () => {
  const b: Bounds = { minX: -4, maxX: 4, minY: -3, maxY: 3 };
  const c = { x: 0, y: 0 };

  it('tangent path is a straight line along the CCW velocity at release', () => {
    const theta = 0.7;
    const pts = exitPath('tangent', c, 1, theta, b);
    expect(pts).toHaveLength(2);
    const d = { x: pts[1].x - pts[0].x, y: pts[1].y - pts[0].y };
    expect(Math.abs(angleBetweenDeg(d, tangentAt(theta)))).toBeLessThan(1e-9);
    // perpendicular to the string at the release point
    const p0 = onCircle(c, 1, theta);
    expect(d.x * p0.x + d.y * p0.y).toBeCloseTo(0, 9);
  });

  it('every candidate path stays on the table and starts at the release point', () => {
    for (const id of ['tangent', 'curve', 'radial', 'spiral'] as const) {
      const pts = exitPath(id, c, 1.1, 2.1, b);
      expect(pts.length).toBeGreaterThan(1);
      expect(pts[0].x).toBeCloseTo(onCircle(c, 1.1, 2.1).x, 9);
      for (const p of pts) {
        expect(p.x).toBeGreaterThanOrEqual(b.minX - 1e-9);
        expect(p.x).toBeLessThanOrEqual(b.maxX + 1e-9);
        expect(p.y).toBeGreaterThanOrEqual(b.minY - 1e-9);
        expect(p.y).toBeLessThanOrEqual(b.maxY + 1e-9);
      }
    }
  });

  it('the curved-memory path keeps turning then straightens', () => {
    const pts = exitPath('curve', c, 1, 0, { minX: -50, maxX: 50, minY: -50, maxY: 50 }, 12);
    const dir = (i: number) => ({ x: pts[i + 1].x - pts[i].x, y: pts[i + 1].y - pts[i].y });
    const total = angleBetweenDeg(dir(0), dir(pts.length - 2));
    expect(total).toBeGreaterThan(60);
    expect(total).toBeLessThan(80); // 1.3 rad ≈ 74°
  });

  it('centripetal force and ray casting', () => {
    expect(centripetalForce(0.25, 3, 1)).toBeCloseTo(2.25);
    expect(rayToEdge({ x: 0, y: 0 }, { x: 1, y: 0 }, b)).toBeCloseTo(4);
    expect(rayToEdge({ x: 0, y: 0 }, { x: 0, y: -1 }, b)).toBeCloseTo(3);
  });
});
