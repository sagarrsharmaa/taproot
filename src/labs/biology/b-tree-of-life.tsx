/**
 * lab.bio.tree-of-life — confronts bio.mc.progress-ladder
 * ("humans evolved from chimpanzees — we are the most evolved").
 *
 * A dated phylogeny of eight living species. Learners trace any two tips back to their most
 * recent common ancestor, rotate forks (tip order changes, relationships don't), switch the time
 * axis between compressed and true scale, and morph the tree into the familiar "ladder" picture
 * to see what that picture gets wrong. Model: ./b-tree-model.ts
 */
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, Readout, SimButton, SimControls, SimStage, SimToggle, mulberry32, useAnimationFrame } from '../shared/SimKit';
import { PAL, clamp, easeInOut, easeOut, lerp, useElementWidth, useOnce, useReducedMotion } from './b-kit';
import {
  DRAWINGS,
  FORKS,
  LADDER_ORDER,
  NODE_BY_ID,
  TIPS,
  TREE,
  compressedFrac,
  drawingNumber,
  linearFrac,
  mrca,
  pathUp,
  tipOrder,
  type Group,
  type PhyloNode,
} from './b-tree-model';

type View = 'tree' | 'ladder';
type Scale = 'compressed' | 'linear';

const GROUP_COLOR: Record<Group, string> = { ape: PAL.biology, monkey: PAL.leaf, rodent: PAL.gap, bird: PAL.root };
const GROUP_LABEL: Record<Group, string> = { ape: 'great ape', monkey: 'monkey', rodent: 'rodent', bird: 'bird' };
const SEL_COLOR = [PAL.physics, PAL.math] as const;
const SEL_LETTER = ['A', 'B'] as const;
const PAIRS: [string, string][] = [
  ['human', 'chimp'],
  ['chimp', 'bonobo'],
  ['human', 'gorilla'],
  ['macaque', 'human'],
  ['mouse', 'chicken'],
];
const GROW_SECONDS = 1.3;

const fmtMya = (m: number) => (m >= 10 ? `${Math.round(m)}` : m.toFixed(1));

interface Geo {
  W: number;
  H: number;
  narrow: boolean;
  chipW: number;
  chipH: number;
  rowH: number;
  headerH: number;
  xRoot: number;
  xPresent: number;
  axisY: number;
}

function geometry(W: number, predict: boolean): Geo {
  const narrow = W < 560;
  const chipW = narrow ? 100 : 180;
  const chipH = narrow ? 28 : 38;
  const rowH = narrow ? 40 : 48;
  const headerH = predict ? 60 : 34;
  const xPresent = W - 6 - chipW - (narrow ? 10 : 14);
  const xRoot = narrow ? 24 : 30;
  const axisY = headerH + 8 * rowH + 8;
  return { W, H: axisY + 44, narrow, chipW, chipH, rowH, headerH, xRoot, xPresent, axisY };
}

