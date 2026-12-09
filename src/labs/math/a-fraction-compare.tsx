/**
 * lab.math.fraction-compare — confronts math.mc.bigger-denominator ("1/8 > 1/6 because 8 > 6").
 * Two same-size bars (or pizzas) are cut into equal pieces, pieces are shaded, then the shaded parts
 * are lifted side by side and dropped on a number line. A live chart generalises: more pieces → smaller pieces.
 */
import { useEffect, useId, useState } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, Readout, SimButton, SimToggle } from '../shared/SimKit';
import {
  COL_A,
  COL_B,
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
  easeInOut,
  easeOut,
  lerp,
  seg,
  trim,
  useElementWidth,
  useOnce,
  useReducedMotion,
  useTimeline,
  useTweenArray,
} from './a-kit';
import { compareFractions, denomName, difference, type Fraction } from './a-math';

const MAXD = 12;
const DEFAULT_A: Fraction = { n: 1, d: 6 };
const DEFAULT_B: Fraction = { n: 1, d: 8 };

/* Timeline (seconds) */
const T_CUT = 0.15;
const T_CUT_SPREAD = 0.75;
const T_CUT_EACH = 0.22;
const T_SHADE = 1.15;
const T_LIFT = 1.7;
const T_LIFT_DUR = 1.0;
const T_LINE = 2.65;
const TOTAL = 3.4;

type View = 'bar' | 'pizza';

/** Positions (0…1) of the 11 possible cuts; cuts beyond d−1 rest at the end of the bar. */
function cutTargets(d: number): number[] {
  return Array.from({ length: MAXD - 1 }, (_, i) => (i + 1 < d ? (i + 1) / d : 1));
}

function isDefaultPair(a: Fraction, b: Fraction) {
  return a.n === DEFAULT_A.n && a.d === DEFAULT_A.d && b.n === DEFAULT_B.n && b.d === DEFAULT_B.d;
}

/** Pie-slice path from 12 o'clock, clockwise, covering `share` (0…1) of the circle. */
function sector(cx: number, cy: number, r: number, share: number): string {
  if (share <= 0.0005) return '';
  if (share >= 0.9995) return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.001} ${cy - r} Z`;
  const a = -Math.PI / 2 + share * 2 * Math.PI;
  const x = cx + r * Math.cos(a);
  const y = cy + r * Math.sin(a);
  return `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
}

interface Ids {
  gradA: string;
  gradB: string;
  hatch: string;
  clipA: string;
  clipB: string;
}

/** One fraction bar: wash, shaded part, cut lines (each revealed by `cutP(k)`). */
function Bar({
  x,
  y,
  w,
  h,
  color,
  grad,
  hatch,
  clip,
  cuts,
  d,
  shade,
  cutP,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  grad: string;
  hatch?: string;
  clip: string;
  cuts: number[];
  d: number;
  shade: number;
  cutP: (k: number) => number;
}) {
  const r = Math.min(9, h * 0.22);
  return (
    <g>
      <rect x={x + 1.5} y={y + 4} width={w} height={h} rx={r} fill={PAL.ink} opacity={0.07} />
      <clipPath id={clip}>
        <rect x={x} y={y} width={w} height={h} rx={r} />
      </clipPath>
      <rect x={x} y={y} width={w} height={h} rx={r} fill={alpha(color, 0.12)} />
      <g clipPath={`url(#${clip})`}>
        {shade > 0 && <rect x={x} y={y} width={w * shade} height={h} fill={`url(#${grad})`} />}
        {shade > 0 && hatch && <rect x={x} y={y} width={w * shade} height={h} fill={`url(#${hatch})`} />}
        <rect x={x} y={y} width={w} height={Math.max(2, h * 0.12)} fill="#fff" opacity={0.22} />
        {cuts.map((pos, i) => {
          const k = i + 1;
          const p = cutP(k);
          if (p <= 0 || pos >= 0.999) return null;
          const fade = clamp(((1 - pos) * w) / 8, 0, 1);
          const cx = x + w * pos;
          return (
            <g key={k} opacity={fade}>
              <line x1={cx} x2={cx} y1={y - 1} y2={y + h * p} stroke={PAL.surface} strokeWidth={3} />
              <line x1={cx} x2={cx} y1={y - 1} y2={y + h * p} stroke={alpha(color, 0.55)} strokeWidth={1} />
            </g>
          );
        })}
      </g>
      <rect x={x} y={y} width={w} height={h} rx={r} fill="none" stroke={alpha(color, 0.75)} strokeWidth={1.6} />
      {d > 1 && cutP(1) <= 0 && (
        <text x={x + w / 2} y={y + h / 2 + 5} textAnchor="middle" fontSize={13} fontWeight={600} fill={alpha(color, 0.9)} fontFamily="var(--font-body)">
          not cut yet
        </text>
      )}
    </g>
  );
}

