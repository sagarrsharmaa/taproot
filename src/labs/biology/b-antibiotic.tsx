/**
 * lab.bio.antibiotic — confronts bio.mc.mutation-on-demand
 * ("the bacteria mutated to become resistant because of the antibiotic").
 *
 * Lederberg & Lederberg (1952) replica plating: grow colonies on drug-free agar, copy the plate
 * with a velvet stamp onto two streptomycin plates and a drug-free control, incubate, compare.
 * Resistant colonies appear at the SAME spots on every drug plate, matching master colonies that
 * never met the drug — the mutations were already there. Model: ./b-antibiotic-model.ts
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, Readout, SimButton, SimControls, SimSlider, SimStage, SimToggle, useAnimationFrame } from '../shared/SimKit';
import { PAL, clamp, easeInOut, easeOut, fmtSci, lerp, spokenCount, superscript, useElementWidth, useOnce, useReducedMotion } from './b-kit';
import {
  DOSES,
  GROWTH,
  MIC_SUSCEPTIBLE,
  colonyRadius,
  drugGrowth,
  isResistantAt,
  isSelective,
  makePlate,
  onDemandSpots,
  replicaRadius,
  resistantSpots,
  totalCells,
  visibleColonies,
  type Colony,
  type Spot,
} from './b-antibiotic-model';

const DEFAULT_SEED = 28;
const DEFAULT_GROWTH_H = 24;
const DEFAULT_DOSE_IDX = 5; // 32 µg/mL
const GROW_SECONDS = 3.4;
const INC_SECONDS = 2.8;
const COLONY_R = 0.058; // max colony radius as a fraction of plate radius

type Phase = 'ready' | 'growing' | 'grown' | 'stamping' | 'stamped' | 'incubating' | 'done';
type PlateKind = 'master' | 'drug' | 'control';

interface PlateGeom {
  cx: number;
  cy: number;
  r: number;
  kind: PlateKind;
  title: string;
  sub: string;
}

interface Trial {
  n: number;
  plate: number;
  growthH: number;
  dose: number;
  colonies: number;
  onA: number;
  onB: number;
  shared: number;
  resistant: number;
  selective: boolean;
}

/* ───────── velvet stamp choreography ───────── */

type SegKind = 'fadeIn' | 'press' | 'move' | 'fadeOut';
interface Seg {
  kind: SegKind;
  dur: number;
  from: number;
  to: number;
}
const SEGS: Seg[] = [
  { kind: 'fadeIn', dur: 0.4, from: 0, to: 0 },
  { kind: 'press', dur: 0.85, from: 0, to: 0 },
  { kind: 'move', dur: 0.6, from: 0, to: 1 },
  { kind: 'press', dur: 0.62, from: 1, to: 1 },
  { kind: 'move', dur: 0.52, from: 1, to: 2 },
  { kind: 'press', dur: 0.62, from: 2, to: 2 },
  { kind: 'move', dur: 0.52, from: 2, to: 3 },
  { kind: 'press', dur: 0.62, from: 3, to: 3 },
  { kind: 'fadeOut', dur: 0.4, from: 3, to: 3 },
];
const STAMP_TOTAL = SEGS.reduce((s, g) => s + g.dur, 0);

interface VelvetState {
  x: number;
  y: number;
  lift: number;
  opacity: number;
  /** Plate indices the velvet has touched so far. */
  touched: Set<number>;
}

function velvetAt(time: number, plates: PlateGeom[]): VelvetState {
  const touched = new Set<number>();
  let t = time;
  for (const seg of SEGS) {
    const a = plates[seg.from];
    const b = plates[seg.to];
    if (t <= seg.dur) {
      const u = seg.dur > 0 ? t / seg.dur : 1;
      if (seg.kind === 'press' && u >= 0.45) touched.add(seg.from);
      if (seg.kind === 'move') {
        const e = easeInOut(u);
        return { x: lerp(a.cx, b.cx, e), y: lerp(a.cy, b.cy, e) - 14 * Math.sin(Math.PI * e), lift: 1, opacity: 1, touched };
      }
      if (seg.kind === 'press') {
        const lift = u < 0.4 ? 1 - easeInOut(u / 0.4) : u < 0.6 ? 0 : easeInOut((u - 0.6) / 0.4);
        return { x: a.cx, y: a.cy, lift, opacity: 1, touched };
      }
      if (seg.kind === 'fadeIn') return { x: a.cx, y: a.cy, lift: 1, opacity: easeOut(u), touched };
      return { x: a.cx, y: a.cy, lift: 1, opacity: 1 - easeOut(u), touched };
    }
    t -= seg.dur;
    if (seg.kind === 'press') touched.add(seg.from);
  }
  const last = plates[3];
  return { x: last.cx, y: last.cy, lift: 1, opacity: 0, touched };
}

/* ───────── layout ───────── */

function plateLayout(W: number, dose: number, growthLabel: string, top: number): { H: number; plates: PlateGeom[]; wide: boolean } {
  const wide = W >= 700;
  const drugSub = dose === 0 ? 'drug left out (0 µg/mL)' : `streptomycin ${dose} µg/mL`;
  const meta: Omit<PlateGeom, 'cx' | 'cy' | 'r'>[] = [
    { kind: 'master', title: 'Master plate', sub: `no antibiotic · ${growthLabel}` },
    { kind: 'drug', title: 'Copy A', sub: drugSub },
    { kind: 'drug', title: 'Copy B', sub: drugSub },
    { kind: 'control', title: 'Control copy', sub: 'no antibiotic' },
  ];
  if (wide) {
    const gap = clamp(W * 0.035, 16, 40);
    const r = Math.min((W - gap * 5) / 8, 122);
    const x0 = (W - (8 * r + 3 * gap)) / 2 + r;
    const cy = top + r;
    return { wide, H: Math.round(cy + r + 54), plates: meta.map((m, i) => ({ ...m, cx: x0 + i * (2 * r + gap), cy, r })) };
  }
  const gap = clamp(W * 0.05, 14, 28);
  const r = Math.min((W - gap * 3) / 4, 104);
  const x0 = (W - (4 * r + gap)) / 2 + r;
  const x1 = x0 + 2 * r + gap;
  const y0 = top + r;
  const y1 = y0 + 2 * r + 66;
  const pos = [
    [x0, y0],
    [x1, y0],
    [x0, y1],
    [x1, y1],
  ];
  return { wide, H: Math.round(y1 + r + 54), plates: meta.map((m, i) => ({ ...m, cx: pos[i][0], cy: pos[i][1], r })) };
}

