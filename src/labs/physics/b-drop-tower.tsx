/**
 * lab.phys.drop-tower — confronts phys.mc.heavier-falls-faster.
 * A drop chamber that can be pumped down to vacuum. Two objects are released together; the
 * motion is the exact closed-form solution (vacuum: ½gt²; air: quadratic drag, tanh / ln cosh).
 * Strobe images every 0.1 s, a stopwatch, a live speed–time graph and a drag-vs-weight meter.
 */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, SimButton, SimControls, SimSlider, SimStage, SimToggle, mulberry32, useAnimationFrame } from '../shared/SimKit';
import {
  Arrow,
  BChart,
  Check,
  Chips,
  GHOST_LABEL,
  HaloText,
  Legend,
  LiveNote,
  PAL,
  clamp,
  fmt,
  niceCeil,
  useElementWidth,
  useOnce,
  useReducedMotion,
  useSvgId,
  type ChartSeries,
} from './b-kit';
import { DROP_PAIRS, G, dropGhostY, fallAt, landingTime, type DropEnv, type DropPairId, type Faller } from './b-models';

const STROBE_DT = 0.1;
const HEAVY_COLOR = PAL.physics;
const LIGHT_COLOR = PAL.math;

type Phase = 'ready' | 'falling' | 'done';

function fmtMass(kg: number): string {
  if (kg >= 1) return `${+kg.toFixed(2)} kg`;
  const g = kg * 1000;
  return `${g < 1 ? +g.toFixed(2) : +g.toFixed(1)} g`;
}

/** Vertical extent (px) of an object's drawing at scale k — used to stack rods and strobes. */
function shapeHeight(f: Faller, k: number): number {
  const s = f.size * k;
  switch (f.kind) {
    case 'ball':
    case 'crumple':
      return 2 * s;
    case 'hammer':
    case 'feather':
      return 2.6 * s;
    case 'sheet':
      return 0.5 * s;
  }
}

/** Half the horizontal extent (px) of an object's drawing. */
function shapeHalfWidth(f: Faller, k: number): number {
  const s = f.size * k;
  return f.kind === 'sheet' ? 1.3 * s : f.kind === 'hammer' ? 0.66 * s : f.kind === 'feather' ? 0.55 * s : s;
}

