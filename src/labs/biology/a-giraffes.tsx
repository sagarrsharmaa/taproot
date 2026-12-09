/**
 * lab.bio.giraffes — confronts bio.mc.acquired-inherited ("giraffes stretched, so their babies had
 * longer necks").
 *
 * Part 1 · Weismann (1889): cut the tails off mice for generations; the young still grow full tails.
 * Part 2 · Giraffes: every giraffe stretches a little in life (phenotype, hatched) but passes on only
 * its genes (genotype, gene tag). With short trees the genes stay put; with tall trees genetic neck
 * length rises — only through who survives and has calves.
 */
import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, Readout, SimButton, SimControls, SimStage, SimToggle, useAnimationFrame } from '../shared/SimKit';
import {
  BPAL,
  BaChart,
  DnaIcon,
  GHOST,
  HaloText,
  Legend,
  LiveNote,
  PartTabs,
  clamp,
  easeInOut,
  easeOut,
  fmt,
  intTicks,
  lerp,
  progress,
  useElementWidth,
  useOnce,
  useReducedMotion,
  useRerender,
  type ChartSeries,
} from './a-kit';
import {
  GIRAFFE,
  MICE,
  breedGiraffes,
  breedMice,
  feeding,
  initGiraffes,
  initMice,
  makeRng,
  mean,
  neckNeeded,
  selectGiraffes,
  tailLength,
  type Giraffe,
  type Mouse,
  type Rng,
  type Trees,
} from './a-models';

type Part = 'mice' | 'giraffes';
type Speed = '1' | '2' | '4';
interface PartProps {
  predict: boolean;
  active: boolean;
  observed: () => void;
  predictionId?: string;
  uid: string;
}

const MICE_SEED = 4;
const GIRAFFE_SEED = 316;
const MICE_OBSERVE_GENS = 3;
const GIRAFFE_OBSERVE_GENS = 5;
const MICE_MAX_GEN = 10;
const GIRAFFE_MAX_GEN = 30;
const AVG_STRETCH = (GIRAFFE.stretchMin + GIRAFFE.stretchMax) / 2;

/* ════════════════════════════ Part 1 · Weismann's mice ════════════════════════════ */

type MiceStage = 'grown' | 'cutting' | 'cut' | 'breeding' | 'born' | 'raising';
const MT = { cutting: 1.9, breeding: 0.8, raising: 1.1, pause: 0.45 };

interface MiceSim {
  gen: number;
  adults: Mouse[];
  pups: Mouse[];
  stage: MiceStage;
  t: number;
  rng: Rng;
  nextId: number;
  history: { gen: number; tails: number[] }[];
  cutTotal: number;
  autoTarget: number | null;
  wait: number;
}

function createMice(): MiceSim {
  const adults = initMice(MICE_SEED);
  return {
    gen: 0,
    adults,
    pups: [],
    stage: 'grown',
    t: 0,
    rng: makeRng(MICE_SEED + 50),
    nextId: adults.length + 1,
    history: [{ gen: 0, tails: adults.map((m) => m.tailGene) }],
    cutTotal: 0,
    autoTarget: null,
    wait: 0,
  };
}

interface MiceLayout {
  w: number;
  h: number;
  adult: { x: number; y: number }[];
  pup: { x: number; y: number }[];
  s: number;
  pupS: number;
  fs: number;
  pxPerCm: number;
  rowLabels: { y: number; text: string }[];
}
const MICE_WIDE: MiceLayout = {
  w: 720,
  h: 300,
  adult: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 96 + i * 104 + Math.floor(i / 2) * 8, y: 96 })),
  pup: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 92 + i * 104 + Math.floor(i / 2) * 8, y: 236 })),
  s: 0.96,
  pupS: 0.58,
  fs: 12.5,
  pxPerCm: 5.6,
  rowLabels: [
    { y: 34, text: 'ADULTS' },
    { y: 186, text: 'THEIR YOUNG' },
  ],
};
const MICE_NARROW: MiceLayout = {
  w: 480,
  h: 470,
  adult: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 112 + (i % 3) * 146, y: 96 + Math.floor(i / 3) * 116 })),
  pup: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 104 + (i % 3) * 146, y: 386 + Math.floor(i / 3) * 52 })),
  s: 1.05,
  pupS: 0.6,
  fs: 16,
  pxPerCm: 6.4,
  rowLabels: [
    { y: 34, text: 'ADULTS' },
    { y: 334, text: 'THEIR YOUNG' },
  ],
};

/** Tail centreline as a polyline of the given arc length (px), starting at the rump heading left. */
function tailPoints(lenPx: number, from = 0, steps = 22): [number, number][] {
  const pts: [number, number][] = [];
  let x = -21;
  let y = 4;
  let h = Math.PI - 0.25;
  const ds = Math.max(lenPx, 0.01) / steps;
  for (let i = 0; i <= steps; i++) {
    const s = i * ds;
    if (s >= from - 1e-6) pts.push([x, y]);
    const k = 0.05 * Math.sin((s / 60) * Math.PI * 1.6 + 0.4);
    h += k * ds;
    x += Math.cos(h) * ds;
    y -= Math.sin(h) * ds;
  }
  return pts;
}
const ptsStr = (p: [number, number][]) => p.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');

function MouseFig({
  x,
  y,
  s,
  tailCm,
  geneCm,
  cut,
  pxPerCm,
  opacity = 1,
  falling,
}: {
  x: number;
  y: number;
  s: number;
  tailCm: number;
  geneCm: number;
  cut: boolean;
  pxPerCm: number;
  opacity?: number;
  /** 0..1 progress of the cut piece falling away (undefined = no falling piece). */
  falling?: number;
}) {
  const fullLen = geneCm * pxPerCm;
  const visLen = tailCm * pxPerCm;
  const full = tailPoints(fullLen);
  const vis = tailPoints(visLen);
  const stubEnd = vis[vis.length - 1];
  const piece = falling !== undefined ? tailPoints(fullLen, MICE.stub * pxPerCm) : null;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s})`} opacity={opacity}>
      {cut && <polyline points={ptsStr(full)} fill="none" stroke={BPAL.muted} strokeWidth={1.4} strokeDasharray="1.5 3.5" strokeLinecap="round" opacity={0.7} />}
      {piece && falling !== undefined && falling < 1 && (
        <g
          transform={`translate(${(-6 * falling).toFixed(1)} ${(34 * falling * falling).toFixed(1)}) rotate(${(-25 * falling).toFixed(1)} ${stubEnd[0].toFixed(1)} ${stubEnd[1].toFixed(1)})`}
          opacity={1 - falling}
        >
          <polyline points={ptsStr(piece)} fill="none" stroke="#e29a94" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      <polyline points={ptsStr(vis)} fill="none" stroke="#c57d78" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={ptsStr(vis)} fill="none" stroke="#eba8a1" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      {cut && <rect x={stubEnd[0] - 3} y={stubEnd[1] - 3.2} width={6} height={6.4} rx={1.6} fill="#f6e7c8" stroke={BPAL.root} strokeWidth={0.9} />}
      <ellipse cx={-10} cy={11} rx={5} ry={2.2} fill="#e7a6a0" />
      <ellipse cx={17} cy={10.5} rx={4.5} ry={2} fill="#e7a6a0" />
      <path d="M-22 1 C-22 -13 -5 -16 8 -12 C16 -10 26 -6 34 -1 C36 0 35 3 32 4 C24 8 12 12 0 12 C-14 12 -22 8 -22 1Z" fill="#f4efe6" stroke="#b9ad98" strokeWidth={1.1} />
      <path d="M-14 -6 C-6 -11 4 -11 10 -9" fill="none" stroke="#fff" strokeWidth={2} opacity={0.7} strokeLinecap="round" />
      <ellipse cx={13} cy={-12} rx={5.4} ry={6.8} fill="#f4efe6" stroke="#b9ad98" strokeWidth={1} />
      <ellipse cx={13.4} cy={-11.4} rx={3.2} ry={4.6} fill="#f0b3ad" />
      <circle cx={24} cy={-4.6} r={1.9} fill="#2a1a1a" />
      <circle cx={24.6} cy={-5.2} r={0.6} fill="#fff" />
      <circle cx={34.2} cy={0.4} r={2} fill="#e98d8a" />
      <path d="M31 2 L40 0 M31 3 L40 4 M31 2.5 L39 7" stroke="#b9ad98" strokeWidth={0.6} />
    </g>
  );
}

function Scissors({ x, y, open, s = 1 }: { x: number; y: number; open: number; s?: number }) {
  const a = 8 + 18 * open;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s}) rotate(-90) translate(-21 0)`} pointerEvents="none">
      <g transform={`rotate(${-a})`}>
        <path d="M0 0 L22 -2 L22 1 Z" fill="#c9d1d6" stroke="#6b7780" strokeWidth={0.8} />
        <circle cx={-7} cy={2} r={5} fill="none" stroke={BPAL.red} strokeWidth={2.6} />
      </g>
      <g transform={`rotate(${a})`}>
        <path d="M0 0 L22 2 L22 -1 Z" fill="#dfe5e8" stroke="#6b7780" strokeWidth={0.8} />
        <circle cx={-7} cy={-2} r={5} fill="none" stroke={BPAL.red} strokeWidth={2.6} />
      </g>
      <circle r={1.6} fill="#6b7780" />
    </g>
  );
}

