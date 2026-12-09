import { describe, expect, it } from 'vitest';
import {
  BEETLE,
  GIRAFFE,
  ISLANDS,
  MICE,
  breedGiraffes,
  breedMice,
  chooseVictims,
  colourHistogram,
  initBeetles,
  initGiraffes,
  initMice,
  islandGeneration,
  islandsVerdict,
  makeRng,
  mean,
  neckLength,
  reproduceBeetles,
  sd,
  simulateBeetles,
  simulateGiraffes,
  simulateIslands,
  tailLength,
} from './a-models';

const seeds = Array.from({ length: 12 }, (_, i) => 1000 + i * 37);

describe('beetles', () => {
  it('is deterministic for a seed', () => {
    const a = simulateBeetles({ seed: 5, generations: 6, habitat: 'bark' });
    const b = simulateBeetles({ seed: 5, generations: 6, habitat: 'bark' });
    expect(a.means).toEqual(b.means);
  });

  it('never changes an individual: survivors keep exactly the colour they were born with', () => {
    const pop = initBeetles(3);
    const before = new Map(pop.map((b) => [b.id, b.g]));
    const victims = new Set(chooseVictims(pop, 30, 'bark', makeRng(9)));
    for (const b of pop.filter((x) => !victims.has(x.id))) expect(b.g).toBe(before.get(b.id));
  });

  it('birds catch conspicuous beetles more often', () => {
    const pop = initBeetles(11);
    const victims = new Set(chooseVictims(pop, 30, 'bark', makeRng(2)));
    const caught = pop.filter((b) => victims.has(b.id)).map((b) => b.g);
    const spared = pop.filter((b) => !victims.has(b.id)).map((b) => b.g);
    // On brown bark the greener (lower g) beetles stand out.
    expect(mean(caught)).toBeLessThan(mean(spared));
  });

  it('refills to carrying capacity; offspring colour is parent ± small mutation', () => {
    const pop = initBeetles(4).slice(0, 25);
    const kids = reproduceBeetles(pop, BEETLE.N, 0.04, makeRng(1), 1000, 1);
    expect(kids).toHaveLength(BEETLE.N);
    const parents = new Map(pop.map((p) => [p.id, p.g]));
    const diffs = kids.map((k) => k.g - (parents.get(k.parentId ?? -1) ?? 0));
    expect(Math.abs(mean(diffs))).toBeLessThan(0.02); // undirected
    expect(sd(diffs)).toBeLessThan(0.07);
    for (const k of kids) expect(k.g).toBeGreaterThanOrEqual(0);
  });

  it('population on bark gets browner over 10 generations (every seed)', () => {
    for (const seed of seeds) {
      const { means } = simulateBeetles({ seed, generations: 10, habitat: 'bark' });
      expect(means[10] - means[0]).toBeGreaterThan(0.3);
    }
  });

  it('on leaves the population stays green', () => {
    for (const seed of seeds) {
      const { means } = simulateBeetles({ seed, generations: 10, habitat: 'leaves' });
      expect(means[10]).toBeLessThan(0.25);
    }
  });

  it('with no mutation, selection still works on existing variation', () => {
    const { means } = simulateBeetles({ seed: 77, generations: 8, habitat: 'bark', mutationSd: 0 });
    expect(means[8]).toBeGreaterThan(means[0] + 0.15);
  });

  it('histogram counts everyone', () => {
    const pop = initBeetles(1);
    expect(colourHistogram(pop).reduce((a, b) => a + b, 0)).toBe(pop.length);
  });
});

