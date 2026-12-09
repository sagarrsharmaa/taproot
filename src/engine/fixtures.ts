/**
 * Synthetic fixture domains for engine tests and the evaluation harness. Real content is
 * authored in parallel, so the statistical tests run against these (realistically shaped)
 * domains and against whatever real content exists.
 *
 * Not imported by the app — tree-shaken out of the production bundle.
 */
import type { Concept, Domain, Item, Misconception, Option } from '../content/schema';
import { mixSeed, mulberry32 } from './rng';

/** Tier spec: `true` = the correct option, `null` = untagged distractor, string = misconception-tagged distractor. */
export type TierSpec = (true | null | string)[];

const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f'];

function tier(spec: TierSpec, label: string): Option[] {
  return spec.map((s, i) => ({
    id: LETTERS[i],
    text: `${label} option ${LETTERS[i]}`,
    correct: s === true,
    ...(typeof s === 'string' ? { misconceptionId: s } : {}),
  }));
}

export function fixtureItem(
  id: string,
  conceptId: string,
  answers: TierSpec,
  reasons: TierSpec,
  extra: { alsoTests?: string[]; transferOnly?: boolean } = {},
): Item {
  return {
    id,
    conceptId,
    ...(extra.alsoTests ? { alsoTests: extra.alsoTests } : {}),
    representation: 'verbal',
    stem: `Fixture item ${id}`,
    answers: tier(answers, 'Answer'),
    reasons: tier(reasons, 'Reason'),
    explanation: 'Fixture explanation.',
    ...(extra.transferOnly ? { transferOnly: true } : {}),
  };
}

export function fixtureConcept(id: string, prerequisites: string[] = []): Concept {
  return { id, name: id, summary: `Summary of ${id}`, prerequisites, gradeBand: 'Fixture' };
}

export function fixtureMisconception(id: string, conceptIds: string[], prevalence: number): Misconception {
  return {
    id,
    name: id,
    studentVoice: `I think ${id}.`,
    explanation: 'Fixture.',
    conceptIds,
    prevalence,
    sources: [{ label: 'Fixture' }],
    bridge: 'Fixture.',
    keyIdeas: [
      { id: 'k1', statement: 'Fixture idea one.', patterns: ['one'] },
      { id: 'k2', statement: 'Fixture idea two.', patterns: ['two'] },
    ],
    flagPatterns: ['fixture', 'think'],
    sproutQuestions: ['Why?', 'How?', 'What if?'],
  };
}

function domainOf(id: string, concepts: Concept[], misconceptions: Misconception[], items: Item[]): Domain {
  return {
    id: 'physics',
    name: `Fixture ${id}`,
    subject: 'Fixture',
    tagline: 'Fixture',
    whyItMatters: 'Fixture',
    gradeBand: 'Fixture',
    color: '#2f6fdb',
    emoji: '🧪',
    concepts,
    misconceptions,
    items,
    references: [],
  };
}

/**
 * Tiny domain (6 concepts + 3 misconceptions = 9 latent variables) — small enough for exact
 * enumeration, rich enough to exercise every factor type (roots, multi-parent noisy-AND,
 * misconception coupling, alsoTests, answer-only / reason-only / two-tier tags).
 */
export function tinyDomain(): Domain {
  const concepts = [
    fixtureConcept('t.a'),
    fixtureConcept('t.b'),
    fixtureConcept('t.c', ['t.a']),
    fixtureConcept('t.d', ['t.b', 't.c']),
    fixtureConcept('t.e', ['t.c']),
    fixtureConcept('t.f', ['t.d', 't.e']),
  ];
  const misconceptions = [
    fixtureMisconception('t.m1', ['t.c'], 0.4),
    fixtureMisconception('t.m2', ['t.d', 't.f'], 0.3),
    fixtureMisconception('t.m3', ['t.e'], 0.55),
  ];
  const items = [
    fixtureItem('t.q1', 't.a', [true, null, null], [null, true, null]),
    fixtureItem('t.q2', 't.c', ['t.m1', true, null], ['t.m1', null, true]),
    fixtureItem('t.q3', 't.d', [true, null, 't.m2'], ['t.m2', true, null, 't.m1'], { alsoTests: ['t.b'] }),
    fixtureItem('t.q4', 't.e', [null, true, 't.m3'], [true, 't.m3', null]),
    fixtureItem('t.q5', 't.f', [true, 't.m2', null, null], [null, true, 't.m3']),
    fixtureItem('t.q6', 't.b', [null, null, true], [true, null, null]),
    fixtureItem('t.q7', 't.c', [true, 't.m1', null], [true, null, 't.m1'], { transferOnly: true }),
  ];
  return domainOf('tiny', concepts, misconceptions, items);
}