/** One pizza: crust, wash, shaded slice(s) and cuts. */
function Pizza({
  cx,
  cy,
  r,
  color,
  grad,
  hatch,
  cuts,
  d,
  shade,
  cutP,
}: {
  cx: number;
  cy: number;
  r: number;
  color: string;
  grad: string;
  hatch?: string;
  cuts: number[];
  d: number;
  shade: number;
  cutP: (k: number) => number;
}) {
  const path = sector(cx, cy, r, shade);
  return (
    <g>
      <circle cx={cx + 1.5} cy={cy + 4} r={r + 3} fill={PAL.ink} opacity={0.07} />
      <circle cx={cx} cy={cy} r={r} fill={alpha(color, 0.12)} />
      {path && <path d={path} fill={`url(#${grad})`} />}
      {path && hatch && <path d={path} fill={`url(#${hatch})`} />}
      {d > 1 && cutP(1) > 0 && (
        <line x1={cx} y1={cy} x2={cx} y2={cy - r * cutP(1)} stroke={PAL.surface} strokeWidth={3} strokeLinecap="round" />
      )}
      {cuts.map((pos, i) => {
        const k = i + 1;
        const p = cutP(k);
        if (p <= 0 || pos >= 0.999) return null;
        const a = -Math.PI / 2 + pos * 2 * Math.PI;
        const fade = clamp((1 - pos) * 40, 0, 1);
        return (
          <line
            key={k}
            x1={cx}
            y1={cy}
            x2={cx + r * p * Math.cos(a)}
            y2={cy + r * p * Math.sin(a)}
            stroke={PAL.surface}
            strokeWidth={3}
            strokeLinecap="round"
            opacity={fade}
          />
        );
      })}
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={PAL.rootLight} strokeWidth={Math.max(4, r * 0.08)} />
      <circle cx={cx} cy={cy} r={r + Math.max(2, r * 0.04)} fill="none" stroke={alpha(PAL.root, 0.6)} strokeWidth={1.2} />
      {d > 1 && cutP(1) <= 0 && (
        <text x={cx} y={cy + 5} textAnchor="middle" fontSize={12.5} fontWeight={600} fill={alpha(color, 0.95)} fontFamily="var(--font-body)">
          not cut yet
        </text>
      )}
    </g>
  );
}

/** "Size of one piece" chart: 1/d for d = 1…12, with A's and B's denominators highlighted. */
function PieceSizeChart({ dA, dB }: { dA: number; dB: number }) {
  const hatchId = `${useId().replace(/[^a-zA-Z0-9]/g, '')}ch`;
  const W = 320;
  const H = 162;
  const l = 30;
  const r = W - 8;
  const t = 16;
  const b = H - 34;
  const sy = (v: number) => b - v * (b - t);
  const curve = Array.from({ length: 111 }, (_, i) => {
    const x = 1 + i / 10;
    return `${(l + (x - 0.5) * ((r - l) / MAXD)).toFixed(1)},${sy(1 / x).toFixed(1)}`;
  }).join(' ');
  const bw = (r - l) / MAXD;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Bar chart of the size of one piece for 1 to 12 pieces. One piece of ${dA} is ${trim(1 / dA)} of a bar; one piece of ${dB} is ${trim(1 / dB)}. The bars get shorter as the number of pieces grows.`}>
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <line x1={l} x2={r} y1={sy(v)} y2={sy(v)} stroke={PAL.line} />
          <text x={l - 6} y={sy(v) + 4} fontSize={10} textAnchor="end" fill={PAL.muted} fontFamily="var(--font-mono)">
            {v === 0.5 ? '½' : v}
          </text>
        </g>
      ))}
      {Array.from({ length: MAXD }, (_, i) => {
        const d = i + 1;
        const isA = d === dA;
        const isB = d === dB;
        const col = isA ? COL_A : isB ? COL_B : PAL.lineStrong;
        const x = l + i * bw + bw * 0.16;
        const w = bw * 0.68;
        return (
          <g key={d}>
            <rect x={x} y={sy(1 / d)} width={w} height={b - sy(1 / d)} rx={2.5} fill={col} opacity={isA || isB ? 1 : 0.75} />
            {isB && <rect x={x} y={sy(1 / d)} width={w} height={b - sy(1 / d)} rx={2.5} fill={`url(#${hatchId})`} />}
            <text x={x + w / 2} y={b + 14} fontSize={10.5} textAnchor="middle" fill={isA || isB ? PAL.ink : PAL.muted} fontWeight={isA || isB ? 700 : 500} fontFamily="var(--font-mono)">
              {d}
            </text>
            {(isA || isB) && (
              <text x={x + w / 2} y={sy(1 / d) - 4} fontSize={10} textAnchor="middle" fill={col} fontWeight={700} fontFamily="var(--font-body)">
                {isA && isB ? 'A B' : isA ? 'A' : 'B'}
              </text>
            )}
          </g>
        );
      })}
      <defs>
        <Hatch id={hatchId} />
      </defs>
      <polyline points={curve} fill="none" stroke={PAL.inkSoft} strokeWidth={1.3} strokeDasharray="3 3" opacity={0.55} />
      <line x1={l} x2={r} y1={b} y2={b} stroke={PAL.lineStrong} strokeWidth={1.4} />
      <text x={r} y={H - 1} fontSize={10} textAnchor="end" fill={PAL.inkSoft} fontWeight={650} fontFamily="var(--font-body)">
        number of equal pieces →
      </text>
    </svg>
  );
}

function FractionCompareSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(720);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ids: Ids = { gradA: `${uid}gA`, gradB: `${uid}gB`, hatch: `${uid}h`, clipA: `${uid}cA`, clipB: `${uid}cB` };

  const [a, setA] = useState<Fraction>(DEFAULT_A);
  const [b, setB] = useState<Fraction>(DEFAULT_B);
  const [view, setView] = useState<View>('bar');
  const [ran, setRan] = useState(false);
  const [note, setNote] = useState('');
  const tl = useTimeline(TOTAL, reduced);
  const live = ran && tl.done;

  // Tween cut positions + shaded amounts so changes glide instead of jumping.
  const tw = useTweenArray([...cutTargets(a.d), a.n / a.d, ...cutTargets(b.d), b.n / b.d], 460, reduced);
  const cutsA = tw.slice(0, MAXD - 1);
  const shadeA = tw[MAXD - 1];
  const cutsB = tw.slice(MAXD, 2 * MAXD - 1);
  const shadeB = tw[2 * MAXD - 1];

  const t = ran ? tl.t : 0;
  const cutP = (d: number) => (k: number) => {
    if (!ran) return 0;
    const start = T_CUT + (d > 2 ? ((k - 1) / (d - 2)) * T_CUT_SPREAD : 0);
    return easeOut(seg(t, start, T_CUT_EACH));
  };
  const shadeP = ran ? easeInOut(seg(t, T_SHADE, 0.45)) : 0;
  const liftP = ran ? easeInOut(seg(t, T_LIFT, T_LIFT_DUR)) : 0;
  const lineP = ran ? easeOut(seg(t, T_LINE, 0.6)) : 0;

  const cmp = compareFractions(a, b);
  const vA = a.n / a.d;
  const vB = b.n / b.d;
  const diff = difference(a, b);

  useEffect(() => {
    if (!ran || !tl.done) return;
    observed();
    const rel = cmp > 0 ? 'is bigger than' : cmp < 0 ? 'is smaller than' : 'is equal to';
    setNote(`${a.n}/${a.d} ${rel} ${b.n}/${b.d}.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ran, tl.done]);

  const run = () => {
    if (predict) return;
    setRan(true);
    tl.play();
    setNote(`Cutting bar A into ${a.d} and bar B into ${b.d} equal pieces.`);
  };
  const reset = () => {
    setA(DEFAULT_A);
    setB(DEFAULT_B);
    setRan(false);
    tl.reset();
    setNote('Reset: two uncut bars, 1/6 and 1/8.');
  };
  const changeA = (n: number, d: number) => {
    setA({ n, d });
    if (live) setNote(`A is now ${n}/${d}: ${d} equal pieces, ${n} shaded.`);
  };
  const changeB = (n: number, d: number) => {
    setB({ n, d });
    if (live) setNote(`B is now ${n}/${d}: ${d} equal pieces, ${n} shaded.`);
  };

  /* ───────── geometry ───────── */
  const narrow = W < 520;
  const padL = narrow ? 54 : 86;
  const padR = narrow ? 14 : 26;
  const x0 = padL;
  const L = Math.max(120, W - padL - padR);
  const X = (v: number) => x0 + L * v;
  const fs = narrow ? 22 : 30;

  // Shared lower area: side-by-side lanes + number line
  const laneH = narrow ? 20 : 26;
  const frameH = laneH * 2 + 12;

  let sourceBottom: number;
  let yA = 0;
  let yB = 0;
  const BH = narrow ? 40 : 54;
  let R = 0;
  let pAx = 0;
  let pBx = 0;
  let pCy = 0;
  if (view === 'bar') {
    yA = predict ? 72 : 30;
    yB = yA + BH + (narrow ? 40 : 44);
    sourceBottom = yB + BH + 22;
  } else {
    R = clamp((W - 60) / 4.6, 52, 96);
    pAx = W / 2 - R - Math.max(18, W * 0.06);
    pBx = W / 2 + R + Math.max(18, W * 0.06);
    pCy = (predict ? 66 : 26) + R;
    sourceBottom = pCy + R + 44;
  }
  // Compare area
  const showCompare = !predict;
  const plateR = R;
  const yC = sourceBottom + 34; // bar lanes frame top / plate top
  const plateCy = yC + plateR + 4;
  const compareBottom = view === 'bar' ? yC + frameH : plateCy + plateR;
  const yN = compareBottom + (narrow ? 74 : 80);
  const H = showCompare ? yN + (narrow ? 56 : 60) : sourceBottom + 8;

  /* ───────── scene pieces ───────── */
  const caption = (f: Fraction, y: number, col: string, cx?: number) => (
    <text
      x={cx ?? x0}
      y={y}
      fontSize={narrow ? 11.5 : 12.5}
      fill={PAL.inkSoft}
      textAnchor={cx !== undefined ? 'middle' : 'start'}
      fontFamily="var(--font-body)"
      fontWeight={500}
    >
      {ran ? (
        <>
          <tspan fill={col} fontWeight={700}>
            {f.d} equal {f.d === 1 ? 'piece (the whole)' : 'pieces'}
          </tspan>
          {' · '}
          {f.n} shaded
        </>
      ) : (
        <>
          {'to be cut into '}
          <tspan fill={col} fontWeight={700}>
            {f.d} equal {f.d === 1 ? 'piece' : 'pieces'}
          </tspan>
          {` · you get ${f.n}`}
        </>
      )}
    </text>
  );

  // Lane geometry (bars view): copies glide from the source bar into the frame.
  const laneAY = yC + 4;
  const laneBY = yC + 8 + laneH;
  const copyA = { y: lerp(yA, laneAY, liftP), h: lerp(BH, laneH, liftP) };
  const copyB = { y: lerp(yB, laneBY, liftP), h: lerp(BH, laneH, liftP) };
  const flying = liftP > 0 && liftP < 1;
  const lift = Math.sin(Math.PI * liftP);

  const ghost =
    live && isDefaultPair(a, b) && (predictionId === 'eighth' || predictionId === 'same')
      ? predictionId === 'eighth'
        ? vA + (vA - vB)
        : vA
      : null;

  const desc = predict
    ? `Two identical bars, not cut yet. Bar A will be cut into ${a.d} equal pieces and ${a.n} shaded; bar B into ${b.d} equal pieces and ${b.n} shaded.`
    : `Bar A: ${a.d} equal pieces, ${a.n} shaded. Bar B: ${b.d} equal pieces, ${b.n} shaded.` +
      (live ? ` Side by side and on the number line, ${a.n}/${a.d} ${cmp > 0 ? 'is larger than' : cmp < 0 ? 'is smaller than' : 'equals'} ${b.n}/${b.d}.` : '');

  const pieceInternals = (f: Fraction, x: number, y: number, h: number, w: number) =>
    Array.from({ length: Math.max(0, f.n - 1) }, (_, i) => {
      const px = x + (w * (i + 1)) / f.n;
      return <line key={i} x1={px} x2={px} y1={y} y2={y + h} stroke={PAL.surface} strokeWidth={2} opacity={0.9} />;
    });

  const laneLabel = (f: Fraction, v: number, y: number, col: string, extra?: string) => {
    const end = X(v);
    const inside = end > x0 + L - (extra ? 120 : 40);
    return (
      <HaloText x={inside ? end - 6 : end + 7} y={y + laneH / 2 + 4.5} anchor={inside ? 'end' : 'start'} size={narrow ? 12 : 13.5} color={col} weight={750} font="display">
        {`${f.n}/${f.d}`}
        {extra && (
          <tspan fill={PAL.inkSoft} fontWeight={600} fontFamily="var(--font-body)" fontSize={narrow ? 10.5 : 11.5}>
            {`  ${extra}`}
          </tspan>
        )}
      </HaloText>
    );
  };
  const moreText = live && cmp !== 0 ? `(${diff.n}/${diff.d} more)` : undefined;

  const markerA = live || lineP > 0;

  return (
    <div className="mla-lab">
      <div className="sk-stage">
        <div className="sk-stage__inner">
          <div className="mla-scene" ref={sceneRef}>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={desc}>
              <defs>
                <linearGradient id={ids.gradA} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#e9a456" />
                  <stop offset="1" stopColor={COL_A} />
                </linearGradient>
                <linearGradient id={ids.gradB} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#4fb8ab" />
                  <stop offset="1" stopColor={COL_B} />
                </linearGradient>
                <Hatch id={ids.hatch} />
              </defs>

              {/* ── the two wholes ── */}
              {view === 'bar' ? (
                <>
                  <text x={padL / 2} y={yA - 12} textAnchor="middle" fontSize={11} fontWeight={700} fill={PAL.muted} letterSpacing="0.08em" fontFamily="var(--font-body)">
                    A
                  </text>
                  <FracText x={padL / 2} y={yA + BH / 2} n={a.n} d={a.d} size={fs} color={COL_A} />
                  <Bar x={x0} y={yA} w={L} h={BH} color={COL_A} grad={ids.gradA} clip={ids.clipA} cuts={cutsA} d={a.d} shade={shadeA * shadeP} cutP={cutP(a.d)} />
                  {caption(a, yA + BH + 18, COL_A)}

                  <text x={padL / 2} y={yB - 12} textAnchor="middle" fontSize={11} fontWeight={700} fill={PAL.muted} letterSpacing="0.08em" fontFamily="var(--font-body)">
                    B
                  </text>
                  <FracText x={padL / 2} y={yB + BH / 2} n={b.n} d={b.d} size={fs} color={COL_B} />
                  <Bar x={x0} y={yB} w={L} h={BH} color={COL_B} grad={ids.gradB} hatch={ids.hatch} clip={ids.clipB} cuts={cutsB} d={b.d} shade={shadeB * shadeP} cutP={cutP(b.d)} />
                  {caption(b, yB + BH + 18, COL_B)}
                  <text x={x0 + L} y={yA - 10} textAnchor="end" fontSize={11} fill={PAL.muted} fontFamily="var(--font-body)">
                    same-size bars
                  </text>
                </>
              ) : (
                <>
                  <Pizza cx={pAx} cy={pCy} r={R} color={COL_A} grad={ids.gradA} cuts={cutsA} d={a.d} shade={shadeA * shadeP} cutP={cutP(a.d)} />
                  <Pizza cx={pBx} cy={pCy} r={R} color={COL_B} grad={ids.gradB} hatch={ids.hatch} cuts={cutsB} d={b.d} shade={shadeB * shadeP} cutP={cutP(b.d)} />
                  <FracText x={pAx - R - (narrow ? 16 : 26)} y={pCy - R * 0.55} n={a.n} d={a.d} size={narrow ? 18 : 24} color={COL_A} />
                  <FracText x={pBx + R + (narrow ? 16 : 26)} y={pCy - R * 0.55} n={b.n} d={b.d} size={narrow ? 18 : 24} color={COL_B} />
                  {caption(a, pCy + R + 24, COL_A, pAx)}
                  {caption(b, pCy + R + 24, COL_B, pBx)}
                </>
              )}

              {/* ── compare: side by side (bars) or stacked on one plate (pizzas) ── */}
              {showCompare && (
                <g>
                  <text x={view === 'bar' ? x0 : W / 2} y={yC - 12} textAnchor={view === 'bar' ? 'start' : 'middle'} fontSize={11.5} fontWeight={700} fill={PAL.inkSoft} letterSpacing="0.06em" fontFamily="var(--font-body)">
                    {view === 'bar' ? 'SHADED PARTS, SIDE BY SIDE' : 'SHADED SLICES, STACKED ON ONE PLATE'}
                  </text>
                  {view === 'bar' ? (
                    <>
                      <rect x={x0} y={yC} width={L} height={frameH} rx={8} fill={PAL.surface} stroke={PAL.lineStrong} strokeDasharray="5 4" />
                      <text x={x0 + L - 6} y={yC + frameH + 14} textAnchor="end" fontSize={10.5} fill={PAL.muted} fontFamily="var(--font-body)">
                        one whole bar
                      </text>
                      {liftP === 0 && (
                        <text x={x0 + L / 2} y={yC + frameH / 2 + 4} textAnchor="middle" fontSize={12} fill={PAL.muted} fontFamily="var(--font-body)">
                          {narrow ? 'shaded parts land here' : 'the shaded parts will land here, lined up at 0'}
                        </text>
                      )}
                      {/* guide at the shorter end */}
                      {live && cmp !== 0 && (
                        <line x1={X(Math.min(shadeA, shadeB))} x2={X(Math.min(shadeA, shadeB))} y1={yC - 4} y2={yN} stroke={PAL.ink} strokeDasharray="3 4" opacity={0.35} />
                      )}
                      {ghost !== null && (
                        <g>
                          <rect x={x0} y={laneBY} width={L * ghost} height={laneH} rx={5} fill="none" stroke={PAL.inkSoft} strokeWidth={1.8} strokeDasharray="6 4" />
                          <HaloText x={X(ghost) + 6} y={laneBY + laneH + 13} anchor="start" size={11} color={PAL.inkSoft} weight={650}>
                            your prediction
                          </HaloText>
                        </g>
                      )}
                    </>
                  ) : (
                    <>
                      <circle cx={W / 2} cy={plateCy} r={plateR + 6} fill={PAL.surface} stroke={PAL.lineStrong} strokeDasharray="5 4" />
                      <circle cx={W / 2} cy={plateCy} r={plateR} fill="none" stroke={PAL.line} />
                      {liftP === 0 && (
                        <text x={W / 2} y={plateCy + 4} textAnchor="middle" fontSize={11.5} fill={PAL.muted} fontFamily="var(--font-body)">
                          slices land here
                        </text>
                      )}
                    </>
                  )}
                </g>
              )}

              {/* flying / landed copies */}
              {showCompare && liftP > 0 && view === 'bar' && (
                <g>
                  {[
                    { f: a, v: shadeA, c: copyA, grad: ids.gradA, hatch: undefined as string | undefined },
                    { f: b, v: shadeB, c: copyB, grad: ids.gradB, hatch: ids.hatch },
                  ].map(({ f, v, c, grad, hatch }, i) => (
                    <g key={i}>
                      {flying && <rect x={x0 + 3} y={c.y + 6 + lift * 6} width={L * v} height={c.h} rx={5} fill={PAL.ink} opacity={0.1 * lift} />}
                      <g transform={flying ? `translate(0 ${-lift * 6})` : undefined}>
                        <rect x={x0} y={c.y} width={L * v} height={c.h} rx={5} fill={`url(#${grad})`} />
                        {hatch && <rect x={x0} y={c.y} width={L * v} height={c.h} rx={5} fill={`url(#${hatch})`} />}
                        {pieceInternals(f, x0, c.y, c.h, L * v)}
                      </g>
                    </g>
                  ))}
                  {liftP >= 1 && laneLabel(a, shadeA, laneAY, COL_A, cmp > 0 ? moreText : undefined)}
                  {liftP >= 1 && laneLabel(b, shadeB, laneBY, COL_B, cmp < 0 ? moreText : undefined)}
                  {live && cmp !== 0 && (() => {
                    const lo = Math.min(shadeA, shadeB);
                    const hi = Math.max(shadeA, shadeB);
                    const yy = cmp > 0 ? laneAY : laneBY;
                    if (X(hi) - X(lo) < 3) return null;
                    return (
                      <rect x={X(lo)} y={yy - 2} width={X(hi) - X(lo)} height={laneH + 4} rx={4} fill="none" stroke={PAL.ink} strokeWidth={1.6} />
                    );
                  })()}
                </g>
              )}
              {showCompare && liftP > 0 && view === 'pizza' && (
                <g>
                  {[
                    { v: shadeA, from: pAx, grad: ids.gradA, hatch: undefined as string | undefined, col: COL_A, top: false },
                    { v: shadeB, from: pBx, grad: ids.gradB, hatch: ids.hatch, col: COL_B, top: true },
                  ].map(({ v, from, grad, hatch, col, top }, i) => {
                    const cx = lerp(from, W / 2, liftP);
                    const cy = lerp(pCy, plateCy, liftP) - lift * 10;
                    const path = sector(cx, cy, plateR, v);
                    if (!path) return null;
                    return (
                      <g key={i}>
                        <path d={path} fill={`url(#${grad})`} opacity={top ? 0.55 : 1} />
                        {hatch && <path d={path} fill={`url(#${hatch})`} />}
                        <path d={path} fill="none" stroke={col} strokeWidth={top ? 2.6 : 1.6} strokeLinejoin="round" />
                      </g>
                    );
                  })}
                  {liftP >= 1 && (
                    <path d={sector(W / 2, plateCy, plateR, shadeA)} fill="none" stroke={COL_A} strokeWidth={2} strokeDasharray="5 3" strokeLinejoin="round" />
                  )}
                  {ghost !== null && (
                    <g>
                      <path d={sector(W / 2, plateCy, plateR + 10, ghost)} fill="none" stroke={PAL.inkSoft} strokeWidth={1.8} strokeDasharray="6 4" />
                      <HaloText x={W / 2 + plateR + 14} y={plateCy - plateR + 4} anchor="start" size={11} color={PAL.inkSoft} weight={650}>
                        your prediction
                      </HaloText>
                    </g>
                  )}
                </g>
              )}

              {/* ── number line ── */}
              {showCompare && (
                <g opacity={ran ? clamp(liftP * 1.4, 0.35, 1) : 0.35}>
                  <text x={x0} y={yN - (narrow ? 50 : 56)} fontSize={11.5} fontWeight={700} fill={PAL.inkSoft} letterSpacing="0.06em" fontFamily="var(--font-body)">
                    ON THE NUMBER LINE
                  </text>
                  <line x1={x0} x2={x0 + L} y1={yN} y2={yN} stroke={PAL.inkSoft} strokeWidth={2} strokeLinecap="round" />
                  {[0, 1].map((v) => (
                    <g key={v}>
                      <line x1={X(v)} x2={X(v)} y1={yN - 11} y2={yN + 11} stroke={PAL.ink} strokeWidth={2} />
                      <text x={X(v)} y={yN + 26} textAnchor="middle" fontSize={13} fontWeight={700} fill={PAL.ink} fontFamily="var(--font-display)">
                        {v}
                      </text>
                    </g>
                  ))}
                  {live &&
                    cutsA.map((pos, i) =>
                      pos < 0.999 ? <line key={`ta${i}`} x1={X(pos)} x2={X(pos)} y1={yN - 8} y2={yN} stroke={COL_A} strokeWidth={1.6} opacity={clamp((1 - pos) * 30, 0, 1)} /> : null,
                    )}
                  {live &&
                    cutsB.map((pos, i) =>
                      pos < 0.999 ? <line key={`tb${i}`} x1={X(pos)} x2={X(pos)} y1={yN} y2={yN + 8} stroke={COL_B} strokeWidth={1.6} opacity={clamp((1 - pos) * 30, 0, 1)} /> : null,
                    )}
                  {markerA && (
                    <g opacity={lineP} transform={`translate(0 ${(1 - lineP) * -10})`}>
                      <path d={`M ${X(shadeA)} ${yN - 3} l -6 -10 h 12 z`} fill={COL_A} />
                      <FracText x={X(shadeA)} y={yN - (narrow ? 29 : 32)} n={a.n} d={a.d} size={narrow ? 12 : 14} color={COL_A} halo />
                    </g>
                  )}
                  {markerA && (
                    <g opacity={lineP} transform={`translate(0 ${(1 - lineP) * 10})`}>
                      <path d={`M ${X(shadeB)} ${yN + 3} l -6 10 h 12 z`} fill={COL_B} />
                      <FracText x={X(shadeB)} y={yN + (narrow ? 27 : 30)} n={b.n} d={b.d} size={narrow ? 12 : 14} color={COL_B} halo />
                    </g>
                  )}
                </g>
              )}
            </svg>
            {predict && <PredictVeil>{W < 520 ? 'Make your prediction first' : undefined}</PredictVeil>}
          </div>
        </div>
        <div className="sk-stage__caption">
          <Legend
            items={[
              { label: `A — ${denomName(a.d)}`, color: COL_A },
              { label: `B — ${denomName(b.d)}`, color: COL_B, kind: 'hatch' },
              ...(ghost !== null ? [{ label: 'your prediction', color: PAL.inkSoft, kind: 'dash' as const }] : []),
            ]}
          />
        </div>
      </div>

      <div className="mla-controls">
        <div className="mla-controls__group mla-pickers">
          <FracPicker name="Fraction A" n={a.n} d={a.d} onChange={changeA} color={COL_A} disabled={predict} hint={`${a.n} of ${a.d} equal pieces`} />
          <FracPicker name="Fraction B" n={b.n} d={b.d} onChange={changeB} color={COL_B} disabled={predict} hint={`${b.n} of ${b.d} equal pieces`} />
        </div>
        <div className="mla-controls__group mla-controls__group--grow">
          <SimToggle
            label="Show as"
            options={[
              { value: 'bar', label: 'Bars' },
              { value: 'pizza', label: 'Pizzas' },
            ]}
            value={view}
            onChange={(v) => setView(v as View)}
            disabled={predict}
          />
          <div className="mla-controls__actions">
            <SimButton primary onClick={run} disabled={predict || tl.playing}>
              {ran ? '↻ Replay' : '✂ Cut & compare'}
            </SimButton>
            <SimButton onClick={reset} disabled={predict || (!ran && isDefaultPair(a, b))}>
              Reset
            </SimButton>
          </div>
        </div>
      </div>

      {live && (
        <>
          <Finding>
            <CompareFinding a={a} b={b} whole={view === 'bar' ? 'bar' : 'pizza'} />
          </Finding>
          <div className="mla-panel">
            <div className="mla-card">
              <h4 className="mla-card__title">How much of a {view === 'bar' ? 'bar' : 'pizza'}?</h4>
              <div className="mla-readouts mla-readouts--stack">
                <Readout label="A" color={COL_A} value={<>{`${a.n}/${a.d}`} ≈ {trim(vA)}</>} />
                <Readout label="B" color={COL_B} value={<>{`${b.n}/${b.d}`} ≈ {trim(vB)}</>} />
                <Readout label={cmp === 0 ? 'Difference' : `${cmp > 0 ? 'A' : 'B'} is bigger by`} color={PAL.inkSoft} value={cmp === 0 ? '0' : `${diff.n}/${diff.d}`} />
              </div>
              <p className="mla-card__sub">Try it: keep 1 piece shaded and press + on the bottom number. Watch the piece shrink.</p>
            </div>
            <div className="mla-card">
              <h4 className="mla-card__title">Size of one piece</h4>
              <PieceSizeChart dA={a.d} dB={b.d} />
              <p className="mla-card__sub">More equal pieces from the same whole → each piece is smaller.</p>
            </div>
          </div>
        </>
      )}
      <LiveNote text={note} />
    </div>
  );
}

