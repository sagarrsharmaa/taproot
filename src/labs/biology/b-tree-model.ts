/**
 * Model for lab.bio.tree-of-life — a dated phylogeny of eight living species.
 *
 * Divergence times are rounded median estimates (TimeTree 5, Kumar et al. 2022; consistent with
 * the primate literature): chimp–bonobo ≈ 1–2 Mya, human–chimp ≈ 6–7 Mya, human–gorilla ≈ 8–10 Mya,
 * human–orangutan ≈ 14–16 Mya, human–macaque ≈ 25–30 Mya, human–mouse ≈ 85–95 Mya,
 * human–chicken ≈ 310–330 Mya. Pure functions only (no React) so it is unit-testable.
 */

export type Group = 'ape' | 'monkey' | 'rodent' | 'bird';

export interface PhyloNode {
  id: string;
  /** Age in millions of years ago (0 = alive today). */
  mya: number;
  name: string;
  /** Tips only. */
  latin?: string;
  group?: Group;
  /** Forks only: human-readable date range and a one-paragraph description. */
  range?: string;
  blurb?: string;
  children?: [PhyloNode, PhyloNode];
}

const tip = (id: string, name: string, latin: string, group: Group): PhyloNode => ({ id, mya: 0, name, latin, group });
const fork = (id: string, mya: number, range: string, name: string, blurb: string, a: PhyloNode, b: PhyloNode): PhyloNode => ({
  id,
  mya,
  range,
  name,
  blurb,
  children: [a, b],
});

/** Default drawing puts humans on top — the way many textbook trees (and ladders) do. */
export const TREE: PhyloNode = fork(
  'amniotes',
  320,
  '310–330',
  'Bird–mammal ancestor',
  'An egg-laying, reptile-like animal from about 320 million years ago. Chickens are not “less evolved”: their lineage has been evolving for exactly as long as ours.',
  fork(
    'euarch',
    90,
    '85–95',
    'Rodent–primate ancestor',
    'A small mammal living among the dinosaurs about 90 million years ago. One branch of its descendants led to mice, the other to primates.',
    fork(
      'catarrhines',
      29,
      '25–30',
      'Monkey–ape ancestor',
      'Old World monkeys such as macaques and the apes shared an ancestor about 25–30 million years ago. Monkeys are cousins on a parallel branch, not an earlier stage of apes.',
      fork(
        'hominids',
        15,
        '14–16',
        'Great-ape ancestor',
        'Orangutans branched off about 15 million years ago, so they are equally related to every African ape — humans included.',
        fork(
          'african',
          9,
          '8–10',
          'African-ape ancestor',
          'The last shared ancestor of gorillas, chimpanzees, bonobos and humans lived about 8–10 million years ago.',
          fork(
            'hominini',
            6.5,
            '6–7',
            'Human–chimp ancestor',
            'An African ape that lived about 6–7 million years ago. It was neither a chimpanzee nor a human: one population of its descendants led to us, another to chimpanzees and bonobos.',
            tip('human', 'Human', 'Homo sapiens', 'ape'),
            fork(
              'panins',
              1.8,
              '1–2',
              'Chimp–bonobo ancestor',
              'Chimpanzees and bonobos split only about 1–2 million years ago — possibly when the Congo River divided their ancestors’ range.',
              tip('chimp', 'Chimpanzee', 'Pan troglodytes', 'ape'),
              tip('bonobo', 'Bonobo', 'Pan paniscus', 'ape'),
            ),
          ),
          tip('gorilla', 'Gorilla', 'Gorilla gorilla', 'ape'),
        ),
        tip('orangutan', 'Orangutan', 'Pongo pygmaeus', 'ape'),
      ),
      tip('macaque', 'Macaque', 'Macaca mulatta', 'monkey'),
    ),
    tip('mouse', 'Mouse', 'Mus musculus', 'rodent'),
  ),
  tip('chicken', 'Chicken', 'Gallus gallus', 'bird'),
);

export const ROOT_MYA = TREE.mya;

/** The "march of progress" ordering a ladder picture implies (bottom → top). Bonobo has no rung. */
export const LADDER_ORDER = ['chicken', 'mouse', 'macaque', 'orangutan', 'gorilla', 'chimp', 'human'] as const;

export function allNodes(node: PhyloNode = TREE): PhyloNode[] {
  return [node, ...(node.children ? node.children.flatMap((c) => allNodes(c)) : [])];
}
export const FORKS: PhyloNode[] = allNodes().filter((n) => n.children);
export const TIPS: PhyloNode[] = allNodes().filter((n) => !n.children);
export const NODE_BY_ID: Record<string, PhyloNode> = Object.fromEntries(allNodes().map((n) => [n.id, n]));

/** Number of distinct drawings of the same tree (each fork can be rotated): 2^forks. */
export const DRAWINGS = 2 ** FORKS.length;

/** Children in drawing order, honouring rotated forks. */
export function orderedChildren(node: PhyloNode, flips: ReadonlySet<string>): PhyloNode[] {
  if (!node.children) return [];
  return flips.has(node.id) ? [node.children[1], node.children[0]] : [node.children[0], node.children[1]];
}

/** Tip ids top → bottom for a set of rotated forks. */
export function tipOrder(flips: ReadonlySet<string>, node: PhyloNode = TREE): string[] {
  if (!node.children) return [node.id];
  return orderedChildren(node, flips).flatMap((c) => tipOrder(flips, c));
}

/** 1-based index of this drawing among the DRAWINGS equivalent ones. */
export function drawingNumber(flips: ReadonlySet<string>): number {
  return FORKS.reduce((acc, f, i) => acc + (flips.has(f.id) ? 2 ** i : 0), 0) + 1;
}

/** Parent lookup. */
export const PARENT: Record<string, string | undefined> = (() => {
  const out: Record<string, string | undefined> = {};
  for (const n of allNodes()) for (const c of n.children ?? []) out[c.id] = n.id;
  return out;
})();

/** Node ids from `id` up to the root (inclusive). */
export function ancestry(id: string): string[] {
  const out = [id];
  let p = PARENT[id];
  while (p) {
    out.push(p);
    p = PARENT[p];
  }
  return out;
}

/** Most recent common ancestor (fork) of two different tips. */
export function mrca(a: string, b: string): PhyloNode {
  const up = new Set(ancestry(a));
  for (const id of ancestry(b)) if (up.has(id) && id !== a && id !== b) return NODE_BY_ID[id];
  return TREE;
}

/** Node ids on the path from tip `from` up to (and including) ancestor `to`. */
export function pathUp(from: string, to: string): string[] {
  const up = ancestry(from);
  const i = up.indexOf(to);
  return i < 0 ? up : up.slice(0, i + 1);
}

/**
 * Relationship signature: for every pair of tips, the id of their MRCA. Rotating forks must never
 * change it — that's the point the lab makes ("tip order is meaningless").
 */
export function relationshipSignature(): string {
  const ids = TIPS.map((t) => t.id).sort();
  const parts: string[] = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) parts.push(`${ids[i]}|${ids[j]}:${mrca(ids[i], ids[j]).id}`);
  return parts.join(',');
}

/** Pseudo-log time axis: x ∝ log10(1 + Mya) — spreads recent splits while keeping 320 Mya on screen. */
export function compressedFrac(mya: number): number {
  return Math.log10(1 + mya) / Math.log10(1 + ROOT_MYA);
}
export function linearFrac(mya: number): number {
  return mya / ROOT_MYA;
}