function miceGhost(predictionId: string | undefined, start: number, gens: number): [number, number][] | null {
  if (!predictionId) return null;
  const out: [number, number][] = [];
  for (let g = 0; g <= gens; g++) {
    let v: number;
    if (predictionId === 'some') v = start * Math.pow(0.84, g);
    else if (predictionId === 'all') v = g === 0 ? start : 0;
    else if (predictionId === 'need') v = start * Math.pow(0.72, g);
    else if (predictionId === 'none') v = start;
    else return null;
    out.push([g, v]);
  }
  return out;
}

function MicePart({ predict, active, observed, predictionId, uid }: PartProps) {
  const reduced = useReducedMotion();
  const rerender = useRerender();
  const [ref, W] = useElementWidth<HTMLDivElement>(720);
  const L = W < 560 ? MICE_NARROW : MICE_WIDE;
  const simRef = useRef<MiceSim>(null as unknown as MiceSim);
  if (!simRef.current) simRef.current = createMice();
  const sim = simRef.current;
  const [note, setNote] = useState('');
  const [, setStageTick] = useState(0);

  const go = (stage: MiceStage) => {
    sim.stage = stage;
    sim.t = 0;
    setStageTick((n) => n + 1);
  };

  const cut = () => {
    if (sim.stage !== 'grown') return;
    if (reduced) finishCut();
    else go('cutting');
  };
  const finishCut = () => {
    sim.adults = sim.adults.map((m) => ({ ...m, cut: true }));
    sim.cutTotal += sim.adults.length;
    go('cut');
    setNote(`All ${sim.adults.length} adults' tails cut. ${sim.cutTotal} tails cut so far.`);
  };
  const breed = () => {
    if (sim.stage !== 'cut') return;
    sim.pups = breedMice(sim.adults, sim.rng, sim.nextId, sim.gen + 1);
    sim.nextId += sim.pups.length;
    go(reduced ? 'born' : 'breeding');
    if (reduced) setNote(`${sim.pups.length} pups born.`);
  };
  const raise = () => {
    if (sim.stage !== 'born') return;
    if (reduced) finishRaise();
    else go('raising');
  };
  const finishRaise = () => {
    sim.adults = sim.pups;
    sim.pups = [];
    sim.gen += 1;
    sim.history = [...sim.history, { gen: sim.gen, tails: sim.adults.map((m) => m.tailGene) }];
    const m = mean(sim.adults.map((x) => x.tailGene));
    setNote(`Generation ${sim.gen} grown up: average tail ${fmt(m, 1)} cm — full length, after ${sim.cutTotal} tails were cut in their family line.`);
    if (!predict && sim.gen >= MICE_OBSERVE_GENS) observed();
    if (sim.autoTarget !== null && sim.gen >= sim.autoTarget) sim.autoTarget = null;
    go('grown');
  };
  const primary = () => {
    if (sim.stage === 'grown') cut();
    else if (sim.stage === 'cut') breed();
    else if (sim.stage === 'born') raise();
  };
  const auto = () => {
    if (sim.autoTarget !== null) {
      sim.autoTarget = null;
      rerender();
      return;
    }
    sim.autoTarget = Math.min(MICE_MAX_GEN, sim.gen + MICE.weismannGenerations);
    sim.wait = 0;
    rerender();
  };
  const reset = () => {
    simRef.current = createMice();
    setNote('Reset to the founding mice.');
    rerender();
  };

  const animating = sim.stage === 'cutting' || sim.stage === 'breeding' || sim.stage === 'raising';
  useAnimationFrame(active && (animating || sim.autoTarget !== null), (dt) => {
    const sp = 1;
    if (sim.stage === 'cutting') {
      sim.t += dt * sp;
      if (sim.t >= MT.cutting) finishCut();
    } else if (sim.stage === 'breeding') {
      sim.t += dt * sp;
      if (sim.t >= MT.breeding) {
        go('born');
        setNote(`${sim.pups.length} pups born to parents with cut tails.`);
      }
    } else if (sim.stage === 'raising') {
      sim.t += dt * sp;
      if (sim.t >= MT.raising) finishRaise();
    } else if (sim.autoTarget !== null) {
      sim.wait += dt;
      if (sim.wait >= (reduced ? 0.7 : MT.pause)) {
        sim.wait = 0;
        if (sim.gen >= sim.autoTarget) sim.autoTarget = null;
        else primary();
      }
    }
    rerender();
  });

  /* ── stage ── */

  const t = sim.t;
  const els: ReactNode[] = [];
  // adults
  sim.adults.forEach((m, i) => {
    const p = L.adult[i];
    let cutNow = m.cut;
    let falling: number | undefined;
    let op = 1;
    if (sim.stage === 'cutting') {
      const tc = 0.25 + i * ((MT.cutting - 0.6) / sim.adults.length);
      cutNow = t >= tc;
      if (cutNow) falling = clamp((t - tc) / 0.7, 0, 1);
    }
    if (sim.stage === 'raising') op = 1 - easeInOut(progress(0, 0.6, t / MT.raising));
    els.push(
      <g key={`a${m.id}`}>
        <MouseFig x={p.x} y={p.y} s={L.s} tailCm={cutNow ? Math.min(MICE.stub, m.tailGene) : m.tailGene} geneCm={m.tailGene} cut={cutNow} pxPerCm={L.pxPerCm} opacity={op} falling={falling} />
        <g opacity={op}>
          <HaloText x={p.x} y={p.y + 30 * L.s + L.fs} size={L.fs} weight={700} color={cutNow ? BPAL.red : BPAL.ink} mono>
            {cutNow ? 'tail cut' : `${fmt(tailLength(m), 1)} cm`}
          </HaloText>
          <HaloText x={p.x} y={p.y + 30 * L.s + L.fs * 2.2} size={L.fs * 0.88} weight={600} color={BPAL.inkSoft}>
            {`genes: ${fmt(m.tailGene, 1)} cm`}
          </HaloText>
        </g>
      </g>,
    );
  });
  // pups
  sim.pups.forEach((m, i) => {
    const from = L.pup[i];
    const to = L.adult[i];
    let x = from.x;
    let y = from.y;
    let sc = L.pupS;
    let op = 1;
    if (sim.stage === 'breeding') {
      const u = easeOut(progress(i * 0.07, i * 0.07 + 0.5, t / MT.breeding));
      sc = L.pupS * u;
      op = u;
    } else if (sim.stage === 'raising') {
      const u = easeInOut(progress(0.2, 1, t / MT.raising));
      x = lerp(from.x, to.x, u);
      y = lerp(from.y, to.y, u);
      sc = lerp(L.pupS, L.s, u);
    }
    els.push(
      <g key={`p${m.id}`}>
        <MouseFig x={x} y={y} s={sc} tailCm={m.tailGene} geneCm={m.tailGene} cut={false} pxPerCm={L.pxPerCm} opacity={op} />
        {sim.stage === 'born' && (
          <HaloText x={x} y={y + 28 * sc + L.fs} size={L.fs * 0.9} weight={700} color={BPAL.leaf}>
            full tail
          </HaloText>
        )}
      </g>,
    );
  });
  // scissors
  let scissors: ReactNode = null;
  if (sim.stage === 'cutting') {
    const per = (MT.cutting - 0.6) / sim.adults.length;
    const idx = clamp(Math.floor((t - 0.25 + per * 0.5) / per), 0, sim.adults.length - 1);
    const p0 = L.adult[Math.max(0, idx - 1)];
    const p1 = L.adult[idx];
    const local = clamp((t - 0.25 - (idx - 0.5) * per) / (per * 0.5), 0, 1);
    const cp = tailPoints(MICE.stub * L.pxPerCm).slice(-1)[0];
    const sx = lerp(p0.x, p1.x, idx === 0 ? 1 : easeInOut(local)) + cp[0] * L.s;
    const sy = lerp(p0.y, p1.y, idx === 0 ? 1 : easeInOut(local)) + cp[1] * L.s;
    const open = 0.5 + 0.5 * Math.cos(t * 22);
    scissors = <Scissors x={sx} y={sy} open={open} s={L.fs / 11} />;
  }

  const genLabel = sim.stage === 'born' || sim.stage === 'breeding' ? `Generation ${sim.gen} (tails cut) and their young` : `Generation ${sim.gen}${sim.gen === 0 ? ' · the founders' : ''}`;
  const stage = (
    <svg viewBox={`0 0 ${L.w} ${L.h}`} role="img" aria-label={`Weismann's experiment. ${genLabel}. ${sim.cutTotal} tails cut so far. Every young mouse has a full-length tail.`}>
      <defs>
        <linearGradient id={`${uid}-cage`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbf7ef" />
          <stop offset="1" stopColor="#f1e8d6" />
        </linearGradient>
      </defs>
      <rect width={L.w} height={L.h} fill={`url(#${uid}-cage)`} />
      {Array.from({ length: Math.floor(L.w / 24) }, (_, i) => (
        <line key={i} x1={12 + i * 24} x2={12 + i * 24} y1={0} y2={L.h} stroke="#e6dccb" strokeWidth={1.4} />
      ))}
      {[...new Set(L.adult.map((p) => p.y + 12 * L.s))].map((y) => (
        <rect key={`fa${y}`} x={10} y={y} width={L.w - 20} height={9} rx={4.5} fill="#e8d6b0" opacity={0.8} />
      ))}
      {[...new Set(L.pup.map((p) => p.y + 7))].map((y) => (
        <rect key={`fp${y}`} x={10} y={y} width={L.w - 20} height={7} rx={3.5} fill="#efe0bf" opacity={0.8} />
      ))}
      {/* Row labels sit top-right: the generation badge overlays the top-left corner of the stage. */}
      {L.rowLabels.map((r) => (
        <text key={r.text} x={L.w - 18} y={r.y} textAnchor="end" fontSize={L.fs * 0.95} fontWeight={750} letterSpacing="0.08em" fill={BPAL.muted} fontFamily="var(--font-body)">
          {r.text}
        </text>
      ))}
      {sim.pups.length === 0 && (
        <text x={L.w / 2} y={(L.pup[0].y + L.pup[L.pup.length - 1].y) / 2 + 4} textAnchor="middle" fontSize={L.fs} fill={BPAL.muted} fontStyle="italic" fontFamily="var(--font-body)">
          {sim.stage === 'cut' ? 'Breed them — will the young have tails?' : sim.gen === 0 ? 'Cut the adults’ tails, then breed them.' : 'Their young will appear here.'}
        </text>
      )}
      {els}
      {scissors}
    </svg>
  );

  /* ── chart ── */

  const gens = Math.max(MICE.weismannGenerations, sim.gen);
  const start = sim.history[0] ? mean(sim.history[0].tails) : MICE.tailMean;
  const ghost = miceGhost(predictionId, start, gens);
  const series: ChartSeries[] = [];
  if (ghost) series.push({ id: 'ghost', points: ghost, color: GHOST, width: 2, dash: '6 5', endLabel: 'your prediction' });
  series.push({ id: 'mean', points: sim.history.map((h) => [h.gen, mean(h.tails)] as [number, number]), color: BPAL.ink, width: 2.4, head: true });
  const chart = (
    <BaChart
      ariaLabel={`Tail length of each generation when grown, before cutting. Averages: ${sim.history.map((h) => `generation ${h.gen} ${fmt(mean(h.tails), 1)} centimetres`).join(', ')}.`}
      height={210}
      rightPad={14}
      x={{ min: -0.3, max: gens + 0.3, label: 'generation', ticks: Array.from({ length: gens + 1 }, (_, i) => i), format: (v) => String(Math.round(v)) }}
      y={{ min: 0, max: 10, label: 'tail length when grown (cm)', ticks: [0, 2, 4, 6, 8, 10], format: (v) => String(v) }}
      series={series}
      overlay={(sx, sy) => (
        <g>
          {sim.history.map((h) =>
            h.tails.map((v, j) => <circle key={`${h.gen}-${j}`} cx={sx(h.gen) + (j - 2.5) * 3.2} cy={sy(v)} r={2.4} fill={BPAL.biology} opacity={0.55} />),
          )}
        </g>
      )}
    />
  );

  const busy = animating;
  const autoOn = sim.autoTarget !== null;
  const primaryLabel = sim.stage === 'grown' ? '✂ Cut the tails' : sim.stage === 'cut' ? 'Breed the next generation' : sim.stage === 'born' ? 'Raise the young' : sim.stage === 'cutting' ? 'Cutting…' : sim.stage === 'breeding' ? 'Being born…' : 'Growing up…';
  const newest = sim.history[sim.history.length - 1];
  const cutGens = Math.round(sim.cutTotal / (MICE.pairs * 2));
  const tailless = sim.history.reduce((a, h) => a + h.tails.filter((v) => v < 2).length, 0);

  return (
    <>
      <SimStage
        caption={
          <span className="ba-caption">
            <span className="ba-caption__item">
              <svg width="26" height="8" viewBox="0 0 26 8" aria-hidden="true">
                <line x1="1" y1="4" x2="25" y2="4" stroke={BPAL.muted} strokeWidth="1.6" strokeDasharray="1.5 3.5" strokeLinecap="round" />
              </svg>
              tail the genes would build
            </span>
            <span className="ba-caption__item">Weismann’s real experiment (1889): 901 young over five generations — none born tailless.</span>
          </span>
        }
      >
        <div ref={ref} className="ba-scene">
          {stage}
          {!predict && (
            <div className="ba-badge" aria-hidden="true">
              {busy && <span className="ba-badge__dot" />}
              {genLabel}
            </div>
          )}
          {predict && <PredictVeil>{W < 520 ? 'Make your prediction first' : undefined}</PredictVeil>}
        </div>
      </SimStage>
      <SimControls>
        <div className="ba-btnrow">
          <SimButton primary onClick={primary} disabled={predict || busy || autoOn || (sim.stage === 'grown' && sim.gen >= MICE_MAX_GEN)}>
            {primaryLabel}
          </SimButton>
          <SimButton onClick={auto} disabled={predict || (!autoOn && sim.gen >= MICE_MAX_GEN)}>
            {autoOn ? '❚❚ Stop' : '▶ Auto-run 5 generations'}
          </SimButton>
          <SimButton onClick={reset} disabled={predict || busy || (sim.gen === 0 && sim.stage === 'grown')}>
            ↺ Reset
          </SimButton>
        </div>
      </SimControls>
      <div className="ba-panel">
        <div className="ba-card">
          <div className="ba-card__head">
            <h4 className="ba-card__title">Tail length of each generation</h4>
            <span className="ba-card__sub">measured when grown, before cutting</span>
          </div>
          {chart}
          <Legend
            items={[
              { label: 'average tail', color: BPAL.ink },
              { label: 'each mouse', color: BPAL.biology, kind: 'dot' },
              ...(ghost ? [{ label: 'your prediction', color: GHOST, dash: true }] : []),
            ]}
          />
          {sim.gen >= 2 && (
            <p className="ba-finding">
              {sim.cutTotal} tails cut across {cutGens} generation{cutGens === 1 ? '' : 's'} — and every young mouse still grew a full tail (average {fmt(mean(newest.tails), 1)} cm vs {fmt(start, 1)} cm for the founders).
            </p>
          )}
        </div>
        <div className="ba-side">
          <div className="ba-readouts" aria-label="Live readouts">
            <Readout label="generation" value={sim.gen} color={BPAL.biology} />
            <Readout label="tails cut" value={sim.cutTotal} color={BPAL.red} />
            <Readout label="newest avg tail" value={`${fmt(mean(newest.tails), 1)} cm`} color={BPAL.ink} />
            <Readout label="born tailless" value={tailless} color={BPAL.fragile} />
          </div>
          <dl className="ba-gp">
            <div>
              <dt>
                <DnaIcon size={13} /> Genes
              </dt>
              <dd>Build a full tail. Cutting doesn’t touch them.</dd>
            </div>
            <div>
              <dt>✂ Body</dt>
              <dd>The cut changes this mouse only — not what it passes on.</dd>
            </div>
          </dl>
        </div>
      </div>
      <LiveNote text={note} />
    </>
  );
}

/* ════════════════════════════ Part 2 · Giraffes ════════════════════════════ */

type GPhase = 'idle' | 'stretch' | 'select' | 'breed' | 'turnover' | 'grow';
const GT = { stretch: 1.1, select: 1.0, breed: 1.2, turnover: 0.7, grow: 0.9, rest: 0.35 };

interface Calf {
  g: Giraffe;
  parentId: number;
  offset: number;
}
interface GSim {
  herd: Giraffe[];
  slots: Map<number, number>;
  gen: number;
  phase: GPhase;
  t: number;
  alive: Set<number> | null;
  calves: Calf[];
  rng: Rng;
  nextId: number;
  genes: [number, number][];
  necks: [number, number][];
  survived: [number, number] | null;
  /** Where each new adult stood (x) and where its gene tag sat (y) as a calf — for the grow-up tween. */
  fromX: Map<number, number>;
  fromTagY: Map<number, number>;
  stopAfter: boolean;
  trees: Trees;
  treesLog: Trees[];
  rest: number;
}

function createGiraffes(trees: Trees): GSim {
  const herd = initGiraffes(GIRAFFE_SEED);
  return {
    herd,
    slots: new Map(herd.map((g, i) => [g.id, i])),
    gen: 0,
    phase: 'idle',
    t: 0,
    alive: null,
    calves: [],
    rng: makeRng(GIRAFFE_SEED ^ 0x51ed27),
    nextId: herd.length + 1,
    genes: [[0, mean(herd.map((g) => g.G))]],
    necks: [],
    survived: null,
    fromX: new Map(),
    fromTagY: new Map(),
    stopAfter: false,
    trees,
    treesLog: [],
    rest: 0,
  };
}

interface GLayout {
  w: number;
  h: number;
  ground: number;
  k: number;
  x0: number;
  dx: number;
  fs: number;
  tagW: number;
  /** Stagger gene tags over two rows (narrow screens). */
  stagger: boolean;
}
const G_WIDE: GLayout = { w: 720, h: 390, ground: 318, k: 46, x0: 98, dx: 63, fs: 11, tagW: 52, stagger: false };
const G_NARROW: GLayout = { w: 480, h: 476, ground: 330, k: 46, x0: 66, dx: 41.5, fs: 15, tagW: 52, stagger: true };

/** Polygon for a rotated ellipse (local metre space). */
function ell(cx: number, cy: number, rx: number, ry: number, ang: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2;
    const x = Math.cos(t) * rx;
    const y = Math.sin(t) * ry;
    pts.push(`${(cx + x * Math.cos(ang) - y * Math.sin(ang)).toFixed(3)},${(cy + x * Math.sin(ang) + y * Math.cos(ang)).toFixed(3)}`);
  }
  return pts.join(' ');
}

