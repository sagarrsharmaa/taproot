/**
 * lab.math.decimal-zoom — confronts math.mc.longer-decimal-larger ("0.125 > 0.5, it has more digits")
 * and math.mc.shorter-decimal-larger ("0.3 > 0.45, tenths beat hundredths").
 * A zoomable number line 0–1 (tenths → hundredths → thousandths). Learners drop 0.5, 0.125, 0.45, 0.3
 * onto it; threads tie each number to the slot it had in the learner's predicted order, so any
 * disagreement shows up as crossing threads. Meter-stick and money lenses + a place-value table.
 */
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, SimButton, SimToggle, useAnimationFrame } from '../shared/SimKit';
import {
  COL_A,
  COL_B,
  Finding,
  Legend,
  LiveNote,
  PAL,
  alpha,
  clamp,
  easeInOut,
  easeOutBack,
  lerp,
  stackLabels,
  useElementWidth,
  useOnce,
  useReducedMotion,
  useTweenArray,
} from './a-kit';
import {
  centsText,
  cmText,
  coins,
  decimal,
  inversions,
  longerIsLargerOrder,
  orderText,
  padded,
  parseDecimal,
  shorterIsLargerOrder,
  trueOrder,
  type Decimal,
} from './a-math';

const TARGETS: Decimal[] = ['0.5', '0.125', '0.45', '0.3'].map(decimal);
const ORDERS = {
  longer: longerIsLargerOrder(TARGETS),
  shorter: shorterIsLargerOrder(TARGETS),
  place: trueOrder(TARGETS),
};
const ZOOM_MS = 720;
const DROP_MS = 520;
const MAX_CUSTOM = 4;

type Lens = 'line' | 'meter' | 'money';
type OrderMode = 'yours' | 'line';
interface Pin {
  key: string;
  d: Decimal;
  custom: boolean;
  t0: number;
}
/** View window in thousandths: [loM, loM + wM], wM ∈ {1000, 100, 10}. */
interface ViewM {
  loM: number;
  wM: number;
}
interface View {
  lo: number;
  w: number;
}

/** Colour by number of decimal digits (so "longer" is visible, and visibly not "further right"). */
export function digitColor(digits: number): string {
  return digits >= 3 ? PAL.purple : digits === 2 ? COL_B : digits === 1 ? COL_A : PAL.ink;
}

/** Zoom interpolation that keeps a focal point fixed on screen (feels like a real magnifier). */
function interpView(a: View, b: View, u: number): View {
  const e = easeInOut(u);
  const w = Math.exp(lerp(Math.log(a.w), Math.log(b.w), e));
  if (Math.abs(a.w - b.w) > 1e-9) {
    const s = (b.lo - a.lo) / (a.w - b.w);
    if (s >= -0.2 && s <= 1.2) {
      const f = a.lo + s * a.w;
      return { lo: f - s * w, w };
    }
  }
  const c = lerp(a.lo + a.w / 2, b.lo + b.w / 2, e);
  return { lo: c - w / 2, w };
}

function levelName(wM: number) {
  return wM >= 1000 ? 'Tenths view (0 to 1)' : wM >= 100 ? 'Hundredths view' : 'Thousandths view';
}

function tickClass(k: number): 0 | 1 | 2 | 3 {
  if (k % 1000 === 0) return 0;
  if (k % 100 === 0) return 1;
  if (k % 10 === 0) return 2;
  return 3;
}

function tickFont(cls: number, narrow: boolean): number {
  return cls <= 1 ? (narrow ? 11.5 : 13) : cls === 2 ? (narrow ? 10.5 : 11.5) : narrow ? 9.5 : 10.5;
}

function tickLabel(k: number, cls: number, lens: Lens): string {
  if (lens === 'line') {
    if (cls === 0) return String(k / 1000);
    if (cls === 1) return `0.${k / 100}`;
    if (cls === 2) return `0.${String(k / 10).padStart(2, '0')}`;
    return `0.${String(k).padStart(3, '0')}`;
  }
  const cm = k / 10;
  const txt = Number.isInteger(cm) ? String(cm) : cm.toFixed(1);
  if (lens === 'money') return cls === 0 ? (k === 0 ? '0¢' : '$1') : `${txt}¢`;
  return txt;
}

function pinText(d: Decimal, lens: Lens): [string, string | null] {
  if (lens === 'meter') return [`${d.text} m`, `${cmText(d)} cm`];
  // Money is written with at least two places ($0.50) — trailing zeros never change the value.
  if (lens === 'money') return [`$${d.digits < 2 ? padded(d).slice(0, 4) : d.text}`, `${centsText(d)}¢`];
  return [d.text, null];
}

function Coins({ d, compact = false }: { d: Decimal; compact?: boolean }) {
  const c = coins(d);
  type Item = { kind: 'dollar' | 'dime' | 'penny' | 'part'; share?: number; times?: number };
  // Compact (phones): one coin + "×4" instead of four coins, so the table fits a narrow screen.
  const group = (kind: Item['kind'], n: number): Item[] =>
    compact && n > 1 ? [{ kind, times: n }] : Array.from({ length: n }, () => ({ kind }));
  const items: Item[] = [
    ...group('dollar', c.dollars),
    ...group('dime', c.dimes),
    ...group('penny', c.pennies),
    ...(c.tenthsOfPenny ? [{ kind: 'part' as const, share: c.tenthsOfPenny / 10 }] : []),
  ];
  const label = [
    c.dollars ? `${c.dollars} dollar` : '',
    c.dimes ? `${c.dimes} dime${c.dimes > 1 ? 's' : ''}` : '',
    c.pennies ? `${c.pennies} penn${c.pennies > 1 ? 'ies' : 'y'}` : '',
    c.tenthsOfPenny ? `${c.tenthsOfPenny} tenth${c.tenthsOfPenny > 1 ? 's' : ''} of a penny` : '',
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <span className="mla-pv__coins" role="img" aria-label={label || 'no coins'}>
      {items.length === 0 && <span className="muted">—</span>}
      {items.map((it, i) =>
        it.times ? (
          <span key={i} className="mla-pv__times">
            <CoinGlyph it={{ kind: it.kind }} />×{it.times}
          </span>
        ) : (
          <CoinGlyph key={i} it={it} />
        ),
      )}
    </span>
  );
}