/**
 * Full-size fixture shaped like the Forces & Motion spine: 14 concepts, 8 misconceptions,
 * 27 probe items written in "textbook order" (grouped by concept, foundations first) — the
 * order a fixed-form test would use — plus 8 transfer items. Mixes two-tier misconception
 * signatures, reason-only signatures (false-positive traps), answer-only signatures, and
 * items with untagged distractors.
 */
export function forcesFixture(): Domain {
  const C = (id: string, pre: string[] = []) => fixtureConcept(`f.${id}`, pre.map((p) => `f.${p}`));
  const concepts = [
    C('position'),
    C('velocity', ['position']),
    C('acceleration', ['velocity']),
    C('force'),
    C('net-force', ['force']),
    C('normal-force', ['force']),
    C('friction', ['force']),
    C('inertia', ['net-force', 'velocity']),
    C('second-law', ['net-force', 'acceleration', 'inertia']),
    C('third-law', ['force']),
    C('mass-weight', ['force']),
    C('free-fall', ['second-law', 'mass-weight']),
    C('projectile', ['free-fall', 'inertia']),
    C('circular', ['second-law', 'inertia']),
  ];
  const M = (id: string, cs: string[], p: number) => fixtureMisconception(`f.mc.${id}`, cs.map((c) => `f.${c}`), p);
  const misconceptions = [
    M('impetus', ['inertia', 'second-law'], 0.6),
    M('force-velocity', ['second-law'], 0.45),
    M('heavier-faster', ['free-fall', 'mass-weight'], 0.5),
    M('zero-v-zero-a', ['acceleration', 'free-fall'], 0.5),
    M('bigger-pushes', ['third-law'], 0.65),
    M('curved-memory', ['inertia', 'circular'], 0.35),
    M('centrifugal', ['circular'], 0.45),
    M('passive-surfaces', ['normal-force', 'net-force'], 0.4),
  ];
  const I = fixtureItem;
  const imp = 'f.mc.impetus';
  const fv = 'f.mc.force-velocity';
  const hf = 'f.mc.heavier-faster';
  const zv = 'f.mc.zero-v-zero-a';
  const bp = 'f.mc.bigger-pushes';
  const cm = 'f.mc.curved-memory';
  const cf = 'f.mc.centrifugal';
  const ps = 'f.mc.passive-surfaces';
  const items: Item[] = [
    I('f.q.position-1', 'f.position', [true, null, null], [null, true, null]),
    I('f.q.velocity-1', 'f.velocity', [null, true, null, null], [true, null, null]),
    I('f.q.velocity-2', 'f.velocity', [true, null, null], [null, null, true], { alsoTests: ['f.position'] }),
    I('f.q.accel-1', 'f.acceleration', [zv, true, null], [true, zv, null]),
    I('f.q.accel-2', 'f.acceleration', [true, null, zv], [null, true, zv]),
    I('f.q.force-1', 'f.force', [null, true, null], [true, null, null]),
    I('f.q.net-1', 'f.net-force', [true, null, ps], [null, true, ps]),
    I('f.q.normal-1', 'f.normal-force', [ps, true, null], [ps, null, true]),
    I('f.q.normal-2', 'f.normal-force', [true, null, null], [true, ps, null]),
    I('f.q.friction-1', 'f.friction', [true, imp, null], [null, true, imp]),
    I('f.q.inertia-1', 'f.inertia', [imp, true, null], [imp, true, null]),
    I('f.q.inertia-2', 'f.inertia', [true, cm, null], [cm, null, true]),
    I('f.q.inertia-3', 'f.inertia', [true, null, null], [true, imp, null, cm]),
    I('f.q.second-1', 'f.second-law', [fv, null, true], [true, fv, imp]),
    I('f.q.second-2', 'f.second-law', [true, fv, null], [null, true, fv], { alsoTests: ['f.acceleration'] }),
    I('f.q.second-3', 'f.second-law', [true, null, imp], [fv, true, null]),
    I('f.q.third-1', 'f.third-law', [bp, true, null], [true, bp, null]),
    I('f.q.third-2', 'f.third-law', [true, bp, null], [bp, null, true]),
    I('f.q.third-3', 'f.third-law', [true, null, null], [null, bp, true]),
    I('f.q.mass-1', 'f.mass-weight', [hf, true, null], [true, null, hf]),
    I('f.q.fall-1', 'f.free-fall', [true, hf, null], [hf, true, null]),
    I('f.q.fall-2', 'f.free-fall', [zv, null, true], [true, zv, null], { alsoTests: ['f.acceleration'] }),
    I('f.q.fall-3', 'f.free-fall', [true, null, hf], [null, true, zv]),
    I('f.q.projectile-1', 'f.projectile', [true, imp, null], [imp, true, null], { alsoTests: ['f.inertia'] }),
    I('f.q.circular-1', 'f.circular', [cf, true, cm], [true, cf, cm]),
    I('f.q.circular-2', 'f.circular', [true, cm, null], [cf, true, null]),
    I('f.q.circular-3', 'f.circular', [true, null, cf], [null, cf, true]),
    // transfer-only
    I('f.t.impetus', 'f.inertia', [true, imp, null], [imp, true, null], { transferOnly: true }),
    I('f.t.force-velocity', 'f.second-law', [fv, true, null], [true, fv, null], { transferOnly: true }),
    I('f.t.heavier', 'f.free-fall', [true, hf, null], [null, hf, true], { transferOnly: true }),
    I('f.t.zero', 'f.acceleration', [zv, true, null], [true, null, zv], { transferOnly: true }),
    I('f.t.bigger', 'f.third-law', [true, bp, null], [bp, true, null], { transferOnly: true }),
    I('f.t.curved', 'f.inertia', [cm, true, null], [true, cm, null], { transferOnly: true }),
    I('f.t.centrifugal', 'f.circular', [true, cf, null], [cf, null, true], { transferOnly: true }),
    I('f.t.surfaces', 'f.normal-force', [ps, true, null], [true, ps, null], { transferOnly: true }),
  ];
  return domainOf('forces', concepts, misconceptions, items);
}

