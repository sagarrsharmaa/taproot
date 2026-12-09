/**
 * lab.bio.beetles — confronts bio.mc.need-driven ("they turned brown because they needed to")
 * and bio.mc.individuals-evolve ("each beetle slowly changes colour").
 *
 * Sixty beetles with heritable colour on leaves or bark. Birds (or the learner) hunt by sight;
 * survivors breed; young inherit their parent's colour ± a small random mutation. A sideways
 * colour histogram per generation shows the population shift; "track a beetle" shows one
 * individual never changes colour in its life.
 */
import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, Readout, SimButton, SimControls, SimSlider, SimStage, SimToggle, useAnimationFrame } from '../shared/SimKit';
import {
  BPAL,
  BaChart,
  GHOST,
  HaloText,
  intTicks,
  Legend,
  LiveNote,
  beetleColor,
  clamp,
  easeIn,
  easeInOut,
  easeOut,
  lerp,
  pct,
  progress,
  useElementWidth,
  useOnce,
  useReducedMotion,
  useRerender,
  type ChartSeries,
} from './a-kit';
import { BEETLE, COLOUR_BINS, chooseVictims, colourHistogram, initBeetles, makeRng, mean, reproduceBeetles, type Beetle, type Habitat, type Rng } from './a-models';

const SEED = 20266;
const OBSERVE_GENS = 5;
const MAX_GEN = 40;
/** Durations at 1× speed (s). */
const T = { huntWindow: 3.4, approach: 0.42, carry: 0.42, breed: 1.6, rest: 0.5 };
const K_BIRDS = Math.round(BEETLE.N * BEETLE.huntFraction);
const K_YOU = BEETLE.youCatch;

type Phase = 'idle' | 'hunt' | 'breed' | 'rest';
type Hunter = 'birds' | 'you';
type Speed = '1' | '2' | '4';

interface View {
  u: number;
  v: number;
  heading: number;
  speed: number;
  wob: number;
  targeted: boolean;
}
interface Bird {
  key: number;
  targetId: number;
  age: number;
  fx: number;
  fy: number;
  cx: number;
  cy: number;
  ex: number;
  ey: number;
  tx: number;
  ty: number;
  x: number;
  y: number;
  angle: number;
  caught: boolean;
  carryG: number;
}
interface Puff {
  key: number;
  x: number;
  y: number;
  age: number;
  color: string;
}
interface LineageEntry {
  id: number;
  g: number;
  gen: number;
  fate: 'alive' | 'eaten' | 'bred';
  endGen?: number;
}
interface Child {
  kid: Beetle;
  fu: number;
  fv: number;
  tu: number;
  tv: number;
  heading: number;
}
export interface GenRecord {
  gen: number;
  hist: number[];
  mean: number;
  habitat: Habitat;
  eaten: number;
}
interface Sim {
  pop: Beetle[];
  views: Map<number, View>;
  gen: number;
  phase: Phase;
  phaseT: number;
  stopAfter: boolean;
  schedule: { id: number; at: number; spawned: boolean }[];
  birds: Bird[];
  puffs: Puff[];
  caught: Set<number>;
  gone: Set<number>;
  children: Child[];
  rng: Rng;
  viewRng: Rng;
  nextId: number;
  history: GenRecord[];
  eaten: number;
  hunter: Hunter;
  clock: number;
  key: number;
}

interface Layout {
  w: number;
  h: number;
  pad: number;
  /** Beetle/bird drawing scale (bigger on small screens so they stay tappable). */
  bs: number;
}
const WIDE: Layout = { w: 720, h: 360, pad: 24, bs: 1 };
const NARROW: Layout = { w: 480, h: 420, pad: 24, bs: 1.3 };

const px = (L: Layout, u: number) => L.pad + u * (L.w - 2 * L.pad);
const py = (L: Layout, v: number) => L.pad + v * (L.h - 2 * L.pad);

function newView(rng: Rng): View {
  return { u: rng(), v: rng(), heading: rng() * Math.PI * 2, speed: 5 + rng() * 6, wob: rng() * 100, targeted: false };
}

function createSim(): Sim {
  const pop = initBeetles(SEED);
  const viewRng = makeRng(SEED + 1);
  const views = new Map<number, View>();
  for (const b of pop) views.set(b.id, newView(viewRng));
  return {
    pop,
    views,
    gen: 0,
    phase: 'idle',
    phaseT: 0,
    stopAfter: false,
    schedule: [],
    birds: [],
    puffs: [],
    caught: new Set(),
    gone: new Set(),
    children: [],
    rng: makeRng(SEED ^ 0x9e3779b9),
    viewRng,
    nextId: pop.length + 1,
    history: [{ gen: 0, hist: colourHistogram(pop), mean: mean(pop.map((b) => b.g)), habitat: 'bark', eaten: 0 }],
    eaten: 0,
    hunter: 'birds',
    clock: 0,
    key: 0,
  };
}

/* ───────── art ───────── */