function CoinGlyph({ it }: { it: { kind: 'dollar' | 'dime' | 'penny' | 'part'; share?: number } }) {
  if (it.kind === 'dollar')
    return (
      <svg width={26} height={16} viewBox="0 0 26 16" aria-hidden="true">
        <rect x={1} y={2} width={24} height={12} rx={2} fill={PAL.leafLight} stroke={PAL.leaf} />
        <text x={13} y={11} textAnchor="middle" fontSize={8} fontWeight={700} fill={PAL.forest}>
          $1
        </text>
      </svg>
    );
  if (it.kind === 'dime')
    return (
      <svg width={17} height={17} viewBox="0 0 17 17" aria-hidden="true">
        <circle cx={8.5} cy={8.5} r={7.5} fill={PAL.line} stroke={PAL.gap} strokeWidth={1.2} />
        <text x={8.5} y={11.2} textAnchor="middle" fontSize={7} fontWeight={750} fill={PAL.inkSoft}>
          10
        </text>
      </svg>
    );
  const r = 6.5;
  if (it.kind === 'penny')
    return (
      <svg width={15} height={15} viewBox="0 0 15 15" aria-hidden="true">
        <circle cx={7.5} cy={7.5} r={r} fill={PAL.rootLight} stroke={PAL.root} strokeWidth={1.2} />
        <text x={7.5} y={10} textAnchor="middle" fontSize={7} fontWeight={750} fill={PAL.soil}>
          1
        </text>
      </svg>
    );
  const share = it.share ?? 0;
  const a = -Math.PI / 2 + share * 2 * Math.PI;
  return (
    <svg width={15} height={15} viewBox="0 0 15 15" aria-hidden="true">
      <circle cx={7.5} cy={7.5} r={r} fill="none" stroke={PAL.root} strokeWidth={1} strokeDasharray="2 1.5" />
      <path
        d={`M 7.5 7.5 L 7.5 ${7.5 - r} A ${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${(7.5 + r * Math.cos(a)).toFixed(2)} ${(7.5 + r * Math.sin(a)).toFixed(2)} Z`}
        fill={PAL.rootLight}
        stroke={PAL.root}
        strokeWidth={1}
      />
    </svg>
  );
}

function DecimalZoomSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(720);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [, force] = useState(0);

  const [pins, setPins] = useState<Pin[]>([]);
  const [lens, setLens] = useState<Lens>('line');
  const predicted = predictionId === 'longer' || predictionId === 'shorter' || predictionId === 'place' ? ORDERS[predictionId] : null;
  const [orderMode, setOrderMode] = useState<OrderMode>('yours');
  const [zeros, setZeros] = useState(false);
  const [own, setOwn] = useState('');
  const [ownErr, setOwnErr] = useState('');
  const [note, setNote] = useState('');

  /* ───────── zoom state ───────── */
  const [view, setView] = useState<ViewM>({ loM: 0, wM: 1000 });
  const cur = useRef<View>({ lo: 0, w: 1 });
  const anim = useRef<{ from: View; to: View; start: number }>({ from: { lo: 0, w: 1 }, to: { lo: 0, w: 1 }, start: 0 });
  const [zooming, setZooming] = useState(false);
  const [dropping, setDropping] = useState(false);

  const goTo = (v: ViewM, announce = true) => {
    const loM = clamp(Math.round(v.loM / v.wM) * v.wM, 0, 1000 - v.wM);
    const nv = { loM, wM: v.wM };
    setView(nv);
    const to = { lo: loM / 1000, w: v.wM / 1000 };
    if (announce) {
      const a = tickLabel(loM, tickClass(loM), 'line');
      const b = tickLabel(loM + v.wM, tickClass(loM + v.wM), 'line');
      setNote(`${levelName(v.wM)}: from ${a} to ${b}.`);
    }
    if (reduced) {
      cur.current = to;
      anim.current = { from: to, to, start: 0 };
      force((n) => n + 1);
      return;
    }
    anim.current = { from: { ...cur.current }, to, start: performance.now() };
    setZooming(true);
  };
  const zoomInAt = (m: number) => {
    if (view.wM <= 10) return;
    const nw = view.wM / 10;
    goTo({ loM: Math.floor(clamp(m, 0, 999.999) / nw) * nw, wM: nw });
  };
  const zoomOut = () => {
    if (view.wM >= 1000) return;
    const nw = view.wM * 10;
    goTo({ loM: Math.floor(view.loM / nw) * nw, wM: nw });
  };
  const pan = (dir: -1 | 1) => goTo({ loM: view.loM + dir * view.wM, wM: view.wM });
  const zoomTo = (d: Decimal) => {
    if (d.digits <= 1) goTo({ loM: 0, wM: 1000 });
    else if (d.digits === 2) goTo({ loM: Math.floor(Math.min(d.milli, 999) / 100) * 100, wM: 100 });
    else goTo({ loM: Math.floor(Math.min(d.milli, 999) / 10) * 10, wM: 10 });
  };

  useAnimationFrame(zooming || dropping, () => {
    const now = performance.now();
    if (zooming) {
      const u = Math.min(1, (now - anim.current.start) / ZOOM_MS);
      cur.current = interpView(anim.current.from, anim.current.to, u);
      if (u >= 1) setZooming(false);
    }
    if (dropping && pins.every((p) => now - p.t0 >= DROP_MS)) setDropping(false);
    force((n) => n + 1);
  });

  /* ───────── pins ───────── */
  const placedTargets = TARGETS.filter((t) => pins.some((p) => p.key === `t${t.text}`));
  const allPlaced = placedTargets.length === TARGETS.length;

  const neighbourText = (d: Decimal) => {
    if (d.milli % 100 === 0) return `${d.text} sits exactly on a tenths mark.`;
    const lo = Math.floor(d.milli / 100) * 100;
    const a = tickLabel(lo, tickClass(lo), 'line');
    const b = tickLabel(lo + 100, tickClass(lo + 100), 'line');
    return `${d.text} lands between ${a} and ${b}${d.digits >= 2 ? ' — zoom in to see exactly where' : ''}.`;
  };

  const placeTarget = (d: Decimal, delay = 0) => {
    const key = `t${d.text}`;
    setPins((ps) => (ps.some((p) => p.key === key) ? ps : [...ps, { key, d, custom: false, t0: performance.now() + delay }]));
    setDropping(true);
  };
  const onChip = (d: Decimal) => {
    if (predict) return;
    if (pins.some((p) => p.key === `t${d.text}`)) {
      zoomTo(d);
      return;
    }
    placeTarget(d);
    setNote(neighbourText(d));
  };
  const placeAll = () => {
    if (predict) return;
    const todo = TARGETS.filter((t) => !pins.some((p) => p.key === `t${t.text}`));
    if (view.wM !== 1000) goTo({ loM: 0, wM: 1000 }, false);
    todo.forEach((t, i) => placeTarget(t, reduced ? 0 : i * 180));
    setNote(`All four numbers are on the line. From smallest to largest: ${orderText(ORDERS.place)}.`);
  };
  const addOwn = () => {
    if (predict) return;
    const d = parseDecimal(own);
    if (!d) {
      setOwnErr('Type a number from 0 to 1 with up to 3 decimal places, like 0.07.');
      return;
    }
    setOwnErr('');
    setOwn('');
    setPins((ps) => {
      const customs = ps.filter((p) => p.custom);
      const kept = customs.length >= MAX_CUSTOM ? ps.filter((p) => p !== customs[0]) : ps;
      return [...kept, { key: `c${d.text}-${performance.now().toFixed(0)}`, d, custom: true, t0: performance.now() }];
    });
    setDropping(true);
    setNote(neighbourText(d));
  };
  const reset = () => {
    setPins([]);
    setZeros(false);
    setOwn('');
    setOwnErr('');
    goTo({ loM: 0, wM: 1000 }, false);
    setNote('Reset: an empty number line from 0 to 1.');
  };

  useEffect(() => {
    if (!allPlaced) return;
    const t = window.setTimeout(observed, reduced ? 0 : DROP_MS + 3 * 180);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allPlaced]);

  /* ───────── geometry ───────── */
  const narrow = W < 560;
  const padX = narrow ? 24 : 44;
  const x0 = padX;
  const L = Math.max(160, W - 2 * padX);
  const x1 = x0 + L;
  const topPad = predict ? 50 : 0;
  const yRow = topPad + 34; // order chips / minimap
  const headH = lens === 'line' ? 24 : 36;
  const lvlGap = headH + 8;
  const yLine = yRow + 40 + 40 + 3 * lvlGap + 4;
  const rulerH = 50;
  const H = yLine + rulerH + 22;
  const { lo, w } = cur.current;
  const X = (v: number) => x0 + ((v - lo) / w) * L;
  const XM = (v: number) => x0 + v * L; // minimap
  const zoomAmt = clamp(Math.log10(1 / w), 0, 1);

  /* ── ticks ── */
  const ticks = useMemo(() => {
    const out: { k: number; cls: number; fade: number; labelFade: number }[] = [];
    const scales = [100, 10, 1];
    const pxOf = (s: number) => (s / 1000 / w) * L;
    let finest = 100;
    for (const s of scales) if (pxOf(s) >= 3.5) finest = s;
    const startK = Math.ceil((lo * 1000) / finest - 1e-6) * finest;
    const endK = Math.floor(((lo + w) * 1000) / finest + 1e-6) * finest;
    for (let k = Math.max(0, startK); k <= Math.min(1000, endK); k += finest) {
      const cls = tickClass(k);
      const s = cls <= 1 ? 100 : cls === 2 ? 10 : 1;
      const px = cls === 0 ? 1e6 : pxOf(s);
      const fade = cls === 0 ? 1 : clamp((px - 3.5) / 10, 0, 1);
      const lw = tickLabel(k, cls, lens).length * tickFont(cls, narrow) * (lens === 'line' ? 0.62 : 0.58) + 5;
      // When labels don't fit at every tick, label every 2nd or 5th one instead of none.
      const stride = [1, 2, 5].find((st) => px * st >= lw) ?? 10;
      const onStride = Math.round(k / s) % stride === 0;
      const labelFade = cls === 0 ? 1 : onStride ? clamp((px * stride - lw) / 8, 0, 1) : 0;
      out.push({ k, cls, fade, labelFade });
    }
    return out;
  }, [lo, w, L, lens, narrow]);

  /* ── order row chips ── */
  const rowMode: OrderMode = predicted ? orderMode : 'line';
  const showLineOrder = rowMode === 'line' && (allPlaced || !predicted);
  const rowOrder: Decimal[] = predicted && rowMode === 'yours' ? predicted : showLineOrder && allPlaced ? ORDERS.place : TARGETS;
  const rowLabel = predicted && rowMode === 'yours' ? 'YOUR ORDER  (smallest → largest)' : allPlaced && rowMode === 'line' ? 'ORDER ON THE LINE' : 'THE FOUR NUMBERS';
  const slotX = (i: number) => x0 + (L * (i + 0.5)) / TARGETS.length;
  // Tween slot *indices* (not pixels) so resizing never animates; chips glide only when the order changes.
  const chipSlots = useTweenArray(
    TARGETS.map((t) => rowOrder.findIndex((r) => r.text === t.text)),
    620,
    reduced,
  );
  const chipXs = chipSlots.map((i) => slotX(i));
  const crossings = predicted && rowMode === 'yours' ? inversions(predicted) : 0;
  const orderIsClaim = (predicted && rowMode === 'yours') || (rowMode === 'line' && allPlaced);

  /* ── pins layout ── */
  const now = performance.now();
  const visiblePins = pins.map((p) => {
    const [main, sub] = pinText(p.d, lens);
    const tw = Math.max(main.length * 7.6, sub ? sub.length * 6.4 : 0) + 16;
    const x = X(p.d.value);
    // Keep the label inside the stage even when its pin sits at the very edge.
    const hx = clamp(x, tw / 2 + 2, W - tw / 2 - 2);
    return { p, x, hx, w: tw, main, sub, inView: x >= x0 - 6 && x <= x1 + 6 };
  });
  const levels = stackLabels(
    visiblePins.map((v) => ({ x: v.inView ? v.hx : -1e4 - v.w * 2, w: v.w })),
    3,
    5,
  );
  const headY = (lvl: number) => yLine - 34 - headH / 2 - lvl * lvlGap;
  const offLeft = visiblePins.filter((v) => v.x < x0 - 6);
  const offRight = visiblePins.filter((v) => v.x > x1 + 6);

  const onLineClick = (e: MouseEvent<SVGRectElement>) => {
    if (predict) return;
    const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const px = ((e.clientX - r.left) * W) / r.width;
    const v = lo + ((px - x0) / L) * w;
    zoomInAt(v * 1000);
  };
  const onLineKey = (e: KeyboardEvent<SVGGElement>) => {
    if (predict) return;
    if (e.key === '+' || e.key === '=') zoomInAt(view.loM + view.wM / 2);
    else if (e.key === '-' || e.key === '_') zoomOut();
    else if (e.key === 'ArrowLeft') pan(-1);
    else if (e.key === 'ArrowRight') pan(1);
    else if (e.key === '0' || e.key === 'Home') goTo({ loM: 0, wM: 1000 });
    else return;
    e.preventDefault();
  };

  const hiM = view.loM + view.wM;
  const lineLabel = `${levelName(view.wM)}, from ${tickLabel(view.loM, tickClass(view.loM), 'line')} to ${tickLabel(hiM, tickClass(hiM), 'line')}.`;
  const desc = predict
    ? `An empty number line from 0 to 1. The numbers ${TARGETS.map((t) => t.text).join(', ')} are waiting to be placed.`
    : `${lineLabel} ${pins.length ? `Placed: ${trueOrder(pins.map((p) => p.d)).map((d) => d.text).join(', ')} (smallest to largest).` : 'No numbers placed yet.'}`;

  const sortedPins = [...pins].sort((a, b) => a.d.milli - b.d.milli || a.d.digits - b.d.digits);
  const lastPlaced = pins[pins.length - 1];
  const zoomHint = lastPlaced && lastPlaced.d.digits >= 2 && view.wM === 1000 ? lastPlaced.d : null;

  return (
    <div className="mla-lab">
      <div className="sk-stage">
        <div className="sk-stage__inner">
          <div className="mla-scene" ref={sceneRef}>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={desc}>
              <defs>
                <linearGradient id={`${uid}wood`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#f0d6a6" />
                  <stop offset="1" stopColor={PAL.rootLight} />
                </linearGradient>
                <clipPath id={`${uid}clip`}>
                  <rect x={x0 - 14} y={0} width={L + 28} height={H} />
                </clipPath>
              </defs>

              {/* ── zoom context: mini map + funnel (fades in as you zoom) ── */}
              {zoomAmt > 0.01 && (
                <g opacity={zoomAmt} aria-hidden="true">
                  <polygon
                    points={`${XM(lo)},${yRow + 8} ${XM(lo + w)},${yRow + 8} ${x1},${yLine} ${x0},${yLine}`}
                    fill={alpha(PAL.math, 0.06)}
                    stroke={alpha(PAL.math, 0.35)}
                    strokeDasharray="4 4"
                  />
                  <line x1={x0} x2={x1} y1={yRow} y2={yRow} stroke={PAL.inkSoft} strokeWidth={1.6} />
                  {Array.from({ length: 11 }, (_, i) => (
                    <line key={i} x1={XM(i / 10)} x2={XM(i / 10)} y1={yRow - (i % 10 === 0 ? 6 : 3.5)} y2={yRow + (i % 10 === 0 ? 6 : 3.5)} stroke={PAL.inkSoft} strokeWidth={1} />
                  ))}
                  <text x={x0 - 8} y={yRow + 4} textAnchor="end" fontSize={11} fontWeight={700} fill={PAL.inkSoft} fontFamily="var(--font-display)">
                    0
                  </text>
                  <text x={x1 + 8} y={yRow + 4} textAnchor="start" fontSize={11} fontWeight={700} fill={PAL.inkSoft} fontFamily="var(--font-display)">
                    1
                  </text>
                  {pins.map((p) => (
                    <circle key={p.key} cx={XM(p.d.value)} cy={yRow - 7} r={2.6} fill={digitColor(p.d.digits)} />
                  ))}
                  <rect x={XM(lo) - 2} y={yRow - 8} width={Math.max(4, XM(lo + w) - XM(lo)) + 4} height={16} rx={4} fill={alpha(PAL.math, 0.18)} stroke={PAL.math} strokeWidth={1.6} />
                  <text x={x0} y={yRow - 16} fontSize={10.5} fontWeight={700} fill={PAL.inkSoft} letterSpacing="0.06em" fontFamily="var(--font-body)">
                    {`YOU ARE HERE — ZOOMED ×${Math.round(1 / w)}`}
                  </text>
                </g>
              )}

              {/* ── order row (fades out as you zoom) ── */}
              {zoomAmt < 0.99 && (
                <g opacity={1 - zoomAmt}>
                  <text x={x0} y={yRow - 20} fontSize={10.5} fontWeight={700} fill={PAL.inkSoft} letterSpacing="0.06em" fontFamily="var(--font-body)">
                    {rowLabel}
                  </text>
                  {orderIsClaim &&
                    [0, 1, 2].map((i) => (
                      <text key={i} x={(slotX(i) + slotX(i + 1)) / 2} y={yRow + 5} textAnchor="middle" fontSize={15} fontWeight={700} fill={PAL.muted} fontFamily="var(--font-display)">
                        {'<'}
                      </text>
                    ))}
                  {/* threads from each chip to where its number really landed */}
                  {visiblePins.map((vp) => {
                    if (vp.p.custom) return null;
                    const ti = TARGETS.findIndex((t) => t.text === vp.p.d.text);
                    const sx = chipXs[ti];
                    const lvl = levels[visiblePins.indexOf(vp)];
                    const hy = headY(lvl) - headH / 2;
                    const drop = clamp((now - vp.p.t0) / DROP_MS, 0, 1);
                    if (drop <= 0) return null;
                    const px = clamp(vp.hx, x0 - 10, x1 + 10);
                    const sy = yRow + 14;
                    return (
                      <path
                        key={vp.p.key}
                        d={`M ${sx} ${sy} C ${sx} ${sy + 46}, ${px} ${hy - 46}, ${px} ${hy}`}
                        fill="none"
                        stroke={digitColor(vp.p.d.digits)}
                        strokeWidth={2}
                        strokeDasharray={rowMode === 'yours' && predicted ? '5 4' : undefined}
                        opacity={0.75 * drop}
                      />
                    );
                  })}
                  {TARGETS.map((t, i) => {
                    const placed = pins.some((p) => p.key === `t${t.text}`);
                    const col = digitColor(t.digits);
                    const cw = t.text.length * 8.4 + 18;
                    const dashed = !!predicted && rowMode === 'yours';
                    return (
                      <g key={t.text} transform={`translate(${chipXs[i]} ${yRow})`}>
                        <rect x={-cw / 2} y={-13} width={cw} height={26} rx={13} fill={placed ? alpha(col, 0.14) : PAL.surface} stroke={col} strokeWidth={1.8} strokeDasharray={dashed ? '5 3' : undefined} />
                        <text y={5} textAnchor="middle" fontSize={13} fontWeight={700} fill={PAL.ink} fontFamily="var(--font-mono)">
                          {t.text}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}

              {/* ── the measuring line ── */}
              <g>
                {lens === 'meter' && (
                  <g>
                    <rect x={x0 - 16} y={yLine + 2} width={L + 32} height={rulerH} rx={5} fill={PAL.ink} opacity={0.07} />
                    <rect x={x0 - 16} y={yLine - 2} width={L + 32} height={rulerH} rx={5} fill={`url(#${uid}wood)`} stroke={PAL.root} strokeWidth={1.2} />
                    {[0.22, 0.55, 0.8].map((f, i) => (
                      <path key={i} d={`M ${x0 - 16} ${yLine + rulerH * f} q ${L * 0.25} -4 ${L * 0.5} 0 t ${L * 0.5 + 32} 0`} fill="none" stroke={PAL.root} strokeWidth={0.8} opacity={0.18} />
                    ))}
                  </g>
                )}
                {lens === 'money' && <rect x={x0 - 16} y={yLine - 2} width={L + 32} height={rulerH} rx={5} fill={alpha(PAL.leaf, 0.07)} stroke={alpha(PAL.leaf, 0.35)} strokeDasharray="5 4" />}
                <line x1={x0} x2={x1} y1={yLine} y2={yLine} stroke={PAL.ink} strokeWidth={2.4} strokeLinecap="round" />
                <g clipPath={`url(#${uid}clip)`}>
                  {ticks.map(({ k, cls, fade, labelFade }) => {
                    const x = X(k / 1000);
                    const len = [22, 18, 11, 7][cls] * (0.45 + 0.55 * fade);
                    const sw = cls <= 1 ? 2 : cls === 2 ? 1.4 : 1;
                    const fs = tickFont(cls, narrow);
                    return (
                      <g key={k}>
                        <line x1={x} x2={x} y1={yLine} y2={yLine + len} stroke={PAL.ink} strokeWidth={sw} opacity={cls === 0 ? 1 : 0.35 + 0.65 * fade} />
                        {labelFade > 0 && (
                          <text
                            x={x}
                            y={yLine + len + (cls <= 1 ? 14 : 12)}
                            textAnchor="middle"
                            fontSize={fs}
                            fontWeight={cls <= 1 ? 700 : 600}
                            fill={cls <= 1 ? PAL.ink : PAL.inkSoft}
                            opacity={labelFade}
                            fontFamily={lens === 'line' ? 'var(--font-mono)' : 'var(--font-body)'}
                          >
                            {tickLabel(k, cls, lens)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
                {lens !== 'line' && (
                  <text x={x1 + (narrow ? 12 : 14)} y={yLine + rulerH - 7} textAnchor="end" fontSize={10.5} fontWeight={700} fill={lens === 'meter' ? PAL.soil : PAL.forest} fontFamily="var(--font-body)">
                    {lens === 'meter' ? 'cm' : '¢'}
                  </text>
                )}
                {/* hit area: click a stretch of line to zoom into it */}
                <g
                  className="mla-svg-focus"
                  tabIndex={predict ? undefined : 0}
                  role={predict ? undefined : 'button'}
                  aria-label={predict ? undefined : `${lineLabel} Press Enter or click to zoom in; minus to zoom out; left and right arrows to move.`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      zoomInAt(view.loM + view.wM / 2);
                    } else onLineKey(e);
                  }}
                >
                  <rect className="mla-line-focus" x={x0 - 10} y={yLine - 14} width={L + 20} height={rulerH + 14} rx={8} fill="none" stroke={PAL.leaf} strokeWidth={3} />
                  <rect
                    x={x0 - 6}
                    y={yLine - 14}
                    width={L + 12}
                    height={rulerH + 12}
                    fill="transparent"
                    style={{ cursor: predict ? 'default' : view.wM > 10 ? 'zoom-in' : 'default' }}
                    onClick={onLineClick}
                  />
                </g>
              </g>

              {pins.length === 0 && (
                <text x={x0 + L / 2} y={yLine - 44} textAnchor="middle" fontSize={narrow ? 12 : 13} fill={PAL.muted} fontFamily="var(--font-body)">
                  {predict ? 'the four numbers will drop onto this line' : 'drop the numbers onto this line — then zoom in'}
                </text>
              )}

              {/* off-window pins */}
              {[offLeft, offRight].map((list, side) =>
                list.map((vp, i) => {
                  const x = side === 0 ? x0 - 12 : x1 + 12;
                  const y = yLine - 12 - i * 11;
                  return (
                    <path
                      key={vp.p.key}
                      d={side === 0 ? `M ${x - 5} ${y} l 8 -5 v 10 z` : `M ${x + 5} ${y} l -8 -5 v 10 z`}
                      fill={digitColor(vp.p.d.digits)}
                      opacity={0.85}
                    >
                      <title>{`${vp.p.d.text} is off to the ${side === 0 ? 'left' : 'right'}`}</title>
                    </path>
                  );
                }),
              )}

              {/* ── pins ── */}
              <g pointerEvents="none">
                {visiblePins.map((vp, i) => {
                  const p = clamp((now - vp.p.t0) / DROP_MS, 0, 1);
                  if (p <= 0 || !vp.inView) return null;
                  const col = digitColor(vp.p.d.digits);
                  const hy = headY(levels[i]);
                  const off = (1 - easeOutBack(p)) * -70;
                  const x = vp.x;
                  return (
                    <g key={vp.p.key} opacity={Math.min(1, p * 2.5)}>
                      <line x1={x} x2={x} y1={yLine} y2={hy + headH / 2 + off} stroke={col} strokeWidth={2} opacity={p >= 1 ? 1 : 0} />
                      <circle cx={x} cy={yLine} r={p >= 1 ? 5 : 0} fill={col} stroke={PAL.surface} strokeWidth={1.8} />
                      <g transform={`translate(${vp.hx} ${hy + off})`}>
                        <rect x={-vp.w / 2} y={-headH / 2 + 2} width={vp.w} height={headH} rx={7} fill={PAL.ink} opacity={0.12} />
                        <rect x={-vp.w / 2} y={-headH / 2} width={vp.w} height={headH} rx={7} fill={col} stroke={vp.p.custom ? PAL.surface : 'none'} strokeWidth={1.5} strokeDasharray={vp.p.custom ? '3 2' : undefined} />
                        <text y={vp.sub ? -2 : 4.5} textAnchor="middle" fontSize={13} fontWeight={700} fill="#fff" fontFamily="var(--font-mono)">
                          {vp.main}
                        </text>
                        {vp.sub && (
                          <text y={12} textAnchor="middle" fontSize={10.5} fontWeight={600} fill="#fff" opacity={0.92} fontFamily="var(--font-body)">
                            {vp.sub}
                          </text>
                        )}
                      </g>
                    </g>
                  );
                })}
              </g>
            </svg>
            {predict && <PredictVeil>{W < 520 ? 'Make your prediction first' : undefined}</PredictVeil>}
          </div>
        </div>
        <div className="sk-stage__caption">
          <Legend
            items={[
              { label: '1 decimal place', color: COL_A, kind: 'dot' },
              { label: '2 places', color: COL_B, kind: 'dot' },
              { label: '3 places', color: PAL.purple, kind: 'dot' },
              ...(predicted && rowMode === 'yours' && !predict ? [{ label: 'thread to your predicted slot', color: PAL.inkSoft, kind: 'dash' as const }] : []),
            ]}
          />
        </div>
      </div>

      {/* ── controls ── */}
      <div className="mla-controls">
        <div className="mla-controls__group mla-controls__group--grow">
          <span className="mla-controls__label">Drop a number on the line</span>
          <div className="mla-chips">
            {TARGETS.map((t) => {
              const placed = pins.some((p) => p.key === `t${t.text}`);
              return (
                <button
                  key={t.text}
                  type="button"
                  className={`mla-chip ${placed ? 'is-placed' : ''}`}
                  style={{ ['--chip' as string]: digitColor(t.digits) }}
                  onClick={() => onChip(t)}
                  disabled={predict}
                  aria-label={placed ? `Zoom to ${t.text}` : `Place ${t.text} on the line`}
                  title={placed ? `Zoom to ${t.text}` : `Place ${t.text}`}
                >
                  {t.text}
                  {placed && (
                    <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
                      <circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" strokeWidth="2" />
                      <path d="M10 10 L14 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  )}
                </button>
              );
            })}
            <SimButton primary onClick={placeAll} disabled={predict || allPlaced}>
              Place all four
            </SimButton>
          </div>
          <form
            className="mla-own"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              addOwn();
            }}
          >
            <label htmlFor={`${uid}own`} className="mla-hint">
              Or try your own:
            </label>
            <input
              id={`${uid}own`}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.07"
              value={own}
              onChange={(e) => {
                setOwn(e.target.value);
                if (ownErr) setOwnErr('');
              }}
              disabled={predict}
              aria-invalid={!!ownErr}
              aria-describedby={ownErr ? `${uid}err` : undefined}
            />
            <SimButton onClick={addOwn} disabled={predict || own.trim() === ''}>
              Drop it
            </SimButton>
            {ownErr && (
              <span id={`${uid}err`} className="mla-own__msg" role="alert">
                {ownErr}
              </span>
            )}
          </form>
        </div>
        <div className="mla-controls__group">
          <span className="mla-controls__label">Zoom</span>
          <div className="mla-toolbar" role="toolbar" aria-label="Zoom controls">
            <button type="button" className="mla-iconbtn" onClick={zoomOut} disabled={predict || view.wM >= 1000} aria-label="Zoom out" title="Zoom out">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="6.5" cy="6.5" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="M4 6.5 H9 M10.3 10.3 L14.5 14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
            <button type="button" className="mla-iconbtn" onClick={() => zoomInAt(view.loM + view.wM / 2)} disabled={predict || view.wM <= 10} aria-label="Zoom in" title="Zoom in">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="6.5" cy="6.5" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="M4 6.5 H9 M6.5 4 V9 M10.3 10.3 L14.5 14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
            <button type="button" className="mla-iconbtn" onClick={() => pan(-1)} disabled={predict || view.loM <= 0} aria-label="Move left" title="Move left">
              ◀
            </button>
            <button type="button" className="mla-iconbtn" onClick={() => pan(1)} disabled={predict || hiM >= 1000} aria-label="Move right" title="Move right">
              ▶
            </button>
            <button type="button" className="mla-iconbtn" onClick={() => goTo({ loM: 0, wM: 1000 })} disabled={predict || view.wM >= 1000} title="Show the whole line" aria-label="Show the whole line, 0 to 1">
              0 – 1
            </button>
            <span className="mla-zoomlevel" aria-live="polite">
              {levelName(view.wM)}
            </span>
          </div>
        </div>
        <div className="mla-controls__group">
          <SimToggle
            label="Lens"
            options={[
              { value: 'line', label: 'Line' },
              { value: 'meter', label: 'Meter stick' },
              { value: 'money', label: 'Money' },
            ]}
            value={lens}
            onChange={(v) => setLens(v as Lens)}
            disabled={predict}
          />
          {predicted && (
            <SimToggle
              label="Order row"
              options={[
                { value: 'yours', label: 'Your order' },
                { value: 'line', label: 'Line order' },
              ]}
              value={orderMode}
              onChange={(v) => setOrderMode(v as OrderMode)}
              disabled={predict || !allPlaced}
            />
          )}
          <SimButton onClick={reset} disabled={predict || (pins.length === 0 && view.wM === 1000)}>
            Reset
          </SimButton>
        </div>
      </div>

      {!predict && zoomHint && (
        <p className="mla-hint">
          {neighbourText(zoomHint)}{' '}
          <button type="button" className="mla-linkbtn" onClick={() => zoomTo(zoomHint)}>
            Zoom to {zoomHint.text}
          </button>
        </p>
      )}

      {allPlaced && !predict && (
        <Finding tone={predicted && crossings > 0 && rowMode === 'yours' ? 'root' : 'leaf'}>
          On the line: <b className="mono">{orderText(ORDERS.place)}</b>.{' '}
          {predicted && predictionId !== 'place' && rowMode === 'yours' ? (
            <>
              Your threads cross {crossings} {crossings === 1 ? 'time' : 'times'} — each crossing is a pair your order had the wrong way round. Flip the order row to <b>Line order</b> to untangle them.
            </>
          ) : (
            <>
              The longest decimal (0.125) is the <b>smallest</b>, and the short 0.3 is <b>not</b> the biggest. Size comes from <b>place value</b>, not from how many digits there are.
            </>
          )}
        </Finding>
      )}

      {sortedPins.length > 0 && !predict && (
        <div className="mla-card mla-pv-wrap">
          <table className="mla-pv">
            <caption>Line up the places</caption>
            <thead>
              <tr>
                <th scope="col">Number</th>
                <th scope="col" className="mla-pv__ones">
                  ones
                </th>
                <th scope="col" className="mla-pv__tenths">
                  <span className="mla-pv__long">tenths</span>
                  <span className="mla-pv__short">
                    10ths
                  </span>
                </th>
                <th scope="col" className="mla-pv__hundredths">
                  <span className="mla-pv__long">hundredths</span>
                  <span className="mla-pv__short">
                    100ths
                  </span>
                </th>
                <th scope="col" className="mla-pv__thousandths">
                  <span className="mla-pv__long">thousandths</span>
                  <span className="mla-pv__short">
                    1000ths
                  </span>
                </th>
                <th scope="col" style={{ textAlign: 'left' }}>
                  {lens === 'line' ? (
                    <>
                      <span className="mla-pv__long">In thousandths</span>
                      <span className="mla-pv__short">In 1000ths</span>
                    </>
                  ) : lens === 'meter' ? (
                    <>
                      <span className="mla-pv__long">On a meter stick</span>
                      <span className="mla-pv__short">Length</span>
                    </>
                  ) : (
                    <>
                      <span className="mla-pv__long">In coins</span>
                      <span className="mla-pv__short">Coins</span>
                    </>
                  )}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedPins.map((p) => {
                const pad = padded(p.d).split('.')[1];
                const ones = p.d.milli >= 1000 ? '1' : '0';
                return (
                  <tr key={p.key}>
                    <th scope="row" style={{ ['--chip' as string]: digitColor(p.d.digits) }}>
                      {p.d.text}
                      <span className="mla-pv__bar" style={{ width: `${Math.max(2, p.d.value * 100)}%` }} aria-hidden="true" />
                    </th>
                    <td className="mla-pv__digit mla-pv__ones">{ones}.</td>
                    {[0, 1, 2].map((i) => {
                      const isPad = i >= p.d.digits;
                      const cls = ['mla-pv__tenths', 'mla-pv__hundredths', 'mla-pv__thousandths'][i];
                      return (
                        <td key={i} className={`mla-pv__digit ${cls} ${isPad ? (zeros ? 'is-pad' : 'is-hidden') : ''}`} aria-label={isPad && !zeros ? 'empty' : undefined}>
                          {pad[i]}
                        </td>
                      );
                    })}
                    <td className="mla-pv__total">
                      {lens === 'line' ? (
                        <>
                          = <b>{p.d.milli}</b>
                          <span className="mla-pv__long"> thousandths</span>
                        </>
                      ) : lens === 'meter' ? (
                        <>
                          <b>{cmText(p.d)}</b> cm
                        </>
                      ) : (
                        <Coins d={p.d} compact={narrow} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <label className="mla-check">
            <input type="checkbox" checked={zeros} onChange={(e) => setZeros(e.target.checked)} />
            Fill empty places with zeros (0.3 → 0.300) — it doesn't change the value, but makes comparing easy
          </label>
        </div>
      )}
      <LiveNote text={note} />
    </div>
  );
}

export const decimalZoomLab: LabDefinition = {
  id: 'lab.math.decimal-zoom',
  domain: 'math',
  title: 'Zoom into the decimals',
  tagline: 'Is 0.125 bigger than 0.5? Is 0.3 bigger than 0.45? Drop them on a number line and zoom in.',
  misconceptionIds: ['math.mc.longer-decimal-larger', 'math.mc.shorter-decimal-larger'],
  setup:
    'A number line runs from **0** to **1** — think of a 1-metre stick, or one dollar. You will drop four numbers onto it: **0.5, 0.125, 0.45 and 0.3**, then zoom in from tenths to hundredths to thousandths to see exactly where each one lands.',
  prediction: {
    prompt: 'Put the four numbers in order, from smallest to largest.',
    options: [
      {
        id: 'longer',
        text: `**${orderText(ORDERS.longer)}** — the more digits a decimal has, the bigger it is.`,
        correct: false,
        misconceptionId: 'math.mc.longer-decimal-larger',
      },
      {
        id: 'shorter',
        text: `**${orderText(ORDERS.shorter)}** — tenths are bigger than hundredths, so the fewer digits, the bigger.`,
        correct: false,
        misconceptionId: 'math.mc.shorter-decimal-larger',
      },
      {
        id: 'place',
        text: `**${orderText(ORDERS.place)}** — compare the tenths first, then the hundredths.`,
        correct: true,
      },
    ],
  },
  observeInstructions:
    'Drop each number onto the line (or press **Place all four**) and compare where they land with your order. Then tap the line to zoom in and find 0.125 among the thousandths — and try the meter-stick and money lenses.',
  reveal:
    'From smallest to largest: **0.125 < 0.3 < 0.45 < 0.5**. The number of digits does not decide the size — **place value does: compare tenths first, then hundredths, then thousandths**. Filling empty places with zeros makes it easy to see: 0.125, 0.300, 0.450, 0.500. Both slips are sensible ones — with whole numbers, more digits really do mean bigger.',
  explainPrompt: 'Explain to a friend why 0.125 is smaller than 0.5, and why 0.3 is smaller than 0.45.',
  Simulation: DecimalZoomSim,
};