function CompareFinding({ a, b, whole }: { a: Fraction; b: Fraction; whole: 'bar' | 'pizza' }) {
  const cmp = compareFractions(a, b);
  const sym = cmp > 0 ? '>' : cmp < 0 ? '<' : '=';
  const head = (
    <b>
      <Fr n={a.n} d={a.d} color={COL_A} /> {sym} <Fr n={b.n} d={b.d} color={COL_B} />
    </b>
  );
  if (cmp === 0) {
    return (
      <>
        {head} — they cover exactly the same amount of {whole}. Different cuts, same amount: these are <b>equivalent fractions</b>.
      </>
    );
  }
  const [big, small] = cmp > 0 ? [a, b] : [b, a];
  if (a.n === b.n && a.d !== b.d) {
    return (
      <>
        {head} — both take {a.n} {a.n === 1 ? 'piece' : 'pieces'}, but a whole cut into {Math.min(a.d, b.d)} has <b>bigger pieces</b> than the same whole cut into{' '}
        {Math.max(a.d, b.d)}. A bigger bottom number means <b>more, smaller pieces</b>.
      </>
    );
  }
  if (a.d === b.d) {
    return (
      <>
        {head} — the pieces are the same size ({denomName(a.d)}), so more pieces shaded means more {whole}.
      </>
    );
  }
  const diff = difference(a, b);
  return (
    <>
      {head} — <Fr n={big.n} d={big.d} /> covers more of the {whole} than <Fr n={small.n} d={small.d} />, by <Fr n={diff.n} d={diff.d} /> of a {whole}. Compare the{' '}
      <b>amount</b>, not the size of the numbers.
    </>
  );
}

