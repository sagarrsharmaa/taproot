/**
 * THE TAPROOT TREE — the report's signature visualization (hand-built SVG).
 *
 * Foundational concepts are roots drawn underground; advanced concepts form the trunk and
 * canopy. Each node is a ring gauge of P(mastered) (arc length + number + band word, so
 * color is never the only cue). Misconceptions attach as red "rot" on the most foundational
 * concept they block, sized by P(held). Ranked root causes glow and carry a "Root #n" tag.
 *
 * Keyboard: the tree is one tab stop (roving tabindex). Arrow keys move between nodes
 * (↑ toward the canopy, ↓ toward the roots, ←/→ within a layer), Home/End jump.
 * Focus, hover or click shows the concept in the detail panel.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Domain, Misconception } from '../../content/schema';
import type { SavedSession } from '../../state/store';
import { CLASS_META, Pill, ProgressBar, RichText } from '../ui';
import {
  BAND_META,
  CLASS_GLYPH,
  evidenceForConcept,
  hasText,
  masteryBand,
  pct,
  plain,
  truncate,
  type ReviewRow,
  type RootCauseView,
} from './model';
import { NODE_R, ancestorsOf, descendantsOf, wrapLabel, type TreeLayout, type TreeNode } from './treeLayout';

interface Props {
  domain: Domain;
  session: SavedSession;
  layout: TreeLayout;
  rows: ReviewRow[];
  roots: RootCauseView[];
  /** misconception id → anchor concept id */
  anchors: Map<string, string>;
  selectedId: string | null;
  onSelect: (conceptId: string) => void;
  /** Concepts to emphasise (e.g. while hovering a root-cause card). */
  highlight?: Set<string> | null;
  /** Bumped when the selection is set from outside the tree ("Show on tree"); briefly ignores hover. */
  pinNonce?: number;
}

interface RotMark {
  m: Misconception;
  p: number;
  repaired: boolean;
}

const ROT_THRESHOLD = 0.35;