const GC = { body: '#e3a857', spot: '#a4602c', line: '#7c4a22', leg: '#f0d8a6', mane: '#7a4a22', dark: '#3a2a1a' };

/**
 * A giraffe in metre space (y up), drawn into an SVG group already scaled by (k, −k).
 * Returns the head-tip position (metres) for reach checks.
 */
function giraffeGeometry(G: number, stretchShown: number, u: number) {
  const alpha = (lerp(26, 5, u) * Math.PI) / 180; // neck from vertical
  const beta = (lerp(70, 45.6, u) * Math.PI) / 180; // head from vertical
  const B = { x: 0.1, y: GIRAFFE.shoulder };
  const ux = Math.sin(alpha);
  const uy = Math.cos(alpha);
  const nx = Math.cos(alpha);
  const ny = -Math.sin(alpha);
  const T = { x: B.x + ux * G, y: B.y + uy * G };
  const T2 = { x: T.x + ux * stretchShown, y: T.y + uy * stretchShown };
  const vx = Math.sin(beta);
  const vy = Math.cos(beta);
  const tip = { x: T2.x + vx * 0.5, y: T2.y + vy * 0.5 };
  return { alpha, beta, B, T, T2, ux, uy, nx, ny, vx, vy, tip };
}

function GiraffeShape({ G, stretch, u, seed, hatchId, calf = false }: { G: number; stretch: number; u: number; seed: number; hatchId: string; calf?: boolean }) {
  const g = giraffeGeometry(G, stretch * u, calf ? 0 : u);
  const { B, T, T2, nx, ny, ux, uy, vx, vy } = g;
  const wb = 0.19;
  const wt = 0.09;
  const ws = 0.08;
  const neck = `${B.x - nx * wb},${B.y - ny * wb} ${T.x - nx * wt},${T.y - ny * wt} ${T.x + nx * wt},${T.y + ny * wt} ${B.x + nx * wb + 0.06},${B.y + ny * wb - 0.18}`;
  const stretchPoly = `${T.x - nx * wt},${T.y - ny * wt} ${T2.x - nx * ws},${T2.y - ny * ws} ${T2.x + nx * ws},${T2.y + ny * ws} ${T.x + nx * wt},${T.y + ny * wt}`;
  // head: top normal is (−vy, vx)
  const px = -vy;
  const py = vx;
  const H0 = T2;
  const hp = (a: number, w: number) => `${(H0.x + vx * a + px * w).toFixed(3)},${(H0.y + vy * a + py * w).toFixed(3)}`;
  const head = [hp(-0.04, 0.1), hp(0.18, 0.11), hp(0.42, 0.07), hp(0.52, 0.02), hp(0.52, -0.05), hp(0.36, -0.08), hp(0.1, -0.09), hp(-0.05, -0.06)].join(' ');
  const ossi = [0.02, 0.08].map((a) => ({ x1: H0.x + vx * a + px * 0.09, y1: H0.y + vy * a + py * 0.09, x2: H0.x + vx * (a - 0.03) + px * 0.22, y2: H0.y + vy * (a - 0.03) + py * 0.22 }));
  const r = makeRng(seed);
  const neckSpots = [0.18, 0.4, 0.62, 0.82].map((f) => {
    const cx = B.x + ux * G * f + nx * (r() - 0.5) * 0.06;
    const cy = B.y + uy * G * f + ny * (r() - 0.5) * 0.06;
    return ell(cx, cy, 0.065 + r() * 0.02, 0.045, Math.atan2(uy, ux));
  });
  const bodySpots = [
    [-0.85, 2.15],
    [-0.55, 2.3],
    [-0.25, 2.42],
    [-0.7, 1.95],
    [-0.38, 2.05],
    [-0.08, 2.15],
    [-0.15, 2.6],
  ].map(([x, y]) => ell(x + (r() - 0.5) * 0.08, y + (r() - 0.5) * 0.06, 0.1 + r() * 0.04, 0.075 + r() * 0.02, r() * 1.5));
  const sw = 0.022;
  return (
    <g>
      {/* legs */}
      {[-1.0, -0.86, -0.02, 0.12].map((lx, i) => (
        <g key={i}>
          <polygon points={`${lx - 0.045},1.9 ${lx + 0.045},1.9 ${lx + 0.035},0.06 ${lx - 0.035},0.06`} fill={i % 2 ? GC.body : GC.leg} stroke={GC.line} strokeWidth={sw} />
          <rect x={lx - 0.042} y={0} width={0.084} height={0.07} fill={GC.dark} />
        </g>
      ))}
      {/* tail */}
      <path d="M-1.12 2.38 Q-1.2 2.0 -1.22 1.7" stroke={GC.line} strokeWidth={0.03} fill="none" />
      <ellipse cx={-1.22} cy={1.66} rx={0.04} ry={0.08} fill={GC.dark} />
      {/* neck (genes) */}
      <polygon points={neck} fill={GC.body} stroke={GC.line} strokeWidth={sw} strokeLinejoin="round" />
      {neckSpots.map((p, i) => (
        <polygon key={i} points={p} fill={GC.spot} />
      ))}
      {/* body */}
      <path d="M-1.12 1.86 C-1.27 2.0 -1.22 2.36 -1.06 2.46 C-0.62 2.62 -0.22 2.78 0.14 2.92 C0.32 2.78 0.34 2.2 0.22 1.92 C0.06 1.8 -0.92 1.8 -1.12 1.86 Z" fill={GC.body} stroke={GC.line} strokeWidth={sw} />
      {bodySpots.map((p, i) => (
        <polygon key={i} points={p} fill={GC.spot} />
      ))}
      {/* mane */}
      <line x1={B.x - nx * wb} y1={B.y - ny * wb} x2={T.x - nx * wt} y2={T.y - ny * wt} stroke={GC.mane} strokeWidth={0.045} strokeLinecap="round" />
      {/* stretch (acquired, hatched) */}
      {stretch * u > 0.004 && !calf && <polygon points={stretchPoly} fill={`url(#${hatchId})`} stroke={BPAL.root} strokeWidth={sw} strokeLinejoin="round" />}
      {/* head */}
      {ossi.map((o, i) => (
        <g key={i}>
          <line x1={o.x1} y1={o.y1} x2={o.x2} y2={o.y2} stroke={GC.line} strokeWidth={0.035} strokeLinecap="round" />
          <circle cx={o.x2} cy={o.y2} r={0.03} fill={GC.dark} />
        </g>
      ))}
      <polygon points={ell(H0.x + vx * 0.04 + px * 0.06 - vx * 0.08, H0.y + vy * 0.04 + py * 0.06 - vy * 0.08, 0.07, 0.03, Math.atan2(vy, vx) + 2.2)} fill={GC.body} stroke={GC.line} strokeWidth={sw} />
      <polygon points={head} fill={GC.body} stroke={GC.line} strokeWidth={sw} strokeLinejoin="round" />
      <circle cx={H0.x + vx * 0.17 + px * 0.04} cy={H0.y + vy * 0.17 + py * 0.04} r={0.022} fill={GC.dark} />
    </g>
  );
}

