/**
 * Taproot tree layout — pure geometry for the prerequisite DAG.
 *
 * - Each concept's depth is its longest prerequisite path from a foundational concept.
 * - The shallow layers are drawn UNDERGROUND as roots (depth 0 deepest), the deeper
 *   layers rise above a ground line as trunk and canopy. The split balances node counts.
 * - Within a layer, nodes are ordered by barycenter sweeps (fewer crossings) and then
 *   positioned so each node sits near the concepts it connects to (organic, tree-like).
 * - Edges are tapered ribbons: roots thicken toward the ground, branches thin toward
 *   the canopy, and ground-crossing edges are bundled through a trunk.
 */
import type { Concept } from '../../content/schema';

export type EdgeKind = 'root' | 'trunk' | 'branch';

export interface TreeNode {
  id: string;
  concept: Concept;
  depth: number;
  underground: boolean;
  x: number;
  y: number;
}

export interface TreeEdge {
  /** Prerequisite concept id (lower / deeper). */
  from: string;
  /** Dependent concept id (higher). */
  to: string;
  kind: EdgeKind;
  /** Filled ribbon path(s). For trunk edges: [underground part, above-ground part]. */
  paths: string[];
}

export interface TreeLayout {
  width: number;
  height: number;
  groundY: number;
  trunkX: number;
  /** Highest depth drawn underground. */
  split: number;
  maxDepth: number;
  nodes: TreeNode[];
  byId: Map<string, TreeNode>;
  edges: TreeEdge[];
  /** Node ids per depth, ordered left → right. */
  layers: string[][];
  /** y of the lowest above-ground row (top of the trunk), or groundY if none. */
  trunkTopY: number;
}

export const NODE_R = 24;

const W = 820;
const MARGIN_X = 68;
const TOP_PAD = 70;
const ROW_ABOVE = 112;
const ROW_BELOW = 110;
const GAP_ABOVE = 92;
const GAP_BELOW = 92;
const BOTTOM_PAD = 66;
const MAX_SPACING = 160;

/** Longest-path depth for every concept (cycle-safe; unknown prerequisites ignored). */
export function computeDepths(concepts: Concept[]): Map<string, number> {
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const depth = new Map<string, number>();
  const visiting = new Set<string>();
  const visit = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) return 0; // cycle guard — content validator should prevent this
    visiting.add(id);
    const c = byId.get(id);
    let d = 0;
    for (const p of c?.prerequisites ?? []) if (byId.has(p)) d = Math.max(d, visit(p) + 1);
    visiting.delete(id);
    depth.set(id, d);
    return d;
  };
  for (const c of concepts) visit(c.id);
  return depth;
}

/** Choose the deepest underground layer so roots and canopy are balanced (ties favour roots). */
export function chooseSplit(layerSizes: number[]): number {
  const D = layerSizes.length - 1;
  if (D <= 0) return 0;
  const total = layerSizes.reduce((a, b) => a + b, 0);
  let best = 0;
  let bestDiff = Infinity;
  let under = 0;
  for (let k = 0; k < D; k++) {
    under += layerSizes[k];
    const diff = Math.abs(under - (total - under));
    if (diff < bestDiff || (diff === bestDiff && under >= total - under)) {
      best = k;
      bestDiff = diff;
    }
  }
  return best;
}

/** Small deterministic hash → [-1, 1) for organic wobble. */
function wobble(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) / 4294967296) * 2 - 1;
}

type Pt = { x: number; y: number };

function cubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

/** A filled, tapered ribbon along a cubic Bézier (w0 at start, w1 at end). */
export function ribbon(p0: Pt, p1: Pt, p2: Pt, p3: Pt, w0: number, w1: number, samples = 18): string {
  const pts: Pt[] = [];
  for (let i = 0; i <= samples; i++) pts.push(cubic(p0, p1, p2, p3, i / samples));
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= samples; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(samples, i + 1)];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const w = (w0 + (w1 - w0) * (i / samples)) / 2;
    left.push({ x: pts[i].x - ty * w, y: pts[i].y + tx * w });
    right.push({ x: pts[i].x + ty * w, y: pts[i].y - tx * w });
  }
  const f = (n: number) => n.toFixed(1);
  const fwd = left.map((p, i) => `${i ? 'L' : 'M'}${f(p.x)} ${f(p.y)}`).join('');
  const back = right
    .reverse()
    .map((p) => `L${f(p.x)} ${f(p.y)}`)
    .join('');
  return `${fwd}${back}Z`;
}