/** Deterministic organic blob (rot) path of radius r. */
function blobPath(r: number, seed: number): string {
  const pts: string[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.08 * Math.cos(a * 5 + seed * 1.7);
    pts.push(`${(Math.cos(a) * r * k).toFixed(1)} ${(Math.sin(a) * r * k).toFixed(1)}`);
  }
  // Smooth closed curve through points (Catmull-Rom → Bézier).
  const P = pts.map((s) => s.split(' ').map(Number));
  let d = `M${P[0][0]} ${P[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n];
    const p1 = P[i];
    const p2 = P[(i + 1) % n];
    const p3 = P[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d + 'Z';
}

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rot slots around a node: right, left, lower-right, lower-left (degrees, SVG y-down). */
const ROT_SLOTS = [8, 172, 52, 128];

export default function TaprootTree({ domain, session, layout, rows, roots, anchors, selectedId, onSelect, highlight, pinNonce = 0 }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [hovered, setHovered] = useState<string | null>(null);
  const [focusInside, setFocusInside] = useState(false);
  const [view, setView] = useState<'tree' | 'list'>('tree');
  const [announce, setAnnounce] = useState('');
  const nodeRefs = useRef(new Map<string, SVGGElement>());
  const scrollRef = useRef<HTMLDivElement>(null);
  const d = session.diagnosis;
  // After an external "Show on tree", the page scrolls under a resting pointer; don't let that
  // accidental hover replace the pinned node.
  const hoverBlockedUntil = useRef(0);
  useEffect(() => {
    if (!pinNonce) return;
    hoverBlockedUntil.current = Date.now() + 1200;
    setHovered(null);
  }, [pinNonce]);

  // Misconception rot grouped by the concept it is drawn on.
  const rotByConcept = useMemo(() => {
    const rootIds = new Set(roots.filter((r) => r.misconception).map((r) => r.cause.id));
    const out = new Map<string, RotMark[]>();
    for (const m of domain.misconceptions) {
      const p = d.misconceptions[m.id] ?? 0;
      if (p < ROT_THRESHOLD && !rootIds.has(m.id)) continue;
      const anchor = anchors.get(m.id);
      if (!anchor) continue;
      out.set(anchor, [...(out.get(anchor) ?? []), { m, p, repaired: !!session.repairs[m.id]?.transferPassed }]);
    }
    for (const list of out.values()) list.sort((a, b) => b.p - a.p);
    return out;
  }, [domain, d, anchors, roots, session.repairs]);

  // Root-cause rank tags grouped by anchor concept.
  const rootRanks = useMemo(() => {
    const out = new Map<string, RootCauseView[]>();
    for (const r of roots) if (r.anchorConceptId) out.set(r.anchorConceptId, [...(out.get(r.anchorConceptId) ?? []), r]);
    return out;
  }, [roots]);

  const activeId = hovered ?? selectedId;
  const emphasis: Set<string> | null = useMemo(() => {
    if (highlight && highlight.size) return highlight;
    if (!activeId || (!hovered && !focusInside)) return null;
    return new Set([activeId, ...ancestorsOf(domain.concepts, activeId), ...descendantsOf(domain.concepts, activeId)]);
  }, [highlight, activeId, hovered, focusInside, domain.concepts]);

  const tabStop = selectedId && layout.byId.has(selectedId) ? selectedId : (layout.nodes[0]?.id ?? null);

  // On narrow screens the SVG scrolls sideways — start centred on the trunk.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = (el.scrollWidth - el.clientWidth) * (layout.trunkX / layout.width);
  }, [layout, view]);

  const focusNode = (id: string) => {
    onSelect(id);
    nodeRefs.current.get(id)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<SVGGElement>, node: TreeNode) => {
    const layer = layout.layers[node.depth];
    const idx = layer.indexOf(node.id);
    const nearestIn = (depth: number, dir: 1 | -1): string | null => {
      for (let dd = depth; dd >= 0 && dd <= layout.maxDepth; dd += dir) {
        const l = layout.layers[dd];
        if (!l.length) continue;
        return l.reduce((best, id) =>
          Math.abs(layout.byId.get(id)!.x - node.x) < Math.abs(layout.byId.get(best)!.x - node.x) ? id : best,
        );
      }
      return null;
    };
    let next: string | null = null;
    switch (e.key) {
      case 'ArrowLeft':
        next = layer[idx - 1] ?? null;
        break;
      case 'ArrowRight':
        next = layer[idx + 1] ?? null;
        break;
      case 'ArrowUp':
        next = nearestIn(node.depth + 1, 1);
        break;
      case 'ArrowDown':
        next = nearestIn(node.depth - 1, -1);
        break;
      case 'Home':
        next = layout.layers.find((l) => l.length)?.[0] ?? null;
        break;
      case 'End': {
        const top = [...layout.layers].reverse().find((l) => l.length);
        next = top ? top[top.length - 1] : null;
        break;
      }
      case 'Enter':
      case ' ':
        e.preventDefault();
        onSelect(node.id);
        setAnnounce(`Showing details for ${node.concept.name}.`);
        return;
      default:
        return;
    }
    e.preventDefault();
    if (next) focusNode(next);
  };

  const regionOf = (n: TreeNode) =>
    n.underground ? 'Root — a foundation' : n.depth === layout.maxDepth ? 'Canopy — an advanced idea' : 'Trunk — builds on the roots';

  const ariaFor = (n: TreeNode) => {
    const p = d.concepts[n.id] ?? 0;
    const band = BAND_META[masteryBand(p)];
    const ranks = rootRanks.get(n.id);
    const rot = rotByConcept.get(n.id) ?? [];
    let s = `${n.concept.name}. ${regionOf(n)}. ${pct(p)} likely mastered: ${band.label.toLowerCase()}.`;
    if (ranks?.length) s += ` Root cause ${ranks.map((r) => `number ${r.rank}${r.repaired ? ' (repaired)' : ''}`).join(' and ')}.`;
    if (rot.length)
      s += ` ${rot.map((r) => `${r.repaired ? 'Repaired misconception' : 'Misconception'}: ${r.m.name}, ${pct(r.p)} likely`).join('; ')}.`;
    return s;
  };

  // Soil pebbles — deterministic per domain.
  const pebbles = useMemo(() => {
    const rnd = seeded(domain.id.length * 7919 + domain.concepts.length);
    const soilH = layout.height - layout.groundY;
    return Array.from({ length: 46 }, () => ({
      x: rnd() * layout.width,
      y: layout.groundY + 18 + rnd() * (soilH - 24),
      rx: 1.5 + rnd() * 4,
      ry: 1 + rnd() * 2.4,
      o: 0.25 + rnd() * 0.4,
    }));
  }, [domain, layout]);

  const above = layout.nodes.filter((n) => !n.underground);
  const groundRow = (n: TreeNode) =>
    n.underground ? layout.split - n.depth : n.depth - layout.split - 1; // distance from the ground, in rows

  const edgeRelated = (from: string, to: string) => !emphasis || (emphasis.has(from) && emphasis.has(to));

  const activeNode = activeId ? layout.byId.get(activeId) : undefined;
  const W = layout.width;
  const H = layout.height;
  const G = layout.groundY;

  return (
    <div className="rp-tree">
      <div className="rp-tree__toolbar">
        <div className="rp-seg" role="group" aria-label="Tree display">
          <button type="button" className="rp-seg__btn" aria-pressed={view === 'tree'} onClick={() => setView('tree')}>
            Tree
          </button>
          <button type="button" className="rp-seg__btn" aria-pressed={view === 'list'} onClick={() => setView('list')}>
            List
          </button>
        </div>
        <p className="rp-tree__hint muted">
          {view === 'tree' ? (
            <>
              <span className="rp-hide-touch">Hover, click or use the arrow keys on a node.</span>
              <span className="rp-show-touch">Tap a node · scroll sideways to explore.</span>
            </>
          ) : (
            'Every concept, grouped from roots to canopy.'
          )}
        </p>
      </div>

      <div className="rp-tree__body">
        {view === 'tree' ? (
          <div className="rp-tree__stage">
          <div className="rp-tree__scroll" ref={scrollRef}>
            <svg
              className="rp-tree__svg"
              viewBox={`0 0 ${W} ${H}`}
              role="group"
              aria-label={`Taproot tree for ${domain.name}: ${layout.nodes.length} concepts, foundations underground, advanced ideas above. ${roots.length} root cause${roots.length === 1 ? '' : 's'} marked.`}
              onMouseLeave={() => setHovered(null)}
            >
              <defs>
                <linearGradient id={`${uid}-sky`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#fffdf8" />
                  <stop offset="1" stopColor="#efe7d6" />
                </linearGradient>
                <linearGradient id={`${uid}-soil`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#3a2c20" />
                  <stop offset="0.35" stopColor="#2a2017" />
                  <stop offset="1" stopColor="#1c150f" />
                </linearGradient>
                <radialGradient id={`${uid}-glow`}>
                  <stop offset="0" stopColor="#e8c48a" stopOpacity="0.95" />
                  <stop offset="0.55" stopColor="#e8c48a" stopOpacity="0.35" />
                  <stop offset="1" stopColor="#e8c48a" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${uid}-canopy`}>
                  <stop offset="0" stopColor="#8fd18a" stopOpacity="0.42" />
                  <stop offset="1" stopColor="#8fd18a" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Sky + canopy haze */}
              <rect x="0" y="0" width={W} height={G} fill={`url(#${uid}-sky)`} />
              <g aria-hidden="true">
                {above.map((n) => (
                  <circle key={`c-${n.id}`} cx={n.x} cy={n.y - 6} r={86} fill={`url(#${uid}-canopy)`} />
                ))}
              </g>

              {/* Soil */}
              <rect x="0" y={G} width={W} height={H - G} fill={`url(#${uid}-soil)`} />
              <g aria-hidden="true">
                {pebbles.map((p, i) => (
                  <ellipse key={i} cx={p.x} cy={p.y} rx={p.rx} ry={p.ry} fill="#5a4636" opacity={p.o} />
                ))}
                <path
                  d={`M0 ${G + (H - G) * 0.42} Q ${W * 0.25} ${G + (H - G) * 0.36} ${W * 0.5} ${G + (H - G) * 0.44} T ${W} ${G + (H - G) * 0.4}`}
                  stroke="#f3e9d8"
                  strokeOpacity="0.05"
                  strokeWidth="10"
                  fill="none"
                />
              </g>

              {/* Region labels */}
              <g aria-hidden="true" className="rp-tree__region">
                {above.length > 0 && (
                  <text x="18" y="28" fill="#7d8a82">
                    CANOPY · ADVANCED IDEAS
                  </text>
                )}
                <text x="18" y={G + 26} fill="#e8c48a" opacity="0.85">
                  ROOTS · FOUNDATIONS
                </text>
              </g>

              {/* Trunk silhouette */}
              {above.length > 0 && (
                <path
                  aria-hidden="true"
                  className="rp-tree__trunk"
                  d={`M${layout.trunkX - 42} ${G + 2} C ${layout.trunkX - 18} ${G - 12}, ${layout.trunkX - 9} ${G - 40}, ${layout.trunkX - 7} ${layout.trunkTopY + 26}
                      L ${layout.trunkX + 7} ${layout.trunkTopY + 26} C ${layout.trunkX + 9} ${G - 40}, ${layout.trunkX + 18} ${G - 12}, ${layout.trunkX + 42} ${G + 2} Z`}
                  fill="#3a2c20"
                  opacity="0.92"
                />
              )}

              {/* Edges */}
              <g className="rp-tree__roots" aria-hidden="true">
                {layout.edges
                  .filter((e) => e.kind !== 'branch')
                  .map((e) => (
                    <path
                      key={`r-${e.from}-${e.to}`}
                      d={e.paths[0]}
                      className={`rp-edge rp-edge--root ${edgeRelated(e.from, e.to) ? '' : 'is-dim'} ${emphasis && edgeRelated(e.from, e.to) ? 'is-hot' : ''}`}
                    />
                  ))}
              </g>
              <g className="rp-tree__branches" aria-hidden="true">
                {layout.edges.map((e) => {
                  const d2 = e.kind === 'branch' ? e.paths[0] : e.kind === 'trunk' ? e.paths[1] : null;
                  if (!d2) return null;
                  return (
                    <path
                      key={`b-${e.from}-${e.to}`}
                      d={d2}
                      className={`rp-edge rp-edge--branch ${edgeRelated(e.from, e.to) ? '' : 'is-dim'} ${emphasis && edgeRelated(e.from, e.to) ? 'is-hot' : ''}`}
                    />
                  );
                })}
              </g>

              {/* Ground line with grass */}
              <g aria-hidden="true">
                <path
                  d={`M0 ${G} Q ${W * 0.125} ${G - 5} ${W * 0.25} ${G} T ${W * 0.5} ${G} T ${W * 0.75} ${G} T ${W} ${G} L ${W} ${G + 5} L 0 ${G + 5} Z`}
                  fill="#3f8f5a"
                />
                {Array.from({ length: 34 }, (_, i) => {
                  const x = (i + 0.5) * (W / 34) + ((i * 37) % 11) - 5;
                  const h = 6 + ((i * 53) % 7);
                  return (
                    <path
                      key={i}
                      d={`M${x} ${G} q 1 ${-h / 2} ${i % 2 ? 3 : -3} ${-h}`}
                      stroke="#3f8f5a"
                      strokeWidth="2"
                      strokeLinecap="round"
                      fill="none"
                    />
                  );
                })}
              </g>

              {/* Nodes */}
              <g onFocus={() => setFocusInside(true)} onBlur={() => setFocusInside(false)}>
                {layout.nodes.map((n) => {
                  const p = d.concepts[n.id] ?? 0;
                  const band = masteryBand(p);
                  const ranks = rootRanks.get(n.id);
                  const openRanks = ranks?.filter((r) => !r.repaired);
                  const allRepaired = !!ranks?.length && !openRanks?.length;
                  const rot = rotByConcept.get(n.id) ?? [];
                  const lines = wrapLabel(n.concept.name, 17, 3);
                  const selected = n.id === selectedId;
                  const dim = !!emphasis && !emphasis.has(n.id);
                  const hot = !!highlight?.has(n.id);
                  const ringR = NODE_R - 4;
                  return (
                    <g
                      key={n.id}
                      ref={(el) => {
                        if (el) nodeRefs.current.set(n.id, el);
                        else nodeRefs.current.delete(n.id);
                      }}
                      className={`rp-node rp-node--${band} ${n.underground ? 'is-under' : ''} ${selected ? 'is-selected' : ''} ${dim ? 'is-dim' : ''} ${hot ? 'is-hot' : ''} ${ranks ? 'is-root' : ''}`}
                      transform={`translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`}
                      data-node={n.id}
                      role="button"
                      tabIndex={n.id === tabStop ? 0 : -1}
                      aria-label={ariaFor(n)}
                      aria-pressed={selected}
                      aria-controls={`${uid}-detail`}
                      onClick={() => {
                        onSelect(n.id);
                        setAnnounce(`Showing details for ${n.concept.name}.`);
                      }}
                      onFocus={() => onSelect(n.id)}
                      onMouseEnter={() => {
                        if (Date.now() > hoverBlockedUntil.current) setHovered(n.id);
                      }}
                      onKeyDown={(e) => onKeyDown(e, n)}
                      style={{ ['--delay' as string]: `${120 + groundRow(n) * 110}ms` }}
                    >
                      <g className="rp-node__body">
                        {!!openRanks?.length && <circle className="rp-node__glow" r={54} fill={`url(#${uid}-glow)`} />}
                        {!!openRanks?.length && <circle className="rp-node__halo" r={NODE_R + 7} />}
                        <circle className="rp-node__hit" r={NODE_R + 14} />
                        <circle className="rp-node__focus" r={NODE_R + 7} />
                        {hot && <circle className="rp-node__hot" r={NODE_R + 5} />}
                        <circle className="rp-node__disc" r={NODE_R} />
                        <circle className="rp-node__track" r={ringR} />
                        <circle
                          className="rp-node__arc"
                          r={ringR}
                          pathLength={100}
                          strokeDasharray={`${Math.max(0.5, p * 100).toFixed(1)} 100`}
                          transform="rotate(-90)"
                          stroke={BAND_META[band].hex}
                        />
                        <text className="rp-node__pct" y="4.5" textAnchor="middle">
                          {Math.round(p * 100)}
                          <tspan className="rp-node__pctsign">%</tspan>
                        </text>
                        {band === 'solid' && (
                          <path
                            className="rp-node__leaf"
                            d="M0 0 C 2 -7, 9 -10, 14 -9 C 13 -3, 7 2, 0 0 Z"
                            transform={`translate(-6 ${-NODE_R + 1}) rotate(-28)`}
                          />
                        )}
                        <text className="rp-node__label" textAnchor="middle" y={NODE_R + 17}>
                          {lines.map((line, i) => (
                            <tspan key={i} x="0" dy={i === 0 ? 0 : 16}>
                              {line}
                            </tspan>
                          ))}
                        </text>
                        {rot.slice(0, ROT_SLOTS.length).map((r, i) => {
                          const a = (ROT_SLOTS[i] * Math.PI) / 180;
                          const rr = r.repaired ? 9 : 6 + 9 * r.p;
                          const dist = NODE_R + 3 + rr * 0.55;
                          const cx = Math.cos(a) * dist;
                          const cy = Math.sin(a) * dist;
                          return r.repaired ? (
                            <g key={r.m.id} className="rp-heal" transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}>
                              <title>{`Repaired: ${r.m.name}`}</title>
                              <circle r={rr} />
                              <path d="M-4 0.5 L-1.2 3.4 L4.2 -3" />
                            </g>
                          ) : (
                            <g key={r.m.id} className="rp-rot" transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}>
                              <title>{`${r.m.name} — ${pct(r.p)} likely`}</title>
                              <path className="rp-rot__blob" d={blobPath(rr, i * 2.3 + r.m.id.length)} />
                              <circle className="rp-rot__spot" cx={-rr * 0.3} cy={-rr * 0.2} r={Math.max(1.2, rr * 0.18)} />
                              <circle className="rp-rot__spot" cx={rr * 0.28} cy={rr * 0.25} r={Math.max(1, rr * 0.13)} />
                            </g>
                          );
                        })}
                        {ranks && (
                          <g className={`rp-tag ${allRepaired ? 'is-repaired' : ''}`} transform={`translate(0 ${-NODE_R - 17})`}>
                            {(() => {
                              const label =
                                (ranks.length === 1 ? `Root #${ranks[0].rank}` : `Root #${ranks.map((r) => r.rank).join(' · #')}`) +
                                (allRepaired ? ' ✓' : '');
                              const w = label.length * 7 + 18;
                              return (
                                <>
                                  <rect x={-w / 2} y={-11} width={w} height={21} rx={10.5} />
                                  <text y="4" textAnchor="middle">
                                    {label}
                                  </text>
                                </>
                              );
                            })()}
                          </g>
                        )}
                      </g>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
          <p className="rp-tree__scrollcue muted" aria-hidden="true">
            ← Scroll sideways to see the whole tree →
          </p>
          </div>
        ) : (
          <TreeList layout={layout} session={session} rootRanks={rootRanks} rotByConcept={rotByConcept} selectedId={selectedId} onSelect={onSelect} />
        )}

        <ConceptDetail
          id={`${uid}-detail`}
          domain={domain}
          session={session}
          node={activeNode}
          region={activeNode ? regionOf(activeNode) : ''}
          rows={rows}
          roots={roots}
          onSelect={onSelect}
        />
      </div>

      <Legend />
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}