/** Draws an object with its lowest point at (cx, bottom). */
function FallerShape({
  f,
  cx,
  bottom,
  k,
  tilt = 0,
  ghost = false,
  strobe = false,
  opacity = 1,
  uid,
}: {
  f: Faller;
  cx: number;
  bottom: number;
  k: number;
  tilt?: number;
  ghost?: boolean;
  /** Strobe copy: compact balls are drawn as rings so overlapping flashes stay readable. */
  strobe?: boolean;
  opacity?: number;
  uid: string;
}) {
  const s = f.size * k;
  const hh = shapeHeight(f, k) / 2;
  const rot = tilt ? `rotate(${tilt.toFixed(2)} 0 ${(-hh).toFixed(2)})` : '';
  const ghostStroke = { fill: 'none', stroke: PAL.inkSoft, strokeWidth: 1.8, strokeDasharray: '4 3' };
  let body: ReactNode;
  if (strobe && (f.kind === 'ball' || f.kind === 'crumple')) {
    return (
      <g transform={`translate(${cx.toFixed(2)} ${bottom.toFixed(2)})`}>
        <circle cx={0} cy={-s} r={s} fill={PAL.surface} fillOpacity={0.35} stroke={PAL.muted} strokeWidth={1} opacity={0.55} />
        <circle cx={0} cy={-s} r={1.8} fill={PAL.inkSoft} opacity={0.55} />
      </g>
    );
  }
  switch (f.kind) {
    case 'ball':
      body = ghost ? (
        <circle cx={0} cy={-s} r={s + 1} {...ghostStroke} />
      ) : (
        <>
          <circle cx={0} cy={-s} r={s} fill={`url(#${uid}-iron)`} />
          <ellipse cx={-s * 0.35} cy={-s * 1.38} rx={s * 0.32} ry={s * 0.2} fill={PAL.surface} opacity={0.45} />
        </>
      );
      break;
    case 'crumple': {
      const rng = mulberry32(7);
      const pts = Array.from({ length: 11 }, (_, i) => {
        const a = (i / 11) * Math.PI * 2;
        const rr = s * (0.86 + rng() * 0.22);
        return `${(Math.cos(a) * rr).toFixed(1)},${(-s + Math.sin(a) * rr).toFixed(1)}`;
      }).join(' ');
      body = (
        <>
          <polygon points={pts} fill={PAL.surface} stroke={PAL.inkSoft} strokeWidth={1.3} strokeLinejoin="round" />
          <path
            d={`M${-s * 0.6},${-s * 1.2} L${-s * 0.1},${-s * 0.9} L${s * 0.2},${-s * 1.5} M${-s * 0.2},${-s * 0.9} L${s * 0.5},${-s * 0.55} M${s * 0.2},${-s * 1.5} L${s * 0.6},${-s * 1.1}`}
            stroke={PAL.lineStrong}
            strokeWidth={1}
            fill="none"
          />
        </>
      );
      break;
    }
    case 'hammer':
      body = (
        <>
          <rect x={-0.18 * s} y={-2.6 * s} width={0.36 * s} height={2.05 * s} rx={0.16 * s} fill={PAL.root} stroke={PAL.soil} strokeWidth={0.8} />
          <rect x={-0.66 * s} y={-0.64 * s} width={1.32 * s} height={0.64 * s} rx={0.12 * s} fill={`url(#${uid}-iron)`} />
          <rect x={-0.66 * s} y={-0.64 * s} width={1.32 * s} height={0.16 * s} rx={0.06 * s} fill={PAL.surface} opacity={0.25} />
        </>
      );
      break;
    case 'feather':
      body = (
        <>
          <path
            d={`M0,${-0.4 * s} C${-0.62 * s},${-0.9 * s} ${-0.66 * s},${-2.0 * s} ${-0.04 * s},${-2.6 * s} C${0.5 * s},${-2.1 * s} ${0.5 * s},${-0.95 * s} 0,${-0.4 * s} Z`}
            fill={PAL.rootLight}
            stroke={PAL.root}
            strokeWidth={0.9}
          />
          {[0.9, 1.3, 1.7, 2.1].map((yy, i) => (
            <path
              key={yy}
              d={`M0,${-yy * s} L${(i % 2 ? 0.42 : -0.5) * s},${-(yy + 0.32) * s}`}
              stroke={PAL.root}
              strokeWidth={0.8}
              opacity={0.75}
            />
          ))}
          <path d={`M0,0 Q${0.06 * s},${-1.3 * s} ${-0.04 * s},${-2.6 * s}`} stroke={PAL.soil} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case 'sheet':
      body = (
        <>
          <path
            d={`M${-1.3 * s},${-0.1 * s} L${1.05 * s},${-0.1 * s} L${1.3 * s},${-0.5 * s} L${-1.05 * s},${-0.5 * s} Z`}
            fill={PAL.surface}
            stroke={PAL.inkSoft}
            strokeWidth={1.1}
            strokeLinejoin="round"
          />
          <path d={`M${-1.3 * s},${-0.1 * s} L${1.05 * s},${-0.1 * s} L${1.05 * s},0 L${-1.3 * s},0 Z`} fill={PAL.lineStrong} />
          {[0.22, 0.38].map((yy) => (
            <line key={yy} x1={-1.0 * s} x2={1.0 * s} y1={-yy * s} y2={-yy * s} stroke={PAL.physics} strokeWidth={0.6} opacity={0.35} />
          ))}
        </>
      );
      break;
  }
  return (
    <g transform={`translate(${cx.toFixed(2)} ${bottom.toFixed(2)}) ${rot}`} opacity={opacity}>
      {body}
    </g>
  );
}

/** Deterministic flutter for feather / flat sheet in air (purely visual sway + rock). */
function flutter(f: Faller, env: DropEnv, t: number, falling: boolean, reduced: boolean) {
  if (env !== 'air' || !falling || reduced || t <= 0) return { dx: 0, tilt: 0 };
  if (f.kind === 'feather') return { dx: 9 * Math.sin(t * 2.3), tilt: 22 * Math.sin(t * 2.3 + 1.1) };
  if (f.kind === 'sheet') return { dx: 14 * Math.sin(t * 1.6), tilt: 16 * Math.sin(t * 1.6 + 1.4) };
  return { dx: 0, tilt: 0 };
}

function DropTowerSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const uid = useSvgId();
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(560);

  const [env, setEnv] = useState<DropEnv>('vacuum');
  const [pairId, setPairId] = useState<DropPairId>('balls');
  const [height, setHeight] = useState(20);
  const [slow, setSlow] = useState(false);
  const [phase, setPhase] = useState<Phase>('ready');
  const [note, setNote] = useState('');
  const [runs, setRuns] = useState(0);
  const [, setFrame] = useState(0);
  const simT = useRef(0);
  const ffRef = useRef(1);

  const pair = DROP_PAIRS[pairId];
  const Th = landingTime(pair.heavy, env, height);
  const Tl = landingTime(pair.light, env, height);
  const Tend = Math.max(Th, Tl);
  const Tfirst = Math.min(Th, Tl);
  const t = simT.current;
  const falling = phase === 'falling';
  const ghostOn = !predict && env === 'vacuum' && pairId === 'balls' && dropGhostY(predictionId, 1, height) !== null;

  useAnimationFrame(falling, (dt) => {
    const now = simT.current;
    let rate = slow ? 0.25 : 1;
    // After the first object lands, fast-forward a long wait (e.g. a drifting feather).
    const wait = Tend - Tfirst;
    if (now > Tfirst + 0.35 && wait > 1.5) rate = Math.round(clamp(wait / 3, 2, 24));
    ffRef.current = rate;
    const next = Math.min(Tend, now + dt * rate);
    simT.current = next;
    if (next >= Tend) finish();
    setFrame((n) => n + 1);
  });

  function describeResult(): string {
    const a = pair.heavy;
    const b = pair.light;
    const gap = Math.abs(Th - Tl);
    if (env === 'vacuum') {
      return `Dead heat: the ${a.name.toLowerCase()} and the ${b.name.toLowerCase()} both landed at ${fmt(Th, 2)} s.`;
    }
    const first = Th <= Tl ? a : b;
    const second = first === a ? b : a;
    if (gap < 0.02) {
      return `In air the ${first.name.toLowerCase()} won by just ${fmt(gap * 1000, 0)} ms (about ${fmt(gap * fallAt(second, env, Tfirst).v * 100, 0)} cm) — practically together.`;
    }
    return `In air the ${first.name.toLowerCase()} landed after ${fmt(Tfirst, 2)} s; the ${second.name.toLowerCase()} took ${fmt(Tend, 1)} s — ${fmt(gap, 1)} s later.`;
  }

  function finish() {
    setPhase('done');
    setNote(describeResult());
    if (env === 'vacuum') observed();
  }

  function drop() {
    simT.current = 0;
    ffRef.current = 1;
    setNote('');
    setRuns((n) => n + 1);
    setPhase('falling');
  }

  function reset() {
    simT.current = 0;
    ffRef.current = 1;
    setNote('');
    setPhase('ready');
  }

  /** Changing the setup after a drop re-arms the tower. */
  function change<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      if (phase === 'done') reset();
    };
  }

  /* ───────── geometry ───────── */
  const wide = W >= 520;
  const H = wide ? 490 : 450;
  const k = clamp(W / 560, 0.78, 1.05);
  const rulerX = wide ? 44 : 34;
  const chX0 = rulerX + 14;
  const chX1 = W - 10;
  const cw = chX1 - chX0;
  const panelY = 8;
  const panelH = wide ? 38 : 34;
  const beamY = panelY + panelH + 8;
  const beamH = 10;
  const startBottom = beamY + beamH + 16 + 2.6 * 17 * k;
  const floorY = H - 50;
  const scale = (floorY - startBottom) / height; // px per metre fallen
  const laneH = chX0 + cw * 0.34;
  const laneL = chX0 + cw * 0.68;
  const Y = (fallen: number) => startBottom + clamp(fallen, 0, height) * scale;

  const heavyNow = fallAt(pair.heavy, env, Math.min(t, Th));
  const lightNow = fallAt(pair.light, env, Math.min(t, Tl));
  const heavyLanded = phase !== 'ready' && t >= Th - 1e-9;
  const lightLanded = phase !== 'ready' && t >= Tl - 1e-9;
  const flH = flutter(pair.heavy, env, t, falling && !heavyLanded, reduced);
  const flL = flutter(pair.light, env, t, falling && !lightLanded, reduced);

  function strobes(f: Faller, Tland: number, lane: number) {
    if (phase === 'ready') return [];
    const out: { y: number; key: number }[] = [];
    const minGap = Math.max(6, shapeHeight(f, k) * 0.55);
    let last = Y(0);
    const tMax = Math.min(t, Tland);
    for (let i = 1; i * STROBE_DT <= tMax + 1e-9; i++) {
      const y = Y(fallAt(f, env, i * STROBE_DT).y);
      if (y - last >= minGap && floorY - y > 2) {
        out.push({ y, key: i });
        last = y;
      }
    }
    return out.map((s) => <FallerShape key={`${f.id}-${s.key}`} f={f} cx={lane} bottom={s.y} k={k} uid={uid} strobe opacity={0.2} />);
  }

  /** Dotted "rungs" join the two objects at the same instant (every 0.2 s, until the first lands). */
  const rungs: ReactNode[] = [];
  if (phase !== 'ready') {
    const tMax = Math.min(t, Tfirst);
    for (let i = 2; i * STROBE_DT <= tMax + 1e-9; i += 2) {
      const ti = i * STROBE_DT;
      // measured at the objects' lowest points — the same reference as the release line
      const yh = Y(fallAt(pair.heavy, env, ti).y);
      const yl = Y(fallAt(pair.light, env, ti).y);
      rungs.push(
        <line
          key={i}
          x1={laneH + shapeHalfWidth(pair.heavy, k) + 4}
          x2={laneL - shapeHalfWidth(pair.light, k) - 4}
          y1={yh}
          y2={yl}
          stroke={PAL.muted}
          strokeWidth={1}
          strokeDasharray="2 3"
          opacity={0.7}
        />,
      );
    }
  }

  // Air motes (static positions; CSS drift animation is disabled under reduced motion).
  const motes = useMemo(() => {
    const rng = mulberry32(42);
    return Array.from({ length: 34 }, (_, i) => ({ u: rng(), v: rng(), r: 1 + rng() * 1.4, d: -rng() * 6, i }));
  }, []);

  const rulerTicks = useMemo(() => {
    const step = height <= 10 ? 2 : height <= 25 ? 5 : 10;
    const out: number[] = [];
    for (let h = 0; h <= height + 1e-9; h += step) out.push(h);
    if (out[out.length - 1] !== height) out.push(height);
    return out;
  }, [height]);

  const ghostY = ghostOn ? dropGhostY(predictionId, Math.min(t, Tend), height) : null;
  const pressure = env === 'air' ? 101 : 0;
  const needle = -120 + (pressure / 101) * 180;
  const gr = panelH / 2 - 5;
  const gx = chX0 + 6 + gr + 4;
  const gy = panelY + panelH / 2;

  const speedMode: 'ff' | 'slow' | 'normal' = falling && ffRef.current > 1 ? 'ff' : falling && slow ? 'slow' : 'normal';
  const statusText =
    phase === 'ready'
      ? `Ready: both objects held ${height} m above the floor.`
      : phase === 'falling'
        ? `Falling, ${fmt(t, 2)} seconds after release.`
        : note;

  /* ───────── chart ───────── */
  const tVac = landingTime(pair.heavy, 'vacuum', height);
  const xMax = niceCeil(Math.max(tVac * 1.3, Tfirst * 1.12));
  const yMax = niceCeil(Math.sqrt(2 * G * height) * 1.08);
  const sampleSeries = (f: Faller, Tland: number): [number, number][] => {
    if (phase === 'ready') return [];
    const end = Math.min(t, Tland, xMax);
    const n = 90;
    const pts: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const ti = (end * i) / n;
      pts.push([ti, fallAt(f, env, ti).v]);
    }
    return pts;
  };
  const ghostSeries: [number, number][] = [];
  if (ghostOn && phase !== 'ready') {
    const end = Math.min(t, xMax);
    for (let i = 0; i <= 40; i++) {
      const ti = (end * i) / 40;
      const yy = dropGhostY(predictionId, ti, height) ?? 0;
      const yPrev = dropGhostY(predictionId, Math.max(0, ti - 1e-3), height) ?? 0;
      ghostSeries.push([ti, yy >= height ? 0 : (yy - yPrev) / 1e-3]);
    }
  }
  const series: ChartSeries[] = [
    ...(ghostSeries.length > 1 ? [{ id: 'ghost', points: ghostSeries, color: PAL.inkSoft, width: 2, dash: '6 5' }] : []),
    { id: 'heavy', points: sampleSeries(pair.heavy, Th), color: HEAVY_COLOR, width: 4.5, head: falling && !heavyLanded },
    { id: 'light', points: sampleSeries(pair.light, Tl), color: LIGHT_COLOR, width: 2.4, dash: '7 5', head: falling && !lightLanded },
  ];
  const slowOne = Th > Tl ? pair.heavy : pair.light;
  const offChart = phase !== 'ready' && Tend > xMax && t > xMax;

  const objCard = (f: Faller, color: string, now: ReturnType<typeof fallAt>, Tland: number, landed: boolean) => (
    <div className="pb-obj" style={{ ['--pb-obj' as string]: color }}>
      <p className="pb-obj__name">
        <span>{f.name}</span>
        <small>{fmtMass(f.mass)}</small>
      </p>
      <dl>
        <dt>speed</dt>
        <dd>{fmt(landed ? 0 : now.v, 2)} m/s</dd>
        <dt>accel.</dt>
        <dd>{fmt(phase === 'ready' || landed ? 0 : now.a, 2)} m/s²</dd>
      </dl>
      <div className="pb-obj__drag">
        <div className="pb-obj__drag-label">
          <span>air drag ÷ weight</span>
          <b>{fmt((landed || phase === 'ready' ? 0 : now.drag) * 100, 0)}%</b>
        </div>
        <div
          className="pb-obj__bar"
          role="meter"
          aria-label={`${f.name}: air drag as a percentage of weight`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round((landed || phase === 'ready' ? 0 : now.drag) * 100)}
        >
          <span style={{ width: `${(landed || phase === 'ready' ? 0 : now.drag) * 100}%` }} />
        </div>
      </div>
      <div className="pb-obj__landed" aria-live="off">
        {landed ? `Landed at ${fmt(Tland, Tland < 10 ? 3 : 1)} s` : phase === 'falling' ? 'Falling…' : 'Held at the top'}
      </div>
    </div>
  );

  const scene = (
    <SimStage
      caption={
        <span className="pb-caption">
          {speedMode === 'ff' ? (
            <span>
              <b>Fast-forwarding ×{ffRef.current}</b> while the {slowOne.name.toLowerCase()} drifts down — the timer still shows real time.
            </span>
          ) : (
            <span>
              {env === 'vacuum' ? 'Chamber pumped down to vacuum' : 'Chamber full of air'} · {height} m drop · faint copies every {STROBE_DT} s · dotted rungs join the two at the same instant
            </span>
          )}
        </span>
      }
    >
      <div ref={sceneRef} className="pb-scene">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Drop chamber with ${pair.label}, ${height} metres, ${env}. ${statusText}`}>
          <defs>
            <radialGradient id={`${uid}-iron`} cx="35%" cy="30%" r="75%">
              <stop offset="0" stopColor={PAL.gap} />
              <stop offset="0.55" stopColor={PAL.inkSoft} />
              <stop offset="1" stopColor={PAL.ink} />
            </radialGradient>
            <linearGradient id={`${uid}-glass`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor={PAL.physics} stopOpacity={env === 'vacuum' ? 0.1 : 0.02} />
              <stop offset="0.5" stopColor={PAL.physics} stopOpacity={env === 'vacuum' ? 0.04 : 0.0} />
              <stop offset="1" stopColor={PAL.physics} stopOpacity={env === 'vacuum' ? 0.1 : 0.02} />
            </linearGradient>
            <pattern id={`${uid}-hatch`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke={PAL.lineStrong} strokeWidth="2" />
            </pattern>
          </defs>

          {/* chamber glass */}
          <rect x={chX0} y={beamY} width={cw} height={floorY - beamY} rx={10} fill={`url(#${uid}-glass)`} stroke={PAL.lineStrong} strokeWidth={1.5} />
          <rect x={chX0 + 6} y={beamY + beamH + 4} width={4} height={floorY - beamY - beamH - 12} rx={2} fill={PAL.surface} opacity={0.8} />
          <rect x={chX1 - 12} y={beamY + beamH + 4} width={2.5} height={floorY - beamY - beamH - 12} rx={1.2} fill={PAL.surface} opacity={0.6} />

          {/* air motes */}
          <g className="pb-motes" style={{ opacity: env === 'air' ? 0.55 : 0 }} aria-hidden="true">
            {motes.map((m) => (
              <circle
                key={m.i}
                className="pb-mote"
                cx={chX0 + 14 + m.u * (cw - 28)}
                cy={beamY + beamH + 10 + m.v * (floorY - beamY - beamH - 20)}
                r={m.r}
                fill={PAL.muted}
                style={{ animationDelay: `${m.d.toFixed(2)}s` }}
              />
            ))}
          </g>

          {/* ruler (height above the floor) */}
          <line x1={rulerX} x2={rulerX} y1={startBottom} y2={floorY} stroke={PAL.lineStrong} strokeWidth={1.5} />
          {rulerTicks.map((h) => (
            <g key={h}>
              <line x1={rulerX - 5} x2={rulerX + 4} y1={Y(height - h)} y2={Y(height - h)} stroke={PAL.muted} strokeWidth={1.2} />
              <text x={rulerX - 8} y={Y(height - h) + 4} fontSize={11} textAnchor="end" fill={PAL.muted} fontFamily="var(--font-mono)">
                {h === height ? `${h} m` : h}
              </text>
            </g>
          ))}

          {/* release line */}
          <line x1={chX0 + 14} x2={chX1 - 14} y1={startBottom} y2={startBottom} stroke={PAL.muted} strokeWidth={1} strokeDasharray="2 5" opacity={0.7} />

          {/* beam + electromagnets */}
          <rect x={chX0 - 4} y={beamY} width={cw + 8} height={beamH} rx={4} fill={PAL.inkSoft} />
          {[
            { f: pair.heavy, x: laneH },
            { f: pair.light, x: laneL },
          ].map(({ f, x }) => {
            const topOfObj = startBottom - shapeHeight(f, k);
            const held = phase === 'ready';
            return (
              <g key={f.id}>
                <line x1={x} x2={x} y1={beamY + beamH} y2={topOfObj - 7} stroke={PAL.inkSoft} strokeWidth={2} />
                <rect x={x - 9} y={topOfObj - 8} width={18} height={7} rx={2} fill={held ? PAL.ink : PAL.inkSoft} />
                <circle cx={x + 6} cy={topOfObj - 4.5} r={1.6} fill={held ? PAL.red : PAL.lineStrong} />
              </g>
            );
          })}

          {/* instrument panel: pressure gauge + stopwatch */}
          <g aria-hidden="true">
            <rect x={chX0 - 4} y={panelY} width={cw + 8} height={panelH} rx={9} fill={PAL.ink} />
            <circle cx={gx} cy={gy} r={gr} fill={PAL.surface} stroke={PAL.inkSoft} strokeWidth={1.2} />
            {[-120, -60, 0, 60].map((a) => {
              const rad = ((a - 90) * Math.PI) / 180;
              return (
                <line
                  key={a}
                  x1={gx + Math.cos(rad) * (gr - 1.5)}
                  y1={gy + Math.sin(rad) * (gr - 1.5)}
                  x2={gx + Math.cos(rad) * (gr - 4)}
                  y2={gy + Math.sin(rad) * (gr - 4)}
                  stroke={PAL.muted}
                  strokeWidth={1}
                />
              );
            })}
            <line
              x1={gx}
              y1={gy}
              x2={gx}
              y2={gy - gr + 3}
              stroke={PAL.red}
              strokeWidth={1.8}
              strokeLinecap="round"
              className="pb-needle"
              style={{ transform: `rotate(${needle}deg)`, transformOrigin: `${gx}px ${gy}px` }}
            />
            <circle cx={gx} cy={gy} r={1.8} fill={PAL.ink} />
            <text x={gx + gr + 8} y={gy - 2} fontSize={wide ? 11 : 10} fontWeight={700} fill={PAL.surface} fontFamily="var(--font-body)" letterSpacing="0.08em">
              {env === 'vacuum' ? 'VACUUM' : 'AIR'}
            </text>
            <text x={gx + gr + 8} y={gy + 11} fontSize={wide ? 10.5 : 9.5} fill={PAL.rootLight} fontFamily="var(--font-mono)">
              {pressure} kPa
            </text>
            <text x={chX1 - 8} y={gy + (wide ? 8 : 7)} fontSize={wide ? 22 : 18} fontWeight={600} textAnchor="end" fill={PAL.leafLight} fontFamily="var(--font-mono)">
              {fmt(t, t >= 10 ? 1 : 2)} s
            </text>
            {cw > 250 && (
              <text
                x={chX1 - 8 - (wide ? 92 : 76)}
                y={gy + 4}
                fontSize={9.5}
                fontWeight={700}
                textAnchor="end"
                fill={speedMode === 'ff' ? PAL.rootLight : speedMode === 'slow' ? PAL.leafLight : PAL.muted}
                fontFamily="var(--font-body)"
                letterSpacing="0.1em"
              >
                {speedMode === 'ff' ? `FAST-FORWARD ×${ffRef.current}` : speedMode === 'slow' ? 'SLOW MOTION ¼×' : 'TIMER'}
              </text>
            )}
          </g>

          {/* same-instant rungs + strobe images */}
          {rungs}
          {strobes(pair.heavy, Th, laneH)}
          {strobes(pair.light, Tl, laneL)}

          {/* prediction ghost (light object) */}
          {ghostOn && ghostY !== null && phase !== 'ready' && (
            <g>
              <FallerShape f={pair.light} cx={laneL} bottom={Y(ghostY)} k={k} uid={uid} ghost />
              {Math.abs(Y(ghostY) - Y(lightNow.y)) > 24 &&
                (laneL + pair.light.size * k + 110 < W ? (
                  <>
                    <line
                      x1={laneL + pair.light.size * k + 4}
                      x2={laneL + pair.light.size * k + 16}
                      y1={Y(ghostY) - pair.light.size * k}
                      y2={Y(ghostY) - pair.light.size * k}
                      stroke={PAL.inkSoft}
                      strokeWidth={1}
                    />
                    <HaloText x={laneL + pair.light.size * k + 19} y={Y(ghostY) - pair.light.size * k + 4} size={10.5} color={PAL.inkSoft} anchor="start">
                      {GHOST_LABEL}
                    </HaloText>
                  </>
                ) : (
                  <HaloText x={Math.min(laneL, W - 50)} y={Y(ghostY) - 2 * pair.light.size * k - 6} size={10} color={PAL.inkSoft}>
                    {GHOST_LABEL}
                  </HaloText>
                ))}
            </g>
          )}

          {/* the two objects */}
          <FallerShape f={pair.heavy} cx={laneH + flH.dx} bottom={Y(heavyNow.y)} tilt={flH.tilt} k={k} uid={uid} />
          <FallerShape f={pair.light} cx={laneL + flL.dx} bottom={Y(lightNow.y)} tilt={flL.tilt} k={k} uid={uid} />

          {/* velocity arrows while falling */}
          {falling &&
            [
              { now: heavyNow, x: laneH, f: pair.heavy, landed: heavyLanded },
              { now: lightNow, x: laneL, f: pair.light, landed: lightLanded },
            ].map(({ now, x, f, landed }) =>
              !landed && now.v > 0.3 ? (
                <Arrow
                  key={f.id}
                  x1={x - f.size * k * 1.4 - 8}
                  y1={Y(now.y) - shapeHeight(f, k) / 2 - Math.min(40, now.v * 1.6) / 2}
                  x2={x - f.size * k * 1.4 - 8}
                  y2={Y(now.y) - shapeHeight(f, k) / 2 + Math.min(40, now.v * 1.6) / 2}
                  color={PAL.physics}
                  kind="velocity"
                  width={2}
                  opacity={0.75}
                />
              ) : null,
            )}

          {/* floor */}
          <rect x={chX0 - 4} y={floorY} width={cw + 8} height={14} fill={`url(#${uid}-hatch)`} stroke={PAL.lineStrong} strokeWidth={1} />
          <line x1={chX0 - 4} x2={chX1 + 4} y1={floorY} y2={floorY} stroke={PAL.inkSoft} strokeWidth={2} />

          {/* landing marks + lane labels */}
          {[
            { f: pair.heavy, x: laneH, landed: heavyLanded, T: Th, color: HEAVY_COLOR },
            { f: pair.light, x: laneL, landed: lightLanded, T: Tl, color: LIGHT_COLOR },
          ].map(({ f, x, landed, T, color }) => (
            <g key={f.id}>
              {landed && !reduced && <ellipse key={`puff-${runs}`} className="pb-puff" cx={x} cy={floorY} rx={f.size * k * 1.6} ry={4} fill={PAL.muted} />}
              <rect x={x - 22} y={floorY + 20} width={8} height={3} rx={1.5} fill={color} />
              <text x={x - 10} y={floorY + 25} fontSize={wide ? 11.5 : 10.5} fontWeight={650} fill={PAL.ink} fontFamily="var(--font-body)">
                {f.name}
              </text>
              {landed && (
                <HaloText x={x} y={floorY + 41} size={11} color={PAL.forest} mono weight={700}>
                  {`${fmt(T, T < 10 ? 3 : 1)} s`}
                </HaloText>
              )}
            </g>
          ))}
        </svg>
        {predict && (
          <div className="pb-veil-mid">
            <PredictVeil />
          </div>
        )}
      </div>
    </SimStage>
  );

  const controls = (
    <SimControls>
      <div className="pb-btnrow">
        <SimButton primary onClick={drop} disabled={predict || falling} title="Release both objects at the same instant">
          {phase === 'done' ? '↻ Drop again' : '▶ Drop'}
        </SimButton>
        <SimButton onClick={reset} disabled={predict || phase === 'ready'}>
          Reset
        </SimButton>
      </div>
      <SimToggle
        label="Chamber"
        value={env}
        onChange={(v) => change(setEnv)(v as DropEnv)}
        disabled={predict || falling}
        options={[
          { value: 'vacuum', label: 'Vacuum' },
          { value: 'air', label: 'Air' },
        ]}
      />
      <Check label="Slow motion" checked={slow} onChange={setSlow} disabled={predict} />
      <Chips
        label="Objects"
        value={pairId}
        onChange={change(setPairId)}
        disabled={predict || falling}
        options={(Object.keys(DROP_PAIRS) as DropPairId[]).map((id) => ({ value: id, label: DROP_PAIRS[id].chip }))}
      />
      <SimSlider label="Drop height" value={height} min={5} max={40} step={5} onChange={change(setHeight)} format={(v) => `${v} m`} disabled={predict || falling} />
    </SimControls>
  );

  return (
    <div className="pb-lab">
      <div className={`pb-split ${predict ? 'pb-split--predict' : ''}`}>
        <div className="pb-split__main">
          {scene}
          {controls}
        </div>
        <div className="pb-split__side">
          <div className="pb-card">
            <div className="pb-card__head">
              <h4 className="pb-card__title">Speed vs. time</h4>
              <span className="pb-card__sub">{env === 'vacuum' ? 'no air: slope = 9.81 m/s² for both' : 'with air drag'}</span>
            </div>
            <BChart
              ariaLabel={`Speed versus time for ${pair.heavy.name} and ${pair.light.name}`}
              height={200}
              x={{ max: xMax, label: 'time (s)' }}
              y={{ max: yMax, label: 'speed (m/s)' }}
              series={series}
              cursorX={phase !== 'ready' && t <= xMax ? t : undefined}
              empty={predict ? 'Speeds are recorded here once you run the drop.' : 'Press Drop to record both speeds.'}
              overlay={(sx, sy, plot) =>
                offChart ? (
                  <HaloText x={plot.r - 4} y={sy(fallAt(slowOne, env, t).v) - 8} size={10.5} anchor="end" color={slowOne === pair.heavy ? HEAVY_COLOR : LIGHT_COLOR}>
                    {`${slowOne.name.toLowerCase()} still at ${fmt(fallAt(slowOne, env, t).v, 2)} m/s →`}
                  </HaloText>
                ) : null
              }
            />
            <Legend
              items={[
                { label: pair.heavy.name, color: HEAVY_COLOR },
                { label: pair.light.name, color: LIGHT_COLOR, dash: true },
                ...(ghostOn ? [{ label: `${GHOST_LABEL} (${pair.light.name})`, color: PAL.inkSoft, dash: true }] : []),
              ]}
            />
          </div>
          <div className="pb-objs">
            {objCard(pair.heavy, HEAVY_COLOR, heavyNow, Th, heavyLanded)}
            {objCard(pair.light, LIGHT_COLOR, lightNow, Tl, lightLanded)}
          </div>
          {phase === 'done' && (
            <div className={`pb-result ${env === 'air' && Math.abs(Th - Tl) > 0.02 ? 'pb-result--root' : ''}`}>
              <span className="pb-result__icon" aria-hidden="true">
                {env === 'vacuum' ? '=' : '≠'}
              </span>
              <span>
                <b>{note}</b>
                {env === 'vacuum' && runs < 2 && ' Now switch the chamber to Air and try the hammer and feather.'}
                {env === 'air' && pairId === 'paper' && ' Same sheet, same mass — only the shape changed.'}
                {env === 'air' && pairId === 'hammer-feather' && ' Try it again in a vacuum.'}
              </span>
            </div>
          )}
        </div>
      </div>
      <LiveNote text={note} />
    </div>
  );
}

