/**
 * lab.bio.chance-vs-selection — confronts bio.mc.all-random ("evolution is just luck").
 *
 * Five identical lava islands, each with N mice (sandy or dark fur). Wright–Fisher generations:
 * with owls ON, sandy mice survive less (selection coefficient s) and every island climbs the
 * same way; with owls OFF only sampling luck acts (genetic drift) and the islands wander apart.
 * Random mutations sparkle on the islands either way — chance supplies variation, selection
 * supplies direction.
 */
import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, Readout, SimButton, SimControls, SimSlider, SimStage, SimToggle, useAnimationFrame } from '../shared/SimKit';
import { BPAL, BaChart, GHOST, HaloText, Legend, LiveNote, clamp, easeOut, pct, useElementWidth, useOnce, useReducedMotion, useRerender, type ChartSeries } from './a-kit';
import { ISLANDS, islandGeneration, islandRng, islandsVerdict, makeRng, type Rng } from './a-models';

const BASE_SEED = 4242;
const GENS = ISLANDS.generations;
const GEN_DT = 1 / 8; // seconds per generation
const ISLAND_COLORS = ['#2a9d8f', '#2f6fdb', '#d9822b', '#d1495b', '#1f3d2b'];
const SANDY = '#e8c48a';
const DARK = '#1b130d';
const LAVA = '#3a2c20';

interface Run {
  id: number;
  owls: boolean;
  n: number;
  s: number;
  seed: number;
  traj: number[][];
}
interface Sparkle {
  key: number;
  island: number;
  dot: number;
  age: number;
  toDark: boolean;
}
interface Live {
  seed: number;
  owls: boolean;
  n: number;
  s: number;
  gen: number;
  ks: number[];
  traj: number[][];
  rngs: Rng[];
  acc: number;
  sparkles: Sparkle[];
  key: number;
  sparkRng: Rng;
}

function newLive(seed: number, owls: boolean, n: number, s: number): Live {
  const k0 = Math.round(n / 2);
  return {
    seed,
    owls,
    n,
    s,
    gen: 0,
    ks: Array.from({ length: ISLANDS.count }, () => k0),
    traj: Array.from({ length: ISLANDS.count }, () => [k0 / n]),
    rngs: Array.from({ length: ISLANDS.count }, (_, i) => islandRng(seed, i)),
    acc: 0,
    sparkles: [],
    key: 0,
    sparkRng: makeRng(seed + 99),
  };
}

/* ───────── geometry ───────── */

/** The (identical) island outline: radius multiplier at angle θ. */
const blob = (t: number) => 1 + 0.1 * Math.sin(3 * t + 0.6) + 0.06 * Math.sin(5 * t + 2.1) + 0.04 * Math.sin(7 * t + 4.0);