/* ───────── small SVG pieces ───────── */

function sectorPath(rc: number, dir: number, span: number): string {
  const a0 = dir - span / 2;
  const a1 = dir + span / 2;
  const p = (a: number) => `${(rc * Math.cos(a)).toFixed(2)} ${(rc * Math.sin(a)).toFixed(2)}`;
  return `M0 0 L${p(a0)} A${rc.toFixed(2)} ${rc.toFixed(2)} 0 ${span > Math.PI ? 1 : 0} 1 ${p(a1)} Z`;
}

/** Earlier mutation → bigger resistant sector (its descendants make up more of the colony). */
function sectorSpan(c: Colony): number {
  const t = c.tMut ?? 30;
  return (clamp(lerp(150, 40, (t - 14) / 10), 40, 150) * Math.PI) / 180;
}

function SpotTag({ x, y, n, emphasis }: { x: number; y: number; n: number; emphasis: boolean }) {
  return (
    <g transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`} className="bb-fade-in">
      <circle r={emphasis ? 9 : 7.5} fill={emphasis ? PAL.forest : PAL.ink} stroke={PAL.surface} strokeWidth={1.5} />
      <text textAnchor="middle" dy="0.35em" fontSize={emphasis ? 10.5 : 9.5} fontWeight={700} fill={PAL.surface} fontFamily="var(--font-body)">
        {n}
      </text>
    </g>
  );
}

/* ───────── timeline chart ───────── */

function Timeline({
  colonies,
  growthH,
  masterT,
  stamped,
  spots,
  reveal,
  focusSpot,
}: {
  colonies: Colony[];
  growthH: number;
  masterT: number;
  stamped: boolean;
  spots: Spot[];
  reveal: boolean;
  focusSpot: number | null;
}) {
  const [ref, W] = useElementWidth<HTMLDivElement>(420);
  const H = 186;
  const padL = 34;
  const padR = 40;
  const padT = 22;
  const padB = 34;
  const tMax = growthH + GROWTH.replicaHours;
  const X = (t: number) => padL + (t / tMax) * (W - padL - padR);
  const yMax = Math.max(4, spots.length + 1);
  const Y = (n: number) => padT + (1 - n / yMax) * (H - padT - padB);
  const LOG_MAX = 12;
  const Ylog = (l: number) => padT + (1 - l / LOG_MAX) * (H - padT - padB);
  const tEnd = Math.min(masterT, growthH);
  const pts: string[] = [];
  for (let t = 0; t <= tEnd + 1e-9; t += 0.25) pts.push(`${X(t).toFixed(1)},${Ylog(Math.log10(totalCells(colonies, t))).toFixed(1)}`);
  if (tEnd > 0) pts.push(`${X(tEnd).toFixed(1)},${Ylog(Math.log10(totalCells(colonies, tEnd))).toFixed(1)}`);
  const base = (H - padB).toFixed(1);
  const area = pts.length > 1 ? `M${X(0).toFixed(1)},${base} L${pts.join(' L')} L${X(tEnd).toFixed(1)},${base} Z` : '';
  const byTime = [...spots].sort((a, b) => (a.colony.tMut ?? 0) - (b.colony.tMut ?? 0));
  let step = `M${X(0).toFixed(1)},${Y(0).toFixed(1)}`;
  byTime.forEach((s, i) => {
    step += ` H${X(s.colony.tMut ?? 0).toFixed(1)} V${Y(i + 1).toFixed(1)}`;
  });
  step += ` H${X(tMax).toFixed(1)}`;
  const xTicks: number[] = [];
  for (let t = 0; t <= tMax + 1e-9; t += 6) xTicks.push(t);
  const yStep = yMax > 8 ? 2 : 1;
  const yTicks: number[] = [];
  for (let n = 0; n <= yMax; n += yStep) yTicks.push(n);
  const logTicks = [0, 3, 6, 9, 12];
  const summary = reveal
    ? `All ${spots.length} resistance mutations arose between ${byTime.length ? (byTime[0].colony.tMut ?? 0).toFixed(1) : 0} and ${
        byTime.length ? (byTime[byTime.length - 1].colony.tMut ?? 0).toFixed(1) : 0
      } hours, while the cells multiplied — before the antibiotic was first applied at ${growthH} hours. None arose on the antibiotic plates.`
    : 'Cells on the master plate multiply steeply as colonies grow. Which colonies carry resistance cannot be seen yet.';
  const midY = (padT + H - padB) / 2;

  return (
    <div ref={ref} className="bb-chart">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Timeline chart. ${summary}`}>
        {/* drug zone */}
        {stamped && (
          <g className="bb-fade-in">
            <rect x={X(growthH)} y={padT} width={X(tMax) - X(growthH)} height={H - padT - padB} fill={PAL.biology} opacity={0.1} />
            <text x={(X(growthH) + X(tMax)) / 2} y={padT - 7} textAnchor="middle" fontSize={10.5} fontWeight={650} fill={PAL.biology}>
              on streptomycin
            </text>
          </g>
        )}
        <text x={X(growthH / 2)} y={padT - 7} textAnchor="middle" fontSize={10.5} fontWeight={650} fill={PAL.root}>
          no drug
        </text>
        {/* grid (left axis: resistant colonies — only once revealed) */}
        {yTicks.map((n) => (
          <g key={`y${n}`}>
            <line x1={padL} x2={W - padR} y1={Y(n)} y2={Y(n)} stroke={PAL.line} strokeWidth={1} />
            {reveal && (
              <text x={padL - 6} y={Y(n)} dy="0.35em" textAnchor="end" fontSize={10} fill={PAL.misconception} fontFamily="var(--font-mono)">
                {n}
              </text>
            )}
          </g>
        ))}
        {/* right axis: cells, log scale */}
        {logTicks.map((l) => (
          <text key={`l${l}`} x={W - padR + 6} y={Ylog(l)} dy="0.35em" fontSize={9.5} fill={PAL.leaf} fontFamily="var(--font-mono)">
            {l === 0 ? '1' : `10${superscript(l)}`}
          </text>
        ))}
        <text transform={`translate(${W - 5} ${midY}) rotate(90)`} textAnchor="middle" fontSize={10} fill={PAL.leaf} fontWeight={600}>
          cells (log)
        </text>
        {xTicks.map((t) => (
          <text key={`x${t}`} x={X(t)} y={H - padB + 14} textAnchor="middle" fontSize={10} fill={PAL.muted} fontFamily="var(--font-mono)">
            {t}
          </text>
        ))}
        <text x={(padL + W - padR) / 2} y={H - 4} textAnchor="middle" fontSize={10.5} fill={PAL.inkSoft}>
          hours after spreading the cells
        </text>
        {reveal && (
          <text transform={`translate(10 ${midY}) rotate(-90)`} textAnchor="middle" fontSize={10} fill={PAL.misconception} fontWeight={600}>
            resistant colonies
          </text>
        )}
        {/* population (log) context */}
        {area && <path d={area} fill={PAL.leaf} opacity={0.1} />}
        {pts.length > 1 && <polyline points={pts.join(' ')} fill="none" stroke={PAL.leaf} strokeWidth={1.6} opacity={0.8} />}
        {/* drug line */}
        {stamped && <line x1={X(growthH)} x2={X(growthH)} y1={padT} y2={H - padB} stroke={PAL.biology} strokeWidth={2} strokeDasharray="4 3" />}
        {/* resistance step line */}
        {reveal ? (
          <g className="bb-fade-in">
            <path d={step} fill="none" stroke={PAL.misconception} strokeWidth={2.4} strokeLinejoin="round" />
            {X(tMax) - X(growthH) > 70 && (
              <text x={X(growthH) + 6} y={Y(byTime.length) - 6} fontSize={10} fill={PAL.misconception} fontWeight={600}>
                {X(tMax) - X(growthH) > 150 ? 'drug added: no new ones' : 'drug: 0 new'}
              </text>
            )}
            {byTime.map((s, i) => {
              const em = focusSpot === s.n;
              return (
                <g key={s.n} transform={`translate(${X(s.colony.tMut ?? 0).toFixed(1)},${Y(i + 1).toFixed(1)})`}>
                  <circle r={em ? 8.5 : 6.5} fill={em ? PAL.forest : PAL.surface} stroke={em ? PAL.forest : PAL.misconception} strokeWidth={1.6} />
                  <text textAnchor="middle" dy="0.35em" fontSize={em ? 10 : 8.5} fontWeight={700} fill={em ? PAL.surface : PAL.misconception}>
                    {s.n}
                  </text>
                </g>
              );
            })}
          </g>
        ) : (
          <text x={(padL + W - padR) / 2} y={Y(yMax * 0.78)} textAnchor="middle" fontSize={11} fill={PAL.muted} fontStyle="italic">
            {W < 400 ? 'Resistance: invisible for now' : 'Which cells are resistant? Invisible on the master plate.'}
          </text>
        )}
      </svg>
    </div>
  );
}