function Acacia({ x, k, ground, leafLine, tall }: { x: number; k: number; ground: number; leafLine: number; tall: boolean }) {
  const yb = ground - leafLine * k;
  const thick = (tall ? 1.0 : 1.2) * k;
  const w = (tall ? 2.2 : 2.6) * k;
  const cp = (w: number, yb: number, thick: number) =>
    `M${x - w / 2} ${yb} C${x - w / 2 - 10} ${yb - thick * 0.5} ${x - w * 0.3} ${yb - thick} ${x - w * 0.05} ${yb - thick * 0.92} C${x + w * 0.15} ${yb - thick * 1.1} ${x + w * 0.42} ${yb - thick * 0.85} ${x + w / 2} ${yb - thick * 0.45} C${x + w / 2 + 8} ${yb - thick * 0.15} ${x + w / 2 - 6} ${yb + 4} ${x + w * 0.3} ${yb + 2} Z`;
  const canopy = cp(w, yb, thick);
  return (
    <g>
      <path d={`M${x - 4} ${ground} L${x - 2} ${yb + 6} L${x - 18} ${yb + 2} M${x + 1} ${yb + 10} L${x + 20} ${yb + 2} M${x + 3} ${ground} L${x + 2} ${yb + 6}`} stroke="#6e5238" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d={canopy} fill="#5f8f43" />
      <path d={cp(w * 0.82, yb - thick * 0.22, thick * 0.74)} fill="#7aa956" opacity={0.85} />
      {Array.from({ length: 7 }, (_, i) => (
        <circle key={i} cx={x - w * 0.4 + (i / 6) * w * 0.8} cy={yb - thick * (0.25 + 0.5 * ((i * 37) % 5) / 5)} r={k * 0.12} fill="#8fbf62" opacity={0.6} />
      ))}
    </g>
  );
}