function Ring({ p, size = 26 }: { p: number; size?: number }) {
  const band = masteryBand(p);
  const r = size / 2 - 3;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className={`rp-ring rp-ring--${band}`}>
      <circle cx={size / 2} cy={size / 2} r={r} className="rp-ring__track" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        className="rp-ring__arc"
        pathLength={100}
        strokeDasharray={`${Math.max(0.5, p * 100)} 100`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        stroke={BAND_META[band].hex}
      />
    </svg>
  );
}

function Legend() {
  return (
    <ul className="rp-legend" aria-label="How to read the tree">
      {(['solid', 'growing', 'notyet'] as const).map((b) => (
        <li key={b}>
          <Ring p={b === 'solid' ? 0.9 : b === 'growing' ? 0.62 : 0.28} size={22} />
          <span>
            <strong>{BAND_META[b].label}</strong> {b === 'solid' ? '80%+' : b === 'growing' ? '50–79%' : 'under 50%'}
          </span>
        </li>
      ))}
      <li>
        <svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true">
          <path d={blobPath(8, 1)} fill="#d1495b" stroke="#8e2a38" strokeWidth="1.2" />
        </svg>
        <span>
          <strong>Misconception</strong> bigger = more likely
        </span>
      </li>
      <li>
        <svg width="46" height="22" viewBox="-23 -11 46 22" aria-hidden="true">
          <rect x="-22" y="-10" width="44" height="20" rx="10" fill="#e8c48a" stroke="#c8924f" />
          <text y="4" textAnchor="middle" fontSize="11" fontWeight="700" fill="#2a2017">
            Root
          </text>
        </svg>
        <span>
          <strong>Root cause</strong> fix first
        </span>
      </li>
      <li>
        <svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true">
          <circle r="9" fill="#3f8f5a" />
          <path d="M-4 0.5 L-1.2 3.4 L4.2 -3" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
        <span>
          <strong>Repaired</strong>
        </span>
      </li>
    </ul>
  );
}