export function layoutTree(concepts: Concept[]): TreeLayout {
  const depths = computeDepths(concepts);
  const maxDepth = Math.max(0, ...depths.values());
  const layers: string[][] = Array.from({ length: maxDepth + 1 }, () => []);
  for (const c of concepts) layers[depths.get(c.id) ?? 0].push(c.id);

  const conceptById = new Map(concepts.map((c) => [c.id, c]));
  const prereqs = new Map<string, string[]>();
  const dependents = new Map<string, string[]>();
  for (const c of concepts) {
    const ps = c.prerequisites.filter((p) => conceptById.has(p));
    prereqs.set(c.id, ps);
    for (const p of ps) dependents.set(p, [...(dependents.get(p) ?? []), c.id]);
  }

  // --- 1. Order within layers: barycenter sweeps on fractional positions --------------
  const frac = new Map<string, number>();
  const refresh = (layer: string[]) => layer.forEach((id, i) => frac.set(id, (i + 0.5) / layer.length));
  layers.forEach(refresh);
  const bary = (id: string, nbrs: string[]) =>
    nbrs.length ? nbrs.reduce((s, n) => s + (frac.get(n) ?? 0.5), 0) / nbrs.length : (frac.get(id) ?? 0.5);
  for (let sweep = 0; sweep < 4; sweep++) {
    for (let d = 1; d <= maxDepth; d++) {
      const keyed = layers[d].map((id, i) => ({ id, i, k: bary(id, prereqs.get(id) ?? []) }));
      keyed.sort((a, b) => a.k - b.k || a.i - b.i);
      layers[d] = keyed.map((e) => e.id);
      refresh(layers[d]);
    }
    for (let d = maxDepth - 1; d >= 0; d--) {
      const keyed = layers[d].map((id, i) => ({ id, i, k: bary(id, dependents.get(id) ?? []) }));
      keyed.sort((a, b) => a.k - b.k || a.i - b.i);
      layers[d] = keyed.map((e) => e.id);
      refresh(layers[d]);
    }
  }

  // --- 2. Horizontal coordinates ---------------------------------------------------------
  const avail = W - 2 * MARGIN_X;
  const spacing = layers.map((l) => (l.length > 1 ? Math.min(MAX_SPACING, avail / (l.length - 1)) : 0));
  const xs = new Map<string, number>();
  layers.forEach((l, d) => l.forEach((id, i) => xs.set(id, W / 2 + (i - (l.length - 1) / 2) * spacing[d])));

  const place = (d: number) => {
    const l = layers[d];
    if (!l.length) return;
    const desired = l.map((id) => {
      const nb = [...(prereqs.get(id) ?? []), ...(dependents.get(id) ?? [])];
      const cur = xs.get(id)!;
      if (!nb.length) return cur;
      const mean = nb.reduce((s, n) => s + xs.get(n)!, 0) / nb.length;
      return cur * 0.45 + mean * 0.55;
    });
    const S = spacing[d];
    // Push right, push left, average → order-preserving with min spacing S.
    const L = [...desired];
    for (let i = 1; i < L.length; i++) L[i] = Math.max(L[i], L[i - 1] + S);
    const R = [...desired];
    for (let i = R.length - 2; i >= 0; i--) R[i] = Math.min(R[i], R[i + 1] - S);
    let out = L.map((v, i) => (v + R[i]) / 2);
    for (let i = 1; i < out.length; i++) out[i] = Math.max(out[i], out[i - 1] + S);
    // Re-centre on the desired mean, then clamp inside the margins.
    const shift = desired.reduce((a, b) => a + b, 0) / desired.length - out.reduce((a, b) => a + b, 0) / out.length;
    out = out.map((v) => v + shift);
    const span = out[out.length - 1] - out[0];
    if (span > avail) {
      const lo0 = out[0];
      out = out.map((v) => MARGIN_X + ((v - lo0) / span) * avail);
    }
    const lo = out[0];
    if (lo < MARGIN_X) out = out.map((v) => v + (MARGIN_X - lo));
    const hi = out[out.length - 1];
    if (hi > W - MARGIN_X) out = out.map((v) => v - (hi - (W - MARGIN_X)));
    l.forEach((id, i) => xs.set(id, out[i]));
  };
  for (let it = 0; it < 6; it++) {
    for (let d = 0; d <= maxDepth; d++) place(d);
    for (let d = maxDepth; d >= 0; d--) place(d);
  }

  // --- 3. Vertical coordinates ------------------------------------------------------------
  const split = maxDepth === 0 ? 0 : chooseSplit(layers.map((l) => l.length));

  // Balance each region: centre the canopy and the roots on the page, and let a narrow
  // canopy spread out a little so the tree fills its frame.
  const balance = (ids: string[], spread: number) => {
    if (!ids.length) return;
    const vals = ids.map((id) => xs.get(id)!);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const mid = (lo + hi) / 2;
    const span = hi - lo;
    const k = span > 0 ? Math.min(spread, avail / span) : 1;
    for (const id of ids) xs.set(id, W / 2 + (xs.get(id)! - mid) * Math.max(1, k));
  };
  const aboveIds = layers.slice(split + 1).flat();
  const belowIds = layers.slice(0, split + 1).flat();
  balance(aboveIds, aboveIds.length >= 3 ? 1.35 : 1);
  balance(belowIds, 1);
  const rowsAbove = maxDepth - split;
  const rowsBelow = split + 1;
  const groundY = rowsAbove > 0 ? TOP_PAD + (rowsAbove - 1) * ROW_ABOVE + GAP_ABOVE : TOP_PAD + 40;
  const height = groundY + GAP_BELOW + (rowsBelow - 1) * ROW_BELOW + BOTTOM_PAD;
  const yFor = (d: number) =>
    d > split ? groundY - GAP_ABOVE - (d - split - 1) * ROW_ABOVE : groundY + GAP_BELOW + (split - d) * ROW_BELOW;

  const nodes: TreeNode[] = [];
  const byId = new Map<string, TreeNode>();
  layers.forEach((l, d) =>
    l.forEach((id) => {
      const n: TreeNode = { id, concept: conceptById.get(id)!, depth: d, underground: d <= split, x: xs.get(id)!, y: yFor(d) };
      nodes.push(n);
      byId.set(id, n);
    }),
  );

  // Trunk sits under the canopy's centre of mass.
  const above = nodes.filter((n) => !n.underground);
  const trunkX = above.length ? above.reduce((s, n) => s + n.x, 0) / above.length : W / 2;
  const trunkTopY = rowsAbove > 0 ? yFor(split + 1) : groundY;

  // --- 4. Edges ----------------------------------------------------------------------------
  const edges: TreeEdge[] = [];
  for (const c of concepts) {
    for (const pId of prereqs.get(c.id) ?? []) {
      const p = byId.get(pId)!;
      const q = byId.get(c.id)!;
      const w = wobble(`${pId}>${c.id}`) * 18;
      if (p.underground && q.underground) {
        const dy = p.y - q.y;
        edges.push({
          from: pId,
          to: c.id,
          kind: 'root',
          paths: [ribbon(p, { x: p.x + w, y: p.y - dy * 0.5 }, { x: q.x - w, y: q.y + dy * 0.45 }, q, 2.2, 6.5)],
        });
      } else if (p.underground && !q.underground) {
        const gx = trunkX + ((p.x + q.x) / 2 - trunkX) * 0.3;
        const G = { x: gx, y: groundY };
        const dy1 = p.y - groundY;
        const dy2 = groundY - q.y;
        edges.push({
          from: pId,
          to: c.id,
          kind: 'trunk',
          paths: [
            ribbon(p, { x: p.x + w * 0.5, y: p.y - dy1 * 0.55 }, { x: gx, y: groundY + dy1 * 0.5 }, G, 2.4, 8),
            ribbon(G, { x: gx, y: groundY - dy2 * 0.5 }, { x: q.x - w * 0.5, y: q.y + dy2 * 0.55 }, q, 8, 2.6),
          ],
        });
      } else {
        const dy = p.y - q.y;
        edges.push({
          from: pId,
          to: c.id,
          kind: 'branch',
          paths: [ribbon(p, { x: p.x + w, y: p.y - dy * 0.5 }, { x: q.x - w, y: q.y + dy * 0.45 }, q, 6, 2.2)],
        });
      }
    }
  }

  return { width: W, height, groundY, trunkX, split, maxDepth, nodes, byId, edges, layers, trunkTopY };
}