function onActivate(fn: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

function RotateGlyph() {
  return (
    <g fill="none" stroke={PAL.inkSoft} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
      <path d="M-4.2 -1.6 A4.6 4.6 0 0 1 3.6 -2.9" />
      <path d="M3.9 -5.4 L3.7 -2.6 L0.9 -2.9" />
      <path d="M4.2 1.6 A4.6 4.6 0 0 1 -3.6 2.9" />
      <path d="M-3.9 5.4 L-3.7 2.6 L-0.9 2.9" />
    </g>
  );
}

function TreeSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(760);
  const g = geometry(W, predict);

  const [flips, setFlips] = useState<ReadonlySet<string>>(() => new Set());
  const [selected, setSelected] = useState<string[]>([]);
  const [view, setView] = useState<View>('tree');
  const [scale, setScale] = useState<Scale>('compressed');
  const [rotations, setRotations] = useState(0);
  const [note, setNote] = useState('');
  const [animating, setAnimating] = useState(!predict);
  const [, setTick] = useState(0);
  const spinSeed = useRef(7);

  const order = useMemo(() => tipOrder(flips), [flips]);
  const targetRow = useMemo(() => Object.fromEntries(order.map((id, i) => [id, i])) as Record<string, number>, [order]);
  const disp = useRef({ rows: { ...targetRow }, L: 0, k: 0, grow: predict ? 1 : 0 });
  const Lt = view === 'ladder' ? 1 : 0;
  const kt = scale === 'linear' ? 1 : 0;

  useAnimationFrame(animating, (dt) => {
    const d = disp.current;
    if (reduced) {
      d.rows = { ...targetRow };
      d.L = Lt;
      d.k = kt;
      d.grow = 1;
      setAnimating(false);
      setTick((t) => t + 1);
      return;
    }
    const a = 1 - Math.exp(-dt * 7.5);
    let settled = true;
    for (const id of order) {
      const cur = d.rows[id] ?? targetRow[id];
      const diff = targetRow[id] - cur;
      if (Math.abs(diff) > 0.002) {
        d.rows[id] = cur + diff * a;
        settled = false;
      } else d.rows[id] = targetRow[id];
    }
    const approach = (cur: number, tgt: number, rate: number) => {
      const step = Math.sign(tgt - cur) * Math.min(Math.abs(tgt - cur), dt * rate);
      if (Math.abs(tgt - cur) > 1e-4) settled = false;
      return cur + step;
    };
    d.L = approach(d.L, Lt, 1.25);
    d.k = approach(d.k, kt, 1.1);
    if (d.grow < 1) {
      d.grow = Math.min(1, d.grow + dt / GROW_SECONDS);
      settled = false;
    }
    if (settled) setAnimating(false);
    setTick((t) => (t + 1) % 1e6);
  });
  const kick = () => setAnimating(true);

  /* ── geometry from the animated state ── */
  const d = disp.current;
  const L = easeInOut(d.L);
  const k = easeInOut(d.k);
  const frac = (mya: number) => lerp(compressedFrac(mya), linearFrac(mya), k);
  const X = (mya: number) => g.xPresent - (g.xPresent - g.xRoot) * frac(mya);
  const Yrow = (row: number) => g.headerH + g.rowH * (row + 0.5);
  const rowOf = (n: PhyloNode): number => (n.children ? (rowOf(n.children[0]) + rowOf(n.children[1])) / 2 : d.rows[n.id] ?? targetRow[n.id]);
  const nodeXY = (n: PhyloNode) => ({ x: n.children ? X(n.mya) : g.xPresent, y: Yrow(rowOf(n)) });

  // Ladder positions (chip left/centre-y): a staircase from bottom-left (chicken) to top-right (human).
  const ladderPos = (id: string): { x: number; y: number } => {
    const i = (LADDER_ORDER as readonly string[]).indexOf(id);
    const x0 = 14;
    const x1 = g.W - 8 - g.chipW;
    if (i < 0) return { x: x0, y: Yrow(0) }; // bonobo: no rung
    return { x: lerp(x0, x1, i / 6), y: Yrow(7 - i) };
  };
  const chipPos = (id: string) => {
    const tp = { x: g.xPresent + 10, y: Yrow(d.rows[id] ?? targetRow[id]) };
    const lp = ladderPos(id);
    return { x: lerp(tp.x, lp.x, L), y: lerp(tp.y, lp.y, L) };
  };

  /* ── branches ── */
  const branchPath = (() => {
    const segs: string[] = [];
    const walk = (n: PhyloNode) => {
      if (!n.children) return;
      const p = nodeXY(n);
      const kids = n.children.map(nodeXY);
      segs.push(`M${p.x.toFixed(1)} ${kids[0].y.toFixed(1)} V${kids[1].y.toFixed(1)}`);
      kids.forEach((c) => segs.push(`M${p.x.toFixed(1)} ${c.y.toFixed(1)} H${c.x.toFixed(1)}`));
      n.children.forEach(walk);
    };
    walk(TREE);
    const r = nodeXY(TREE);
    segs.push(`M${(r.x - 16).toFixed(1)} ${r.y.toFixed(1)} H${r.x.toFixed(1)}`);
    return segs.join(' ');
  })();

  const pair = selected.length === 2 ? (selected as [string, string]) : null;
  const anc = pair ? mrca(pair[0], pair[1]) : null;
  const lineagePath = (from: string, to: string) => {
    const ids = pathUp(from, to);
    let x = g.xPresent;
    let y = nodeXY(NODE_BY_ID[from]).y;
    let s = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (let i = 1; i < ids.length; i++) {
      const p = nodeXY(NODE_BY_ID[ids[i]]);
      x = p.x;
      s += ` H${x.toFixed(1)} V${p.y.toFixed(1)}`;
      y = p.y;
    }
    return s;
  };

  /* ── actions ── */
  const toggleTip = (id: string) => {
    if (predict) return;
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : selected.length >= 2 ? [selected[1], id] : [...selected, id];
    setSelected(next);
    announcePair(next);
  };
  const selectPair = (a: string, b: string) => {
    if (predict) return;
    setSelected([a, b]);
    announcePair([a, b]);
  };
  const announcePair = (next: string[]) => {
    if (next.length < 2) {
      setNote(next.length === 1 ? `${NODE_BY_ID[next[0]].name} selected. Pick a second species.` : 'Selection cleared.');
      return;
    }
    const m = mrca(next[0], next[1]);
    if (m.id === 'hominini' && view === 'tree') observed();
    setNote(
      view === 'ladder'
        ? 'The ladder has no forks, so there is no common ancestor to find. Switch back to the tree.'
        : `${NODE_BY_ID[next[0]].name} and ${NODE_BY_ID[next[1]].name} meet at their most recent common ancestor, about ${m.range} million years ago. Each lineage has evolved for the same ${fmtMya(m.mya)} million years since.`,
    );
  };
  const rotate = (f: PhyloNode) => {
    if (predict || view !== 'tree') return;
    setFlips((cur) => {
      const next = new Set(cur);
      if (next.has(f.id)) next.delete(f.id);
      else next.add(f.id);
      return next;
    });
    setRotations((r) => r + 1);
    kick();
    setNote(`Rotated the fork at ${fmtMya(f.mya)} million years ago. The order of the tips changed — every relationship stayed exactly the same.`);
  };
  const spin = () => {
    if (predict || view !== 'tree') return;
    const rnd = mulberry32(++spinSeed.current * 977);
    const next = new Set<string>();
    for (const f of FORKS) if (rnd() < 0.5) next.add(f.id);
    if (next.size === 0) next.add('hominini');
    setFlips(next);
    setRotations((r) => r + next.size);
    kick();
    setNote(`Rotated ${next.size} forks at random — drawing ${drawingNumber(next)} of ${DRAWINGS}. Same tree, same relationships.`);
  };
  const resetAll = () => {
    setFlips(new Set());
    setSelected([]);
    setView('tree');
    setScale('compressed');
    kick();
    setNote('Back to the starting drawing.');
  };
  const changeView = (v: string) => {
    setView(v as View);
    kick();
    setNote(
      v === 'ladder'
        ? 'Ladder view: the same eight species lined up as if each turned into the next. Notice what has gone missing.'
        : 'Tree view: every species sits at a tip, alive today, joined by shared ancestors.',
    );
    if (v === 'tree' && pair && mrca(pair[0], pair[1]).id === 'hominini') observed();
  };
  const changeScale = (v: string) => {
    setScale(v as Scale);
    kick();
    setNote(
      v === 'linear'
        ? 'True scale: the human–chimp split is a sliver of time next to the 320 million years since our ancestors parted from the chicken’s.'
        : 'Compressed scale: recent splits are spread out so you can see them.',
    );
  };

  /* ── axis ── */
  const ticks = scale === 'linear' ? (g.narrow ? [0, 100, 200, 300] : [0, 50, 100, 150, 200, 250, 300]) : g.narrow ? [0, 2, 10, 50, 300] : [0, 2, 5, 10, 25, 50, 100, 300];
  const linearView = d.k > 0.5;
  const treeOpacity = clamp(1 - L * 1.7, 0, 1);
  const ladderOpacity = clamp((L - 0.35) / 0.65, 0, 1);
  const grow = easeOut(d.grow);

  /* ── prediction ghost ── */
  const ghostWrong = !predict && !!predictionId && predictionId !== 'tree' && view === 'tree' && d.grow >= 1;
  const ghostRight = !predict && predictionId === 'tree' && view === 'tree' && d.grow >= 1;
  const chimpY = nodeXY(NODE_BY_ID.chimp).y;
  const humanY = nodeXY(NODE_BY_ID.human).y;
  const ghostBulge = Math.min(g.narrow ? 30 : 44, (g.xPresent - g.xRoot) * 0.25) + Math.abs(chimpY - humanY) * 0.12;
  const ghostTop = Math.min(chimpY, humanY);

  /* ── MRCA callout ── */
  const callout = (() => {
    if (!anc || predict) return null;
    const p = nodeXY(anc);
    const text = g.narrow ? `ancestor · ~${anc.range} Mya` : `common ancestor · ~${anc.range} Mya`;
    const w = text.length * 6.3 + 18;
    const cx = clamp(p.x, 6 + w / 2, Math.max(6 + w / 2, g.xPresent - 6 - w / 2));
    const above = p.y - 26 > g.headerH - 10;
    const cy = above ? p.y - 26 : p.y + 26;
    return { p, text, w, cx, cy };
  })();

  /* ── equal-time bracket ── */
  const bracket = anc && !predict ? { x0: X(anc.mya), x1: g.xPresent } : null;

  const tipNodes: ReactNode[] = TIPS.map((t) => {
    const pos = chipPos(t.id);
    const sel = selected.indexOf(t.id);
    const color = sel >= 0 ? SEL_COLOR[sel] : PAL.lineStrong;
    const isBonoboLadder = t.id === 'bonobo' && L > 0.5;
    const label = `${t.name}${g.narrow ? '' : `, ${t.latin}`}. ${GROUP_LABEL[t.group!]}, alive today.${sel >= 0 ? ` Selected as ${SEL_LETTER[sel]}.` : ''}`;
    return (
      <g
        key={t.id}
        className="bb-tip"
        transform={`translate(${pos.x.toFixed(1)},${pos.y.toFixed(1)})`}
        role="button"
        tabIndex={predict ? -1 : 0}
        aria-disabled={predict || undefined}
        aria-pressed={predict ? undefined : sel >= 0}
        aria-label={label}
        onClick={() => toggleTip(t.id)}
        onKeyDown={onActivate(() => toggleTip(t.id))}
      >
        <rect
          className="bb-tip__box"
          x={0}
          y={-g.chipH / 2}
          width={g.chipW}
          height={g.chipH}
          rx={g.chipH / 2}
          fill={sel >= 0 ? PAL.surface : PAL.surface}
          stroke={isBonoboLadder ? PAL.inkSoft : color}
          strokeWidth={sel >= 0 ? 2.6 : 1.3}
          strokeDasharray={isBonoboLadder ? '4 3' : undefined}
        />
        {sel >= 0 ? (
          <g transform={`translate(${g.chipH / 2},0)`}>
            <circle r={g.narrow ? 8 : 9.5} fill={SEL_COLOR[sel]} />
            <text textAnchor="middle" dy="0.36em" fontSize={g.narrow ? 9.5 : 11} fontWeight={800} fill="#fff">
              {SEL_LETTER[sel]}
            </text>
          </g>
        ) : (
          <circle cx={g.chipH / 2} r={g.narrow ? 4.5 : 5.5} fill={GROUP_COLOR[t.group!]} />
        )}
        <text x={g.chipH / 2 + (g.narrow ? 10 : 15)} y={g.narrow ? 0 : -3} dy={g.narrow ? '0.35em' : '0'} fontSize={g.narrow ? 12 : 13.5} fontWeight={650} fill={PAL.ink}>
          {t.name}
        </text>
        {!g.narrow && (
          <text x={g.chipH / 2 + 15} y={12} fontSize={11} fontStyle="italic" fill={PAL.muted}>
            {t.latin}
          </text>
        )}
        {isBonoboLadder && (
          <text x={g.chipW + 8} y={0} dy="0.35em" fontSize={11.5} fontWeight={650} fill={PAL.misconception} opacity={ladderOpacity}>
            no rung?
          </text>
        )}
      </g>
    );
  });

  const forkNodes: ReactNode[] =
    predict || L > 0.5
      ? []
      : FORKS.map((f) => {
          const p = nodeXY(f);
          const isAnc = anc?.id === f.id;
          if (linearView) {
            return <circle key={f.id} cx={p.x} cy={p.y} r={isAnc ? 5 : 3.5} fill={isAnc ? PAL.forest : PAL.inkSoft} opacity={treeOpacity} aria-hidden="true" />;
          }
          return (
            <g
              key={f.id}
              className="bb-node"
              transform={`translate(${p.x.toFixed(1)},${p.y.toFixed(1)})`}
              role="button"
              tabIndex={0}
              aria-label={`Rotate the fork at ${fmtMya(f.mya)} million years ago (${f.name}). Swaps the order of its two branches.`}
              onClick={() => rotate(f)}
              onKeyDown={onActivate(() => rotate(f))}
              opacity={treeOpacity}
            >
              <circle r={15} fill="transparent" />
              <circle className="bb-node__focus" r={13} fill="none" stroke={PAL.leaf} strokeOpacity={0} strokeWidth={3} />
              <circle className="bb-node__btn" r={9.5} fill={isAnc ? PAL.leafLight : PAL.surface} stroke={isAnc ? PAL.forest : PAL.inkSoft} strokeWidth={1.5} />
              <RotateGlyph />
              {!g.narrow && (
                <text x={p.x < 50 ? 13 : -13} y={-9} textAnchor={p.x < 50 ? 'start' : 'end'} fontSize={10.5} fill={PAL.muted} fontFamily="var(--font-mono)" pointerEvents="none">
                  {fmtMya(f.mya)}
                </text>
              )}
            </g>
          );
        });

  const ladderLabelAngle = (() => {
    const a = ladderPos('chicken');
    const b = ladderPos('human');
    return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  })();

  const statusText = predict
    ? 'Eight species alive today. How are they related? Branches hidden until you predict.'
    : view === 'ladder'
      ? 'Ladder view — the familiar “march of progress” picture.'
      : pair && anc
        ? `${NODE_BY_ID[pair[0]].name} × ${NODE_BY_ID[pair[1]].name}: common ancestor ≈ ${anc.range} Mya.`
        : linearView
          ? 'True time scale. Switch to compressed to rotate forks.'
          : 'Tap two species to trace them back. Tap a fork (↻) to rotate it.';

  /* ── insight card ── */
  const insight = (() => {
    if (predict) return null;
    if (view === 'ladder') {
      return (
        <div className="bb-card bb-insight">
          <div className="bb-card__title">What the ladder picture gets wrong</div>
          <ul className="bb-checklist">
            <li>
              <span className="bb-checklist__mark bb-checklist__mark--no" aria-hidden="true">✗</span>
              <span>It lines up species that are <strong>all alive today</strong> as if each one turned into the next.</span>
            </li>
            <li>
              <span className="bb-checklist__mark bb-checklist__mark--no" aria-hidden="true">✗</span>
              <span>It has <strong>no place for the bonobo</strong> — exactly as closely related to us as the chimpanzee.</span>
            </li>
            <li>
              <span className="bb-checklist__mark bb-checklist__mark--no" aria-hidden="true">✗</span>
              <span>It hides the <strong>common ancestors</strong>, where lineages actually split — so “higher” and “lower” look real.</span>
            </li>
          </ul>
        </div>
      );
    }
    if (pair && anc) {
      return (
        <div className="bb-card bb-insight bb-fade-in" key={anc.id + pair.join()}>
          <div className="bb-card__title">
            {NODE_BY_ID[pair[0]].name} × {NODE_BY_ID[pair[1]].name}
          </div>
          <p>
            <strong>{anc.name}, ~{anc.range} million years ago.</strong> {anc.blurb}
          </p>
          <p>
            Since that split, the {NODE_BY_ID[pair[0]].name.toLowerCase()} lineage and the {NODE_BY_ID[pair[1]].name.toLowerCase()} lineage have each
            evolved for the <strong>same {fmtMya(anc.mya)} million years</strong>. Neither is the other’s ancestor — both are tips, alive today.
          </p>
        </div>
      );
    }
    return (
      <div className="bb-card bb-insight">
        <div className="bb-card__title">How to read a tree</div>
        <ul className="bb-checklist">
          <li>
            <span className="bb-checklist__mark bb-checklist__mark--yes" aria-hidden="true">✓</span>
            <span>Every living species is a <strong>tip at the right edge</strong> — today.</span>
          </li>
          <li>
            <span className="bb-checklist__mark bb-checklist__mark--yes" aria-hidden="true">✓</span>
            <span>Each fork is a <strong>shared ancestor</strong> whose descendants split into two lineages.</span>
          </li>
          <li>
            <span className="bb-checklist__mark bb-checklist__mark--yes" aria-hidden="true">✓</span>
            <span>Relatedness comes from <strong>how recent the shared fork is</strong> — not from who sits next to whom.</span>
          </li>
        </ul>
      </div>
    );
  })();

  const drawing = drawingNumber(flips);
  const clipW = predict ? g.W : lerp(g.xRoot - 24, g.W, grow);

  return (
    <div className="bb-lab bb-tree">
      <SimStage
        caption={
          <div className="bb-caption">
            <span className="bb-caption__status" aria-hidden="true">
              {statusText}
            </span>
            {(Object.keys(GROUP_COLOR) as Group[]).map((gr) => (
              <span key={gr} className="bb-caption__item">
                <svg width="10" height="10" aria-hidden="true">
                  <circle cx="5" cy="5" r="4.5" fill={GROUP_COLOR[gr]} />
                </svg>
                {GROUP_LABEL[gr]}
              </span>
            ))}
            {(ghostWrong || ghostRight) && (
              <span className="bb-caption__item">
                <svg width="22" height="10" aria-hidden="true">
                  <path d="M1 5 H21" stroke={PAL.inkSoft} strokeWidth="1.6" strokeDasharray="3 2.5" />
                </svg>
                your prediction
              </span>
            )}
          </div>
        }
      >
        <div ref={sceneRef} className="bb-scene">
          <svg width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} role="group" aria-label={`Evolutionary tree of eight living species. ${statusText}`}>
            <defs>
              <clipPath id={`${uid}-grow`}>
                <rect x={0} y={0} width={Math.max(0, clipW)} height={g.H} />
              </clipPath>
              <marker id={`${uid}-ah`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill={PAL.inkSoft} />
              </marker>
              <marker id={`${uid}-big`} viewBox="0 0 10 10" refX="3" refY="5" markerWidth={g.narrow ? 46 : 64} markerHeight={g.narrow ? 46 : 64} markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0 0 L10 5 L0 10 z" fill={PAL.misconception} opacity="0.35" />
              </marker>
            </defs>

            {/* ── time axis + present line (tree view) ── */}
            <g opacity={treeOpacity} aria-hidden="true">
              {ticks.map((t) => (
                <g key={`${scale}-${t}`}>
                  <line x1={X(t)} x2={X(t)} y1={g.headerH - 4} y2={g.axisY} stroke={PAL.line} strokeWidth={1} strokeDasharray={t === 0 ? undefined : '2 4'} />
                  <text x={X(t)} y={g.axisY + 15} textAnchor="middle" fontSize={10.5} fill={PAL.muted} fontFamily="var(--font-mono)">
                    {t}
                  </text>
                </g>
              ))}
              <line x1={g.xRoot - 16} x2={g.xPresent} y1={g.axisY} y2={g.axisY} stroke={PAL.lineStrong} />
              <text x={(g.xRoot + g.xPresent) / 2} y={g.axisY + 33} textAnchor="middle" fontSize={11} fill={PAL.inkSoft}>
                {g.narrow ? 'Mya' : 'millions of years ago'} · {scale === 'linear' ? 'true scale' : 'compressed scale'}
              </text>
              <line x1={g.xPresent} x2={g.xPresent} y1={g.headerH - 6} y2={g.axisY} stroke={PAL.forest} strokeWidth={1.5} strokeDasharray="5 4" opacity={0.55} />
              <text x={g.xPresent + 10} y={g.headerH - 14} fontSize={10.5} fontWeight={700} letterSpacing="0.08em" fill={PAL.forest}>
                ALIVE TODAY
              </text>
              {!predict && (
                <text x={g.xRoot - 16} y={g.headerH - 14} fontSize={10.5} fontWeight={700} letterSpacing="0.08em" fill={PAL.muted}>
                  ← PAST
                </text>
              )}
            </g>

            {/* ── equal-time bracket ── */}
            {bracket && treeOpacity > 0 && (
              <g opacity={treeOpacity} className="bb-fade-in" aria-hidden="true">
                <path
                  d={`M${bracket.x0} ${g.axisY - 10} V${g.axisY - 4} M${bracket.x0} ${g.axisY - 7} H${bracket.x1} M${bracket.x1} ${g.axisY - 10} V${g.axisY - 4}`}
                  stroke={PAL.forest}
                  strokeWidth={1.6}
                  fill="none"
                />
                {(() => {
                  const label = g.narrow ? `${fmtMya(anc!.mya)} My each` : `${fmtMya(anc!.mya)} My of evolution — for each lineage`;
                  const half = label.length * 3.0;
                  const mid = (bracket.x0 + bracket.x1) / 2;
                  const x = Math.min(mid, g.xPresent - 4 - half);
                  return (
                    <text x={Math.max(x, g.xRoot - 10 + half)} y={g.axisY - 13} textAnchor="middle" fontSize={10.5} fontWeight={650} fill={PAL.forest}>
                      {label}
                    </text>
                  );
                })()}
              </g>
            )}

            {/* ── predict mode: hidden branches ── */}
            {predict && (
              <g aria-hidden="true">
                {order.map((id) => {
                  const y = Yrow(targetRow[id]);
                  return <line key={id} x1={g.xPresent - 70} x2={g.xPresent} y1={y} y2={y} stroke={`url(#${uid}-fade)`} strokeWidth={2} strokeDasharray="3 4" />;
                })}
                <linearGradient id={`${uid}-fade`} x1="0" x2="1">
                  <stop offset="0" stopColor={PAL.inkSoft} stopOpacity="0" />
                  <stop offset="1" stopColor={PAL.inkSoft} stopOpacity="0.6" />
                </linearGradient>
                <text
                  x={(g.xRoot + g.xPresent - 70) / 2}
                  y={g.headerH + 4 * g.rowH + 14}
                  textAnchor="middle"
                  fontSize={Math.min(120, g.rowH * 3)}
                  fontFamily="var(--font-display)"
                  fill={PAL.inkSoft}
                  opacity={0.16}
                >
                  ?
                </text>
              </g>
            )}

            {/* ── branches ── */}
            {!predict && (
              <g clipPath={`url(#${uid}-grow)`} opacity={treeOpacity} aria-hidden="true">
                <path d={branchPath} fill="none" stroke={PAL.inkSoft} strokeWidth={2.2} strokeLinecap="round" />
                {pair && anc && (
                  <g key={pair.join('-')}>
                    {pair.map((id, i) => (
                      <path
                        key={id}
                        d={lineagePath(id, anc.id)}
                        pathLength={1}
                        className="bb-draw"
                        fill="none"
                        stroke={SEL_COLOR[i]}
                        strokeWidth={4.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  </g>
                )}
              </g>
            )}

            {/* ── MRCA highlight ── */}
            {callout && treeOpacity > 0 && (
              <g opacity={treeOpacity} className="bb-fade-in" aria-hidden="true">
                <circle cx={callout.p.x} cy={callout.p.y} r={17} fill={PAL.leafLight} opacity={0.45} className="bb-ring" />
                <rect x={callout.cx - callout.w / 2} y={callout.cy - 11} width={callout.w} height={22} rx={11} fill={PAL.forest} />
                <text x={callout.cx} y={callout.cy} dy="0.35em" textAnchor="middle" fontSize={11.5} fontWeight={650} fill="#fff">
                  {callout.text}
                </text>
              </g>
            )}

            {/* ── prediction ghosts ── */}
            {ghostWrong && (
              <g className="bb-fade-in" aria-hidden="true">
                <path
                  d={`M${g.xPresent - 4} ${chimpY} C${g.xPresent - ghostBulge} ${chimpY}, ${g.xPresent - ghostBulge} ${humanY}, ${g.xPresent - 6} ${humanY}`}
                  fill="none"
                  stroke={PAL.inkSoft}
                  strokeWidth={1.8}
                  strokeDasharray="5 4"
                  markerEnd={`url(#${uid}-ah)`}
                />
                <text x={g.xPresent - 6} y={ghostTop - 9} textAnchor="end" fontSize={10.5} fontStyle="italic" fontWeight={600} fill={PAL.inkSoft} className="bb-halo">
                  {g.narrow ? 'your prediction' : 'your prediction: chimp → human'}
                </text>
              </g>
            )}
            {ghostRight && (
              <g className="bb-fade-in" aria-hidden="true">
                <circle cx={nodeXY(NODE_BY_ID.hominini).x} cy={nodeXY(NODE_BY_ID.hominini).y} r={22} fill="none" stroke={PAL.inkSoft} strokeWidth={1.6} strokeDasharray="4 3" />
              </g>
            )}

            {/* ── ladder decorations ── */}
            {ladderOpacity > 0 && (
              <g opacity={ladderOpacity} aria-hidden="true">
                <line
                  x1={ladderPos('chicken').x + g.chipW * 0.5}
                  y1={ladderPos('chicken').y + g.chipH}
                  x2={ladderPos('human').x + g.chipW * 0.35}
                  y2={ladderPos('human').y + g.chipH * 0.1}
                  stroke={PAL.misconception}
                  strokeOpacity={0.14}
                  strokeWidth={g.narrow ? 26 : 34}
                  strokeLinecap="round"
                  markerEnd={`url(#${uid}-big)`}
                />
                <text
                  transform={
                    g.narrow
                      ? `translate(${g.W - 10} ${Yrow(7)})`
                      : `translate(${(ladderPos('chicken').x + ladderPos('human').x) / 2 + g.chipW * 0.95} ${(ladderPos('chicken').y + ladderPos('human').y) / 2 + 26}) rotate(${ladderLabelAngle})`
                  }
                  textAnchor={g.narrow ? 'end' : 'middle'}
                  dy="0.35em"
                  fontSize={11.5}
                  fontStyle="italic"
                  fontWeight={600}
                  fill={PAL.misconception}
                >
                  “lower” → “higher”?
                </text>
                {LADDER_ORDER.slice(0, -1).map((id, i) => {
                  const a = ladderPos(id);
                  const b = ladderPos(LADDER_ORDER[i + 1]);
                  const xa = a.x + g.chipW * 0.22;
                  return (
                    <path
                      key={id}
                      d={`M${xa} ${a.y - g.chipH / 2 - 1} L${Math.max(xa, b.x + 10)} ${b.y + g.chipH / 2 + 2}`}
                      stroke={PAL.inkSoft}
                      strokeWidth={1.4}
                      markerEnd={`url(#${uid}-ah)`}
                      fill="none"
                    />
                  );
                })}
                <text x={14} y={g.headerH - 14} fontSize={10.5} fontWeight={700} letterSpacing="0.08em" fill={PAL.misconception}>
                  THE LADDER PICTURE
                </text>
              </g>
            )}

            {/* ── forks (rotate buttons) and tips ── */}
            <g clipPath={predict ? undefined : `url(#${uid}-grow)`}>{forkNodes}</g>
            {tipNodes}
          </svg>
          {predict && <PredictVeil>{g.W < 480 ? 'Predict first' : 'Predict first — then the branches appear.'}</PredictVeil>}
        </div>
      </SimStage>

      <SimControls>
        <SimToggle
          label="View"
          value={view}
          onChange={changeView}
          options={[
            { value: 'tree', label: 'Tree' },
            { value: 'ladder', label: 'Ladder' },
          ]}
          disabled={predict}
        />
        <SimToggle
          label="Time axis"
          value={scale}
          onChange={changeScale}
          options={[
            { value: 'compressed', label: 'Compressed' },
            { value: 'linear', label: 'True scale' },
          ]}
          disabled={predict || view !== 'tree'}
        />
        <div className="bb-btnrow" style={{ flex: '1 1 auto' }}>
          <SimButton onClick={spin} disabled={predict || view !== 'tree'} title="Rotate a random set of forks">
            ↻ Rotate random forks
          </SimButton>
          <SimButton onClick={() => setSelected([])} disabled={predict || selected.length === 0}>
            Clear selection
          </SimButton>
          <SimButton onClick={resetAll} disabled={predict}>
            Reset
          </SimButton>
        </div>
      </SimControls>

      <div className="bb-pairs" role="group" aria-label="Trace a pair of species">
        <span className="bb-pairs__label">Trace a pair</span>
        {PAIRS.map(([a, b]) => {
          const on = pair && ((pair[0] === a && pair[1] === b) || (pair[0] === b && pair[1] === a));
          return (
            <button
              key={a + b}
              type="button"
              className={`bb-spot ${on ? 'is-on' : ''}`}
              aria-pressed={!!on}
              disabled={predict}
              onClick={() => selectPair(a, b)}
            >
              {NODE_BY_ID[a].name} + {NODE_BY_ID[b].name}
            </button>
          );
        })}
      </div>

      <p className="bb-note" aria-live="polite">
        {predict ? 'Make your prediction to reveal the branches.' : note || 'Tip: tap Human and Chimpanzee to find where their lineages meet.'}
      </p>

      <div className="bb-readouts" aria-label="Readouts">
        <Readout label="Common ancestor" value={view === 'ladder' ? 'not shown' : anc ? `≈ ${anc.range} Mya` : '—'} color={PAL.forest} />
        <Readout label="Evolving since split" value={view === 'ladder' ? '—' : anc ? `${fmtMya(anc.mya)} My each` : '—'} color={PAL.biology} />
        <Readout label="Drawing" value={`${drawing} of ${DRAWINGS}`} color={PAL.root} />
        <Readout label="Relationships changed" value={rotations > 0 ? 'none ✓' : 'none'} color={PAL.leaf} />
      </div>

      {insight}
    </div>
  );
}

export const treeOfLifeLab: LabDefinition = {
  id: 'lab.bio.tree-of-life',
  domain: 'biology',
  title: 'Tree, not ladder',
  tagline: 'Did humans evolve from chimpanzees? Trace the branches and see.',
  misconceptionIds: ['bio.mc.progress-ladder'],
  setup:
    'Eight species alive today: human, chimpanzee, bonobo, gorilla, orangutan, macaque, mouse and chicken. An **evolutionary tree** built from DNA and fossils shows how they are related: each fork is an ancestral population that split into two lineages, dated in millions of years ago (Mya).',
  prediction: {
    prompt: 'Did humans evolve from chimpanzees?',
    options: [
      {
        id: 'tree',
        text: 'No — humans and chimpanzees both descend from an older shared ancestor (about 6–7 million years ago) that was neither species.',
        correct: true,
      },
      {
        id: 'ladder',
        text: 'Yes — chimpanzees are an earlier stage of human evolution, and some of them became humans.',
        correct: false,
        misconceptionId: 'bio.mc.progress-ladder',
      },
      {
        id: 'top',
        text: 'Not exactly — but humans are the most evolved species, and chimps are a few steps behind us on the same path.',
        correct: false,
        misconceptionId: 'bio.mc.progress-ladder',
      },
      {
        id: 'need',
        text: 'Yes — some chimpanzees needed to walk on open grassland, so over time they turned into humans.',
        correct: false,
        misconceptionId: 'bio.mc.need-driven',
      },
    ],
  },
  observeInstructions:
    'Tap Human and Chimpanzee to trace both back to their most recent common ancestor. Then rotate a few forks, and switch between the Tree and Ladder views.',
  reveal:
    'Humans did not evolve from chimpanzees: both lineages **descend from a common ancestor that lived about 6–7 million years ago**, and each has been evolving for exactly the same time since. Every species at the tips is alive today — none is an “earlier stage” of another — and rotating a fork changes the order, not the relationships. **Evolution is a branching tree, not a ladder** with humans at the top.',
  explainPrompt: 'If humans and chimpanzees share an ancestor, why are there still chimpanzees? Use the tree to explain.',
  Simulation: TreeSim,
};
