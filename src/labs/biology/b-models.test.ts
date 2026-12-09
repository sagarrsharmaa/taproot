import { describe, expect, it } from 'vitest';
import {
  DOSES,
  GROWTH,
  MIC_SUSCEPTIBLE,
  cellsAt,
  drugGrowth,
  expectedResistant,
  isResistantAt,
  makePlate,
  onDemandSpots,
  resistantSpots,
  timeToReach,
} from './b-antibiotic-model';
import { DRAWINGS, FORKS, TIPS, compressedFrac, drawingNumber, mrca, pathUp, relationshipSignature, tipOrder } from './b-tree-model';
import { antibioticLab } from './b-antibiotic';
import { treeOfLifeLab } from './b-tree-of-life';

describe('replica plating model', () => {
  it('logistic growth inverts cleanly', () => {
    for (const n of [10, 1e4, 1e7, 5e8]) expect(cellsAt(timeToReach(n, 0.7), 0.7)).toBeCloseTo(n, -Math.log10(n) + 4);
    expect(cellsAt(0)).toBeCloseTo(1, 6);
    expect(cellsAt(60)).toBeCloseTo(GROWTH.K, -3);
  });

  it('is deterministic per seed and lays colonies inside the agar without overlap', () => {
    const a = makePlate(28);
    const b = makePlate(28);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThanOrEqual(50);
    for (const c of a) expect(Math.hypot(c.u, c.v)).toBeLessThanOrEqual(0.85);
    for (let i = 0; i < a.length; i++)
      for (let j = i + 1; j < a.length; j++) expect(Math.hypot(a[i].u - a[j].u, a[i].v - a[j].v)).toBeGreaterThan(0.13);
  });

  it('mutations arise during growth (monotone in time), at a realistic rate', () => {
    const plate = makePlate(28);
    let prev = 0;
    for (let t = 10; t <= 36; t += 2) {
      const n = resistantSpots(plate, t).length;
      expect(n).toBeGreaterThanOrEqual(prev);
      prev = n;
    }
    expect(resistantSpots(plate, 12).length).toBe(0);
    // μ·K = 0.1 → ≈ 9.5 % of saturated colonies carry a resistant mutant
    let total = 0;
    let colonies = 0;
    for (let s = 1; s <= 200; s++) {
      const p = makePlate(s);
      colonies += p.length;
      total += resistantSpots(p, 36).length;
    }
    expect(total / colonies).toBeGreaterThan(0.07);
    expect(total / colonies).toBeLessThan(0.12);
    expect(expectedResistant(plate, 36)).toBeGreaterThan(4);
  });

  it('the default plate shows a handful of resistant colonies at 24 h', () => {
    const n = resistantSpots(makePlate(28), 24).length;
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(8);
  });

  it('dose selects but never creates: resistant count is independent of dose', () => {
    const plate = makePlate(28);
    const grow = (dose: number) => plate.filter((c) => drugGrowth(dose, isResistantAt(c, 24)) > 0).length;
    const selective = DOSES.filter((d) => d >= MIC_SUSCEPTIBLE);
    const counts = selective.map(grow);
    expect(new Set(counts).size).toBe(1);
    expect(counts[0]).toBe(resistantSpots(plate, 24).length);
    expect(grow(0)).toBe(plate.length);
  });

  it('spots are numbered clockwise and on-demand ghosts differ between plates', () => {
    const spots = resistantSpots(makePlate(28), 24);
    spots.forEach((s, i) => expect(s.n).toBe(i + 1));
    const a = onDemandSpots(28, 1, 5);
    const b = onDemandSpots(28, 2, 5);
    expect(a).toHaveLength(5);
    expect(a).not.toEqual(b);
  });
});

describe('tree of life model', () => {
  it('has 8 tips, 7 forks, 128 drawings', () => {
    expect(TIPS).toHaveLength(8);
    expect(FORKS).toHaveLength(7);
    expect(DRAWINGS).toBe(128);
  });

  it('humans and chimps meet at a 6–7 Mya ancestor; chimps and bonobos more recently', () => {
    expect(mrca('human', 'chimp').id).toBe('hominini');
    expect(mrca('human', 'chimp').mya).toBeGreaterThanOrEqual(6);
    expect(mrca('human', 'chimp').mya).toBeLessThanOrEqual(7);
    expect(mrca('human', 'bonobo').id).toBe('hominini');
    expect(mrca('chimp', 'bonobo').mya).toBeLessThan(mrca('human', 'chimp').mya);
    expect(mrca('orangutan', 'human').id).toBe(mrca('orangutan', 'gorilla').id);
    expect(mrca('mouse', 'chicken').id).toBe('amniotes');
  });

  it('rotating forks changes tip order but never relationships', () => {
    const base = tipOrder(new Set());
    expect(base[0]).toBe('human');
    const sig = relationshipSignature();
    const flips = new Set(['hominini', 'african', 'amniotes']);
    const order = tipOrder(flips);
    expect(order).not.toEqual(base);
    expect([...order].sort()).toEqual([...base].sort());
    expect(relationshipSignature()).toBe(sig);
    expect(drawingNumber(new Set())).toBe(1);
    expect(drawingNumber(new Set(FORKS.map((f) => f.id)))).toBe(128);
  });

  it('paths climb from tip to ancestor', () => {
    expect(pathUp('human', 'hominini')).toEqual(['human', 'hominini']);
    expect(pathUp('chimp', 'hominini')).toEqual(['chimp', 'panins', 'hominini']);
  });

  it('compressed axis is monotone and normalised', () => {
    expect(compressedFrac(0)).toBe(0);
    expect(compressedFrac(320)).toBeCloseTo(1);
    expect(compressedFrac(6.5)).toBeGreaterThan(compressedFrac(1.8));
  });
});

describe('lab definitions', () => {
  for (const lab of [antibioticLab, treeOfLifeLab]) {
    it(`${lab.id} has 3–4 options with exactly one correct and valid misconception ids`, () => {
      const opts = lab.prediction.options;
      expect(opts.length).toBeGreaterThanOrEqual(3);
      expect(opts.length).toBeLessThanOrEqual(4);
      expect(opts.filter((o) => o.correct)).toHaveLength(1);
      const known = ['bio.mc.need-driven', 'bio.mc.individuals-evolve', 'bio.mc.acquired-inherited', 'bio.mc.mutation-on-demand', 'bio.mc.all-random', 'bio.mc.fittest-strongest', 'bio.mc.progress-ladder'];
      for (const o of opts.filter((x) => !x.correct)) expect(known).toContain(o.misconceptionId);
      expect(lab.reveal).toMatch(/\*\*[^*]+\*\*/);
      expect(lab.misconceptionIds.every((m) => known.includes(m))).toBe(true);
    });
  }
});