export const dropTowerLab: LabDefinition = {
  id: 'lab.phys.drop-tower',
  domain: 'physics',
  title: 'The drop tower',
  tagline: 'A 10 kg ball and a 1 kg ball, released together. Does the heavy one win?',
  misconceptionIds: ['phys.mc.heavier-falls-faster'],
  setup:
    'Two iron balls — one **1 kg**, one **10 kg** — hang side by side at the top of a 20 m drop chamber. The air has been pumped out, so the chamber is a **vacuum**. Both are released at exactly the same instant.',
  prediction: {
    prompt: 'In the vacuum, how do the two balls reach the floor?',
    options: [
      { id: 'heavy-first', text: 'The 10 kg ball lands first — the heavier ball falls faster.', correct: false, misconceptionId: 'phys.mc.heavier-falls-faster' },
      { id: 'together', text: 'They land at the same moment.', correct: true },
      { id: 'heavy-10x', text: 'The 10 kg ball falls about ten times faster, so it lands long before the 1 kg ball.', correct: false, misconceptionId: 'phys.mc.heavier-falls-faster' },
    ],
  },
  observeInstructions:
    'Press **Drop** in the vacuum and watch the timer and the strobe images. Then switch to **Air** and try the hammer and feather — and the flat vs. crumpled paper (same sheet, same mass).',
  reveal:
    'In a vacuum both balls hit the floor together — and so do a hammer and a feather. **Gravity gives every object the same acceleration, 9.8 m/s², whatever its mass**: the 10 kg ball is pulled ten times harder, but it is also ten times harder to speed up, so the two effects cancel. The everyday idea comes from air — drag only matters when it is large compared with an object’s weight, which is why a flat sheet drifts while the same sheet crumpled drops fast. In 1971 Apollo 15 astronaut David Scott dropped a hammer and a falcon feather on the airless Moon, and they landed together.',
  explainPrompt: 'Why do the 1 kg and 10 kg balls land together in a vacuum — and why does a feather lag behind in air?',
  Simulation: DropTowerSim,
};