function blobPath(cx: number, cy: number, R: number, k = 1): string {
  const pts: string[] = [];
  for (let i = 0; i < 72; i++) {
    const t = (i / 72) * Math.PI * 2;
    const r = R * k * blob(t);
    pts.push(`${(cx + Math.cos(t) * r).toFixed(1)},${(cy + Math.sin(t) * r * 0.86).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

/** Evenly spread mouse positions inside the island (best-candidate sampling), in units of R. */
function mousePositions(n: number): { x: number; y: number; a: number }[] {
  const rng = makeRng(1000 + n);
  const out: { x: number; y: number; a: number }[] = [];
  const inside = () => {
    for (;;) {
      const x = rng() * 2 - 1;
      const y = rng() * 2 - 1;
      const t = Math.atan2(y / 0.86, x);
      if (Math.hypot(x, y / 0.86) < 0.8 * blob(t)) return { x, y };
    }
  };
  for (let i = 0; i < n; i++) {
    let best = inside();
    let bestD = -1;
    for (let c = 0; c < 10; c++) {
      const p = c === 0 ? best : inside();
      let d = Infinity;
      for (const q of out) d = Math.min(d, (p.x - q.x) ** 2 + (p.y - q.y) ** 2);
      if (d > bestD) {
        bestD = d;
        best = p;
      }
    }
    out.push({ ...best, a: rng() * 180 });
  }
  return out;
}

/** Per-island fill order: dot i is dark iff rank[i] < k (so only the boundary changes each generation). */
function ranks(n: number, island: number): number[] {
  const rng = makeRng(77 + island * 31 + n);
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  const r = new Array<number>(n);
  idx.forEach((dot, rank) => (r[dot] = rank));
  return r;
}

interface Layout {
  w: number;
  h: number;
  R: number;
  fs: number;
  centers: { x: number; y: number }[];
}
const WIDE: Layout = { w: 760, h: 236, R: 56, fs: 13, centers: [0, 1, 2, 3, 4].map((i) => ({ x: 76 + i * 152, y: 92 })) };
const NARROW: Layout = {
  w: 480,
  h: 452,
  R: 60,
  fs: 16,
  centers: [
    { x: 80, y: 98 },
    { x: 240, y: 98 },
    { x: 400, y: 98 },
    { x: 160, y: 322 },
    { x: 320, y: 322 },
  ],
};

function Owl({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} aria-hidden="true">
      <path d="M-2 13 L-4 18 M2 13 L4 18" stroke="#d99a2b" strokeWidth={1.4} strokeLinecap="round" />
      <path d="M-10 -8 L-8 -15 L-4 -10 Q0 -12 4 -10 L8 -15 L10 -8 Q12 6 0 14 Q-12 6 -10 -8Z" fill="#7a5a3a" stroke="#4a3522" strokeWidth={1} />
      <path d="M-6 4 Q0 12 6 4" fill="none" stroke="#a8845c" strokeWidth={1} />
      <path d="M-5 7 Q0 13 5 7" fill="none" stroke="#a8845c" strokeWidth={1} />
      <circle cx={-4.4} cy={-4} r={3.4} fill="#f6d36b" />
      <circle cx={4.4} cy={-4} r={3.4} fill="#f6d36b" />
      <circle cx={-4.4} cy={-4} r={1.5} fill="#1d2a22" />
      <circle cx={4.4} cy={-4} r={1.5} fill="#1d2a22" />
      <g className="ba-blink" style={{ animationDelay: `${delay}s` }}>
        <circle cx={-4.4} cy={-4} r={3.6} fill="#7a5a3a" />
        <circle cx={4.4} cy={-4} r={3.6} fill="#7a5a3a" />
        <path d="M-7.4 -4 h6 M1.4 -4 h6" stroke="#1d2a22" strokeWidth={1.3} strokeLinecap="round" />
      </g>
      <path d="M-1.2 -1 L0 1.6 L1.2 -1Z" fill="#d99a2b" />
    </g>
  );
}

function ghostFor(predictionId: string | undefined): { pts: [number, number][]; label?: boolean }[] | null {
  if (!predictionId) return null;
  const line = (f: (g: number) => number) => Array.from({ length: GENS + 1 }, (_, g) => [g, f(g)] as [number, number]);
  switch (predictionId) {
    case 'scatter':
      return [{ pts: line((g) => 50 + 42 * (1 - Math.exp(-g / 14))), label: true }, { pts: line((g) => 50 - 42 * (1 - Math.exp(-g / 14))) }];
    case 'flat':
      return [{ pts: line(() => 50), label: true }];
    case 'instant':
      return [{ pts: line((g) => (g === 0 ? 50 : 100)), label: true }];
    case 'same':
      return [{ pts: line((g) => 100 / (1 + Math.exp(-0.17 * g))), label: true }];
    default:
      return null;
  }
}

function verdictText(traj: number[][]): string {
  const finals = traj.map((t) => t[t.length - 1]);
  const v = islandsVerdict(finals);
  if (v.up === finals.length) return `all ${finals.length} islands rose`;
  if (v.down === finals.length) return `all ${finals.length} islands fell`;
  const parts: string[] = [];
  if (v.up) parts.push(`${v.up} rose`);
  if (v.down) parts.push(`${v.down} fell`);
  const stayed = finals.length - v.up - v.down;
  if (stayed) parts.push(`${stayed} stayed near half`);
  return `${parts.join(', ')} — spread ${Math.round(v.spread * 100)} points`;
}

function IslandsSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(760);
  const L = W < 600 ? NARROW : WIDE;
  const rerender = useRerender();

  const [owls, setOwls] = useState(true);
  const [n, setN] = useState(ISLANDS.defaultN);
  const [s, setS] = useState(ISLANDS.defaultS);
  const [seed, setSeed] = useState(BASE_SEED);
  const [running, setRunning] = useState(false);
  const [runs, setRuns] = useState<Run[]>([]);
  const [note, setNote] = useState('');
  const liveRef = useRef<Live>(null as unknown as Live);
  if (!liveRef.current) liveRef.current = newLive(BASE_SEED, true, ISLANDS.defaultN, ISLANDS.defaultS);
  const live = liveRef.current;
  const runId = useRef(0);
  const clock = useRef(0);

  const positions = useMemo(() => mousePositions(n), [n]);
  const order = useMemo(() => Array.from({ length: ISLANDS.count }, (_, i) => ranks(n, i)), [n]);

  const restart = (opts: Partial<{ owls: boolean; n: number; s: number; seed: number }> = {}) => {
    liveRef.current = newLive(opts.seed ?? seed, opts.owls ?? owls, opts.n ?? n, opts.s ?? s);
    setRunning(false);
    rerender();
  };

  const finishRun = (lv: Live) => {
    const run: Run = { id: ++runId.current, owls: lv.owls, n: lv.n, s: lv.s, seed: lv.seed, traj: lv.traj.map((t) => [...t]) };
    const next = [...runs, run];
    setRuns(next);
    if (!predict && next.some((r) => r.owls) && next.some((r) => !r.owls)) observed();
    setRunning(false);
    setNote(`Run finished with owls ${lv.owls ? 'on' : 'off'}: ${verdictText(lv.traj)}.`);
  };

  const advance = (lv: Live) => {
    lv.gen++;
    for (let i = 0; i < ISLANDS.count; i++) {
      const st = islandGeneration(lv.ks[i], lv.n, lv.owls ? lv.s : 0, ISLANDS.mutationRate, lv.rngs[i]);
      lv.ks[i] = st.dark;
      lv.traj[i].push(st.dark / lv.n);
      if (!reduced) {
        const muts = [...Array(st.toDark).fill(true), ...Array(st.toSandy).fill(false)] as boolean[];
        for (const toDark of muts) {
          // Put the sparkle on a mouse of the new colour.
          const want = toDark;
          let dot = Math.floor(lv.sparkRng() * lv.n);
          for (let tries = 0; tries < 12; tries++) {
            const isDark = order[i][dot] < lv.ks[i];
            if (isDark === want) break;
            dot = Math.floor(lv.sparkRng() * lv.n);
          }
          lv.sparkles.push({ key: ++lv.key, island: i, dot, age: 0, toDark });
        }
      }
    }
    if (lv.gen >= GENS) finishRun(lv);
  };

  useAnimationFrame(running || live.sparkles.length > 0, (dt) => {
    const lv = liveRef.current;
    clock.current += dt;
    if (running && lv.gen < GENS) {
      lv.acc += dt;
      const step = reduced ? GEN_DT * 1.6 : GEN_DT;
      while (lv.acc >= step && lv.gen < GENS) {
        lv.acc -= step;
        advance(lv);
      }
    }
    for (const sp of lv.sparkles) sp.age += dt;
    lv.sparkles = lv.sparkles.filter((sp) => sp.age < 0.7);
    rerender();
  });

  /* ── controls ── */

  const done = live.gen >= GENS;
  const run = () => {
    if (running) {
      setRunning(false);
      return;
    }
    if (done) {
      // Fresh dice for a new run under the current settings.
      const next = seed + 1;
      setSeed(next);
      liveRef.current = newLive(next, owls, n, s);
    }
    setRunning(true);
    setNote(`Running 50 generations with owls ${owls ? 'on' : 'off'}.`);
  };
  const changeOwls = (v: boolean) => {
    setOwls(v);
    restart({ owls: v });
    setNote(v ? 'Owls on: sandy mice are easier to catch on dark rock.' : 'Owls off: no one is hunting — only chance decides who breeds.');
  };
  const changeN = (v: number) => {
    setN(v);
    restart({ n: v });
  };
  const changeS = (v: number) => {
    setS(v);
    restart({ s: v });
  };
  const newDice = () => {
    const next = seed + 7;
    setSeed(next);
    restart({ seed: next });
    setNote('New dice: same islands, different luck.');
  };
  const resetAll = () => {
    setSeed(BASE_SEED);
    setRuns([]);
    restart({ seed: BASE_SEED });
    setNote('Reset.');
  };

  /* ── stage ── */

  const dotR = clamp((L.R * 0.6) / Math.sqrt(live.n), 1.7, 4.4);
  const mouseShape = live.n <= 100;
  const islands: ReactNode[] = [];
  for (let i = 0; i < ISLANDS.count; i++) {
    const c = L.centers[i];
    const k = live.ks[i];
    const f = k / live.n;
    const rk = order[i];
    islands.push(
      <g key={i}>
        <path d={blobPath(c.x, c.y + 4, L.R, 1.16)} fill="#1c7268" opacity={0.5} />
        <path d={blobPath(c.x, c.y, L.R, 1.1)} fill="#e3c38e" />
        <path d={blobPath(c.x, c.y, L.R, 1.0)} fill={LAVA} />
        <path d={blobPath(c.x - 4, c.y - 3, L.R, 0.72)} fill="#46362a" opacity={0.7} />
        <path
          d={`M${c.x - L.R * 0.6} ${c.y - 6} q ${L.R * 0.3} -10 ${L.R * 0.55} 2 t ${L.R * 0.5} -4 M${c.x - L.R * 0.3} ${c.y + L.R * 0.4} q ${L.R * 0.3} -8 ${L.R * 0.6} 0`}
          stroke="#271d15"
          strokeWidth={1.4}
          fill="none"
          opacity={0.7}
        />
        {positions.map((p, d) => {
          const dark = rk[d] < k;
          const x = c.x + p.x * L.R;
          const y = c.y + p.y * L.R;
          return mouseShape ? (
            <ellipse
              key={d}
              cx={x}
              cy={y}
              rx={dotR * 1.25}
              ry={dotR * 0.85}
              transform={`rotate(${p.a.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})`}
              fill={dark ? DARK : SANDY}
              stroke={dark ? 'rgba(255,255,255,0.4)' : '#8a6a3a'}
              strokeWidth={0.6}
            />
          ) : (
            <circle key={d} cx={x} cy={y} r={dotR} fill={dark ? DARK : SANDY} stroke={dark ? 'rgba(255,255,255,0.4)' : '#8a6a3a'} strokeWidth={0.5} />
          );
        })}
        {live.owls && <Owl x={c.x + L.R * 0.95} y={c.y - L.R * 0.78} s={L.fs / 13} delay={i * 1.7} />}
        <circle cx={c.x - L.R * 0.98} cy={c.y - L.R * 0.8} r={L.fs * 0.85} fill={ISLAND_COLORS[i]} stroke={BPAL.surface} strokeWidth={2} />
        <text x={c.x - L.R * 0.98} y={c.y - L.R * 0.8 + L.fs * 0.36} textAnchor="middle" fontSize={L.fs} fontWeight={800} fill="#fff" fontFamily="var(--font-body)">
          {ISLANDS.names[i]}
        </text>
        <g transform={`translate(${c.x} ${c.y + L.R + 26})`}>
          <rect x={-L.R} y={-8} width={L.R * 2} height={8} rx={4} fill="rgba(255,255,255,0.35)" />
          <rect x={-L.R} y={-8} width={L.R * 2 * f} height={8} rx={4} fill={DARK} />
          <text y={L.fs + 8} textAnchor="middle" fontSize={L.fs} fontWeight={700} fill="#fff" fontFamily="var(--font-mono)">
            {pct(f)} dark
          </text>
        </g>
      </g>,
    );
  }
  const sparkEls = live.sparkles.map((sp) => {
    const c = L.centers[sp.island];
    const p = positions[sp.dot];
    if (!p) return null;
    const x = c.x + p.x * L.R;
    const y = c.y + p.y * L.R;
    const u = sp.age / 0.7;
    const sz = 3 + 7 * easeOut(Math.min(1, u * 2));
    return (
      <g key={sp.key} opacity={1 - u} pointerEvents="none">
        <path
          d={`M${x} ${y - sz} L${x + sz * 0.22} ${y - sz * 0.22} L${x + sz} ${y} L${x + sz * 0.22} ${y + sz * 0.22} L${x} ${y + sz} L${x - sz * 0.22} ${y + sz * 0.22} L${x - sz} ${y} L${x - sz * 0.22} ${y - sz * 0.22}Z`}
          fill="#fff7d6"
          stroke="#f2c14e"
          strokeWidth={0.8}
        />
      </g>
    );
  });

  const meanF = live.ks.reduce((a, b) => a + b, 0) / (ISLANDS.count * live.n);
  const stage = (
    <svg
      viewBox={`0 0 ${L.w} ${L.h}`}
      role="img"
      aria-label={`Five identical islands, generation ${live.gen} of ${GENS}, owls ${live.owls ? 'hunting' : 'absent'}. Share of dark mice: ${live.ks.map((k, i) => `island ${ISLANDS.names[i]} ${pct(k / live.n)}`).join(', ')}.`}
    >
      <defs>
        <linearGradient id={`${uid}-sea`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a9d8f" />
          <stop offset="1" stopColor="#1f7d72" />
        </linearGradient>
        <pattern id={`${uid}-waves`} width="60" height="26" patternUnits="userSpaceOnUse">
          <path d="M0 13 q 7.5 -6 15 0 t 15 0" stroke="#5cc0b2" strokeWidth={1.4} fill="none" opacity={0.45} />
          <path d="M30 0 q 7.5 -5 15 0 t 15 0" stroke="#5cc0b2" strokeWidth={1.1} fill="none" opacity={0.3} />
        </pattern>
      </defs>
      <rect width={L.w} height={L.h} fill={`url(#${uid}-sea)`} />
      <g className="ba-waves">
        <rect x={-60} width={L.w + 120} height={L.h} fill={`url(#${uid}-waves)`} />
      </g>
      {islands}
      {sparkEls}
    </svg>
  );

  /* ── chart ── */

  const ghosts = live.owls ? ghostFor(predictionId) : null;
  const prev = [...runs].reverse().find((r) => !(r.seed === live.seed && r.owls === live.owls && r.n === live.n && r.s === live.s && live.gen >= GENS));
  const series: ChartSeries[] = [];
  if (prev) prev.traj.forEach((t, i) => series.push({ id: `p${i}`, points: t.map((v, g) => [g, v * 100] as [number, number]), color: '#b9b09f', width: 1.6, opacity: 0.75 }));
  if (ghosts) ghosts.forEach((gh, j) => series.push({ id: `g${j}`, points: gh.pts, color: GHOST, width: 2, dash: '6 5', endLabel: gh.label ? 'your prediction' : undefined }));
  live.traj.forEach((t, i) => series.push({ id: `i${i}`, points: t.map((v, g) => [g, v * 100] as [number, number]), color: ISLAND_COLORS[i], width: 2.4, head: true }));

  const chart = (
    <BaChart
      ariaLabel={`Share of dark mice on each island over ${live.gen} generations with owls ${live.owls ? 'on' : 'off'}. Now: ${live.ks.map((k, i) => `${ISLANDS.names[i]} ${pct(k / live.n)}`).join(', ')}.`}
      height={240}
      rightPad={22}
      x={{ min: 0, max: GENS, label: 'generation', ticks: [0, 10, 20, 30, 40, 50], format: (v) => String(v) }}
      y={{ min: 0, max: 100, label: '% dark mice', ticks: [0, 25, 50, 75, 100], format: (v) => `${v}` }}
      series={series}
      post={(sx, sy, plot) => {
        if (live.gen === 0) return null;
        // End labels with simple collision avoidance.
        const items = live.ks.map((k, i) => ({ i, y: sy((k / live.n) * 100) })).sort((a, b) => a.y - b.y);
        const gap = 11;
        for (let j = 1; j < items.length; j++) if (items[j].y - items[j - 1].y < gap) items[j].y = items[j - 1].y + gap;
        const over = items[items.length - 1].y - (plot.b - 2);
        if (over > 0) for (const it of items) it.y -= over;
        const x = Math.min(sx(live.gen) + 8, plot.r + 14);
        return (
          <g>
            {items.map((it) => (
              <HaloText key={it.i} x={x} y={it.y + 4} size={10.5} color={ISLAND_COLORS[it.i]} anchor="start" weight={800}>
                {ISLANDS.names[it.i]}
              </HaloText>
            ))}
          </g>
        );
      }}
      empty={predict ? 'Fifty generations of data will grow here.' : 'Press Run to start 50 generations.'}
    />
  );

  /* ── side panel ── */

  const v = islandsVerdict(live.ks.map((k) => k / live.n));
  const hasOn = runs.some((r) => r.owls);
  const hasOff = runs.some((r) => !r.owls);
  const cta =
    predict || running
      ? null
      : hasOn && hasOff
        ? 'Compare the runs: with owls on, every island went the same way; with owls off, they scattered.'
        : hasOn
          ? 'Now switch the owls off — only chance at work — and run again.'
          : hasOff
            ? 'Now switch the owls on and run again.'
            : null;

  return (
    <div className="ba-lab">
      <SimStage
        caption={
          <span className="ba-caption">
            <span className="ba-caption__item">
              <span className="ba-key" style={{ background: SANDY }} aria-hidden="true" /> sandy fur
            </span>
            <span className="ba-caption__item">
              <span className="ba-key" style={{ background: DARK }} aria-hidden="true" /> dark fur
            </span>
            <span className="ba-caption__item">
              <svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true">
                <path d="M0 -6 L1.3 -1.3 L6 0 L1.3 1.3 L0 6 L-1.3 1.3 L-6 0 L-1.3 -1.3Z" fill="#fff7d6" stroke="#d9a520" strokeWidth={1} />
              </svg>
              random mutation
            </span>
            <span className="ba-caption__item">All five islands start identical: {live.n} mice, half dark.</span>
          </span>
        }
      >
        <div ref={sceneRef} className="ba-scene">
          {stage}
          {!predict && (
            <div className="ba-badge" aria-hidden="true">
              {running && <span className="ba-badge__dot" />}
              Generation <b className="mono">{live.gen}</b>/{GENS} · owls {live.owls ? 'hunting' : 'off'}
            </div>
          )}
          {predict && <PredictVeil>{W < 520 ? 'Make your prediction first' : undefined}</PredictVeil>}
        </div>
      </SimStage>

      <SimControls>
        <div className="ba-btnrow">
          <SimButton primary onClick={run} disabled={predict}>
            {running ? '❚❚ Pause' : done ? '▶ Run again (new dice)' : live.gen > 0 ? '▶ Continue' : '▶ Run 50 generations'}
          </SimButton>
          <SimButton onClick={newDice} disabled={predict || running} title="Same islands, different random luck">
            🎲 New dice
          </SimButton>
          <SimButton onClick={resetAll} disabled={predict || running || (runs.length === 0 && live.gen === 0)}>
            ↺ Reset
          </SimButton>
        </div>
        <SimToggle
          label="Owls (selection)"
          value={owls ? 'on' : 'off'}
          onChange={(x) => changeOwls(x === 'on')}
          disabled={predict || running}
          options={[
            { value: 'on', label: 'On' },
            { value: 'off', label: 'Off' },
          ]}
        />
        <SimSlider label="Mice per island" value={n} min={20} max={200} step={10} onChange={changeN} disabled={predict || running} />
        <SimSlider
          label="Owl pressure on sandy fur"
          value={s}
          min={0.05}
          max={0.4}
          step={0.05}
          onChange={changeS}
          disabled={predict || running || !owls}
          format={(x) => `${Math.round(x * 100)}%`}
        />
      </SimControls>

      <div className="ba-panel">
        <div className="ba-card">
          <div className="ba-card__head">
            <h4 className="ba-card__title">Dark mice on each island</h4>
            <span className="ba-card__sub">same start, same rules — only luck differs</span>
          </div>
          {chart}
          <Legend
            items={[
              ...ISLAND_COLORS.map((c, i) => ({ label: `Island ${ISLANDS.names[i]}`, color: c })),
              ...(ghosts ? [{ label: 'your prediction', color: GHOST, dash: true }] : []),
              ...(prev ? [{ label: `earlier run (owls ${prev.owls ? 'on' : 'off'})`, color: '#b9b09f' }] : []),
            ]}
          />
        </div>
        <div className="ba-side">
          <div className="ba-readouts" aria-label="Live readouts">
            <Readout label="generation" value={`${live.gen} / ${GENS}`} color={BPAL.biology} />
            <Readout label="avg dark" value={pct(meanF)} color={DARK} />
            <Readout label="islands up" value={`${v.up} of 5`} color={BPAL.leaf} />
            <Readout label="spread" value={`${Math.round(v.spread * 100)} pts`} color={BPAL.fragile} />
          </div>
          <div className="ba-card">
            <div className="ba-card__head">
              <h4 className="ba-card__title">Runs so far</h4>
            </div>
            {runs.length === 0 ? (
              <p className="ba-tracker__empty">{predict ? 'After you predict, run the islands with owls on and off.' : 'Finished runs are listed here so you can compare.'}</p>
            ) : (
              <ol className="ba-runlog">
                {runs.slice(-4).map((r) => (
                  <li key={r.id}>
                    <span className={`ba-runlog__tag ${r.owls ? 'ba-runlog__tag--on' : 'ba-runlog__tag--off'}`}>owls {r.owls ? 'on' : 'off'}</span>
                    <span>
                      <b>{verdictText(r.traj)}</b>
                      <span className="muted"> · {r.n} mice{r.owls ? ` · pressure ${Math.round(r.s * 100)}%` : ''}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          {cta && <p className="ba-cta">{cta}</p>}
        </div>
      </div>
      <LiveNote text={note} />
    </div>
  );
}

export const chanceVsSelectionLab: LabDefinition = {
  id: 'lab.bio.chance-vs-selection',
  domain: 'biology',
  title: 'Five islands, one direction',
  tagline: 'If mutation is random, is evolution just luck?',
  misconceptionIds: ['bio.mc.all-random'],
  setup:
    'Five islands of dark lava rock are **identical**: same size, same owls, and each starts with the same 60 mice — half sandy-coloured, half dark. Fur colour is inherited, and now and then a **random mutation** flips it either way. Owls hunt by sight, and sandy mice stand out on dark rock.',
  prediction: {
    prompt: 'Run all five islands for 50 generations with owls hunting. What happens to the share of dark mice?',
    options: [
      { id: 'scatter', text: 'Each island goes its own way — some end up mostly dark, some mostly sandy. It comes down to luck.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'same', text: 'Every island ends up mostly dark — the paths wiggle differently, but all head the same way.', correct: true },
      { id: 'flat', text: 'Not much changes: owls catch whichever mice they happen to find, so each island stays near half-and-half.', correct: false, misconceptionId: 'bio.mc.all-random' },
      { id: 'instant', text: 'Every island turns completely dark within a generation or two, because the mice need to hide.', correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
  },
  observeInstructions: 'Run 50 generations with owls **on**, then switch owls **off** (pure chance) and run again. Try fewer mice per island, or new dice, too.',
  reveal:
    'With owls hunting, all five islands climbed toward dark fur — every time. Chance is real: mutations pop up at random, luck makes each line wiggle, and with owls off the islands simply drifted apart. But **selection is not random: on dark rock, dark mice survive and breed more, on every island, every generation.** Random variation supplies the options; selection gives evolution its direction.',
  explainPrompt: 'If mutations happen at random, why did all five islands end up with dark mice when owls were hunting?',
  Simulation: IslandsSim,
};