export const fractionCompareLab: LabDefinition = {
  id: 'lab.math.fraction-compare',
  domain: 'math',
  title: 'Which piece is bigger?',
  tagline: 'Two identical bars, one cut into 6 and one into 8. Which piece would you rather have?',
  misconceptionIds: ['math.mc.bigger-denominator'],
  setup:
    'Two chocolate bars are **exactly the same size**. Bar A will be cut into **6 equal pieces** and bar B into **8 equal pieces**. You get one piece from each bar — that is, **1/6** of bar A and **1/8** of bar B.',
  prediction: {
    prompt: 'Which piece gives you more chocolate?',
    options: [
      { id: 'eighth', text: '**1/8** — 8 is a bigger number than 6, so 1/8 is more.', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
      { id: 'sixth', text: '**1/6** — fewer pieces from the same bar means each piece is bigger.', correct: true },
      { id: 'same', text: '**They are the same** — each one is just one piece.', correct: false, misconceptionId: 'math.mc.bigger-denominator' },
    ],
  },
  observeInstructions:
    'Press **Cut & compare** and watch the shaded pieces land side by side and on the number line. Then build your own pairs — try keeping 1 piece and cutting into more and more pieces.',
  reveal:
    'The 1/6 piece is bigger: 1/6 > 1/8, by 1/24 of a bar. The bottom number tells you **how many equal pieces the whole is cut into — more pieces from the same whole means each piece is smaller**. So with the same top number, a bigger bottom number makes a *smaller* fraction. It is a sensible slip: with whole numbers, 8 really is bigger than 6.',
  explainPrompt: 'In your own words: why is 1/8 of a bar smaller than 1/6 of the same bar, even though 8 is bigger than 6?',
  Simulation: FractionCompareSim,
};