/** Dense leaf litter (static, seeded). */
function LeavesArt({ L, vig }: { L: Layout; vig: string }) {
  const leaves = useMemo(() => {
    const rng = makeRng(77);
    const cols = ['#3f8f5a', '#4a9a5c', '#357f4c', '#56a466', '#2f7145', '#468e55'];
    const out: { x: number; y: number; r: number; s: number; c: string; vein: string }[] = [];
    const n = Math.round((L.w * L.h) / 2600);
    for (let i = 0; i < n; i++) {
      const c = cols[Math.floor(rng() * cols.length)];
      out.push({ x: rng() * L.w, y: rng() * L.h, r: rng() * 360, s: 0.8 + rng() * 0.9, c, vein: rng() < 0.5 ? '#2b6a3e' : '#6db57a' });
    }
    return out;
  }, [L]);
  return (
    <g>
      <rect width={L.w} height={L.h} fill="#2c6a40" />
      {leaves.map((l, i) => (
        <g key={i} transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.r.toFixed(0)}) scale(${l.s.toFixed(2)})`}>
          <path d="M-34 0 Q-10 -17 30 -2 L36 0 L30 2 Q-10 17 -34 0Z" fill={l.c} stroke="#245a36" strokeWidth={0.8} />
          <path d="M-32 0 L34 0" stroke={l.vein} strokeWidth={1.1} opacity={0.55} />
          <path d="M-14 0 L-6 -8 M-2 0 L6 -8 M10 0 L17 -6 M-14 0 L-6 8 M-2 0 L6 8 M10 0 L17 6" stroke={l.vein} strokeWidth={0.7} opacity={0.4} fill="none" />
        </g>
      ))}
      <rect width={L.w} height={L.h} fill={`url(#${vig})`} />
    </g>
  );
}

/** Furrowed bark (static, seeded). */
function BarkArt({ L, vig }: { L: Layout; vig: string }) {
  const art = useMemo(() => {
    const rng = makeRng(91);
    const wavy = (x0: number, amp: number, f1: number, f2: number, ph: number) => {
      const pts: string[] = [];
      for (let y = -10; y <= L.h + 10; y += 12) pts.push(`${(x0 + amp * Math.sin(y * f1 + ph) + amp * 0.5 * Math.sin(y * f2 + ph * 2)).toFixed(1)},${y}`);
      return pts.join(' ');
    };
    const ridges: { pts: string; c: string; w: number }[] = [];
    const n = Math.round(L.w / 26);
    for (let i = 0; i <= n; i++) {
      const x0 = (i / n) * L.w + (rng() - 0.5) * 10;
      ridges.push({ pts: wavy(x0, 4 + rng() * 5, 0.012 + rng() * 0.01, 0.031 + rng() * 0.02, rng() * 6), c: rng() < 0.5 ? '#7a5636' : '#5e4128', w: 14 + rng() * 10 });
    }
    const fissures: { pts: string; w: number }[] = [];
    for (let i = 0; i <= n; i++) {
      const x0 = ((i + 0.5) / n) * L.w + (rng() - 0.5) * 8;
      fissures.push({ pts: wavy(x0, 3 + rng() * 4, 0.014 + rng() * 0.01, 0.04 + rng() * 0.02, rng() * 6), w: 1.6 + rng() * 2.6 });
    }
    const cracks: { x: number; y: number; l: number }[] = [];
    for (let i = 0; i < n * 3; i++) cracks.push({ x: rng() * L.w, y: rng() * L.h, l: 6 + rng() * 14 });
    return { ridges, fissures, cracks };
  }, [L]);
  return (
    <g>
      <rect width={L.w} height={L.h} fill="#674830" />
      {art.ridges.map((r, i) => (
        <polyline key={`r${i}`} points={r.pts} fill="none" stroke={r.c} strokeWidth={r.w} opacity={0.75} strokeLinecap="round" />
      ))}
      {art.fissures.map((f, i) => (
        <polyline key={`f${i}`} points={f.pts} fill="none" stroke="#3a2718" strokeWidth={f.w} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
      ))}
      {art.cracks.map((c, i) => (
        <path key={`c${i}`} d={`M${c.x.toFixed(1)} ${c.y.toFixed(1)} q ${(c.l / 2).toFixed(1)} 3 ${c.l.toFixed(1)} 1`} stroke="#3f2b1b" strokeWidth={1.2} fill="none" opacity={0.6} />
      ))}
      <rect width={L.w} height={L.h} fill={`url(#${vig})`} />
    </g>
  );
}

const Habitats = memo(function Habitats({ L, habitat, vig }: { L: Layout; habitat: Habitat; vig: string }) {
  return (
    <g aria-hidden="true">
      <g className="ba-fade" style={{ opacity: habitat === 'bark' ? 1 : 0 }}>
        <BarkArt L={L} vig={vig} />
      </g>
      <g className="ba-fade" style={{ opacity: habitat === 'leaves' ? 1 : 0 }}>
        <LeavesArt L={L} vig={vig} />
      </g>
    </g>
  );
});

/** Beetle symbol: body parts without a fill inherit the colour set on <use>. Faces +x. */
function BeetleDefs({ id }: { id: string }) {
  return (
    <g id={id}>
      <g stroke="#1f1912" strokeWidth={1.25} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-4 -5 L-8 -10 L-12 -11 M0 -6 L0 -11 L-2 -14 M4 -5 L8 -10 L11 -13 M-4 5 L-8 10 L-12 11 M0 6 L0 11 L-2 14 M4 5 L8 10 L11 13" />
        <path d="M11 -1.5 Q14 -4 17 -7 M11 1.5 Q14 4 17 7" strokeWidth={0.9} />
      </g>
      <ellipse cx={10} cy={0} rx={3.4} ry={3.2} fill="#1f1912" />
      <ellipse cx={5.6} cy={0} rx={3.6} ry={5} stroke="rgba(0,0,0,0.3)" strokeWidth={0.6} />
      <ellipse cx={5.6} cy={0} rx={3.6} ry={5} fill="#000" opacity={0.16} />
      <ellipse cx={-2.4} cy={0} rx={9.2} ry={6.6} stroke="rgba(0,0,0,0.3)" strokeWidth={0.6} />
      <path d="M3.6 0 L-11.4 0" stroke="rgba(0,0,0,0.38)" strokeWidth={0.8} />
      <ellipse cx={-2} cy={-3.2} rx={5.2} ry={1.5} fill="#fff" opacity={0.22} />
    </g>
  );
}

function BirdShape({ flap, color = '#2f3b36' }: { flap: number; color?: string }) {
  const s = 0.32 + 0.68 * flap;
  return (
    <g>
      <path d="M-11 0 L-19 -6 L-21 0 L-19 6 Z" fill={color} />
      <g transform={`scale(1 ${s.toFixed(3)})`}>
        <path d="M3 -2 C0 -12 -6 -21 -14 -25 C-11 -16 -9 -8 -7 -2 Z" fill={color} />
        <path d="M3 2 C0 12 -6 21 -14 25 C-11 16 -9 8 -7 2 Z" fill={color} />
        <path d="M1 -3 C-2 -11 -6 -17 -11 -20" stroke="#4a5a52" strokeWidth={1} fill="none" />
        <path d="M1 3 C-2 11 -6 17 -11 20" stroke="#4a5a52" strokeWidth={1} fill="none" />
      </g>
      <ellipse cx={-2} cy={0} rx={10} ry={4.4} fill={color} />
      <circle cx={8} cy={0} r={3.6} fill={color} />
      <path d="M11 -1.4 L16 0 L11 1.4 Z" fill={BPAL.fragile} />
      <circle cx={9} cy={-1.6} r={0.8} fill="#fff" />
      <circle cx={9} cy={1.6} r={0.8} fill="#fff" />
    </g>
  );
}

/* ───────── ghosts ───────── */

function populationGhost(predictionId: string | undefined, start: number, gens: number): [number, number][] | null {
  if (!predictionId) return null;
  const bark = BEETLE.background.bark;
  const pts: [number, number][] = [];
  for (let g = 0; g <= gens; g++) {
    let m = start;
    if (predictionId === 'need') m = g === 0 ? start : bark;
    else if (predictionId === 'luck') m = start;
    else if (predictionId === 'selection') m = start + (bark - 0.08 - start) * (1 - Math.exp(-g / 4.2));
    else return null;
    pts.push([g, m * 100]);
  }
  return pts;
}

/* ───────── component ───────── */

function BeetlesSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(720);
  const L = W < 560 ? NARROW : WIDE;

  const simRef = useRef<Sim>(null as unknown as Sim);
  if (!simRef.current) simRef.current = createSim();
  const rerender = useRerender();

  const [habitat, setHabitat] = useState<Habitat>('bark');
  const [hunter, setHunter] = useState<Hunter>('birds');
  const [speed, setSpeed] = useState<Speed>('2');
  const [mutation, setMutation] = useState(BEETLE.mutationSd);
  const [running, setRunning] = useState(false);
  const [gen, setGen] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [note, setNote] = useState('');
  const [trackId, setTrackId] = useState<number | null>(null);
  const [lineage, setLineage] = useState<LineageEntry[]>([]);
  const trackRef = useRef<number | null>(null);
  trackRef.current = trackId;
  const settings = useRef({ habitat, hunter, speed, mutation, running, reduced });
  settings.current = { habitat, hunter, speed, mutation, running, reduced };

  const sim = simRef.current;

  /* ── model transitions ── */

  const setSimPhase = (p: Phase) => {
    sim.phase = p;
    sim.phaseT = 0;
    setPhase(p);
  };

  const startGeneration = () => {
    const s = settings.current;
    sim.hunter = s.hunter;
    sim.caught = new Set();
    sim.gone = new Set();
    sim.birds = [];
    sim.eaten = 0;
    sim.schedule = [];
    for (const v of sim.views.values()) v.targeted = false;
    if (s.hunter === 'birds') scheduleBirds(K_BIRDS);
    setSimPhase('hunt');
  };

  /** Birds choose (weighted by conspicuousness) and are scheduled across the hunt window. */
  const scheduleBirds = (k: number) => {
    const taken = new Set(sim.schedule.map((e) => e.id));
    const avail = sim.pop.filter((b) => !sim.caught.has(b.id) && !taken.has(b.id) && !sim.views.get(b.id)?.targeted);
    const victims = chooseVictims(avail, k, settings.current.habitat, sim.rng);
    const start = sim.phaseT;
    const window = Math.max(0.4, (T.huntWindow * k) / K_BIRDS);
    victims.forEach((id, i) => {
      sim.schedule.push({ id, at: start + 0.1 + (window * i) / Math.max(1, victims.length), spawned: false });
    });
  };

  const spawnBird = (targetId: number) => {
    const v = sim.views.get(targetId);
    if (!v) return;
    v.targeted = true;
    const r = sim.viewRng;
    const tx = px(L, v.u);
    const ty = py(L, v.v);
    const a = r() * Math.PI * 2;
    const fx = L.w / 2 + Math.cos(a) * (L.w / 2 + 50);
    const fy = L.h / 2 + Math.sin(a) * (L.h / 2 + 50);
    const b = a + Math.PI + (r() - 0.5) * 1.6;
    const ex = L.w / 2 + Math.cos(b) * (L.w / 2 + 60);
    const ey = L.h / 2 + Math.sin(b) * (L.h / 2 + 60);
    const mx = (fx + tx) / 2;
    const my = (fy + ty) / 2;
    const dx = tx - fx;
    const dy = ty - fy;
    const len = Math.hypot(dx, dy) || 1;
    const bend = (r() - 0.5) * 0.7 * len;
    const beetle = sim.pop.find((p) => p.id === targetId);
    sim.birds.push({
      key: ++sim.key,
      targetId,
      age: 0,
      fx,
      fy,
      cx: mx + (-dy / len) * bend,
      cy: my + (dx / len) * bend,
      ex,
      ey,
      tx,
      ty,
      x: fx,
      y: fy,
      angle: Math.atan2(dy, dx),
      caught: false,
      carryG: beetle?.g ?? 0.5,
    });
  };

  const catchBeetle = (id: number, x: number, y: number) => {
    if (sim.caught.has(id)) return;
    sim.caught.add(id);
    sim.eaten++;
    const b = sim.pop.find((p) => p.id === id);
    sim.puffs.push({ key: ++sim.key, x, y, age: 0, color: beetleColor(b?.g ?? 0.5) });
    if (trackRef.current === id) {
      const at = sim.gen;
      setLineage((l) => l.map((e, i) => (i === l.length - 1 ? { ...e, fate: 'eaten', endGen: at } : e)));
      setNote(`The beetle you were tracking was caught. Its colour never changed while it lived.`);
    }
  };

  const startBreeding = () => {
    const survivors = sim.pop.filter((b) => !sim.caught.has(b.id));
    const kids = reproduceBeetles(survivors, BEETLE.N, settings.current.mutation, sim.rng, sim.nextId, sim.gen + 1);
    sim.nextId += kids.length;
    sim.children = kids.map((kid) => {
      const pv = sim.views.get(kid.parentId ?? -1);
      const fu = pv?.u ?? 0.5;
      const fv = pv?.v ?? 0.5;
      const a = sim.viewRng() * Math.PI * 2;
      const d = 0.08 + sim.viewRng() * 0.35;
      const tu = clamp(fu + Math.cos(a) * d, 0.02, 0.98);
      const tv = clamp(fv + Math.sin(a) * d * 1.3, 0.02, 0.98);
      return { kid, fu, fv, tu: sim.viewRng() < 0.35 ? sim.viewRng() : tu, tv: sim.viewRng() < 0.35 ? sim.viewRng() : tv, heading: a };
    });
    setSimPhase('breed');
  };

  const finishBreeding = () => {
    const tracked = trackRef.current;
    const kids = sim.children.map((c) => c.kid);
    const views = new Map<number, View>();
    for (const c of sim.children) views.set(c.kid.id, { u: c.tu, v: c.tv, heading: c.heading, speed: 5 + sim.viewRng() * 6, wob: sim.viewRng() * 100, targeted: false });
    if (tracked !== null && sim.pop.some((b) => b.id === tracked) && !sim.caught.has(tracked)) {
      const young = kids.filter((k) => k.parentId === tracked);
      if (young.length) {
        const next = young[0];
        setLineage((l) => [...l.map((e, i) => (i === l.length - 1 ? { ...e, fate: 'bred' as const } : e)), { id: next.id, g: next.g, gen: next.gen, fate: 'alive' as const }]);
        setTrackId(next.id);
        setNote(`Your beetle had ${young.length} young, then its life ended — same colour from birth to death. Now following one of its young.`);
      }
    }
    sim.pop = kids;
    sim.views = views;
    sim.children = [];
    sim.caught = new Set();
    sim.gone = new Set();
    sim.birds = [];
    sim.gen += 1;
    const m = mean(kids.map((b) => b.g));
    sim.history = [...sim.history, { gen: sim.gen, hist: colourHistogram(kids), mean: m, habitat: settings.current.habitat, eaten: sim.eaten }];
    setGen(sim.gen);
    setNote((n) => (n.startsWith('Your beetle had') ? n : `Generation ${sim.gen}: ${kids.length} young beetles, average colour ${pct(m)} brown.`));
    if (sim.gen >= OBSERVE_GENS && !predict) observed();
    if (sim.stopAfter || !settings.current.running || sim.gen >= MAX_GEN) {
      sim.stopAfter = false;
      setRunning(false);
      setSimPhase('idle');
    } else setSimPhase('rest');
  };

  /* ── animation loop ── */

  const step = (dtRaw: number) => {
    const s = settings.current;
    const dtV = dtRaw; // visual clock (crawling)
    const dt = dtRaw * Number(s.speed);
    sim.clock += dtV;
    // Crawl.
    if (!s.reduced) {
      for (const [, v] of sim.views) {
        if (v.targeted) continue;
        v.heading += Math.sin(sim.clock * 0.8 + v.wob) * 1.4 * dtV;
        const spd = v.speed * (0.6 + 0.4 * Math.sin(sim.clock * 1.7 + v.wob * 2));
        v.u += (Math.cos(v.heading) * spd * dtV) / (L.w - 2 * L.pad);
        v.v += (Math.sin(v.heading) * spd * dtV) / (L.h - 2 * L.pad);
        if (v.u < 0 || v.u > 1) {
          v.heading = Math.PI - v.heading;
          v.u = clamp(v.u, 0, 1);
        }
        if (v.v < 0 || v.v > 1) {
          v.heading = -v.heading;
          v.v = clamp(v.v, 0, 1);
        }
      }
    }
    // Puffs.
    for (const p of sim.puffs) p.age += dt;
    sim.puffs = sim.puffs.filter((p) => p.age < 0.5);

    if (sim.phase === 'hunt') {
      sim.phaseT += dt;
      if (s.reduced) {
        // No flight animation: catches resolve immediately.
        for (const e of sim.schedule) {
          if (e.spawned) continue;
          e.spawned = true;
          const v = sim.views.get(e.id);
          if (v) catchBeetle(e.id, px(L, v.u), py(L, v.v));
          sim.gone.add(e.id);
        }
      } else {
        for (const e of sim.schedule) {
          if (!e.spawned && sim.phaseT >= e.at) {
            e.spawned = true;
            spawnBird(e.id);
          }
        }
      }
      for (const b of sim.birds) {
        const prevX = b.x;
        const prevY = b.y;
        b.age += dt;
        if (b.age < T.approach) {
          const u = easeInOut(b.age / T.approach);
          const v = sim.views.get(b.targetId);
          if (v) {
            b.tx = px(L, v.u);
            b.ty = py(L, v.v);
          }
          b.x = (1 - u) * (1 - u) * b.fx + 2 * (1 - u) * u * b.cx + u * u * b.tx;
          b.y = (1 - u) * (1 - u) * b.fy + 2 * (1 - u) * u * b.cy + u * u * b.ty;
        } else {
          if (!b.caught) {
            b.caught = true;
            catchBeetle(b.targetId, b.tx, b.ty);
          }
          const u = easeIn((b.age - T.approach) / T.carry);
          b.x = lerp(b.tx, b.ex, u);
          b.y = lerp(b.ty, b.ey, u) - Math.sin(u * Math.PI) * 18;
        }
        const ddx = b.x - prevX;
        const ddy = b.y - prevY;
        if (Math.hypot(ddx, ddy) > 0.05) {
          const target = Math.atan2(ddy, ddx);
          let d = target - b.angle;
          while (d > Math.PI) d -= 2 * Math.PI;
          while (d < -Math.PI) d += 2 * Math.PI;
          b.angle += d * Math.min(1, dt * 14);
        }
      }
      for (const b of sim.birds) if (b.age >= T.approach + T.carry) sim.gone.add(b.targetId);
      sim.birds = sim.birds.filter((b) => b.age < T.approach + T.carry);
      const target = sim.hunter === 'birds' ? K_BIRDS : K_YOU;
      const allSpawned = sim.schedule.every((e) => e.spawned);
      if (sim.caught.size >= target && sim.birds.length === 0 && allSpawned) startBreeding();
    } else if (sim.phase === 'breed') {
      sim.phaseT += dt;
      if (s.reduced || sim.phaseT >= T.breed) finishBreeding();
    } else if (sim.phase === 'rest') {
      sim.phaseT += dt;
      if (sim.phaseT >= (s.reduced ? 0.9 * Number(s.speed) : T.rest)) startGeneration();
    }
    rerender();
  };

  // Crawling runs continuously (idle animation); in reduced motion, only while the model is active.
  useAnimationFrame(!reduced || phase !== 'idle', step);

  /* ── controls ── */

  const run = () => {
    if (running) {
      setRunning(false);
      sim.stopAfter = true;
      return;
    }
    if (sim.gen >= MAX_GEN) return;
    setRunning(true);
    settings.current.running = true;
    sim.stopAfter = false;
    if (sim.phase === 'idle') startGeneration();
  };
  const stepOnce = () => {
    if (sim.phase !== 'idle' || sim.gen >= MAX_GEN) return;
    sim.stopAfter = true;
    startGeneration();
  };
  const reset = () => {
    simRef.current = createSim();
    simRef.current.history[0].habitat = habitat;
    setRunning(false);
    setGen(0);
    setPhase('idle');
    setTrackId(null);
    setLineage([]);
    setNote('Reset: sixty beetles, mostly green, back at generation 0.');
  };
  const letBirdsFinish = () => {
    if (sim.phase !== 'hunt' || sim.hunter !== 'you') return;
    const left = K_YOU - sim.caught.size - sim.birds.filter((b) => !b.caught).length - sim.schedule.filter((e) => !e.spawned).length;
    if (left > 0) scheduleBirds(left);
  };
  const trackRandom = () => {
    const alive = sim.pop.filter((b) => !sim.caught.has(b.id) && !sim.views.get(b.id)?.targeted && b.id !== trackId);
    if (!alive.length) return;
    const pick = alive[Math.floor(sim.viewRng() * alive.length)];
    beginTracking(pick);
  };
  const beginTracking = (b: Beetle) => {
    setTrackId(b.id);
    setLineage([{ id: b.id, g: b.g, gen: b.gen, fate: 'alive' }]);
    setNote(`Tracking a beetle that is ${pct(b.g)} brown. Watch whether its colour ever changes.`);
  };
  const onBeetlePointer = (b: Beetle) => {
    if (predict) return;
    if (sim.phase === 'hunt' && sim.hunter === 'you') {
      const pending = sim.caught.size + sim.birds.filter((x) => !x.caught).length;
      if (pending >= K_YOU || sim.views.get(b.id)?.targeted) return;
      if (settings.current.reduced) {
        const v = sim.views.get(b.id);
        if (v) catchBeetle(b.id, px(L, v.u), py(L, v.v));
        sim.gone.add(b.id);
        if (v) v.targeted = true;
      } else spawnBird(b.id);
      return;
    }
    if (sim.phase === 'hunt' || sim.phase === 'breed') return;
    beginTracking(b);
  };

  // Habitat change: record it on the current generation's column if nothing has happened yet.
  useEffect(() => {
    if (sim.gen === 0 && sim.phase === 'idle') sim.history[0].habitat = habitat;
  }, [habitat, sim]);

  /* ── derived ── */

  const youTurn = sim.phase === 'hunt' && sim.hunter === 'you';
  const youCaught = sim.caught.size;
  const curMean = mean(sim.pop.filter((b) => !sim.gone.has(b.id)).map((b) => b.g));
  const tracked = trackId !== null ? (sim.pop.find((b) => b.id === trackId) ?? sim.children.find((c) => c.kid.id === trackId)?.kid ?? null) : null;
  const trackedAlive = tracked !== null && !sim.gone.has(tracked.id) && lineage[lineage.length - 1]?.fate !== 'eaten';
  const lifeU =
    sim.phase === 'hunt'
      ? 0.12 + 0.55 * clamp(sim.phaseT / (T.huntWindow + T.approach + T.carry), 0, 1)
      : sim.phase === 'breed'
        ? 0.7 + 0.3 * clamp(sim.phaseT / T.breed, 0, 1)
        : sim.phase === 'rest'
          ? 0.04 + 0.08 * clamp(sim.phaseT / T.rest, 0, 1)
          : 0.08;

  const status: ReactNode = predict ? null : youTurn ? (
    <>
      Your turn: catch {K_YOU} beetles · <b className="mono">{youCaught}</b>/{K_YOU}
    </>
  ) : sim.phase === 'hunt' ? (
    <>Generation {sim.gen} · birds hunting</>
  ) : sim.phase === 'breed' ? (
    <>Survivors have young</>
  ) : sim.gen > 0 ? (
    <>Generation {sim.gen}</>
  ) : null;

  /* ── stage render ── */

  const symId = `${uid}-beetle`;
  const beetleEls: ReactNode[] = [];
  const breeding = sim.phase === 'breed';
  const bp = breeding ? sim.phaseT / T.breed : 0;
  for (const b of sim.pop) {
    if (sim.gone.has(b.id)) continue;
    const v = sim.views.get(b.id);
    if (!v) continue;
    const carried = sim.birds.some((x) => x.targetId === b.id && x.caught);
    if (carried) continue;
    const op = breeding ? 1 - progress(0.35, 0.85, bp) : 1;
    const x = px(L, v.u);
    const y = py(L, v.v);
    beetleEls.push(
      <g key={b.id} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((v.heading * 180) / Math.PI).toFixed(1)}) scale(${L.bs})`} opacity={op}>
        <use href={`#${symId}`} fill={beetleColor(b.g)} />
        <circle r={14} fill="transparent" className={`ba-hit ${youTurn ? 'ba-hit--hunt' : ''}`} onPointerDown={() => onBeetlePointer(b)} />
      </g>,
    );
  }
  if (breeding) {
    for (const c of sim.children) {
      const u = easeOut(progress(0.05, 0.8, bp));
      const x = px(L, lerp(c.fu, c.tu, u));
      const y = py(L, lerp(c.fv, c.tv, u));
      const sc = lerp(0.3, 1, easeOut(progress(0, 0.7, bp)));
      beetleEls.push(
        <g key={`k${c.kid.id}`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((c.heading * 180) / Math.PI).toFixed(1)}) scale(${(sc * L.bs).toFixed(3)})`} opacity={progress(0, 0.15, bp)}>
          <use href={`#${symId}`} fill={beetleColor(c.kid.g)} />
        </g>,
      );
    }
  }

  // Tracked beetle marker.
  let trackEl: ReactNode = null;
  if (tracked && trackedAlive) {
    let tx = 0;
    let ty = 0;
    const child = sim.children.find((c) => c.kid.id === tracked.id);
    if (child && breeding) {
      const u = easeOut(progress(0.05, 0.8, bp));
      tx = px(L, lerp(child.fu, child.tu, u));
      ty = py(L, lerp(child.fv, child.tv, u));
    } else {
      const v = sim.views.get(tracked.id);
      if (v) {
        tx = px(L, v.u);
        ty = py(L, v.v);
      }
    }
    const carriedBy = sim.birds.find((x) => x.targetId === tracked.id && x.caught);
    if (!carriedBy && (tx || ty)) {
      const above = ty > 50;
      trackEl = (
        <g pointerEvents="none">
          <circle cx={tx} cy={ty} r={17 * L.bs} fill="none" stroke="#fff" strokeWidth={3.5} opacity={0.9} />
          <circle cx={tx} cy={ty} r={17 * L.bs} fill="none" stroke={BPAL.ink} strokeWidth={1.6} strokeDasharray="4 3" transform={`rotate(${((sim.clock * 40) % 360).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})`} />
          <HaloText x={clamp(tx, 70, L.w - 70)} y={above ? ty - 22 * L.bs - 2 : ty + 22 * L.bs + 12} size={12 * L.bs} weight={700}>
            {`tracked · ${pct(tracked.g)} brown`}
          </HaloText>
        </g>
      );
    }
  }

  const stage = (
    <svg viewBox={`0 0 ${L.w} ${L.h}`} role="img" aria-label={`Beetles on ${habitat === 'bark' ? 'brown bark' : 'green leaves'}. Generation ${sim.gen}. ${sim.pop.length - sim.gone.size} beetles, average colour ${pct(curMean)} brown.`}>
      <defs>
        <BeetleDefs id={symId} />
        <radialGradient id={`${uid}-vig`} cx="50%" cy="50%" r="75%">
          <stop offset="60%" stopColor="#000" stopOpacity={0} />
          <stop offset="100%" stopColor="#000" stopOpacity={0.28} />
        </radialGradient>
      </defs>
      <Habitats L={L} habitat={habitat} vig={`${uid}-vig`} />
      <g className={youTurn ? 'ba-hunting' : ''}>{beetleEls}</g>
      {sim.puffs.map((p) => {
        const u = p.age / 0.5;
        return (
          <g key={p.key} pointerEvents="none" opacity={1 - u}>
            <circle cx={p.x} cy={p.y} r={5 + 11 * easeOut(u)} fill="none" stroke="#fff" strokeWidth={1.6} />
            {[0, 1, 2, 3, 4].map((i) => {
              const a = (i / 5) * Math.PI * 2 + p.key;
              const d = 5 + 14 * easeOut(u);
              return <circle key={i} cx={p.x + Math.cos(a) * d} cy={p.y + Math.sin(a) * d} r={2.2} fill={p.color} />;
            })}
          </g>
        );
      })}
      {trackEl}
      {/* bird shadows (drawn under birds, offset by "height") */}
      {sim.birds.map((b) => {
        const h = b.age < T.approach ? 1 - easeOut(b.age / T.approach) : easeIn((b.age - T.approach) / T.carry);
        const off = 4 + 18 * h;
        return (
          <g key={`s${b.key}`} transform={`translate(${(b.x + off).toFixed(1)} ${(b.y + off).toFixed(1)}) rotate(${((b.angle * 180) / Math.PI).toFixed(1)}) scale(${((0.8 - 0.15 * h) * L.bs).toFixed(3)})`} opacity={0.22} pointerEvents="none">
            <BirdShape flap={1} color="#000" />
          </g>
        );
      })}
      {sim.birds.map((b) => {
        const gliding = b.age < T.approach && b.age > T.approach * 0.7;
        const flap = gliding ? 1 : Math.abs(Math.sin(sim.clock * 16 + b.key));
        const h = b.age < T.approach ? 1 - easeOut(b.age / T.approach) : easeIn((b.age - T.approach) / T.carry);
        return (
          <g key={b.key} pointerEvents="none" transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${((b.angle * 180) / Math.PI).toFixed(1)}) scale(${((1 + 0.12 * h) * L.bs).toFixed(3)})`}>
            {b.caught && (
              <g transform="translate(6 0) scale(0.75)">
                <use href={`#${symId}`} fill={beetleColor(b.carryG)} />
              </g>
            )}
            <BirdShape flap={flap} />
          </g>
        );
      })}
    </svg>
  );

  /* ── chart ── */

  const gens = Math.max(10, sim.gen + 1);
  const history = sim.history;
  const ghostPts = populationGhost(predictionId, history[0].mean, 10);
  const chart = useMemo(() => {
    const series: ChartSeries[] = [];
    if (ghostPts) series.push({ id: 'ghost', points: ghostPts, color: GHOST, width: 2, dash: '6 5', endLabel: 'your prediction' });
    series.push({ id: 'mean', points: history.map((r) => [r.gen, r.mean * 100] as [number, number]), color: BPAL.ink, width: 2.2, dots: true, head: true });
    return (
      <BaChart
        ariaLabel={`Colour of the population in each generation. Average colour went from ${pct(history[0].mean)} brown at generation 0 to ${pct(history[history.length - 1].mean)} brown at generation ${history[history.length - 1].gen}.`}
        height={230}
        x={{ min: -0.6, max: gens + 0.6, label: 'generation', ticks: intTicks(gens, 6), format: (v) => String(v) }}
        y={{ min: 0, max: 100, label: '% brown (colour)', ticks: [0, 25, 50, 75, 100], format: (v) => `${v}` }}
        series={series}
        overlay={(_sx, sy, plot) => (
          <g>
            <HaloText x={plot.l + 12} y={sy(BEETLE.background.bark * 100) - 5} size={10} anchor="start" color="#674830" weight={650} opacity={habitat === 'bark' ? 1 : 0.55}>
              bark colour
            </HaloText>
            <HaloText x={plot.r - 4} y={sy(BEETLE.background.leaves * 100) + 13} size={10} anchor="end" color="#2c6a40" weight={650} opacity={habitat === 'leaves' ? 1 : 0.55}>
              leaf colour
            </HaloText>
          </g>
        )}
        underlay={(sx, sy, plot) => {
          const colW = Math.max(4, (sx(1) - sx(0)) * 0.82);
          const binH = (plot.b - plot.t) / COLOUR_BINS;
          return (
            <g>
              {/* colour scale strip along the y axis */}
              {Array.from({ length: COLOUR_BINS }, (_, b) => (
                <rect key={`k${b}`} x={plot.l + 1} y={sy(((b + 1) / COLOUR_BINS) * 100)} width={5} height={binH} fill={beetleColor((b + 0.5) / COLOUR_BINS)} />
              ))}
              {(['leaves', 'bark'] as Habitat[]).map((h) => {
                const yy = sy(BEETLE.background[h] * 100);
                const on = h === habitat;
                return <line key={h} x1={plot.l + 8} x2={plot.r} y1={yy} y2={yy} stroke={h === 'bark' ? '#674830' : '#2c6a40'} strokeWidth={on ? 1.6 : 1} strokeDasharray="2 4" opacity={on ? 1 : 0.45} />;
              })}
              {history.map((r) =>
                r.hist.map((c, b) =>
                  c > 0 ? (
                    <rect
                      key={`${r.gen}-${b}`}
                      x={sx(r.gen) - (colW * Math.min(1, c / 24)) / 2}
                      y={sy(((b + 1) / COLOUR_BINS) * 100) + binH * 0.1}
                      width={colW * Math.min(1, c / 24)}
                      height={binH * 0.8}
                      rx={Math.min(3, binH * 0.3)}
                      fill={beetleColor((b + 0.5) / COLOUR_BINS)}
                      opacity={0.92}
                    />
                  ) : null,
                ),
              )}
            </g>
          );
        }}
      />
    );
  }, [history, gens, habitat, predictionId]);

  /* ── tracker mini chart ── */

  const lastLin = lineage[lineage.length - 1];
  const showGhostLife = predictionId === 'individuals';
  const trackerChart = lastLin ? (
    <svg className="ba-life" viewBox="0 0 300 100" role="img" aria-label={`Colour of the tracked beetle during its life: ${pct(lastLin.g)} brown at birth and ${pct(lastLin.g)} brown now — it never changes.`}>
      <rect x={34} y={8} width={258} height={70} rx={4} fill={BPAL.surface} stroke={BPAL.line} />
      {[0, 50, 100].map((t) => (
        <g key={t}>
          <line x1={34} x2={292} y1={78 - t * 0.7} y2={78 - t * 0.7} stroke={BPAL.line} />
          <text x={30} y={82 - t * 0.7} fontSize={9} textAnchor="end" fill={BPAL.muted} fontFamily="var(--font-mono)">
            {t}%
          </text>
        </g>
      ))}
      {showGhostLife && (
        <g>
          <line x1={34} x2={292} y1={78 - lastLin.g * 70} y2={78 - (lastLin.g + (BEETLE.background[habitat] - lastLin.g) * 0.75) * 70} stroke={GHOST} strokeWidth={2} strokeDasharray="5 4" />
          <HaloText x={290} y={78 - (lastLin.g + (BEETLE.background[habitat] - lastLin.g) * 0.75) * 70 + (habitat === 'bark' ? -6 : 12)} size={9.5} color={GHOST} anchor="end" weight={700}>
            your prediction
          </HaloText>
        </g>
      )}
      <line
        x1={34}
        x2={34 + 258 * (lastLin.fate === 'alive' ? lifeU : 1)}
        y1={78 - lastLin.g * 70}
        y2={78 - lastLin.g * 70}
        stroke={beetleColor(lastLin.g)}
        strokeWidth={4}
        strokeLinecap="round"
      />
      {lastLin.fate === 'eaten' && (
        <text x={292 - 4} y={78 - lastLin.g * 70 - 7} fontSize={10} textAnchor="end" fill={BPAL.red} fontWeight={700} fontFamily="var(--font-body)">
          caught
        </text>
      )}
      <text x={34} y={94} fontSize={9.5} fill={BPAL.muted} fontFamily="var(--font-body)">
        birth
      </text>
      <text x={292} y={94} fontSize={9.5} textAnchor="end" fill={BPAL.muted} fontFamily="var(--font-body)">
        end of its life →
      </text>
    </svg>
  ) : null;

  /* ── readouts ── */

  const huntTarget = sim.hunter === 'you' && sim.phase === 'hunt' ? K_YOU : K_BIRDS;
  const busy = sim.phase !== 'idle';
  const finding =
    sim.gen >= 3
      ? (() => {
          const first = history[0].mean;
          const last = history[history.length - 1].mean;
          const d = Math.round((last - first) * 100);
          return `Over ${sim.gen} generations the average colour moved ${d >= 0 ? `${d} points browner` : `${-d} points greener`} (${pct(first)} → ${pct(last)} brown) — without any beetle changing colour.`;
        })()
      : null;

  useEffect(() => {
    if (sim.gen >= MAX_GEN && running) setRunning(false);
  }, [sim.gen, running]);

  return (
    <div className="ba-lab">
      <SimStage
        caption={
          <span className="ba-caption">
            <span className="ba-caption__item">
              <span className="ba-ramp" aria-hidden="true" /> beetle colour: green → brown
            </span>
            <span className="ba-caption__item">Birds spot beetles that stand out more easily.</span>
            {!predict && <span className="ba-caption__item">Click a beetle to track it.</span>}
          </span>
        }
      >
        <div ref={sceneRef} className="ba-scene">
          {stage}
          {status && (
            <div className={`ba-badge ${youTurn ? 'ba-badge--you' : ''}`} aria-hidden="true">
              {sim.phase !== 'idle' && <span className="ba-badge__dot" />}
              {status}
            </div>
          )}
          {predict && <PredictVeil>{W < 520 ? 'Make your prediction first' : undefined}</PredictVeil>}
        </div>
      </SimStage>

      <SimControls>
        <div className="ba-btnrow">
          <SimButton primary onClick={run} disabled={predict || sim.gen >= MAX_GEN} title={running ? 'Pause after this generation' : 'Run generations continuously'}>
            {running ? '❚❚ Pause' : sim.gen === 0 ? '▶ Run' : '▶ Keep running'}
          </SimButton>
          <SimButton onClick={stepOnce} disabled={predict || busy || sim.gen >= MAX_GEN}>
            +1 generation
          </SimButton>
          <SimButton onClick={reset} disabled={predict || (sim.gen === 0 && !busy)}>
            ↺ Reset
          </SimButton>
          {youTurn && <SimButton onClick={letBirdsFinish}>Let the birds finish</SimButton>}
        </div>
        <SimToggle
          label="Habitat"
          value={habitat}
          onChange={(v) => setHabitat(v as Habitat)}
          disabled={predict}
          options={[
            { value: 'bark', label: 'Brown bark' },
            { value: 'leaves', label: 'Green leaves' },
          ]}
        />
        <SimToggle
          label="Who hunts"
          value={hunter}
          onChange={(v) => setHunter(v as Hunter)}
          disabled={predict}
          options={[
            { value: 'birds', label: 'Birds' },
            { value: 'you', label: 'You' },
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
        <SimSlider
          label="Random mutation size"
          value={mutation}
          min={0}
          max={0.12}
          step={0.01}
          onChange={setMutation}
          format={(v) => (v === 0 ? 'none' : `±${Math.round(v * 100)} pts`)}
          disabled={predict}
        />
      </SimControls>
      {hunter !== sim.hunter && busy && !predict && <p className="ba-hint">“{hunter === 'you' ? 'You' : 'Birds'}” will hunt from the next generation.</p>}

      <div className="ba-panel">
        <div className="ba-card">
          <div className="ba-card__head">
            <h4 className="ba-card__title">Colour of the population, generation by generation</h4>
            <span className="ba-card__sub">each bar = how many beetles of that colour</span>
          </div>
          {chart}
          <Legend
            items={[
              { label: 'average colour', color: BPAL.ink, kind: 'line' },
              ...(ghostPts ? [{ label: 'your prediction', color: GHOST, dash: true, kind: 'line' as const }] : []),
              { label: 'beetles per colour', color: beetleColor(0.55), kind: 'box' },
            ]}
          />
          {finding && <p className="ba-finding">{finding}</p>}
        </div>
        <div className="ba-side">
          <div className="ba-readouts" aria-label="Live readouts">
            <Readout label="generation" value={sim.gen} color={BPAL.biology} />
            <Readout label="avg colour" value={`${pct(curMean)} brown`} color={beetleColor(curMean)} />
            <Readout label="beetles" value={sim.pop.length - sim.gone.size} color={BPAL.inkSoft} />
            <Readout label="caught" value={`${sim.eaten} / ${huntTarget}`} color={BPAL.red} />
          </div>
          <div className="ba-card ba-tracker">
            <div className="ba-card__head">
              <h4 className="ba-card__title">Track one beetle</h4>
              <button type="button" className="ba-linkbtn" onClick={trackRandom} disabled={predict || busy}>
                {trackId === null ? 'Pick one' : 'Pick another'}
              </button>
            </div>
            {lastLin ? (
              <>
                {trackerChart}
                <p className="ba-tracker__fact">
                  {lastLin.fate === 'eaten' ? (
                    <>
                      Caught during generation {lastLin.endGen ?? sim.gen}. Colour at birth <b>{pct(lastLin.g)}</b>, at the end <b>{pct(lastLin.g)}</b> — no change.
                    </>
                  ) : (
                    <>
                      Colour at birth <b>{pct(lastLin.g)}</b> · now <b>{pct(lastLin.g)}</b> · change <b>0</b>
                    </>
                  )}
                </p>
                {lineage.length > 1 && (
                  <div className="ba-lineage" aria-label="Family line of tracked beetles">
                    <span className="ba-lineage__label">family line</span>
                    <ol>
                      {lineage.slice(-6).map((e) => (
                        <li key={e.id} title={`Generation ${e.gen}: ${pct(e.g)} brown`}>
                          <span className="ba-swatch" style={{ background: beetleColor(e.g) }} aria-hidden="true" />
                          <span className="mono">{pct(e.g)}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </>
            ) : (
              <p className="ba-tracker__empty">{predict ? 'After you predict, follow one beetle through its whole life.' : 'Click any beetle in the picture, or pick one here, then run a generation.'}</p>
            )}
          </div>
        </div>
      </div>
      <LiveNote text={note} />
    </div>
  );
}

export const beetlesLab: LabDefinition = {
  id: 'lab.bio.beetles',
  domain: 'biology',
  title: 'Beetles on the bark',
  tagline: 'Does each beetle change colour to hide — or does the population change?',
  misconceptionIds: ['bio.mc.need-driven', 'bio.mc.individuals-evolve'],
  setup:
    'Sixty leaf beetles have lived on green leaves for ages, so most are green — but colour varies a little, and a few are brownish. Colour is **inherited**: young look like their parent. Now the beetles must live on **brown bark**, where birds hunt them by sight.',
  prediction: {
    prompt: 'Birds keep hunting on the bark for 10 generations. What will you see?',
    options: [
      { id: 'individuals', text: 'Each beetle slowly turns browner during its life, to blend in with the bark.', correct: false, misconceptionId: 'bio.mc.individuals-evolve' },
      { id: 'need', text: 'Because they need camouflage, the beetles start having brown young — brown appears because it is needed.', correct: false, misconceptionId: 'bio.mc.need-driven' },
      { id: 'selection', text: 'Browner beetles are caught less and leave more young, so the population gets browner over generations — while no single beetle changes colour.', correct: true },
      { id: 'luck', text: 'Not much changes: which beetles get caught is just luck, so the colour mix stays about the same.', correct: false, misconceptionId: 'bio.mc.all-random' },
    ],
  },
  observeInstructions:
    'Press **Run** and watch at least five generations on the bark. Track one beetle to see whether it ever changes colour — then try switching back to leaves, or be the bird yourself.',
  reveal:
    'No beetle ever changed colour — the **population** did. Birds spotted greener beetles on the bark more often, so browner beetles that *already existed* survived, had more young, and passed their colour on. **Inherited variation + unequal survival and reproduction, repeated over generations, is natural selection.** Mutations only add small random differences; they don’t appear because they are needed.',
  explainPrompt: 'No beetle changed colour during its life. So how did the population become browner?',
  Simulation: BeetlesSim,
};
