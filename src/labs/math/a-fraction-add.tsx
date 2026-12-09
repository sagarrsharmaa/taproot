/**
 * lab.math.fraction-add — confronts math.mc.add-across ("1/2 + 1/3 = 2/5").
 * Drag a half-bar piece and a third-bar piece onto one whole bar. "Add across" (2/5) turns out to be
 * smaller than the half alone — adding can't shrink. Re-cut the bar into sixths and count: 5/6.
 */
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, SimButton, useAnimationFrame } from '../shared/SimKit';
import {
  COL_A,
  COL_B,
  COL_BAD,
  COL_GOOD,
  FracPicker,
  FracText,
  Finding,
  Fr,
  HaloText,
  Hatch,
  Legend,
  LiveNote,
  PAL,
  alpha,
  clamp,
  easeOut,
  easeOutBack,
  fracWidth,
  seg,
  stackLabels,
  useElementWidth,
  useOnce,
  useReducedMotion,
  useTimeline,
  useTweenArray,
} from './a-kit';
import { addAcross, compareFractions, denomName, mixedText, simplify, sumOverLcd, type Fraction } from './a-math';

type PieceId = 'p1' | 'p2';
const DEFAULT_1: Fraction = { n: 1, d: 2 };
const DEFAULT_2: Fraction = { n: 1, d: 3 };
const MAXD = 8;

/* Re-cut timeline (seconds) */
const R_LINES = 0.1;
const R_LINES_DUR = 0.9;
const R_COUNT = 1.15;
const R_MORPH = 2.35;
const R_TOTAL = 2.9;

interface Pt {
  x: number;
  y: number;
}
interface Drag {
  id: PieceId;
  ox: number;
  oy: number;
  sx: number;
  sy: number;
  moved: boolean;
}

function isDefaultPair(f1: Fraction, f2: Fraction) {
  return f1.n === 1 && f1.d === 2 && f2.n === 1 && f2.d === 3;
}

function FractionAddSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(720);
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gid = { g1: `${uid}g1`, g2: `${uid}g2`, gBad: `${uid}gb`, hatch: `${uid}h`, hatchBad: `${uid}hb` };

  const [f1, setF1] = useState<Fraction>(DEFAULT_1);
  const [f2, setF2] = useState<Fraction>(DEFAULT_2);
  const [placed, setPlaced] = useState<PieceId[]>([]);
  const [recutRan, setRecutRan] = useState(false);
  const [note, setNote] = useState('');
  const [, force] = useState(0);
  const tl = useTimeline(R_TOTAL, reduced);
  const timers = useRef<number[]>([]);

  const frac = (id: PieceId) => (id === 'p1' ? f1 : f2);
  const both = placed.length === 2;
  const v1 = f1.n / f1.d;
  const v2 = f2.n / f2.d;
  const total = sumOverLcd(f1, f2);
  const across = addAcross(f1, f2);
  const wholesTarget = total.sum.n > total.sum.d ? 2 : 1;
  const [wholes] = useTweenArray([wholesTarget], 500, reduced);
  const checkP = useTweenArray([both ? 1 : 0], 520, reduced)[0];
  const recutDone = recutRan && tl.done;

  /* ───────── geometry ───────── */
  const narrow = W < 520;
  const padL = narrow ? 50 : 92;
  const padR = narrow ? 14 : 26;
  const trackL = Math.max(140, W - padL - padR);
  const U = trackL / wholes;
  const BH = narrow ? 36 : 46;
  const yS1 = predict ? 76 : 34;
  const yS2 = yS1 + BH + (narrow ? 42 : 46);
  const yT = yS2 + BH + (narrow ? 66 : 72);
  const yK = yT + BH + (narrow ? 82 : 88);
  const yN = yK + BH + (narrow ? 124 : 116);
  const H = predict ? yT + BH + 40 : yN + (narrow ? 64 : 70);
  const fsLabel = narrow ? 20 : 28;

  const home = (id: PieceId): Pt => ({ x: padL, y: id === 'p1' ? yS1 : yS2 });
  const slot = (id: PieceId): Pt => {
    const i = placed.indexOf(id);
    let off = 0;
    for (let k = 0; k < i; k++) {
      const f = frac(placed[k]);
      off += f.n / f.d;
    }
    return { x: padL + U * off, y: yT };
  };
  const target = (id: PieceId): Pt => (placed.includes(id) ? slot(id) : home(id));

  /* ───────── animated piece positions ───────── */
  const pos = useRef<Record<PieceId, Pt>>({ p1: home('p1'), p2: home('p2') });
  const drag = useRef<Drag | null>(null);
  const [animating, setAnimating] = useState(false);
  const lastW = useRef(W);
  const targetKey = `${placed.join(',')}|${W}|${f1.n}/${f1.d}|${f2.n}/${f2.d}|${wholes.toFixed(4)}|${predict}`;
  useEffect(() => {
    if (reduced || lastW.current !== W) {
      lastW.current = W;
      (['p1', 'p2'] as PieceId[]).forEach((id) => {
        if (drag.current?.id !== id) pos.current[id] = target(id);
      });
      force((n) => n + 1);
      return;
    }
    setAnimating(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey, reduced]);

  useAnimationFrame(animating, (dt) => {
    let moving = false;
    const k = 1 - Math.exp(-dt * 15);
    (['p1', 'p2'] as PieceId[]).forEach((id) => {
      if (drag.current?.id === id) {
        moving = true;
        return;
      }
      const p = pos.current[id];
      const t = target(id);
      const dx = t.x - p.x;
      const dy = t.y - p.y;
      if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3) {
        pos.current[id] = t;
      } else {
        pos.current[id] = { x: p.x + dx * k, y: p.y + dy * k };
        moving = true;
      }
    });
    force((n) => n + 1);
    if (!moving) setAnimating(false);
  });

  /* ───────── actions ───────── */
  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const undoRecut = useCallback(() => {
    setRecutRan(false);
    tl.reset();
  }, [tl]);

  const place = (id: PieceId) => {
    setPlaced((p) => (p.includes(id) ? p : [...p, id]));
    const f = frac(id);
    setNote(`The ${f.n}/${f.d} piece is on the bar.`);
  };
  const unplace = (id: PieceId) => {
    setPlaced((p) => p.filter((x) => x !== id));
    undoRecut();
    const f = frac(id);
    setNote(`The ${f.n}/${f.d} piece is back where it started.`);
  };
  const toggle = (id: PieceId) => (placed.includes(id) ? unplace(id) : place(id));

  const recut = () => {
    if (!both || predict) return;
    setRecutRan(true);
    tl.play();
    setNote(`Re-cutting the bar into ${total.lcd} equal pieces (${denomName(total.lcd)}).`);
  };

  const showMe = () => {
    if (predict) return;
    clearTimers();
    const step = reduced ? 0 : 650;
    const order: PieceId[] = (['p1', 'p2'] as PieceId[]).filter((id) => !placed.includes(id));
    order.forEach((id, i) => timers.current.push(window.setTimeout(() => place(id), step * i)));
    timers.current.push(
      window.setTimeout(() => {
        setRecutRan(true);
        tl.play();
        setNote(`Re-cutting the bar into ${total.lcd} equal pieces (${denomName(total.lcd)}).`);
      }, step * order.length + (reduced ? 0 : 450)),
    );
  };

  const reset = () => {
    clearTimers();
    setF1(DEFAULT_1);
    setF2(DEFAULT_2);
    setPlaced([]);
    undoRecut();
    setNote('Reset: 1/2 and 1/3 are back in their own bars.');
  };

  const changePair = (which: 1 | 2, n: number, d: number) => {
    clearTimers();
    (which === 1 ? setF1 : setF2)({ n: clamp(n, 1, d - 1), d });
    setPlaced([]);
    undoRecut();
  };

  useEffect(() => {
    if (!recutDone) return;
    observed();
    setNote(`${total.aParts}/${total.lcd} + ${total.bParts}/${total.lcd} = ${total.sum.n}/${total.sum.d}. Not ${across.n}/${across.d}.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recutDone]);

  /* ───────── pointer drag ───────── */
  const toLocal = (e: PointerEvent): Pt => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return { x: 0, y: 0 };
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  };
  const onDown = (id: PieceId) => (e: PointerEvent<SVGGElement>) => {
    if (predict || e.button > 0) return;
    clearTimers();
    const p = toLocal(e);
    const cur = pos.current[id];
    drag.current = { id, ox: p.x - cur.x, oy: p.y - cur.y, sx: p.x, sy: p.y, moved: false };
    // Capture on the (stable) <svg>, so re-ordering the pieces mid-drag never drops the pointer.
    svgRef.current?.setPointerCapture(e.pointerId);
    setAnimating(true);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = toLocal(e);
    if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) > 5) d.moved = true;
    if (d.moved) pos.current[d.id] = { x: p.x - d.ox, y: clamp(p.y - d.oy, 0, H - BH) };
  };
  const onUp = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!d.moved) {
      toggle(d.id);
    } else {
      const cy = pos.current[d.id].y + BH / 2;
      const toTarget = Math.abs(cy - (yT + BH / 2)) < Math.abs(cy - (home(d.id).y + BH / 2));
      if (toTarget && !placed.includes(d.id)) place(d.id);
      else if (!toTarget && placed.includes(d.id)) unplace(d.id);
    }
    setAnimating(true);
  };
  const onKey = (id: PieceId) => (e: KeyboardEvent<SVGGElement>) => {
    if (predict) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle(id);
    }
  };

  /* ───────── derived visuals ───────── */
  const t = recutRan ? tl.t : 0;
  const lineP = (k: number, N: number) => (recutRan ? easeOut(seg(t, R_LINES + (N > 1 ? (k - 1) / (N - 1) : 0) * R_LINES_DUR, 0.22)) : 0);
  const countStep = Math.min(0.16, 1.05 / Math.max(1, total.sum.n));
  const countP = (j: number) => (recutRan ? easeOutBack(seg(t, R_COUNT + (j - 1) * countStep, 0.22)) : 0);
  const morphP = recutRan ? easeOut(seg(t, R_MORPH, 0.4)) : 0;
  const sub = U / total.lcd;

  const predictedWrong =
    isDefaultPair(f1, f2) && predictionId === 'times'
      ? { f: { n: f1.n + f2.n, d: f1.d * f2.d }, label: 'Your prediction' }
      : isDefaultPair(f1, f2) && predictionId === 'across'
        ? { f: across, label: 'Your prediction' }
        : { f: across, label: 'Add the tops, add the bottoms' };
  const wrong = predictedWrong.f;
  const wrongV = wrong.n / wrong.d;
  const isGhost = predictedWrong.label === 'Your prediction';
  const bigger = v1 >= v2 ? f1 : f2;
  const biggerV = Math.max(v1, v2);
  const biggerCol = v1 >= v2 ? COL_A : COL_B;

  const sumS = simplify(total.sum);
  const sumText = recutDone ? `${total.sum.n}/${total.sum.d}` : '?';

  const desc = predict
    ? `A ${f1.n}/${f1.d} piece and a ${f2.n}/${f2.d} piece of two identical bars, and an empty whole bar where they will be put end to end.`
    : `The ${f1.n}/${f1.d} piece is ${placed.includes('p1') ? 'on the whole bar' : 'in its own bar'}; the ${f2.n}/${f2.d} piece is ${placed.includes('p2') ? 'on the whole bar' : 'in its own bar'}.` +
      (both ? ` Together they cover more than the ${bigger.n}/${bigger.d} piece alone. Add-across gives ${wrong.n}/${wrong.d}, which is less.` : '') +
      (recutDone ? ` Re-cut into ${denomName(total.lcd)}: ${total.sum.n} of ${total.lcd} pieces are covered, so the total is ${total.sum.n}/${total.lcd}.` : '');

  /* ── pieces ── */
  const renderPiece = (id: PieceId) => {
    const f = frac(id);
    const p = pos.current[id];
    const w = U * (f.n / f.d);
    const col = id === 'p1' ? COL_A : COL_B;
    const isPlaced = placed.includes(id);
    const dragging = drag.current?.id === id && drag.current.moved;
    const counting = isPlaced && recutRan && t >= R_COUNT - 0.05;
    const label = f.n === 0 || counting ? null : { n: f.n, d: f.d };
    const labelSize = narrow ? 13 : 16;
    const labelFits = w >= fracWidth(label?.n ?? 0, label?.d ?? 0, labelSize) + 10;
    const interactive = !predict;
    return (
      <g
        key={id}
        transform={`translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`}
        className={interactive ? 'mla-focusable mla-grab' : undefined}
        tabIndex={interactive ? 0 : undefined}
        role={interactive ? 'button' : undefined}
        aria-label={interactive ? (isPlaced ? `Take the ${f.n}/${f.d} piece off the bar` : `Put the ${f.n}/${f.d} piece on the whole bar`) : undefined}
        onPointerDown={interactive ? onDown(id) : undefined}
        onKeyDown={interactive ? onKey(id) : undefined}
      >
        {interactive && <rect className="mla-focus-ring" x={-4} y={-4} width={w + 8} height={BH + 8} rx={9} fill="none" stroke={PAL.leaf} strokeWidth={3} />}
        <rect x={2} y={dragging ? 9 : 4} width={w} height={BH} rx={6} fill={PAL.ink} opacity={dragging ? 0.16 : 0.08} />
        <g transform={dragging ? 'translate(0 -3)' : undefined}>
          <rect width={w} height={BH} rx={6} fill={`url(#${id === 'p1' ? gid.g1 : gid.g2})`} />
          {id === 'p2' && <rect width={w} height={BH} rx={6} fill={`url(#${gid.hatch})`} />}
          <rect width={w} height={Math.max(2, BH * 0.12)} rx={3} fill="#fff" opacity={0.22} />
          {Array.from({ length: f.n - 1 }, (_, i) => (
            <line key={i} x1={(w * (i + 1)) / f.n} x2={(w * (i + 1)) / f.n} y1={0} y2={BH} stroke={PAL.surface} strokeWidth={2.5} />
          ))}
          <rect width={w} height={BH} rx={6} fill="none" stroke={alpha(col, 0.9)} strokeWidth={1.4} />
          {label &&
            (labelFits ? (
              <FracText x={w / 2} y={BH / 2} n={f.n} d={f.d} size={labelSize} color="#fff" weight={700} />
            ) : (
              <g>
                <HaloText x={w / 2} y={-7} size={narrow ? 11 : 12.5} color={col} weight={750} font="display">
                  {`${f.n}/${f.d}`}
                </HaloText>
              </g>
            ))}
        </g>
      </g>
    );
  };

  const sourceRow = (id: PieceId, y: number) => {
    const f = frac(id);
    const col = id === 'p1' ? COL_A : COL_B;
    const away = placed.includes(id) || (drag.current?.id === id && drag.current.moved);
    return (
      <g>
        <text x={padL / 2} y={y - 12} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={PAL.muted} letterSpacing="0.06em" fontFamily="var(--font-body)">
          {id === 'p1' ? '1ST' : '2ND'}
        </text>
        <FracText x={padL / 2} y={y + BH / 2} n={f.n} d={f.d} size={fsLabel} color={col} />
        <rect x={padL} y={y} width={U} height={BH} rx={6} fill={alpha(col, 0.08)} stroke={alpha(col, 0.45)} strokeWidth={1.2} strokeDasharray="4 3" />
        {Array.from({ length: f.d - 1 }, (_, i) => (
          <line key={i} x1={padL + (U * (i + 1)) / f.d} x2={padL + (U * (i + 1)) / f.d} y1={y + 4} y2={y + BH - 4} stroke={alpha(col, 0.4)} strokeWidth={1} strokeDasharray="3 3" />
        ))}
        {away && <rect x={padL} y={y} width={U * (f.n / f.d)} height={BH} rx={6} fill={alpha(col, 0.06)} stroke={alpha(col, 0.7)} strokeWidth={1.4} strokeDasharray="5 4" />}
        <text x={padL + U + 8} y={y + BH / 2 + 4} fontSize={narrow ? 10.5 : 11.5} fill={PAL.muted} fontFamily="var(--font-body)" opacity={U < trackL - 60 ? 1 : 0}>
          {f.n} of {f.d} equal {f.d === 1 ? 'piece' : 'pieces'}
        </text>
        {U >= trackL - 60 && (
          <text x={padL} y={y + BH + 17} fontSize={narrow ? 10.5 : 11.5} fill={PAL.muted} fontFamily="var(--font-body)">
            {f.n} of {f.d} equal pieces of a bar
          </text>
        )}
      </g>
    );
  };

  /* ── number line markers ── */
  const XN = (v: number) => padL + U * v;
  const markers = [
    { key: 'f1', v: v1, f: f1, col: COL_A, side: 'above' as const, show: both },
    { key: 'f2', v: v2, f: f2, col: COL_B, side: 'above' as const, show: both },
    { key: 'sum', v: total.sum.n / total.sum.d, f: recutDone ? total.sum : { n: '?', d: '' }, col: COL_GOOD, side: 'below' as const, show: both },
    { key: 'wrong', v: wrongV, f: wrong, col: COL_BAD, side: 'below' as const, show: both },
  ];
  const mSize = narrow ? 12 : 14;
  const levelsAbove = stackLabels(
    markers.filter((m) => m.side === 'above').map((m) => ({ x: XN(m.v), w: fracWidth(m.f.n, m.f.d, mSize) + 4 })),
    2,
    4,
  );
  const levelsBelow = stackLabels(
    markers.filter((m) => m.side === 'below').map((m) => ({ x: XN(m.v), w: fracWidth(m.f.n, m.f.d, mSize) + 4 })),
    2,
    4,
  );
  const levelOf = (key: string) => {
    const above = markers.filter((m) => m.side === 'above');
    const below = markers.filter((m) => m.side === 'below');
    const ia = above.findIndex((m) => m.key === key);
    if (ia >= 0) return levelsAbove[ia];
    return levelsBelow[below.findIndex((m) => m.key === key)];
  };

  const status = !both
    ? placed.length === 0
      ? 'Drag (or tap) each piece onto the empty bar.'
      : 'One more piece to go.'
    : !recutRan
      ? `Both pieces are on the bar — together they cover more than ${bigger.n}/${bigger.d} alone. Now re-cut the bar into ${denomName(total.lcd)} and count.`
      : null;

  return (
    <div className="mla-lab">
      <div className="sk-stage">
        <div className="sk-stage__inner">
          <div className="mla-scene" ref={sceneRef}>
            <svg
              ref={svgRef}
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              role="group"
              aria-label={desc}
              onPointerMove={predict ? undefined : onMove}
              onPointerUp={predict ? undefined : onUp}
              onPointerCancel={predict ? undefined : onUp}
            >
              <defs>
                <linearGradient id={gid.g1} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#e9a456" />
                  <stop offset="1" stopColor={COL_A} />
                </linearGradient>
                <linearGradient id={gid.g2} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#4fb8ab" />
                  <stop offset="1" stopColor={COL_B} />
                </linearGradient>
                <linearGradient id={gid.gBad} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#df6f7e" />
                  <stop offset="1" stopColor={COL_BAD} />
                </linearGradient>
                <Hatch id={gid.hatch} />
                <Hatch id={gid.hatchBad} gap={5} opacity={0.38} />
              </defs>

              {sourceRow('p1', yS1)}
              {sourceRow('p2', yS2)}

              {/* ── target: one whole bar (two if the sum overflows) ── */}
              <g>
                <text x={padL / 2} y={yT + BH / 2 - 3} textAnchor="middle" fontSize={narrow ? 10.5 : 12} fontWeight={700} fill={PAL.ink} fontFamily="var(--font-body)">
                  {wholesTarget === 2 ? 'TWO' : 'ONE'}
                </text>
                <text x={padL / 2} y={yT + BH / 2 + 11} textAnchor="middle" fontSize={narrow ? 10.5 : 12} fontWeight={700} fill={PAL.ink} fontFamily="var(--font-body)">
                  {wholesTarget === 2 ? 'BARS' : 'BAR'}
                </text>
                <rect x={padL + 1.5} y={yT + 4} width={U * wholes} height={BH} rx={7} fill={PAL.ink} opacity={0.06} />
                <rect x={padL} y={yT} width={U * wholes} height={BH} rx={7} fill={PAL.surface} stroke={PAL.inkSoft} strokeWidth={1.6} />
                {wholes > 1.01 && <line x1={padL + U} x2={padL + U} y1={yT - 6} y2={yT + BH + 6} stroke={PAL.ink} strokeWidth={2.4} opacity={clamp(wholes - 1, 0, 1)} />}
                {placed.length === 0 && (
                  <text x={padL + (U * wholes) / 2} y={yT + BH / 2 + 4.5} textAnchor="middle" fontSize={narrow ? 12 : 13} fill={PAL.muted} fontFamily="var(--font-body)">
                    {predict ? 'both pieces go here, end to end' : 'drop the pieces here, end to end'}
                  </text>
                )}
                {[0, 1, ...(wholesTarget === 2 ? [2] : [])].map((v) => (
                  <text key={v} x={padL + U * v} y={yT + BH + 17} textAnchor="middle" fontSize={12} fontWeight={700} fill={PAL.inkSoft} fontFamily="var(--font-display)">
                    {v}
                  </text>
                ))}
              </g>

              {/* pieces (the one being dragged is drawn last) */}
              {(['p1', 'p2'] as PieceId[]).filter((id) => drag.current?.id !== id).map(renderPiece)}
              {drag.current && renderPiece(drag.current.id)}

              {/* ── re-cut lines + counting ── */}
              {recutRan && (
                <g pointerEvents="none">
                  {Array.from({ length: total.lcd * wholesTarget - 1 }, (_, i) => {
                    const k = i + 1;
                    if (k % total.lcd === 0) return null;
                    const p = lineP(k, total.lcd * wholesTarget - 1);
                    if (p <= 0) return null;
                    const x = padL + sub * k;
                    const covered = k < total.sum.n;
                    return (
                      <g key={k}>
                        <line x1={x} x2={x} y1={yT - 3} y2={yT - 3 + (BH + 6) * p} stroke={covered ? PAL.surface : alpha(PAL.inkSoft, 0.5)} strokeWidth={covered ? (sub < 8 ? 1.2 : 2.2) : 1} />
                      </g>
                    );
                  })}
                  {sub >= 14 &&
                    Array.from({ length: total.sum.n }, (_, j) => {
                      const p = countP(j + 1);
                      if (p <= 0) return null;
                      const cx = padL + sub * (j + 0.5);
                      return (
                        <g key={j} transform={`translate(${cx} ${yT + BH / 2}) scale(${p})`}>
                          <circle r={Math.min(11, sub * 0.36)} fill={PAL.surface} opacity={0.94} />
                          <text y={4} textAnchor="middle" fontSize={Math.min(12.5, sub * 0.42)} fontWeight={750} fill={PAL.ink} fontFamily="var(--font-body)">
                            {j + 1}
                          </text>
                        </g>
                      );
                    })}
                </g>
              )}

              {/* equivalent fractions under each placed piece */}
              {recutRan && morphP > 0 && (
                <g opacity={morphP} pointerEvents="none">
                  {placed.map((id) => {
                    const f = frac(id);
                    const p = slot(id);
                    const w = U * (f.n / f.d);
                    const col = id === 'p1' ? COL_A : COL_B;
                    const parts = id === 'p1' ? total.aParts : total.bParts;
                    const yy = yT + BH + 24;
                    return (
                      <g key={id}>
                        <path d={`M ${p.x + 3} ${yy} v 5 H ${p.x + w - 3} v -5`} fill="none" stroke={col} strokeWidth={1.6} strokeLinejoin="round" />
                        <HaloText x={p.x + w / 2} y={yy + 21} size={narrow ? 11.5 : 13} color={col} weight={750} font="display">
                          {f.d === total.lcd ? `${parts}/${total.lcd}` : `${f.n}/${f.d} = ${parts}/${total.lcd}`}
                        </HaloText>
                      </g>
                    );
                  })}
                </g>
              )}

              {/* sum bracket */}
              {both && (
                <g opacity={checkP} pointerEvents="none">
                  <path
                    d={`M ${padL} ${yT - 8} v -8 H ${padL + U * (total.sum.n / total.sum.d)} v 8`}
                    fill="none"
                    stroke={recutDone ? COL_GOOD : PAL.inkSoft}
                    strokeWidth={1.8}
                    strokeLinejoin="round"
                  />
                  <HaloText x={padL + (U * (total.sum.n / total.sum.d)) / 2} y={yT - 24} size={narrow ? 12 : 13.5} color={recutDone ? COL_GOOD : PAL.ink} weight={750} font="display">
                    {`${f1.n}/${f1.d} + ${f2.n}/${f2.d} = ${recutDone ? `${total.aParts}/${total.lcd} + ${total.bParts}/${total.lcd} = ${sumText}` : '?'}`}
                    {recutDone && (sumS.d !== total.sum.d || sumS.n > sumS.d) ? ` = ${mixedText(total.sum)}` : ''}
                  </HaloText>
                </g>
              )}

              {/* ── the add-across answer, at the same scale ── */}
              {!predict && (
                <g opacity={checkP} transform={`translate(0 ${(1 - checkP) * 14})`} pointerEvents="none">
                  <text x={padL} y={yK - 14} fontSize={11.5} fontWeight={700} fill={isGhost ? PAL.inkSoft : COL_BAD} letterSpacing="0.05em" fontFamily="var(--font-body)">
                    {(isGhost ? 'Your prediction' : narrow ? 'Add across' : predictedWrong.label).toUpperCase()}: {wrong.n}/{wrong.d}
                  </text>
                  <FracText x={padL / 2} y={yK + BH / 2} n={wrong.n} d={wrong.d} size={fsLabel} color={COL_BAD} />
                  <rect x={padL} y={yK} width={U} height={BH} rx={6} fill={alpha(COL_BAD, 0.08)} stroke={alpha(COL_BAD, 0.6)} strokeWidth={1.3} strokeDasharray={isGhost ? '6 4' : undefined} />
                  <rect x={padL} y={yK} width={U * wrongV} height={BH} rx={6} fill={`url(#${gid.gBad})`} opacity={0.92} />
                  <rect x={padL} y={yK} width={U * wrongV} height={BH} rx={6} fill={`url(#${gid.hatchBad})`} />
                  {Array.from({ length: wrong.d - 1 }, (_, i) => {
                    const x = padL + (U * (i + 1)) / wrong.d;
                    return <line key={i} x1={x} x2={x} y1={yK} y2={yK + BH} stroke={i + 1 < wrong.n ? PAL.surface : alpha(COL_BAD, 0.45)} strokeWidth={i + 1 < wrong.n ? 2.2 : 1} />;
                  })}
                  {/* the bigger piece by itself, outlined on top */}
                  <rect x={padL} y={yK - 5} width={U * biggerV} height={BH + 10} rx={7} fill="none" stroke={biggerCol} strokeWidth={2.4} strokeDasharray="7 4" />
                  {(() => {
                    const room = W - (padL + U * biggerV) > (narrow ? 96 : 116);
                    return (
                      <HaloText
                        x={room ? padL + U * biggerV + 6 : padL + U * biggerV - 8}
                        y={yK + BH / 2 + 4.5}
                        anchor={room ? 'start' : 'end'}
                        size={narrow ? 11 : 12.5}
                        color={biggerCol}
                        weight={700}
                      >
                        {room ? `← ${bigger.n}/${bigger.d} by itself` : `${bigger.n}/${bigger.d} by itself →`}
                      </HaloText>
                    );
                  })()}
                  {(() => {
                    const less = compareFractions(wrong, bigger) < 0;
                    const a = less ? `${wrong.n}/${wrong.d} is less than ${bigger.n}/${bigger.d} alone —` : `${wrong.n}/${wrong.d} is no more than ${bigger.n}/${bigger.d} alone —`;
                    const b = less ? "but adding can't shrink!" : 'adding must make more!';
                    return narrow ? (
                      <HaloText x={padL} y={yK + BH + 20} anchor="start" size={11.5} color={COL_BAD} weight={700}>
                        <tspan x={padL}>{a}</tspan>
                        <tspan x={padL} dy={15}>
                          {b}
                        </tspan>
                      </HaloText>
                    ) : (
                      <HaloText x={padL} y={yK + BH + 22} anchor="start" size={13} color={COL_BAD} weight={700}>
                        {`${a} ${b}`}
                      </HaloText>
                    );
                  })()}
                </g>
              )}

              {/* ── number line ── */}
              {!predict && (
                <g opacity={0.35 + 0.65 * checkP} pointerEvents="none">
                  <text x={padL} y={yN - (narrow ? 58 : 66)} fontSize={11.5} fontWeight={700} fill={PAL.inkSoft} letterSpacing="0.06em" fontFamily="var(--font-body)">
                    ON THE NUMBER LINE
                  </text>
                  <line x1={padL} x2={padL + U * wholes} y1={yN} y2={yN} stroke={PAL.inkSoft} strokeWidth={2} strokeLinecap="round" />
                  {[0, 1, ...(wholesTarget === 2 ? [2] : [])].map((v) => (
                    <g key={v}>
                      <line x1={XN(v)} x2={XN(v)} y1={yN - 10} y2={yN + 10} stroke={PAL.ink} strokeWidth={2} />
                      {v === 0 || (v === wholesTarget && !narrow) ? (
                        <text x={XN(v) + (v === 0 ? -8 : 8)} y={yN + 4.5} textAnchor={v === 0 ? 'end' : 'start'} fontSize={13} fontWeight={700} fill={PAL.ink} fontFamily="var(--font-display)">
                          {v}
                        </text>
                      ) : (
                        <HaloText x={XN(v)} y={yN + 25} size={13} weight={700} font="display">
                          {v}
                        </HaloText>
                      )}
                    </g>
                  ))}
                  {markers.map((m) => {
                    if (!m.show) return null;
                    const x = XN(m.v);
                    const lvl = levelOf(m.key);
                    const up = m.side === 'above';
                    const dy = (narrow ? 28 : 31) + lvl * (narrow ? 30 : 34);
                    const ly = up ? yN - dy : yN + dy;
                    return (
                      <g key={m.key}>
                        <line x1={x} x2={x} y1={yN} y2={up ? ly + mSize * 0.95 : ly - mSize * 0.95} stroke={m.col} strokeWidth={1.4} opacity={0.6} />
                        {m.key === 'wrong' ? (
                          <path d={`M ${x - 5} ${yN - 5} l 10 10 M ${x + 5} ${yN - 5} l -10 10`} stroke={m.col} strokeWidth={2.6} strokeLinecap="round" />
                        ) : (
                          <circle cx={x} cy={yN} r={m.key === 'sum' ? 6 : 4.5} fill={m.col} stroke={PAL.surface} strokeWidth={1.5} />
                        )}
                        {m.key === 'sum' && !recutDone ? (
                          <HaloText x={x} y={ly + mSize * 0.35} size={mSize + 4} color={m.col} weight={750} font="display">
                            ?
                          </HaloText>
                        ) : (
                          <FracText x={x} y={ly} n={m.f.n} d={m.f.d} size={mSize} color={m.col} halo weight={700} />
                        )}
                      </g>
                    );
                  })}
                </g>
              )}
            </svg>
            {predict && <PredictVeil>{W < 520 ? 'Make your prediction first' : undefined}</PredictVeil>}
          </div>
        </div>
        <div className="sk-stage__caption">
          <Legend
            items={[
              { label: `${f1.n}/${f1.d} piece`, color: COL_A },
              { label: `${f2.n}/${f2.d} piece`, color: COL_B, kind: 'hatch' },
              ...(!predict ? [{ label: isGhost ? `your prediction (${wrong.n}/${wrong.d})` : `add across (${wrong.n}/${wrong.d})`, color: COL_BAD, kind: 'hatch' as const }] : []),
              ...(!predict ? [{ label: 'true total', color: COL_GOOD, kind: 'dot' as const }] : []),
            ]}
          />
        </div>
      </div>

      {!predict && status && <p className="mla-hint">{status}</p>}

      <div className="mla-controls">
        <div className="mla-controls__group mla-pickers">
          <FracPicker name="1st piece" n={f1.n} d={f1.d} minN={1} maxN={f1.d - 1} minD={2} maxD={MAXD} color={COL_A} disabled={predict} onChange={(n, d) => changePair(1, n, d)} />
          <FracPicker name="2nd piece" n={f2.n} d={f2.d} minN={1} maxN={f2.d - 1} minD={2} maxD={MAXD} color={COL_B} disabled={predict} onChange={(n, d) => changePair(2, n, d)} />
        </div>
        <div className="mla-controls__group mla-controls__group--grow">
          <div className="mla-controls__actions">
            <SimButton primary onClick={recut} disabled={predict || !both || tl.playing}>
              {`✂ Re-cut into ${denomName(total.lcd)}`}
            </SimButton>
            <SimButton onClick={showMe} disabled={predict || tl.playing || recutDone} title="Place both pieces and re-cut, automatically">
              ▶ Show me
            </SimButton>
            <SimButton onClick={reset} disabled={predict || (placed.length === 0 && isDefaultPair(f1, f2))}>
              Reset
            </SimButton>
          </div>
          <p className="mla-card__sub" style={{ width: '100%' }}>
            Change either piece to try another pair. Tip: drag a piece, or focus it and press Enter.
          </p>
        </div>
      </div>

      {recutDone && (
        <Finding>
          <b>
            <Fr n={f1.n} d={f1.d} color={COL_A} /> + <Fr n={f2.n} d={f2.d} color={COL_B} /> = <Fr n={total.aParts} d={total.lcd} /> + <Fr n={total.bParts} d={total.lcd} /> ={' '}
            <Fr n={total.sum.n} d={total.sum.d} color={COL_GOOD} />
          </b>
          {(sumS.d !== total.sum.d || sumS.n > sumS.d) && <> (= {mixedText(total.sum)})</>}. Once the bar is cut into <b>same-size pieces</b> ({denomName(total.lcd)}), you can count
          them. Adding the bottoms would change the size of the pieces — {wrong.n}/{wrong.d} is even less than <Fr n={bigger.n} d={bigger.d} /> on its own.
        </Finding>
      )}
      <LiveNote text={note} />
    </div>
  );
}

export const fractionAddLab: LabDefinition = {
  id: 'lab.math.fraction-add',
  domain: 'math',
  title: 'Half a bar plus a third',
  tagline: 'Put 1/2 and 1/3 of a bar end to end. Is it really 2/5?',
  misconceptionIds: ['math.mc.add-across'],
  setup:
    'You have **1/2** of a bar and **1/3** of an identical bar. You put the two pieces **end to end on one whole bar** of the same size, to see how much of the bar they cover together.',
  prediction: {
    prompt: 'How much of the whole bar do the two pieces cover?',
    options: [
      { id: 'across', text: '**2/5** of the bar — add the tops (1 + 1) and add the bottoms (2 + 3).', correct: false, misconceptionId: 'math.mc.add-across' },
      { id: 'sixths', text: '**5/6** of the bar.', correct: true },
      { id: 'times', text: '**2/6** of the bar — add the tops (1 + 1) and multiply the bottoms (2 × 3).', correct: false, misconceptionId: 'math.mc.add-across' },
    ],
  },
  observeInstructions:
    'Drag (or tap) both pieces onto the empty bar and compare them with the add-across answer, then press **Re-cut into sixths** and count. Try a few other pairs too.',
  reveal:
    '1/2 + 1/3 = **5/6**, not 2/5. In fact 2/5 is *less* than the 1/2 piece by itself — and adding a piece can never make a total smaller. **You can only add pieces that are the same size**: re-cut the bar into sixths, and 1/2 becomes 3/6 and 1/3 becomes 2/6, so together they are 5 sixths. Adding the bottoms (2 + 3 = 5) would change the size of the pieces instead of counting them.',
  explainPrompt: 'Why do you have to re-cut the bar into sixths before you can add 1/2 and 1/3? What goes wrong if you add the bottom numbers?',
  Simulation: FractionAddSim,
};