/**
 * A random, valid domain (DAG + coupled misconceptions + tagged items) for property tests.
 */
export function randomDomain(
  seed: number,
  opts: { concepts?: number; misconceptions?: number; items?: number } = {},
): Domain {
  const rng = mulberry32(mixSeed(seed, 0xd0d0));
  const nC = opts.concepts ?? 8;
  const nM = opts.misconceptions ?? 4;
  const nI = opts.items ?? 14;
  const concepts: Concept[] = [];
  for (let i = 0; i < nC; i++) {
    const pre: string[] = [];
    for (let j = 0; j < i; j++) if (rng() < Math.min(0.5, 1.6 / i)) pre.push(`r.c${j}`);
    concepts.push(fixtureConcept(`r.c${i}`, pre.slice(0, 3)));
  }
  const misconceptions: Misconception[] = [];
  for (let m = 0; m < nM; m++) {
    const targets = new Set<string>([`r.c${Math.floor(rng() * nC)}`]);
    if (rng() < 0.4) targets.add(`r.c${Math.floor(rng() * nC)}`);
    misconceptions.push(fixtureMisconception(`r.m${m}`, [...targets], 0.2 + 0.5 * rng()));
  }
  const items: Item[] = [];
  for (let i = 0; i < nI; i++) {
    const concept = `r.c${Math.floor(rng() * nC)}`;
    const mcFor = (): string | null => (rng() < 0.6 ? `r.m${Math.floor(rng() * nM)}` : null);
    const mkTier = (): TierSpec => {
      const n = rng() < 0.5 ? 3 : 4;
      const spec: TierSpec = Array.from({ length: n }, () => mcFor());
      spec[Math.floor(rng() * n)] = true;
      return spec;
    };
    items.push(fixtureItem(`r.q${i}`, concept, mkTier(), mkTier()));
  }
  return domainOf(`random-${seed}`, concepts, misconceptions, items);
}