function giraffeGhost(predictionId: string | undefined, start: number, gens: number, trees: Trees): [number, number][] | null {
  if (!predictionId) return null;
  const out: [number, number][] = [];
  for (let g = 0; g <= gens; g++) {
    let v: number;
    if (predictionId === 'some') v = start + 0.5 * AVG_STRETCH * g;
    else if (predictionId === 'all') v = start + AVG_STRETCH * g;
    else if (predictionId === 'need') v = trees === 'tall' && g > 0 ? Math.max(start, neckNeeded('tall')) : start;
    else return null;
    out.push([g, v]);
  }
  return out;
}

function GiraffePart({ predict, active, observed, predictionId, uid }: PartProps) {
  const reduced = useReducedMotion();
  const rerender = useRerender();
  const [ref, W] = useElementWidth<HTMLDivElement>(720);
  const L = W < 560 ? G_NARROW : G_WIDE;
  const [trees, setTrees] = useState<Trees>('short');
  const [speed, setSpeed] = useState<Speed>('2');
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState('');
  const simRef = useRef<GSim>(null as unknown as GSim);
  if (!simRef.current) simRef.current = createGiraffes('short');
  const sim = simRef.current;
  const settings = useRef({ trees, speed, running });
  settings.current = { trees, speed, running };
  const hatchId = `${uid}-hatch`;

  const go = (p: GPhase) => {
    sim.phase = p;
    sim.t = 0;
  };
  const slotX = (i: number) => L.x0 + i * L.dx;
  const tagY = L.ground + (L.stagger ? 20 : 24);
  const tagH = L.fs + 7;
  const adultTagY = (slot: number) => tagY + (L.stagger ? (slot % 2) * (tagH + 4) : 0);
  const calfTagY = (i: number) => (L.stagger ? tagY + 2 * (tagH + 4) + 6 + (i % 2) * (tagH + 4) : tagY + tagH + 6);

  const startLife = () => {
    sim.trees = settings.current.trees;
    go('stretch');
  };
  const doSelect = () => {
    sim.necks = [...sim.necks, [sim.gen, mean(sim.herd.map((g) => g.G + g.stretch))]];
    sim.alive = selectGiraffes(sim.herd, sim.trees, sim.rng);
    sim.survived = [sim.alive.size, sim.herd.length];
    go('select');
  };
  const doBreed = () => {
    const survivors = sim.herd.filter((g) => sim.alive?.has(g.id));
    const kids = breedGiraffes(survivors, sim.rng, sim.nextId, sim.gen + 1);
    sim.nextId += kids.length;
    const count = new Map<number, number>();
    sim.calves = kids.map((g) => {
      const j = count.get(g.parentId ?? 0) ?? 0;
      count.set(g.parentId ?? 0, j + 1);
      const offset = j % 2 === 0 ? 0.55 + (j / 2) * 0.42 : -1.5 - ((j - 1) / 2) * 0.42;
      return { g, parentId: g.parentId ?? 0, offset };
    });
    go('breed');
  };
  const doTurnover = () => go('turnover');
  const doGrow = () => {
    // Calves take herd slots in left-to-right order of where they stand.
    const xs = sim.calves.map((c) => ({ c, x: slotX(sim.slots.get(c.parentId) ?? 0) + c.offset * L.k }));
    xs.sort((a, b) => a.x - b.x);
    const slots = new Map<number, number>();
    xs.forEach((e, i) => slots.set(e.c.g.id, i));
    sim.fromX = new Map(xs.map((e) => [e.c.g.id, e.x]));
    sim.fromTagY = new Map(sim.calves.map((c, i) => [c.g.id, calfTagY(i)]));
    sim.herd = xs.map((e) => e.c.g);
    sim.slots = slots;
    sim.calves = [];
    sim.alive = null;
    sim.gen += 1;
    const gm = mean(sim.herd.map((g) => g.G));
    sim.genes = [...sim.genes, [sim.gen, gm]];
    sim.treesLog = [...sim.treesLog, sim.trees];
    setNote(`Generation ${sim.gen}: average genetic neck length ${fmt(gm, 2)} m${sim.trees === 'short' ? ' — the stretching was not passed on.' : '.'}`);
    if (!predict && sim.gen >= GIRAFFE_OBSERVE_GENS) observed();
    go('grow');
  };
  const endGeneration = () => {
    go('idle');
    if (sim.stopAfter || !settings.current.running || sim.gen >= GIRAFFE_MAX_GEN) {
      sim.stopAfter = false;
      setRunning(false);
    } else sim.rest = GT.rest;
  };

  useAnimationFrame(active && (sim.phase !== 'idle' || running), (dtRaw) => {
    const dt = dtRaw * Number(settings.current.speed);
    sim.t += dt;
    const R = reduced;
    switch (sim.phase) {
      case 'idle':
        if (settings.current.running && sim.gen < GIRAFFE_MAX_GEN) {
          sim.rest -= dt;
          if (sim.rest <= 0) startLife();
        }
        break;
      case 'stretch':
        if (R || sim.t >= GT.stretch) doSelect();
        break;
      case 'select':
        if (sim.t >= (R ? 0.5 : GT.select)) doBreed();
        break;
      case 'breed':
        if (sim.t >= (R ? 0.6 : GT.breed)) doTurnover();
        break;
      case 'turnover':
        if (R || sim.t >= GT.turnover) doGrow();
        break;
      case 'grow':
        if (R || sim.t >= GT.grow) endGeneration();
        break;
    }
    rerender();
  });

  const run = () => {
    if (running) {
      setRunning(false);
      sim.stopAfter = true;
      return;
    }
    if (sim.gen >= GIRAFFE_MAX_GEN) return;
    sim.stopAfter = false;
    settings.current.running = true;
    setRunning(true);
    if (sim.phase === 'idle') {
      sim.rest = 0;
      startLife();
    }
  };
  const stepOnce = () => {
    if (sim.phase !== 'idle') return;
    sim.stopAfter = true;
    startLife();
    rerender();
  };
  const reset = () => {
    simRef.current = createGiraffes(trees);
    setRunning(false);
    setNote('Reset to the starting herd.');
  };
  const changeTrees = (v: Trees) => {
    setTrees(v);
    setNote(v === 'tall' ? `Tall trees: the lowest leaves are now ${GIRAFFE.leafLine.tall} m up. Takes effect from the next season.` : 'Short trees: leaves at every height, so every giraffe can eat.');
  };

  /* ── stage ── */

  const leafLine = GIRAFFE.leafLine[trees];
  const ph = sim.phase;
  const t = sim.t;
  const stretchU =
    ph === 'stretch' ? easeInOut(progress(0, 0.85, t / GT.stretch)) : ph === 'select' || ph === 'breed' || ph === 'turnover' ? 1 : 0;
  const fromX = sim.fromX;
  const figs: ReactNode[] = [];
  const tags: ReactNode[] = [];
  const marks: ReactNode[] = [];

  const tag = (key: string, x: number, y: number, G: number, op: number, small = false) => {
    const w = small ? L.tagW * 0.86 : L.tagW;
    return (
      <g key={key} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} opacity={op}>
        <rect x={-w / 2} y={-tagH / 2} width={w} height={tagH} rx={tagH / 2} fill={BPAL.surface} stroke={BPAL.biology} strokeWidth={1.4} />
        <text y={L.fs * 0.36} textAnchor="middle" fontSize={small ? L.fs * 0.88 : L.fs} fontWeight={700} fill="#1d6b62" fontFamily="var(--font-mono)">
          {G.toFixed(2)}
        </text>
      </g>
    );
  };

  sim.herd.forEach((g) => {
    const slot = sim.slots.get(g.id) ?? 0;
    let x = slotX(slot);
    let sc = 1;
    let op = 1;
    if (ph === 'grow') {
      const u = easeInOut(progress(0, 1, t / GT.grow));
      const fx = fromX?.get(g.id) ?? x;
      x = lerp(fx, x, u);
      sc = lerp(0.5, 1, u);
    }
    const isAlive = sim.alive ? sim.alive.has(g.id) : true;
    if (!isAlive && (ph === 'select' || ph === 'breed' || ph === 'turnover')) op = ph === 'select' ? 1 - 0.88 * easeOut(progress(0.2, 1, t / GT.select)) : 0.12;
    if (isAlive && ph === 'turnover') op = 1 - easeInOut(progress(0, 1, t / GT.turnover));
    const k = L.k * sc;
    figs.push(
      <g key={`g${g.id}`} transform={`translate(${x.toFixed(1)} ${L.ground}) scale(${k.toFixed(3)} ${(-k).toFixed(3)})`} opacity={op}>
        <ellipse cx={-0.45} cy={0} rx={0.9} ry={0.08} fill="#000" opacity={0.12} />
        <GiraffeShape G={g.G} stretch={g.stretch} u={ph === 'grow' ? 0 : stretchU} seed={g.id * 13} hatchId={hatchId} calf={ph === 'grow'} />
      </g>,
    );
    const ty = ph === 'grow' ? lerp(sim.fromTagY.get(g.id) ?? adultTagY(slot), adultTagY(slot), easeInOut(progress(0, 1, t / GT.grow))) : adultTagY(slot);
    tags.push(tag(`t${g.id}`, x - 0.4 * L.k * sc, ty, g.G, op));
    // Feeding marks once stretched (tall trees only).
    if (stretchU > 0.95 && sim.trees === 'tall' && op > 0.3 && ph !== 'turnover') {
      const geo = giraffeGeometry(g.G, g.stretch, 1);
      const hx = x + geo.tip.x * L.k;
      const hy = L.ground - geo.tip.y * L.k;
      const fed = feeding(g, sim.trees) >= 0.5;
      const ly = L.ground - leafLine * L.k;
      marks.push(
        fed ? (
          <g key={`m${g.id}`}>
            <circle cx={hx + 3} cy={hy - 3} r={4.5} fill={BPAL.leaf} stroke={BPAL.surface} strokeWidth={1.4} />
            <path d={`M${hx + 0.8} ${hy - 3} l1.6 1.8 l3 -3.6`} stroke="#fff" strokeWidth={1.4} fill="none" strokeLinecap="round" />
          </g>
        ) : (
          <g key={`m${g.id}`}>
            <line x1={hx} y1={hy - 2} x2={hx} y2={ly + 2} stroke={BPAL.red} strokeWidth={1.6} strokeDasharray="2 2.5" />
            <circle cx={hx} cy={hy - 2} r={2} fill={BPAL.red} />
          </g>
        ),
      );
    }
  });
  // calves (breed + turnover)
  if (ph === 'breed' || ph === 'turnover') {
    const firstCalf = sim.calves[0];
    sim.calves.forEach((c, i) => {
      const px = slotX(sim.slots.get(c.parentId) ?? 0);
      const x = px + c.offset * L.k;
      const u = ph === 'breed' ? easeOut(progress(0.05 + (i % 4) * 0.05, 0.6, t / GT.breed)) : 1;
      const k = L.k * 0.5 * u;
      if (k > 0.5)
        figs.push(
          <g key={`c${c.g.id}`} transform={`translate(${x.toFixed(1)} ${L.ground}) scale(${k.toFixed(3)} ${(-k).toFixed(3)})`}>
            <GiraffeShape G={c.g.G} stretch={0} u={0} seed={c.g.id * 13} hatchId={hatchId} calf />
          </g>,
        );
      // gene tag copies from parent to calf
      const tu = ph === 'breed' ? easeInOut(progress(0.35, 0.95, t / GT.breed)) : 1;
      const tx = lerp(px - 0.4 * L.k, x - 0.2 * L.k, tu);
      const ty = lerp(adultTagY(sim.slots.get(c.parentId) ?? 0), calfTagY(i), tu);
      if (ph === 'breed' ? t / GT.breed > 0.35 : true) tags.push(tag(`ct${c.g.id}`, tx, ty, c.g.G, 1, true));
      if (c === firstCalf && sim.gen < 2) {
        marks.push(
          <g key="callout" opacity={ph === 'breed' ? progress(0.5, 0.8, t / GT.breed) : 1 - progress(0.6, 1, t / GT.turnover)}>
            <HaloText x={clamp(x, 80, L.w - 80)} y={L.ground - 3.0 * L.k} size={L.fs} weight={700} color={BPAL.forest}>
              calf: genes copied
            </HaloText>
            <HaloText x={clamp(x, 80, L.w - 80)} y={L.ground - 3.0 * L.k + L.fs + 3} size={L.fs} weight={700} color={BPAL.root}>
              stretch not
            </HaloText>
          </g>,
        );
      }
    });
  }

  const ly = L.ground - leafLine * L.k;
  const ruler = [1, 2, 3, 4, 5, 6].map((m) => (
    <g key={m}>
      <line x1={8} x2={16} y1={L.ground - m * L.k} y2={L.ground - m * L.k} stroke={BPAL.inkSoft} strokeWidth={1} />
      <text x={20} y={L.ground - m * L.k + 4} fontSize={L.fs * 0.85} fill={BPAL.inkSoft} fontFamily="var(--font-mono)">
        {m} m
      </text>
    </g>
  ));
  const treeXs = L === G_WIDE ? [0.2, 0.52, 0.84] : [0.22, 0.6, 0.92];
  const stage = (
    <svg
      viewBox={`0 0 ${L.w} ${L.h}`}
      role="img"
      aria-label={`Giraffe herd, generation ${sim.gen}, ${trees} trees (lowest leaves ${leafLine} m). Average genetic neck length ${fmt(mean(sim.herd.map((g) => g.G)), 2)} metres; stretch gained in life is shown hatched and is not inherited.`}
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f9efd9" />
          <stop offset="1" stopColor="#fbf6ea" />
        </linearGradient>
        <pattern id={hatchId} width={0.09} height={0.09} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={0.09} height={0.09} fill="#fff4de" />
          <rect width={0.04} height={0.09} fill={BPAL.root} />
        </pattern>
      </defs>
      <rect width={L.w} height={L.h} fill={`url(#${uid}-sky)`} />
      <circle cx={L.w * 0.86} cy={46} r={22} fill="#f6d68b" opacity={0.7} />
      <path d={`M0 ${L.ground - 30} Q ${L.w * 0.25} ${L.ground - 62} ${L.w * 0.5} ${L.ground - 34} T ${L.w} ${L.ground - 40} V ${L.ground} H0Z`} fill="#eadbb5" />
      {treeXs.map((f, i) => (
        <Acacia key={`${i}-${trees}`} x={L.w * f} k={L.k} ground={L.ground} leafLine={leafLine} tall={trees === 'tall'} />
      ))}
      <rect x={0} y={L.ground} width={L.w} height={L.h - L.ground} fill="#d8bf86" />
      <line x1={0} x2={L.w} y1={L.ground} y2={L.ground} stroke="#b89a5c" strokeWidth={1.5} />
      {ruler}
      <line x1={30} x2={L.w - 8} y1={ly} y2={ly} stroke={BPAL.forest} strokeWidth={1.4} strokeDasharray="7 5" opacity={0.7} />
      {figs}
      {marks}
      {tags}
      {/* Drawn after the herd so heads and feeding marks never cover it. */}
      <HaloText x={L.w - 10} y={ly - 6} size={L.fs} anchor="end" color={BPAL.forest} weight={700}>
        {trees === 'tall' ? `lowest leaves · ${leafLine} m` : `leaves from ${leafLine} m — everyone can eat`}
      </HaloText>
      <HaloText x={12} y={tagY + 4} size={L.fs * 0.85} anchor="start" color="#1d6b62" weight={700} halo="#d8bf86">
        {L.stagger ? '' : 'genes'}
      </HaloText>
    </svg>
  );

  /* ── chart ── */

  const gens = Math.max(10, sim.gen + 1);
  const ghost = giraffeGhost(predictionId, sim.genes[0][1], 10, trees);
  const allY = [...sim.genes.map((p) => p[1]), ...sim.necks.map((p) => p[1]), ...(ghost ?? []).map((p) => p[1])];
  const yMax = clamp(Math.ceil((Math.max(2.1, ...allY) + 0.05) * 10) / 10, 2.1, 2.8);
  const yMin = Math.min(1.2, Math.floor((Math.min(...allY) - 0.05) * 10) / 10);
  const series: ChartSeries[] = [];
  if (ghost) series.push({ id: 'ghost', points: ghost, color: GHOST, width: 2, dash: '6 5', endLabel: 'your prediction' });
  series.push({ id: 'necks', points: sim.necks, color: BPAL.root, width: 2, dots: true });
  series.push({ id: 'genes', points: sim.genes, color: BPAL.biology, width: 2.8, dots: true, head: true });
  const need = neckNeeded('tall');
  const chart = (
    <BaChart
      ariaLabel={`Average genetic neck length by generation: ${sim.genes.map(([g, v]) => `${g}: ${fmt(v, 2)} m`).join(', ')}.`}
      height={220}
      x={{ min: 0, max: gens, label: 'generation', ticks: intTicks(gens, 6), format: (v) => String(v) }}
      y={{ min: yMin, max: yMax, label: 'neck length (m)', format: (v) => v.toFixed(1) }}
      series={series}
      underlay={(sx, sy, plot) => (
        <g opacity={trees === 'tall' ? 1 : 0.45}>
          <line x1={plot.l} x2={plot.r} y1={sy(need)} y2={sy(need)} stroke={BPAL.forest} strokeWidth={1.2} strokeDasharray="2 4" />
          <HaloText x={plot.l + 6} y={sy(need) - 5} size={10} color={BPAL.forest} weight={650} anchor="start">
            genes needed for tall-tree leaves
          </HaloText>
          {sim.treesLog.map((tr, i) =>
            tr === 'tall' ? <rect key={i} x={sx(i)} y={plot.b - 5} width={Math.max(1, sx(i + 1) - sx(i))} height={5} fill="#5f8f43" opacity={0.7} /> : null,
          )}
        </g>
      )}
    />
  );

  const curStretch = mean(sim.herd.map((g) => g.stretch));
  const genesNow = mean(sim.herd.map((g) => g.G));
  const shortGens = sim.treesLog.filter((x) => x === 'short').length;
  const tallGens = sim.treesLog.filter((x) => x === 'tall').length;
  const busy = ph !== 'idle';
  const finding =
    sim.gen >= 3
      ? (() => {
          const d = sim.genes[sim.genes.length - 1][1] - sim.genes[0][1];
          const dCm = Math.round(d * 100);
          return `After ${sim.gen} generations of stretching, the genes changed by ${dCm >= 0 ? '+' : ''}${dCm} cm${tallGens === 0 ? ' — essentially nothing. Stretching was never passed on.' : ` (${tallGens} season${tallGens === 1 ? '' : 's'} with tall trees). Only giraffes born with longer necks reached the leaves and left calves.`}`;
        })()
      : null;
  const cta = !predict && !running && sim.gen >= 3 ? (tallGens === 0 ? 'Now switch to tall trees and run again — watch the genes line.' : shortGens === 0 ? 'Try short trees too: does stretching alone change the genes?' : null) : null;

  return (
    <>
      <SimStage
        caption={
          <span className="ba-caption">
            <span className="ba-caption__item">
              <span className="ba-hatch" aria-hidden="true" /> stretch gained in life (not inherited)
            </span>
            <span className="ba-caption__item">
              <span className="ba-gene-chip" aria-hidden="true">1.62</span> genetic neck length (m) — copied to calves
            </span>
            {trees === 'tall' && <span className="ba-caption__item">Red dotted line: leaves out of reach. Faded: didn’t survive the dry season.</span>}
          </span>
        }
      >
        <div ref={ref} className="ba-scene">
          {stage}
          {!predict && (
            <div className="ba-badge" aria-hidden="true">
              {busy && <span className="ba-badge__dot" />}
              Generation {sim.gen}
              {ph === 'stretch' ? ' · stretching for leaves' : ph === 'select' ? ' · dry season' : ph === 'breed' || ph === 'turnover' ? ' · calves born' : ph === 'grow' ? ' · calves grow up' : ''}
            </div>
          )}
          {predict && <PredictVeil>{W < 520 ? 'Make your prediction first' : undefined}</PredictVeil>}
        </div>
      </SimStage>
      <SimControls>
        <div className="ba-btnrow">
          <SimButton primary onClick={run} disabled={predict || sim.gen >= GIRAFFE_MAX_GEN}>
            {running ? '❚❚ Pause' : sim.gen === 0 ? '▶ Run generations' : '▶ Keep running'}
          </SimButton>
          <SimButton onClick={stepOnce} disabled={predict || busy || running || sim.gen >= GIRAFFE_MAX_GEN}>
            +1 generation
          </SimButton>
          <SimButton onClick={reset} disabled={predict || running || (sim.gen === 0 && !busy)}>
            ↺ Reset
          </SimButton>
        </div>
        <SimToggle
          label="Trees"
          value={trees}
          onChange={(v) => changeTrees(v as Trees)}
          disabled={predict}
          options={[
            { value: 'short', label: 'Short' },
            { value: 'tall', label: 'Tall' },
          ]}
        />
        <SimToggle
          label="Speed"
          value={speed}
          onChange={(v) => setSpeed(v as Speed)}
          disabled={predict}
          options={[
            { value: '1', label: '1×' },
            { value: '2', label: '2×' },
            { value: '4', label: '4×' },
          ]}
        />
      </SimControls>
      <div className="ba-panel">
        <div className="ba-card">
          <div className="ba-card__head">
            <h4 className="ba-card__title">Genes vs. necks, generation by generation</h4>
            <span className="ba-card__sub">green band under the axis = tall-tree seasons</span>
          </div>
          {chart}
          <Legend
            items={[
              { label: 'genes: neck length calves inherit', color: BPAL.biology },
              { label: 'adult necks incl. stretch', color: BPAL.root },
              ...(ghost ? [{ label: 'your prediction (genes)', color: GHOST, dash: true }] : []),
            ]}
          />
          {finding && <p className="ba-finding">{finding}</p>}
        </div>
        <div className="ba-side">
          <div className="ba-readouts" aria-label="Live readouts">
            <Readout label="generation" value={sim.gen} color={BPAL.biology} />
            <Readout label="avg genes" value={`${fmt(genesNow, 2)} m`} color={BPAL.biology} />
            <Readout label="avg stretch" value={`+${fmt(curStretch, 2)} m`} color={BPAL.root} />
            <Readout label="survived" value={sim.survived ? `${sim.survived[0]} / ${sim.survived[1]}` : '—'} color={BPAL.leaf} />
          </div>
          <dl className="ba-gp">
            <div>
              <dt>
                <DnaIcon size={13} /> Genotype
              </dt>
              <dd>The neck length the genes build. Copied to calves, with tiny random mutations.</dd>
            </div>
            <div>
              <dt>
                <span className="ba-hatch" aria-hidden="true" /> Phenotype
              </dt>
              <dd>The neck it actually has: genes + stretch. Stretch helps that giraffe eat — it is never passed on.</dd>
            </div>
          </dl>
          {cta && <p className="ba-cta">{cta}</p>}
        </div>
      </div>
      <LiveNote text={note} />
    </>
  );
}