/* ───────── the simulation ───────── */

function AntibioticSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(760);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const colonies = useMemo(() => makePlate(seed), [seed]);
  const [growthH, setGrowthH] = useState(DEFAULT_GROWTH_H);
  const [doseIdx, setDoseIdx] = useState(DEFAULT_DOSE_IDX);
  const [phase, setPhase] = useState<Phase>(predict ? 'grown' : 'ready');
  const [xray, setXray] = useState(false);
  const [pinnedSpot, setPinnedSpot] = useState<number | null>(null);
  const [hoverSpot, setHoverSpot] = useState<number | null>(null);
  const clearSpot = () => {
    setPinnedSpot(null);
    setHoverSpot(null);
  };
  const [trials, setTrials] = useState<Trial[]>([]);
  const [note, setNote] = useState('');
  const [everDone, setEverDone] = useState(false);
  const anim = useRef({ clock: 0, stampT: 0, incH: 0 });
  const auto = useRef(false);
  const trialN = useRef(0);
  const [autoStart, setAutoStart] = useState(0);
  const [, setTick] = useState(0);

  const dose = DOSES[doseIdx];
  const selective = isSelective(dose);
  const { H, plates, wide } = plateLayout(W, dose, `${growthH} h`, predict ? 62 : 26);
  const masterT = phase === 'ready' ? 0 : phase === 'growing' ? anim.current.clock : growthH;
  const spots = useMemo(() => resistantSpots(colonies, growthH), [colonies, growthH]);
  const busy = phase === 'growing' || phase === 'stamping' || phase === 'incubating';
  const done = phase === 'done';
  const showSpots = done && selective && spots.length > 0;
  const focusSpot = showSpots ? (hoverSpot ?? pinnedSpot) : null;

  /* ── step actions ── */
  const finishIncubate = () => {
    anim.current.incH = GROWTH.replicaHours;
    auto.current = false;
    setPhase('done');
    setEverDone(true);
    const res = colonies.filter((c) => isResistantAt(c, growthH));
    const onDrug = colonies.filter((c) => drugGrowth(dose, isResistantAt(c, growthH)) > 0).length;
    trialN.current += 1;
    setTrials((t) =>
      [
        { n: trialN.current, plate: seed, growthH, dose, colonies: colonies.length, onA: onDrug, onB: onDrug, shared: onDrug, resistant: res.length, selective },
        ...t,
      ].slice(0, 6),
    );
    if (!selective) {
      setNote(
        `At ${dose} µg/mL the drug is too weak to stop ordinary cells (they need at least ${MIC_SUSCEPTIBLE} µg/mL), so almost every colony grew back. Raise the dose and copy again.`,
      );
    } else if (res.length === 0) {
      setNote(`No colonies grew on either drug plate: in ${growthH} h of growth no resistance mutation happened to arise. Let the master grow longer and try again.`);
    } else {
      setNote(
        `${res.length} colonies grew on Copy A — and the same ${res.length} on Copy B, in exactly the same spots, matching colonies on the master plate that never touched the drug.`,
      );
      observed();
    }
  };
  const incubate = () => {
    anim.current.incH = 0;
    clearSpot();
    if (reduced) finishIncubate();
    else {
      setPhase('incubating');
      setNote('Incubating the three copies at 37 °C for 18 hours…');
    }
  };
  const finishStamp = () => {
    anim.current.stampT = STAMP_TOTAL;
    setPhase('stamped');
    setNote('Copied. Cells from every colony now sit at the same spots on all three new plates — too few to see yet.');
    if (auto.current) incubate();
  };
  const stamp = () => {
    anim.current.stampT = 0;
    clearSpot();
    if (reduced) finishStamp();
    else {
      setPhase('stamping');
      setNote('Pressing the velvet onto the master plate, then onto each new plate, keeping the orientation marks lined up.');
    }
  };
  const finishGrow = () => {
    anim.current.clock = growthH;
    setPhase('grown');
    setNote(
      `After ${growthH} hours the master plate holds ${visibleColonies(colonies, growthH)} colonies — ${spokenCount(totalCells(colonies, growthH))} cells. No antibiotic has touched any of them.`,
    );
    if (auto.current) stamp();
  };
  const grow = () => {
    anim.current.clock = 0;
    if (reduced) finishGrow();
    else {
      setPhase('growing');
      setNote('Incubating the master plate at 37 °C. Each cell divides again and again into a colony.');
    }
  };

  const primary = () => {
    if (predict || busy) return;
    if (phase === 'ready') grow();
    else if (phase === 'grown') stamp();
    else if (phase === 'stamped') incubate();
    else if (phase === 'done') {
      // Replicate with a fresh random plate, running every step (started by the effect below,
      // once the new plate's colonies exist).
      auto.current = true;
      setSeed((s) => s + 1);
      setXray(false);
      clearSpot();
      anim.current = { clock: 0, stampT: 0, incH: 0 };
      setPhase('ready');
      setAutoStart((n) => n + 1);
    }
  };
  useEffect(() => {
    if (autoStart > 0 && auto.current) grow();
  }, [autoStart]);

  const reset = () => {
    auto.current = false;
    anim.current = { clock: 0, stampT: 0, incH: 0 };
    setPhase('ready');
    clearSpot();
    setXray(false);
    setNote('Fresh master plate: the same founder cells, not yet grown.');
  };

  const onGrowth = (h: number) => {
    setGrowthH(h);
    clearSpot();
    if (phase !== 'ready') {
      setPhase('grown');
      setNote(`Master plate shown after ${h} hours of growth. New antibiotic plates are ready — press the stamp to copy it.`);
    }
  };
  const onDose = (i: number) => {
    setDoseIdx(i);
    clearSpot();
    if (phase === 'stamped' || phase === 'done') {
      setPhase('grown');
      setNote(`New plates poured with ${DOSES[i]} µg/mL streptomycin. Press the stamp to copy the same master again.`);
    }
  };

  useAnimationFrame(busy, (dt) => {
    const a = anim.current;
    if (phase === 'growing') {
      a.clock = Math.min(growthH, a.clock + (dt * growthH) / GROW_SECONDS);
      if (a.clock >= growthH) finishGrow();
    } else if (phase === 'stamping') {
      a.stampT += dt;
      if (a.stampT >= STAMP_TOTAL) finishStamp();
    } else if (phase === 'incubating') {
      a.incH = Math.min(GROWTH.replicaHours, a.incH + (dt * GROWTH.replicaHours) / INC_SECONDS);
      if (a.incH >= GROWTH.replicaHours) finishIncubate();
    }
    setTick((t) => (t + 1) % 1e6);
  });

  /* ── derived scene state ── */
  const velvet = phase === 'stamping' ? velvetAt(anim.current.stampT, plates) : null;
  const copied = (i: number) => (phase === 'stamping' ? !!velvet?.touched.has(i) : phase === 'stamped' || phase === 'incubating' || phase === 'done');
  const repH = phase === 'incubating' ? anim.current.incH : phase === 'done' ? GROWTH.replicaHours : 0;
  const ghostKind = !predict && done && selective && predictionId && predictionId !== 'same' ? predictionId : null;

  const statusText = (() => {
    switch (phase) {
      case 'ready':
        return `Plate #${seed}: ${colonies.length} single cells spread on drug-free agar.`;
      case 'growing':
        return `Incubating master plate · ${anim.current.clock.toFixed(1)} h of ${growthH} h`;
      case 'grown':
        return predict
          ? `Master plate after ${growthH} h: ${colonies.length} colonies, all looking alike. Three empty plates wait.`
          : `Master plate after ${growthH} h: ${visibleColonies(colonies, growthH)} colonies — they all look alike.`;
      case 'stamping':
        return 'Velvet stamp: copying every colony, orientation marks aligned…';
      case 'stamped':
        return 'Copied — cells sit invisibly at the same spots on all three plates.';
      case 'incubating':
        return `Incubating the copies · ${anim.current.incH.toFixed(0)} h of ${GROWTH.replicaHours} h`;
      default:
        return showSpots ? `Same ${spots.length} spots on Copy A and Copy B.` : 'Compare the plates.';
    }
  })();

  /* ── rendering helpers ── */
  const renderColony = (c: Colony, p: PlateGeom, rr: number, key: string, extra?: { opacity?: number; sector?: boolean }) => {
    const x = p.cx + c.u * p.r;
    const y = p.cy + c.v * p.r;
    const rc = rr * p.r * COLONY_R;
    if (rc < 0.9) {
      return <circle key={key} cx={x} cy={y} r={0.9} fill={PAL.inkSoft} opacity={extra?.opacity ?? 0.55} />;
    }
    return (
      <g key={key} transform={`translate(${x.toFixed(2)},${y.toFixed(2)})`} opacity={extra?.opacity ?? 1}>
        <circle r={rc} fill={`url(#${uid}-col)`} stroke={PAL.root} strokeOpacity={0.7} strokeWidth={0.8} />
        {extra?.sector && <path d={sectorPath(rc, c.sectorDir, sectorSpan(c))} fill={PAL.misconception} opacity={0.92} />}
      </g>
    );
  };

  const focusColony = focusSpot !== null ? spots.find((s) => s.n === focusSpot)?.colony : undefined;

  const renderPlate = (p: PlateGeom, i: number) => {
    const isMaster = p.kind === 'master';
    const items: ReactNode[] = [];
    if (isMaster) {
      for (const c of colonies) {
        const rr = colonyRadius(c, masterT);
        items.push(renderColony(c, p, rr, `m${c.id}`, { sector: xray && everDone && isResistantAt(c, masterT) && rr > 0.05 }));
      }
    } else if (copied(i)) {
      for (const c of colonies) {
        const resistant = isResistantAt(c, growthH);
        const g = p.kind === 'drug' ? drugGrowth(dose, resistant) : 1;
        // A lone survivor on a selective plate has the nutrients to itself and grows a little larger.
        const roomy = p.kind === 'drug' && selective && resistant ? 1.25 : 1;
        const rr = replicaRadius(c, repH) * g * roomy;
        if (g === 0) {
          // Transferred cells that cannot grow on the drug: they fade as they die.
          items.push(<circle key={`r${i}-${c.id}`} cx={p.cx + c.u * p.r} cy={p.cy + c.v * p.r} r={0.9} fill={PAL.inkSoft} opacity={lerp(0.55, 0.16, clamp(repH / 6, 0, 1))} />);
        } else items.push(renderColony(c, p, rr, `r${i}-${c.id}`));
      }
    }
    const rCol = p.r * COLONY_R;
    const tagFor = (c: Colony, n: number, rr: number) => {
      const rc = Math.max(rr * rCol, 3);
      return <SpotTag key={`t${i}-${n}`} x={p.cx + c.u * p.r + (rc + 5) * 0.72} y={p.cy + c.v * p.r - (rc + 5) * 0.72} n={n} emphasis={focusSpot === n} />;
    };
    const clipId = `${uid}-clip${i}`;
    const hl = (a0: number, a1: number) => {
      const rr = p.r * 0.86;
      return `M${(p.cx + rr * Math.cos(a0)).toFixed(1)} ${(p.cy + rr * Math.sin(a0)).toFixed(1)} A${rr} ${rr} 0 0 1 ${(p.cx + rr * Math.cos(a1)).toFixed(1)} ${(p.cy + rr * Math.sin(a1)).toFixed(1)}`;
    };
    return (
      <g key={i}>
        <clipPath id={clipId}>
          <circle cx={p.cx} cy={p.cy} r={p.r * 0.95} />
        </clipPath>
        <circle cx={p.cx + 2} cy={p.cy + 5} r={p.r + 2} fill={PAL.soil} opacity={0.1} />
        <circle cx={p.cx} cy={p.cy} r={p.r} fill={PAL.surface} stroke={PAL.lineStrong} strokeWidth={1.5} />
        <circle cx={p.cx} cy={p.cy} r={p.r * 0.95} fill={`url(#${uid}-${p.kind === 'drug' ? 'agarDrug' : 'agar'})`} stroke={PAL.root} strokeOpacity={0.35} />
        {p.kind === 'drug' && (
          <circle cx={p.cx} cy={p.cy} r={p.r * 0.95 - 3} fill="none" stroke={PAL.biology} strokeOpacity={0.45} strokeWidth={2} strokeDasharray="1.5 4" />
        )}
        {/* orientation mark (Lederbergs aligned every plate to the same mark) */}
        <path d={`M${p.cx} ${p.cy - p.r - 1} l-5.5 -8 h11 z`} fill={PAL.ink} />
        <g clipPath={`url(#${clipId})`}>
          {focusColony && (
            <g className="bb-fade-in" stroke={PAL.forest} strokeOpacity={0.5} strokeWidth={1} strokeDasharray="3 3">
              <line x1={p.cx - p.r} x2={p.cx + p.r} y1={p.cy + focusColony.v * p.r} y2={p.cy + focusColony.v * p.r} />
              <line y1={p.cy - p.r} y2={p.cy + p.r} x1={p.cx + focusColony.u * p.r} x2={p.cx + focusColony.u * p.r} />
            </g>
          )}
          {items}
          {/* the learner's prediction, drawn as dashed ghosts */}
          {ghostKind === 'random' &&
            p.kind === 'drug' &&
            onDemandSpots(seed, i, Math.max(3, spots.length)).map((q, k) => (
              <circle key={`g${k}`} cx={p.cx + q.u * p.r} cy={p.cy + q.v * p.r} r={rCol * 1.15} fill="none" stroke={PAL.inkSoft} strokeWidth={1.4} strokeDasharray="2.5 2" className="bb-fade-in" />
            ))}
          {ghostKind === 'all' &&
            p.kind === 'drug' &&
            colonies
              .filter((c) => !isResistantAt(c, growthH))
              .map((c) => (
                <circle key={`g${c.id}`} cx={p.cx + c.u * p.r} cy={p.cy + c.v * p.r} r={rCol * 0.85} fill="none" stroke={PAL.inkSoft} strokeOpacity={0.75} strokeWidth={1.1} strokeDasharray="2 2" className="bb-fade-in" />
              ))}
        </g>
        {ghostKind === 'none' && p.kind === 'drug' && (
          <g className="bb-fade-in">
            <circle cx={p.cx} cy={p.cy} r={p.r * 0.62} fill="none" stroke={PAL.inkSoft} strokeWidth={1.4} strokeDasharray="4 3" />
            <text x={p.cx} y={p.cy + p.r * 0.62 + 12} textAnchor="middle" fontSize={10} fill={PAL.inkSoft} fontStyle="italic">
              predicted: none
            </text>
          </g>
        )}
        {/* glass highlight */}
        <path d={hl(Math.PI * 1.08, Math.PI * 1.38)} fill="none" stroke="#fff" strokeOpacity={0.75} strokeWidth={3} strokeLinecap="round" />
        {/* unknown result in predict mode */}
        {predict && !isMaster && (
          <text x={p.cx} y={p.cy} dy="0.35em" textAnchor="middle" fontSize={Math.round(p.r * 0.42)} fill={PAL.inkSoft} opacity={0.35} fontFamily="var(--font-display)">
            ?
          </text>
        )}
        {/* spot tags */}
        {showSpots &&
          spots.map((s) => {
            if (p.kind === 'master') return tagFor(s.colony, s.n, colonyRadius(s.colony, masterT));
            return tagFor(s.colony, s.n, replicaRadius(s.colony, repH));
          })}
        {focusColony && (
          <circle
            cx={p.cx + focusColony.u * p.r}
            cy={p.cy + focusColony.v * p.r}
            r={Math.max(colonyRadius(focusColony, growthH), 0.5) * rCol + 5}
            fill="none"
            stroke={PAL.forest}
            strokeWidth={2.4}
            className="bb-ring"
          />
        )}
        {/* labels */}
        <text x={p.cx} y={p.cy + p.r + 21} textAnchor="middle" fontSize={13} fontWeight={650} fill={PAL.ink} fontFamily="var(--font-body)">
          {p.title}
          {p.kind === 'drug' && (
            <tspan dx={5} fontSize={10.5} fontWeight={700} fill={PAL.biology}>
              + DRUG
            </tspan>
          )}
        </text>
        <text x={p.cx} y={p.cy + p.r + 37} textAnchor="middle" fontSize={11.5} fill={PAL.muted} fontFamily="var(--font-body)">
          {p.sub}
        </text>
      </g>
    );
  };

  const renderVelvet = () => {
    if (!velvet || velvet.opacity <= 0.001) return null;
    const p = plates[0];
    const rv = p.r * (1 + 0.05 * velvet.lift);
    const imprint = velvet.touched.has(0);
    return (
      <g transform={`translate(${velvet.x.toFixed(1)},${velvet.y.toFixed(1)})`} opacity={velvet.opacity} aria-hidden="true">
        <circle cx={10 * velvet.lift} cy={16 * velvet.lift} r={rv} fill={PAL.soil} opacity={0.1 + 0.12 * velvet.lift} filter={`url(#${uid}-blur)`} />
        <circle r={rv} fill={`url(#${uid}-velvet)`} stroke={PAL.root} strokeWidth={6} />
        <circle r={rv - 3} fill="none" stroke={PAL.rootLight} strokeOpacity={0.6} strokeWidth={1} />
        {imprint &&
          colonies.map((c) => {
            const rr = colonyRadius(c, growthH);
            if (rr < 0.05) return null;
            return <circle key={c.id} cx={c.u * rv} cy={c.v * rv} r={Math.max(1.3, rr * p.r * COLONY_R * 0.65)} fill={PAL.rootLight} opacity={0.55} />;
          })}
        <path d={`M0 ${-rv - 2} l-5.5 -8 h11 z`} fill={PAL.root} />
        <text y={rv * 0.08} textAnchor="middle" fontSize={11} fontWeight={700} letterSpacing="0.12em" fill={PAL.rootLight} opacity={imprint ? 0 : 0.8}>
          VELVET
        </text>
      </g>
    );
  };

  /* ── HTML panels ── */
  const steps = ['Grow', 'Stamp', 'Incubate', 'Compare'];
  const stepIdx = { ready: 0, growing: 0, grown: 1, stamping: 1, stamped: 2, incubating: 2, done: 3 }[phase];
  const primaryLabel = predict
    ? 'Grow master plate'
    : {
        ready: '1 · Grow master plate',
        growing: 'Growing…',
        grown: '2 · Press velvet stamp',
        stamping: 'Stamping…',
        stamped: '3 · Incubate copies',
        incubating: 'Incubating…',
        done: 'Repeat with a new plate',
      }[phase];

  const totalNow = totalCells(colonies, masterT);
  const drugCount = done ? colonies.filter((c) => drugGrowth(dose, isResistantAt(c, growthH)) > 0).length : null;

  return (
    <div className="bb-lab">
      <SimStage
        caption={
          <div className="bb-caption">
            <span className="bb-caption__status" aria-hidden="true">
              {statusText}
            </span>
            <span className="bb-caption__item">
              <svg width="12" height="10" aria-hidden="true">
                <path d="M6 9 L0.5 1 H11.5 Z" fill={PAL.ink} />
              </svg>
              orientation mark
            </span>
            {showSpots && (
              <span className="bb-caption__item">
                <svg width="14" height="14" aria-hidden="true">
                  <circle cx="7" cy="7" r="6.5" fill={PAL.ink} />
                  <text x="7" y="7" dy="0.35em" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff">
                    1
                  </text>
                </svg>
                same spot on every plate
              </span>
            )}
            {ghostKind && (
              <span className="bb-caption__item">
                <svg width="14" height="14" aria-hidden="true">
                  <circle cx="7" cy="7" r="5.5" fill="none" stroke={PAL.inkSoft} strokeWidth="1.4" strokeDasharray="2.5 2" />
                </svg>
                your prediction
              </span>
            )}
            {xray && everDone && (
              <span className="bb-caption__item">
                <svg width="14" height="14" aria-hidden="true">
                  <circle cx="7" cy="7" r="6" fill={PAL.surface} stroke={PAL.root} />
                  <path d={sectorPath(6, -Math.PI / 4, 1.6)} transform="translate(7 7)" fill={PAL.misconception} />
                </svg>
                resistant cells (hidden in a real lab)
              </span>
            )}
          </div>
        }
      >
        <div ref={sceneRef} className="bb-scene">
          <svg
            width={W}
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`Replica plating. ${statusText} ${note}`}
            className={wide ? 'bb-svg' : 'bb-svg bb-svg--narrow'}
          >
            <defs>
              <radialGradient id={`${uid}-agar`} cx="45%" cy="40%" r="70%">
                <stop offset="0%" stopColor={PAL.rootLight} stopOpacity={0.62} />
                <stop offset="100%" stopColor={PAL.root} stopOpacity={0.5} />
              </radialGradient>
              <radialGradient id={`${uid}-agarDrug`} cx="45%" cy="40%" r="70%">
                <stop offset="0%" stopColor={PAL.rootLight} stopOpacity={0.5} />
                <stop offset="70%" stopColor={PAL.biology} stopOpacity={0.22} />
                <stop offset="100%" stopColor={PAL.biology} stopOpacity={0.34} />
              </radialGradient>
              <radialGradient id={`${uid}-col`} cx="38%" cy="35%" r="70%">
                <stop offset="0%" stopColor={PAL.surface} />
                <stop offset="65%" stopColor={PAL.paper} />
                <stop offset="100%" stopColor={PAL.rootLight} />
              </radialGradient>
              <pattern id={`${uid}-velvet`} width="5" height="5" patternUnits="userSpaceOnUse">
                <rect width="5" height="5" fill={PAL.soil2} />
                <circle cx="1.2" cy="1.2" r="0.9" fill={PAL.soil} />
                <circle cx="3.7" cy="3.6" r="0.7" fill={PAL.inkSoft} opacity="0.55" />
              </pattern>
              <filter id={`${uid}-blur`} x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="7" />
              </filter>
            </defs>
            {plates.map(renderPlate)}
            {renderVelvet()}
          </svg>
          {predict && <PredictVeil>{W < 480 ? 'Predict first' : 'Make your prediction first — then run the experiment.'}</PredictVeil>}
        </div>
      </SimStage>

      <ol className="bb-steps" aria-label="Experiment steps">
        {steps.map((s, i) => {
          const state = i < stepIdx || (i === 3 && done) ? 'done' : i === stepIdx ? 'current' : 'todo';
          return (
            <li key={s} className={`bb-steps__item is-${predict ? 'todo' : state}`} aria-current={!predict && state === 'current' ? 'step' : undefined}>
              <span className="bb-steps__dot" aria-hidden="true">
                {!predict && state === 'done' ? '✓' : i + 1}
              </span>
              {s}
            </li>
          );
        })}
      </ol>

      <SimControls>
        <div className="bb-btnrow">
          <SimButton primary onClick={primary} disabled={predict || busy}>
            {primaryLabel}
          </SimButton>
          <SimButton onClick={reset} disabled={predict || busy || phase === 'ready'} title="Start again with the same plate">
            Reset
          </SimButton>
          <SimButton
            onClick={() => {
              auto.current = false;
              setSeed((s) => s + 1);
              anim.current = { clock: 0, stampT: 0, incH: 0 };
              setPhase('ready');
              clearSpot();
              setXray(false);
              setNote('A new master plate: different founder cells in different places.');
            }}
            disabled={predict || busy}
            title="Spread a fresh plate with cells in new random places"
          >
            New plate
          </SimButton>
        </div>
        <SimSlider label="Master growth" value={growthH} min={12} max={36} step={1} onChange={onGrowth} format={(v) => `${v} h`} disabled={predict || busy} />
        <SimSlider
          label="Dose on A & B"
          value={doseIdx}
          min={0}
          max={DOSES.length - 1}
          step={1}
          onChange={onDose}
          format={(i) => `${DOSES[i]} µg/mL`}
          disabled={predict || busy}
        />
        <SimToggle
          label="Hidden genotypes"
          value={xray ? 'show' : 'hide'}
          onChange={(v) => setXray(v === 'show')}
          options={[
            { value: 'hide', label: 'Hide' },
            { value: 'show', label: 'Show' },
          ]}
          disabled={predict || !everDone}
        />
      </SimControls>

      <p className="bb-note" aria-live="polite">
        {predict ? 'Controls unlock after you predict.' : note || 'Start by growing the master plate. No antibiotic is involved yet.'}
      </p>

      <div className="bb-readouts" aria-label="Readouts">
        <Readout label="Clock" value={`${masterT.toFixed(phase === 'growing' ? 1 : 0)} h`} color={PAL.leaf} />
        <Readout label="Cells on master" value={fmtSci(totalNow)} color={PAL.leaf} />
        <Readout label="Grew on A · B" value={drugCount === null ? '— · —' : `${drugCount} · ${drugCount}`} color={PAL.biology} />
        <Readout
          label="Same spots"
          value={drugCount === null ? '—' : drugCount === 0 ? 'none grew' : `${drugCount} of ${drugCount}`}
          color={drugCount ? PAL.forest : PAL.gap}
        />
      </div>

      {showSpots && (
        <div className="bb-card bb-spots">
          <div className="bb-card__title">Trace a spot across the plates</div>
          <div className="bb-spots__row" role="group" aria-label="Highlight a resistant colony's position on every plate">
            {spots.map((s) => (
              <button
                key={s.n}
                type="button"
                className={`bb-spot ${pinnedSpot === s.n ? 'is-on' : ''}`}
                aria-pressed={pinnedSpot === s.n}
                onClick={() => setPinnedSpot((f) => (f === s.n ? null : s.n))}
                onMouseEnter={() => setHoverSpot(s.n)}
                onMouseLeave={() => setHoverSpot(null)}
                onFocus={() => setHoverSpot(s.n)}
                onBlur={() => setHoverSpot(null)}
              >
                Spot {s.n}
              </button>
            ))}
          </div>
          <p className="bb-spots__text">
            {focusColony
              ? `Spot ${focusSpot}: the master colony here never touched streptomycin — yet its cells grew on both drug plates. Its first resistant cell arose ${(focusColony.tMut ?? 0).toFixed(1)} h into growth, ${(growthH - (focusColony.tMut ?? 0)).toFixed(1)} h before any drug.`
              : 'Pick a spot: the crosshairs show it sits at the same place on the master, both drug plates and the control.'}
          </p>
        </div>
      )}

      <div className="bb-panel">
        <div className="bb-card">
          <div className="bb-card__title">When did resistance arise?</div>
          <Timeline
            colonies={colonies}
            growthH={growthH}
            masterT={masterT}
            stamped={phase === 'stamping' || phase === 'stamped' || phase === 'incubating' || done}
            spots={spots}
            reveal={!predict && done && selective && everDone}
            focusSpot={focusSpot}
          />
        </div>
        <div className="bb-card">
          <div className="bb-card__title">Trials</div>
          {trials.length === 0 ? (
            <p className="bb-empty">Each finished copy adds a row. Try a higher dose, a shorter or longer growth time, or a new plate.</p>
          ) : (
            <div className="bb-tablewrap">
              <table className="bb-table">
                <caption className="sr-only">Results of each replica-plating trial</caption>
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Growth</th>
                    <th scope="col">Dose</th>
                    <th scope="col">A</th>
                    <th scope="col">B</th>
                    <th scope="col">Match</th>
                  </tr>
                </thead>
                <tbody>
                  {trials.map((t) => (
                    <tr key={t.n}>
                      <td className="mono">{t.n}</td>
                      <td className="mono">{t.growthH} h</td>
                      <td className="mono">{t.dose}</td>
                      <td className="mono">{t.onA}</td>
                      <td className="mono">{t.onB}</td>
                      <td>{t.selective ? (t.shared === 0 ? 'none grew' : `${t.shared}/${t.onA} ✓`) : 'drug too weak'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="bb-fine">Dose in µg/mL. Ordinary cells stop growing at ≥ {MIC_SUSCEPTIBLE} µg/mL; resistant ones shrug off far more.</p>
        </div>
      </div>
    </div>
  );
}

export const antibioticLab: LabDefinition = {
  id: 'lab.bio.antibiotic',
  domain: 'biology',
  title: 'The velvet stamp',
  tagline: 'Copy one plate of bacteria onto antibiotic plates. Did the drug cause resistance — or reveal it?',
  misconceptionIds: ['bio.mc.mutation-on-demand'],
  setup:
    'In 1952, Joshua and Esther Lederberg let single bacteria grow into colonies on a plate with **no antibiotic**. Then they pressed a velvet pad onto it and stamped it onto fresh plates — two **with the antibiotic streptomycin**, one without — copying every colony to the same spot.',
  prediction: {
    prompt: 'After incubation, where will colonies grow on the two antibiotic plates?',
    options: [
      {
        id: 'same',
        text: 'In a few spots — the same spots on both antibiotic plates, matching particular colonies on the original plate.',
        correct: true,
      },
      {
        id: 'random',
        text: 'In a few spots — but different, random spots on each plate, wherever the drug happened to trigger a mutation.',
        correct: false,
        misconceptionId: 'bio.mc.mutation-on-demand',
      },
      {
        id: 'all',
        text: 'Almost everywhere — each bacterium adjusts to the drug, so most colonies survive, just a little weaker.',
        correct: false,
        misconceptionId: 'bio.mc.individuals-evolve',
      },
      {
        id: 'none',
        text: 'Nowhere — these bacteria had never met the antibiotic, so none of them could be resistant yet.',
        correct: false,
        misconceptionId: 'bio.mc.mutation-on-demand',
      },
    ],
  },
  observeInstructions:
    'Grow the master plate, press the velvet stamp, then incubate the copies and compare the antibiotic plates spot by spot. Then try a higher dose, a different growth time, or a new plate.',
  reveal:
    'Resistant colonies grew in the **same spots on every antibiotic plate**, matching colonies on the original plate — which had never touched the drug. The resistance mutations had **already arisen at random while the bacteria were multiplying**; the antibiotic didn’t create them, it only stopped everything else. A higher dose didn’t make more resistant colonies — more cell divisions did.',
  explainPrompt:
    'Why did the resistant colonies show up in the same places on both antibiotic plates? What does that tell you about when the mutations happened?',
  Simulation: AntibioticSim,
};