/** Transitive prerequisites of a concept (not including itself). */
export function ancestorsOf(concepts: Concept[], id: string): Set<string> {
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const out = new Set<string>();
  const stack = [...(byId.get(id)?.prerequisites ?? [])];
  while (stack.length) {
    const cur = stack.pop()!;
    if (out.has(cur) || !byId.has(cur)) continue;
    out.add(cur);
    stack.push(...byId.get(cur)!.prerequisites);
  }
  return out;
}

/** Transitive dependents of a concept (not including itself). */
export function descendantsOf(concepts: Concept[], id: string): Set<string> {
  const out = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const c of concepts) {
      if (c.prerequisites.includes(cur) && !out.has(c.id) && c.id !== id) {
        out.add(c.id);
        stack.push(c.id);
      }
    }
  }
  return out;
}

/** Word-wrap a label into at most `maxLines` lines of ~`maxChars` characters. */
export function wrapLabel(text: string, maxChars = 18, maxLines = 2): string[] {
  // Prefer breaking before a parenthetical: "Newton's 2nd law" / "(F = ma)".
  const paren = text.indexOf(' (');
  if (maxLines >= 2 && text.length > maxChars && paren > 0) {
    const a = text.slice(0, paren);
    const b = text.slice(paren + 1);
    if (a.length <= maxChars + 2 && b.length <= maxChars + 2) return [a, b];
  }
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1] + ' ' + lines.slice(maxLines).join(' ');
  if (last.length > maxChars) last = last.slice(0, maxChars - 1).trimEnd() + '…';
  kept[maxLines - 1] = last;
  return kept;
}