function TreeList({
  layout,
  session,
  rootRanks,
  rotByConcept,
  selectedId,
  onSelect,
}: {
  layout: TreeLayout;
  session: SavedSession;
  rootRanks: Map<string, RootCauseView[]>;
  rotByConcept: Map<string, RotMark[]>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const groups: { title: string; nodes: TreeNode[] }[] = [
    { title: 'Canopy & trunk — advanced ideas', nodes: layout.nodes.filter((n) => !n.underground) },
    { title: 'Roots — foundations', nodes: layout.nodes.filter((n) => n.underground) },
  ];
  return (
    <div className="rp-tlist">
      {groups
        .filter((g) => g.nodes.length)
        .map((g) => (
          <section key={g.title} className={`rp-tlist__group ${g.nodes[0].underground ? 'is-under' : ''}`}>
            <h3 className="rp-tlist__title">{g.title}</h3>
            <ul>
              {[...g.nodes]
                .sort((a, b) => b.depth - a.depth || a.x - b.x)
                .map((n) => {
                  const p = session.diagnosis.concepts[n.id] ?? 0;
                  const ranks = rootRanks.get(n.id);
                  const rot = rotByConcept.get(n.id) ?? [];
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        className={`rp-tlist__row ${n.id === selectedId ? 'is-selected' : ''}`}
                        aria-pressed={n.id === selectedId}
                        onClick={() => onSelect(n.id)}
                      >
                        <Ring p={p} />
                        <span className="rp-tlist__name">{n.concept.name}</span>
                        <span className="rp-tlist__meta">
                          {ranks?.map((r) => (
                            <span key={r.rank} className="rp-mini-tag">
                              Root #{r.rank}
                            </span>
                          ))}
                          {rot.some((r) => !r.repaired) && (
                            <span className="rp-mini-rot">
                              {rot.filter((r) => !r.repaired).length} misconception{rot.filter((r) => !r.repaired).length > 1 ? 's' : ''}
                            </span>
                          )}
                          <span className="rp-tlist__pct">
                            {pct(p)} · {BAND_META[masteryBand(p)].short}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
    </div>
  );
}

function ConceptDetail({
  id,
  domain,
  session,
  node,
  region,
  rows,
  roots,
  onSelect,
}: {
  id: string;
  domain: Domain;
  session: SavedSession;
  node: TreeNode | undefined;
  region: string;
  rows: ReviewRow[];
  roots: RootCauseView[];
  onSelect: (id: string) => void;
}) {
  if (!node) {
    return (
      <aside id={id} className="rp-detail">
        <p className="muted">Pick a node to see what Taproot inferred about it.</p>
      </aside>
    );
  }
  const c = node.concept;
  const p = session.diagnosis.concepts[c.id] ?? 0;
  const band = masteryBand(p);
  const ranks = roots.filter((r) => r.anchorConceptId === c.id);
  const mcs = domain.misconceptions
    .filter((m) => m.conceptIds.includes(c.id))
    .map((m) => ({ m, p: session.diagnosis.misconceptions[m.id] ?? 0 }))
    .filter((x) => x.p >= 0.2)
    .sort((a, b) => b.p - a.p);
  const ev = evidenceForConcept(rows, c.id);
  const prereqs = c.prerequisites.map((pid) => domain.concepts.find((x) => x.id === pid)).filter((x) => !!x);
  const unlocks = domain.concepts.filter((x) => x.prerequisites.includes(c.id));
  const rootIds = new Set(roots.map((r) => r.repairTarget).filter(Boolean));

  return (
    <aside id={id} className={`rp-detail rp-detail--${band}`} aria-label={`Details: ${c.name}`}>
      <div className="rp-detail__eyebrow">
        <span className="eyebrow">{region}</span>
        {ranks.map((r) => (
          <span key={r.rank} className="rp-mini-tag">
            Root #{r.rank}
          </span>
        ))}
      </div>
      <h3 className="rp-detail__title">{c.name}</h3>
      {hasText(c.gradeBand) && <p className="rp-detail__band muted">{c.gradeBand}</p>}

      <div className="rp-detail__prob">
        <span className="rp-detail__num" style={{ color: `color-mix(in srgb, ${BAND_META[band].css} 55%, var(--ink))` }}>
          {pct(p)}
        </span>
        <span className="rp-detail__probtext">
          chance you’ve mastered this · <strong>{BAND_META[band].label}</strong>
        </span>
      </div>
      <ProgressBar value={p} color={BAND_META[band].css} label={`${pct(p)} likely mastered`} />

      {hasText(c.summary) && <RichText className="rp-detail__summary" text={c.summary} />}

      {mcs.length > 0 && (
        <div className="rp-detail__block">
          <h4>Ideas tangled in this root</h4>
          <ul className="rp-detail__mcs">
            {mcs.map(({ m, p: mp }) => {
              const repaired = !!session.repairs[m.id]?.transferPassed;
              return (
                <li key={m.id}>
                  <div className="rp-detail__mchead">
                    <span className="rp-detail__mcname">{m.name}</span>
                    <Pill color={repaired ? 'var(--c-mastery)' : 'var(--c-misconception)'}>
                      {repaired ? 'Repaired ✓' : `${pct(mp)} likely`}
                    </Pill>
                  </div>
                  {hasText(m.studentVoice) && <q className="rp-detail__voice">{m.studentVoice}</q>}
                  {!repaired && (rootIds.has(m.id) || mp >= 0.5) && (
                    <Link className="rp-detail__link" to={`/repair/${session.id}/${m.id}`}>
                      Repair this root →
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="rp-detail__block">
        <h4>Evidence</h4>
        {ev.length ? (
          <ul className="rp-detail__ev">
            {ev.map((r) => (
              <li key={r.item.id}>
                <span className="rp-cls-dot" style={{ background: CLASS_META[r.cls].color }} aria-hidden="true">
                  {CLASS_GLYPH[r.cls]}
                </span>
                <span>
                  <span className="rp-detail__evq">Q{r.index}. {truncate(plain(r.item.stem), 90)}</span>{' '}
                  <span className="muted">— {CLASS_META[r.cls].short}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted rp-detail__small">
            No question asked here directly — inferred from related answers through the knowledge graph.
          </p>
        )}
      </div>

      {(prereqs.length > 0 || unlocks.length > 0) && (
        <div className="rp-detail__block rp-detail__links">
          {prereqs.length > 0 && (
            <div>
              <h4>Grows from</h4>
              <div className="rp-chips">
                {prereqs.map((x) => (
                  <button key={x!.id} type="button" className="rp-chip" onClick={() => onSelect(x!.id)}>
                    {x!.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {unlocks.length > 0 && (
            <div>
              <h4>Feeds</h4>
              <div className="rp-chips">
                {unlocks.map((x) => (
                  <button key={x.id} type="button" className="rp-chip" onClick={() => onSelect(x.id)}>
                    {x.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