/* ════════════════════════════ Lab shell ════════════════════════════ */

function GiraffesSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const observed = useOnce(onObserved);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [part, setPart] = useState<Part>('mice');
  const props = useMemo(() => ({ predict, observed, predictionId, uid }), [predict, observed, predictionId, uid]);
  return (
    <div className="ba-lab">
      <PartTabs
        label="Experiment"
        idBase={uid}
        value={part}
        onChange={setPart}
        options={[
          { value: 'mice', label: 'Part 1 · Weismann’s mice', sub: 'Cut tails, generation after generation' },
          { value: 'giraffes', label: 'Part 2 · Giraffes', sub: 'Genes vs. stretching' },
        ]}
      />
      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${part}`} className="ba-lab ba-lab--nested">
        <div hidden={part !== 'mice'} className="ba-partpane">
          <MicePart {...props} active={part === 'mice'} />
        </div>
        <div hidden={part !== 'giraffes'} className="ba-partpane">
          <GiraffePart {...props} active={part === 'giraffes'} />
        </div>
      </div>
    </div>
  );
}

export const giraffesLab: LabDefinition = {
  id: 'lab.bio.giraffes',
  domain: 'biology',
  title: 'Stretched necks & cut tails',
  tagline: 'Can something an animal gains during its life be passed on to its young?',
  misconceptionIds: ['bio.mc.acquired-inherited'],
  setup:
    'In 1889 the biologist August Weismann cut off the tails of laboratory mice — and then the tails of their young, generation after generation. Giraffes, meanwhile, stretch their necks a little every day reaching for leaves. Both are changes an animal **gains during its life**.',
  prediction: {
    prompt: 'What do the young inherit?',
    options: [
      { id: 'some', text: 'A bit of the change: each generation of mice has slightly shorter tails, and each generation of giraffes slightly longer necks.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'all', text: 'The whole change: mouse pups are born without tails, and calves are born with their parents’ stretched necks.', correct: false, misconceptionId: 'bio.mc.acquired-inherited' },
      { id: 'none', text: 'None of it: young inherit genes, not injuries or stretches. Tails stay full length; necks only get longer if longer-necked giraffes survive and breed more.', correct: true },
      { id: 'need', text: 'Whatever they need: mice don’t need tails, so they lose them; giraffes need long necks, so they get them.', correct: false, misconceptionId: 'bio.mc.need-driven' },
    ],
  },
  observeInstructions:
    'In **Part 1**, cut the tails for at least three generations (Weismann did five) and look at the young. In **Part 2**, run the giraffes with short trees, then tall trees — watch the genes, not just the necks.',
  reveal:
    'Weismann’s mice grew full-length tails every generation — 901 young, none tailless. Cutting or stretching changes an animal’s **body** (its phenotype), not the **genes** it passes on (its genotype): **traits gained during life are not inherited.** Giraffe necks got longer only when tall trees meant that giraffes *born* with longer necks survived and had more calves.',
  explainPrompt: 'Every giraffe stretched its neck, yet with short trees the calves’ genes didn’t change. Why not — and what made necks longer when the trees were tall?',
  Simulation: GiraffesSim,
};