describe('chance vs selection (Wright–Fisher)', () => {
  it('with selection all five islands rise', () => {
    for (const seed of seeds) {
      const traj = simulateIslands({ seed, n: ISLANDS.defaultN, s: ISLANDS.defaultS });
      const v = islandsVerdict(traj.map((t) => t[t.length - 1]));
      expect(v.up).toBe(5);
    }
  });

  it('with drift only, islands scatter (large spread on average, not all the same way)', () => {
    let spread = 0;
    let mixed = 0;
    for (const seed of seeds) {
      const traj = simulateIslands({ seed, n: ISLANDS.defaultN, s: 0 });
      const v = islandsVerdict(traj.map((t) => t[t.length - 1]));
      spread += v.spread;
      if (v.up < 5 && v.down < 5) mixed++;
    }
    expect(spread / seeds.length).toBeGreaterThan(0.5);
    expect(mixed).toBeGreaterThanOrEqual(seeds.length - 1);
  });

  it('drift is unbiased: mean change across many islands ≈ 0', () => {
    let total = 0;
    let count = 0;
    for (let seed = 0; seed < 60; seed++) {
      for (const t of simulateIslands({ seed, n: 60, s: 0, generations: 20 })) {
        total += t[t.length - 1] - t[0];
        count++;
      }
    }
    expect(Math.abs(total / count)).toBeLessThan(0.05);
  });

  it('mutation goes both ways', () => {
    const rng = makeRng(8);
    let toDark = 0;
    let toSandy = 0;
    for (let i = 0; i < 400; i++) {
      const st = islandGeneration(30, 60, 0, 0.05, rng);
      toDark += st.toDark;
      toSandy += st.toSandy;
    }
    expect(toDark).toBeGreaterThan(100);
    expect(toSandy).toBeGreaterThan(100);
  });
});

describe("Weismann's mice", () => {
  it('cutting changes the body, not the genes passed on', () => {
    let adults = initMice(4);
    const rng = makeRng(54);
    let id = 100;
    const founders = mean(adults.map((m) => m.tailGene));
    for (let g = 1; g <= MICE.weismannGenerations; g++) {
      adults = adults.map((m) => ({ ...m, cut: true }));
      for (const m of adults) expect(tailLength(m)).toBeLessThanOrEqual(MICE.stub);
      adults = breedMice(adults, rng, id, g);
      id += adults.length;
      for (const m of adults) {
        expect(m.cut).toBe(false);
        expect(tailLength(m)).toBeGreaterThan(6.5); // full-length tail
      }
    }
    expect(Math.abs(mean(adults.map((m) => m.tailGene)) - founders)).toBeLessThan(0.6);
  });
});

describe('giraffes: genotype vs phenotype', () => {
  it('calves inherit genes, never the stretch', () => {
    const herd = initGiraffes(3).map((g) => ({ ...g, stretch: 0.5 })); // absurdly large stretch
    const calves = breedGiraffes(herd, makeRng(1), 100, 1);
    const byId = new Map(herd.map((g) => [g.id, g]));
    for (const c of calves) {
      const p = byId.get(c.parentId ?? -1)!;
      expect(Math.abs(c.G - p.G)).toBeLessThan(0.15); // genes ± mutation
      expect(Math.abs(c.G - neckLength(p))).toBeGreaterThan(0.3); // not the stretched neck
      expect(c.stretch).toBeLessThanOrEqual(GIRAFFE.stretchMax);
    }
  });

  it('short trees: every giraffe stretches, yet genes barely move', () => {
    const changes = seeds.map((seed) => {
      const { genes } = simulateGiraffes({ seed, generations: 10, trees: 'short' });
      return genes[10] - genes[0];
    });
    expect(Math.abs(mean(changes))).toBeLessThan(0.03);
    for (const d of changes) expect(Math.abs(d)).toBeLessThan(0.1);
  });

  it('tall trees: genetic neck length rises through differential survival', () => {
    const rises = seeds.map((seed) => {
      const { genes } = simulateGiraffes({ seed, generations: 10, trees: 'tall' });
      return genes[10] - genes[0];
    });
    expect(mean(rises)).toBeGreaterThan(0.2);
    // Herds that start nearer the leaves have less to gain, but every herd rises.
    for (const d of rises) expect(d).toBeGreaterThan(0.08);
  });
});
