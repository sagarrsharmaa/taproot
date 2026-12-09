/**
 * lab.phys.thrust-cart — confronts phys.mc.force-velocity ("a constant force gives a constant speed").
 * Side view of a fan cart on a frictionless track; camera follows the cart; live v–t graph.
 */
import { useId, useMemo, useRef, useState } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, Readout, SimButton, SimControls, SimSlider, SimStage, SimToggle, useAnimationFrame } from '../shared/SimKit';
import { Arrow, HaloText, Legend, LiveNote, PAL, PaChart, clamp, fmt, niceCeil, useElementWidth, useOnce, useReducedMotion, type ChartSeries } from './a-kit';
import { CART, cartForces, cartGhostPath, cartStart, stepCart, type CartParams, type CartState } from './a-models';

const STROBE_DT = 0.5;
const GHOST_LABEL = 'your prediction';

interface Run {
  id: number;
  params: CartParams;
  state: CartState;
  samples: [number, number][];
  strobe: { t: number; x: number }[];
  nextStrobe: number;
  vBound: number;
}
interface PastRun {
  id: number;
  params: CartParams;
  points: [number, number][];
  vMax: number;
  tOff?: number;
}

function maxSpeed(p: CartParams) {
  let s = cartStart();
  for (let i = 0; i < CART.runTime * 60; i++) s = stepCart(s, 1 / 60, p);
  return s.v;
}

const blocksFor = (m: number) => clamp(Math.round((m - CART.baseMass) / CART.blockMass), 0, 6);

function ThrustCartSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const uid = useId().replace(/:/g, '');
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(760);
  const [F, setF] = useState(0.4);
  const [m, setM] = useState(1);
  const [drag, setDrag] = useState<'off' | 'on'>('off');
  const [running, setRunning] = useState(false);
  const [, setTick] = useState(0);
  const [history, setHistory] = useState<PastRun[]>([]);
  const [note, setNote] = useState('');
  const runRef = useRef<Run | null>(null);
  const idRef = useRef(0);
  const fanAngle = useRef(0);
  const clock = useRef(0);
  const saidDecisive = useRef(false);

  const archive = () => {
    const prev = runRef.current;
    if (prev && prev.samples.length > 2) {
      const vMax = Math.max(...prev.samples.map((p) => p[1]));
      setHistory((h) => [{ id: prev.id, params: prev.params, points: prev.samples, vMax, tOff: prev.state.tOff }, ...h].slice(0, 3));
    }
  };

  const launch = () => {
    if (predict) return;
    archive();
    const params: CartParams = { F, m, drag: drag === 'on' };
    runRef.current = {
      id: ++idRef.current,
      params,
      state: cartStart(),
      samples: [[0, 0]],
      strobe: [{ t: 0, x: 0 }],
      nextStrobe: STROBE_DT,
      vBound: maxSpeed(params),
    };
    saidDecisive.current = false;
    setRunning(true);
    setNote(`Fan on: a steady ${fmt(F, 2)} newton push on a ${fmt(m, 2)} kilogram cart${params.drag ? ', with the drag card fitted' : ''}.`);
  };

  const fanOff = () => {
    const run = runRef.current;
    if (!run || !run.state.fanOn) return;
    run.state = { ...run.state, fanOn: false, tOff: run.state.t };
    run.samples.push([run.state.t, run.state.v]);
    setNote(`Fan off at ${fmt(run.state.t, 1)} seconds. Speed now ${fmt(run.state.v, 2)} metres per second.`);
    setTick((t) => t + 1);
  };

  const reset = () => {
    archive();
    runRef.current = null;
    setRunning(false);
    setTick((t) => t + 1);
    setNote('Cart back at the start.');
  };

  useAnimationFrame(running, (dt) => {
    const run = runRef.current;
    if (!run) return;
    let rem = Math.min(dt, CART.runTime - run.state.t);
    while (rem > 1e-9) {
      const h = Math.min(rem, 1 / 120, Math.max(1e-6, run.nextStrobe - run.state.t));
      run.state = stepCart(run.state, h, run.params);
      rem -= h;
      if (run.state.t >= run.nextStrobe - 1e-9) {
        run.strobe.push({ t: run.nextStrobe, x: run.state.x });
        run.nextStrobe += STROBE_DT;
      }
      const last = run.samples[run.samples.length - 1];
      if (run.state.t - last[0] >= 1 / 60 - 1e-9) run.samples.push([run.state.t, run.state.v]);
    }
    clock.current += dt;
    if (run.state.fanOn) fanAngle.current += dt * 38;
    const s = run.state;
    if (!run.params.drag && s.fanOn && s.t >= 2.5 && !saidDecisive.current) {
      saidDecisive.current = true;
      observed();
      setNote(`After ${fmt(s.t, 1)} seconds of steady push the speed is ${fmt(s.v, 2)} metres per second — and still rising.`);
    }
    if (s.t >= CART.runTime - 1e-9) {
      setRunning(false);
      const a = run.params.F / run.params.m;
      setNote(
        run.params.drag
          ? `Run over. With drag, the speed levelled off near ${fmt(s.v, 2)} metres per second, where drag balanced the thrust.`
          : s.tOff !== undefined
            ? `Run over. After the fan stopped, the speed stayed at ${fmt(s.v, 2)} metres per second.`
            : `Run over. The speed rose by ${fmt(a, 2)} metres per second every second, reaching ${fmt(s.v, 2)}.`,
      );
    }
    setTick((t) => t + 1);
  });

  const run = runRef.current;
  const state = run?.state ?? cartStart();
  const params: CartParams = run?.params ?? { F, m, drag: drag === 'on' };
  const fanRunning = !!run && running && state.fanOn;
  const forces = run ? cartForces(state, params) : { thrust: 0, drag: 0, net: 0, a: 0 };
  const aNominal = params.F / params.m;

  /* ── graph ── */
  const ghost = useMemo(() => cartGhostPath(predictionId, aNominal), [predictionId, aNominal]);
  const previewBound = useMemo(() => maxSpeed({ F, m, drag: drag === 'on' }), [F, m, drag]);
  const vMax = niceCeil(
    Math.max(run?.vBound ?? previewBound, ...history.map((h) => h.vMax), ...(ghost ? ghost.map((g) => g.v) : [0]), 0.5) * 1.08,
  );
  const tNow = run ? state.t : CART.runTime;
  const ghostPts: [number, number][] = ghost ? ghost.filter((g) => g.t <= tNow + 1e-9).map((g) => [g.t, g.v]) : [];
  const runLabel = (p: CartParams) => `${fmt(p.F, 2)} N · ${fmt(p.m, 2)} kg${p.drag ? ' · drag' : ''}`;
  const series: ChartSeries[] = [
    ...history.map((h, i) => ({ id: `h${h.id}`, points: h.points, color: PAL.physics, width: 2, opacity: 0.32 - i * 0.07, endLabel: W >= 420 ? runLabel(h.params) : undefined })),
    { id: 'ghost', points: ghostPts, color: PAL.inkSoft, width: 2.2, dash: '6 5' },
    ...(run ? [{ id: 'now', points: run.samples, color: PAL.physics, width: 3, head: running }] : []),
  ];
  const v1 = run ? sampleV(run.samples, 1) : null;
  const v2 = run ? sampleV(run.samples, 2) : null;
  const showSlope = !!run && !params.drag && state.t >= 2 && (state.tOff === undefined || state.tOff >= 2) && v1 !== null && v2 !== null;

  /* ── scene geometry ── */
  const Vw = W >= 900 ? 4 : W >= 640 ? 3.6 : W >= 420 ? 3 : 2.3;
  const sc = W / Vw;
  const trackY = Math.round(Math.max(118, 0.46 * sc + 66));
  const H = trackY + 46;
  const camX0 = -0.16 * Vw;
  const camX = Math.max(camX0, state.x - 0.42 * Vw);
  const X = (xm: number) => (xm - camX) * sc;
  const L = CART.length * sc;
  const wheelR = Math.max(4, 0.042 * sc);
  const bodyH = Math.max(9, 0.085 * sc);
  const forcePx = clamp(sc * 0.55, 46, 120);
  const velPx = sc * 0.22;
  const cx = X(state.x);
  const geom = cartGeom(cx, trackY, L, wheelR, bodyH, sc);
  const ghostNow = ghost ? ghost[Math.min(ghost.length - 1, Math.round(tNow * 60))] : null;
  const ghostX = ghostNow && run ? X(ghostNow.x) : null;
  const ghostOff = ghostX !== null && ghostX + L / 2 < 0;
  const ghostApart = ghostX !== null && Math.abs(ghostX - cx) > L * 0.9;

  const tickStart = Math.floor((camX - 0.2) * 10);
  const tickEnd = Math.ceil((camX + Vw + 0.2) * 10);
  const ticks: number[] = [];
  for (let i = tickStart; i <= tickEnd; i++) ticks.push(i);
  // Measurement grid on the backdrop (like a video-analysis lab wall), 0.25 m squares.
  const grid: number[] = [];
  for (let k = Math.floor(camX * 4) - 1; k / 4 <= camX + Vw + 0.25; k++) grid.push(k);
  const gridRows: number[] = [];
  for (let y = trackY - 4 - 0.25 * sc; y > 0; y -= 0.25 * sc) gridRows.push(y);

  const vArrow = Math.min(state.v * velPx, W * 0.45);
  const vY = Math.min(geom.ductCY - geom.ductR, params.drag ? geom.bodyY - 0.34 * sc : Infinity) - 12;
  const sceneLabel = `Side view of a fan cart on a frictionless track. The cart is ${fmt(state.x, 2)} metres from the start, moving at ${fmt(state.v, 2)} metres per second. Fan ${state.fanOn && run ? 'on' : 'off'}.`;
  const streakPhase = (k: number) => (reduced ? [0.18, 0.42, 0.66, 0.3][k] : (clock.current * 2.6 + k * 0.27) % 1);

  return (
    <div className="pa-lab">
      <SimStage
        caption={
          <span className="pa-caption">
            <span className="pa-caption__item">
              <svg width="26" height="10" aria-hidden="true">
                <Arrow x1={2} y1={5} x2={24} y2={5} color={PAL.physics} kind="velocity" width={2} />
              </svg>
              velocity
            </span>
            <span className="pa-caption__item">
              <svg width="26" height="12" aria-hidden="true">
                <Arrow x1={2} y1={6} x2={24} y2={6} color={PAL.leaf} width={5} />
              </svg>
              fan’s push (thrust)
            </span>
            {params.drag && (
              <span className="pa-caption__item">
                <svg width="26" height="12" aria-hidden="true">
                  <Arrow x1={24} y1={6} x2={2} y2={6} color={PAL.red} width={5} />
                </svg>
                air drag
              </span>
            )}
            <span className="pa-caption__item">
              <svg width="18" height="12" aria-hidden="true">
                <rect x={1} y={2} width={16} height={6} rx={2} fill={PAL.ink} opacity={0.2} />
              </svg>
              position every ½ s
            </span>
            {ghost && (
              <span className="pa-caption__item">
                <svg width="18" height="12" aria-hidden="true">
                  <rect x={1} y={2} width={16} height={7} rx={2} fill="none" stroke={PAL.inkSoft} strokeWidth={1.4} strokeDasharray="3 2" />
                </svg>
                {GHOST_LABEL}
              </span>
            )}
          </span>
        }
      >
        <div ref={sceneRef} className="pa-scene">
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={sceneLabel}>
            <defs>
              <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={PAL.surface} />
                <stop offset="0.35" stopColor={PAL.lineStrong} />
                <stop offset="1" stopColor={PAL.muted} />
              </linearGradient>
              <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={PAL.physics} />
                <stop offset="1" stopColor={PAL.forest} stopOpacity={0.9} />
              </linearGradient>
            </defs>
            {/* backdrop grid */}
            {grid.map((k) => (
              <line key={k} x1={X(k / 4)} x2={X(k / 4)} y1={0} y2={trackY - 4} stroke={PAL.line} strokeWidth={k % 4 === 0 ? 1.4 : 0.8} opacity={k % 4 === 0 ? 0.9 : 0.6} />
            ))}
            {gridRows.map((y, i) => (
              <line key={`r${i}`} x1={0} x2={W} y1={y} y2={y} stroke={PAL.line} strokeWidth={0.8} opacity={0.6} />
            ))}
            <line x1={0} x2={W} y1={trackY - 4} y2={trackY - 4} stroke={PAL.line} strokeWidth={1} />
            {/* bench */}
            <rect x={0} y={trackY + 12} width={W} height={H - trackY - 12} fill={PAL.rootLight} opacity={0.35} />
            <line x1={0} x2={W} y1={trackY + 12} y2={trackY + 12} stroke={PAL.root} strokeWidth={1} opacity={0.5} />
            {/* track beam */}
            <rect x={0} y={trackY} width={W} height={12} fill={`url(#${uid}-beam)`} />
            <line x1={0} x2={W} y1={trackY + 0.5} y2={trackY + 0.5} stroke={PAL.inkSoft} strokeWidth={1} />
            {ticks.map((i) => {
              const major = i % 10 === 0;
              const mid = i % 5 === 0;
              const x = X(i / 10);
              return (
                <g key={i}>
                  <line x1={x} x2={x} y1={trackY + 1} y2={trackY + (major ? 11 : mid ? 8 : 4)} stroke={PAL.ink} strokeWidth={major ? 1.4 : 1} opacity={major ? 0.7 : 0.4} />
                  {major && (
                    <text x={x} y={trackY + 28} fontSize={11} textAnchor="middle" fill={PAL.inkSoft} fontFamily="var(--font-mono)">
                      {i / 10} m
                    </text>
                  )}
                </g>
              );
            })}
            {/* start flag */}
            <g transform={`translate(${X(0)} ${trackY})`}>
              <line x1={0} x2={0} y1={0} y2={-Math.max(34, 0.32 * sc)} stroke={PAL.inkSoft} strokeWidth={1.5} />
              <path d={`M0 ${-Math.max(34, 0.32 * sc)} l14 4 l-14 4 z`} fill={PAL.leaf} />
            </g>

            {/* strobe silhouettes */}
            {(run?.strobe ?? []).map((p) => {
              const sx = X(p.x);
              if (Math.abs(sx - cx) < L * 0.35 || sx < -L || sx > W + L) return null;
              const g = cartGeom(sx, trackY, L, wheelR, bodyH, sc);
              return (
                <g key={p.t} opacity={0.12}>
                  <rect x={g.bodyX} y={g.bodyY} width={L} height={bodyH} rx={bodyH * 0.35} fill={PAL.ink} />
                  <circle cx={g.w1} cy={g.wy} r={wheelR} fill={PAL.ink} />
                  <circle cx={g.w2} cy={g.wy} r={wheelR} fill={PAL.ink} />
                </g>
              );
            })}
            {(run?.strobe ?? []).map((p) => {
              const sx = X(p.x);
              if (!Number.isInteger(p.t) || p.t === 0 || Math.abs(sx - cx) < L * 0.6 || sx < (ghostOff ? 150 : 0) || sx > W) return null;
              return (
                <text key={`l${p.t}`} x={sx} y={trackY - bodyH - wheelR * 2 - 8} fontSize={10.5} textAnchor="middle" fill={PAL.muted} fontFamily="var(--font-mono)">
                  {p.t} s
                </text>
              );
            })}

            {/* prediction ghost */}
            {ghostX !== null && !ghostOff && (
              <g>
                <CartOutline g={cartGeom(ghostX, trackY, L, wheelR, bodyH, sc)} L={L} bodyH={bodyH} wheelR={wheelR} />
                {ghostApart && (
                  <HaloText x={ghostX} y={trackY - bodyH - wheelR * 2 - 22} size={10.5} color={PAL.inkSoft}>
                    {GHOST_LABEL}
                  </HaloText>
                )}
              </g>
            )}
            {ghostOff && ghostNow && (
              <g>
                <path d="M8 22 l10 -7 v14 z" fill={PAL.inkSoft} />
                <HaloText x={22} y={18} size={10.5} color={PAL.inkSoft} anchor="start">
                  {GHOST_LABEL}
                </HaloText>
                <HaloText x={22} y={32} size={10.5} color={PAL.inkSoft} anchor="start" mono weight={500}>
                  {fmt(state.x - ghostNow.x, 1)} m behind
                </HaloText>
              </g>
            )}

            {/* air streaks */}
            {fanRunning &&
              [0, 1, 2, 3].map((k) => {
                const ph = streakPhase(k);
                const x0 = geom.ductX - 4 - ph * 0.55 * sc;
                const y = geom.ductCY + (k - 1.5) * geom.ductR * 0.42;
                return (
                  <line
                    key={k}
                    x1={x0}
                    x2={x0 - 0.1 * sc}
                    y1={y}
                    y2={y}
                    stroke={PAL.physics}
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    opacity={(1 - ph) * 0.55}
                  />
                );
              })}

            {/* the cart */}
            <g>
              <ellipse cx={cx} cy={trackY + 1} rx={L * 0.55} ry={2.5} fill={PAL.soil} opacity={0.18} />
              {/* fan post + duct */}
              <rect x={geom.ductCX - 2.5} y={geom.ductCY} width={5} height={geom.bodyY - geom.ductCY + 1} rx={1.5} fill={PAL.inkSoft} />
              <rect x={geom.ductX + geom.ductW - 2} y={geom.ductCY - geom.ductR * 0.32} width={geom.ductR * 0.45} height={geom.ductR * 0.64} rx={geom.ductR * 0.18} fill={PAL.inkSoft} />
              <rect x={geom.ductX} y={geom.ductCY - geom.ductR} width={geom.ductW} height={geom.ductR * 2} rx={geom.ductR * 0.22} fill={PAL.forest} />
              <rect x={geom.ductX + 2} y={geom.ductCY - geom.ductR + 2} width={geom.ductW - 4} height={Math.max(1.5, geom.ductR * 0.16)} rx={1} fill="#ffffff" opacity={0.2} />
              <ellipse cx={geom.ductX} cy={geom.ductCY} rx={geom.ductR * 0.3} ry={geom.ductR} fill={PAL.ink} stroke={PAL.forest} strokeWidth={1.5} />
              {reduced && fanRunning ? (
                <ellipse cx={geom.ductX} cy={geom.ductCY} rx={geom.ductR * 0.24} ry={geom.ductR * 0.86} fill={PAL.leafLight} opacity={0.4} />
              ) : (
                [0, 1, 2].map((k) => {
                  const th = fanAngle.current + (k * 2 * Math.PI) / 3;
                  return (
                    <line
                      key={k}
                      x1={geom.ductX}
                      y1={geom.ductCY}
                      x2={geom.ductX + Math.sin(th) * geom.ductR * 0.24}
                      y2={geom.ductCY + Math.cos(th) * geom.ductR * 0.86}
                      stroke={PAL.leafLight}
                      strokeWidth={Math.max(2, geom.ductR * 0.2)}
                      strokeLinecap="round"
                      opacity={fanRunning ? 0.8 : 0.95}
                    />
                  );
                })
              )}
              <circle cx={geom.ductX} cy={geom.ductCY} r={Math.max(1.5, geom.ductR * 0.12)} fill={PAL.root} />
              {/* drag card */}
              {params.drag && (
                <g>
                  <rect x={geom.bodyX + L - 0.06 * sc} y={geom.bodyY - 0.2 * sc} width={3} height={0.2 * sc} fill={PAL.inkSoft} />
                  <rect x={geom.bodyX + L - 0.07 * sc} y={geom.bodyY - 0.34 * sc} width={Math.max(4, 0.025 * sc)} height={0.3 * sc} rx={2} fill={PAL.surface} stroke={PAL.red} strokeWidth={1.5} />
                </g>
              )}
              {/* body */}
              <rect x={geom.bodyX} y={geom.bodyY} width={L} height={bodyH} rx={bodyH * 0.35} fill={`url(#${uid}-body)`} />
              <rect x={geom.bodyX + 3} y={geom.bodyY + 2} width={L - 6} height={Math.max(1.5, bodyH * 0.18)} rx={1} fill="#ffffff" opacity={0.28} />
              {/* mass blocks */}
              {Array.from({ length: blocksFor(params.m) }, (_, i) => {
                const col = i % 3;
                const row = Math.floor(i / 3);
                const bw = 0.085 * sc;
                const bh = Math.max(5, 0.04 * sc);
                return (
                  <rect
                    key={i}
                    x={geom.bodyX + L * 0.38 + col * (bw + 2)}
                    y={geom.bodyY - (row + 1) * (bh + 1.5)}
                    width={bw}
                    height={bh}
                    rx={1.5}
                    fill={row ? PAL.forest : PAL.soil}
                    stroke={PAL.surface}
                    strokeWidth={0.8}
                  />
                );
              })}
              {/* wheels */}
              {[geom.w1, geom.w2].map((wx, i) => (
                <g key={i} transform={`translate(${wx} ${geom.wy}) rotate(${((state.x / (0.042)) * 180) / Math.PI})`}>
                  <circle r={wheelR} fill={PAL.ink} />
                  <circle r={wheelR * 0.55} fill={PAL.inkSoft} />
                  <line x1={-wheelR * 0.55} x2={wheelR * 0.55} y1={0} y2={0} stroke={PAL.surface} strokeWidth={1.2} />
                </g>
              ))}
              {W >= 420 && (
                <HaloText x={geom.bodyX + L * 0.38 + 0.13 * sc} y={geom.bodyY - (blocksFor(params.m) > 3 ? 2 : blocksFor(params.m) > 0 ? 1 : 0) * (Math.max(5, 0.04 * sc) + 1.5) - 6} size={10.5} color={PAL.ink} mono weight={600}>
                  {fmt(params.m, 2)} kg
                </HaloText>
              )}
            </g>

            {/* forces & velocity */}
            {forces.thrust > 0 && (
              <>
                <Arrow x1={geom.bodyX + L + 3} y1={geom.bodyY + bodyH / 2} x2={geom.bodyX + L + 3 + forces.thrust * forcePx} y2={geom.bodyY + bodyH / 2} color={PAL.leaf} />
                <HaloText x={geom.bodyX + L + 6 + forces.thrust * forcePx} y={geom.bodyY + bodyH / 2 + 4} size={11} color={PAL.leaf} anchor="start" mono>
                  {fmt(forces.thrust, 2)} N
                </HaloText>
              </>
            )}
            {forces.drag > 0.004 && (
              <>
                <Arrow x1={geom.bodyX - 3} y1={geom.bodyY + bodyH / 2} x2={geom.bodyX - 3 - forces.drag * forcePx} y2={geom.bodyY + bodyH / 2} color={PAL.red} />
                <HaloText x={geom.bodyX - 6 - forces.drag * forcePx} y={geom.bodyY + bodyH / 2 + 4} size={11} color={PAL.red} anchor="end" mono>
                  {fmt(forces.drag, 2)} N
                </HaloText>
              </>
            )}
            {state.v > 0.005 && (
              <>
                <Arrow x1={cx} y1={vY} x2={cx + Math.max(8, vArrow)} y2={vY} color={PAL.physics} kind="velocity" />
                <HaloText x={cx + Math.max(8, vArrow) + 8} y={vY + 4} size={11.5} color={PAL.physics} anchor="start" mono>
                  {fmt(state.v, 2)} m/s{vArrow >= W * 0.45 - 0.5 ? ' »' : ''}
                </HaloText>
              </>
            )}
            {run && !state.fanOn && W >= 420 && (
              <HaloText x={geom.ductX} y={geom.ductCY - geom.ductR - 28} size={11} color={PAL.inkSoft}>
                fan off
              </HaloText>
            )}
          </svg>
        </div>
        {predict && <PredictVeil />}
      </SimStage>

      <SimControls>
        <div className="pa-btnrow">
          <SimButton primary onClick={launch} disabled={predict || running} title={predict ? 'Make your prediction first' : 'Switch the fan on and release the cart'}>
            {run && !running ? 'Launch again' : 'Launch'}
          </SimButton>
          <SimButton onClick={fanOff} disabled={!fanRunning} title="Switch the fan off mid-run">
            Fan off
          </SimButton>
          <SimButton onClick={reset} disabled={predict || !run}>
            Reset
          </SimButton>
        </div>
        <SimSlider label="Fan thrust" value={F} min={0.1} max={1} step={0.05} onChange={setF} format={(v) => `${fmt(v, 2)} N`} disabled={predict || running} />
        <SimSlider label="Cart mass" value={m} min={0.5} max={2} step={0.25} onChange={setM} format={(v) => `${fmt(v, 2)} kg`} disabled={predict || running} />
        {!predict && (
          <SimToggle
            label="Air drag"
            value={drag}
            onChange={(v) => setDrag(v as 'off' | 'on')}
            options={[
              { value: 'off', label: 'None' },
              { value: 'on', label: 'Drag card' },
            ]}
            disabled={running}
          />
        )}
      </SimControls>

      <div className="pa-panel">
        <div className="pa-card">
          <div className="pa-card__head">
            <h4 className="pa-card__title">Speed vs. time</h4>
            <button type="button" className="pa-linkbtn" onClick={() => setHistory([])} disabled={history.length === 0}>
              Clear earlier runs
            </button>
          </div>
          <PaChart
            ariaLabel={`Graph of the cart's speed against time.${run ? ` Speed ${fmt(state.v, 2)} metres per second at ${fmt(state.t, 1)} seconds.` : ''}`}
            height={W < 420 ? 170 : 210}
            x={{ max: CART.runTime, label: 'time (s)', ticks: [0, 1, 2, 3, 4, 5] }}
            y={{ max: vMax, label: 'speed (m/s)' }}
            series={series}
            empty={predict ? 'What will the speed do while the fan keeps pushing?' : 'Press Launch to record the cart’s speed.'}
            overlay={(sx, sy) => (
              <>
                {showSlope && v1 !== null && v2 !== null && (
                  <g>
                    <path d={`M${sx(1)} ${sy(v1)} H${sx(2)} V${sy(v2)}`} fill="none" stroke={PAL.leaf} strokeWidth={1.8} strokeDasharray="4 3" />
                    <HaloText x={sx(1.5)} y={sy(v1) + 14} size={10.5} color={PAL.leaf}>
                      1 s
                    </HaloText>
                    <HaloText x={sx(2) + 5} y={(sy(v1) + sy(v2)) / 2 + 4} size={10.5} color={PAL.leaf} anchor="start" mono>
                      +{fmt(v2 - v1, 2)} m/s
                    </HaloText>
                  </g>
                )}
                {run?.state.tOff !== undefined && (
                  <g>
                    <line x1={sx(run.state.tOff)} x2={sx(run.state.tOff)} y1={sy(vMax)} y2={sy(0)} stroke={PAL.inkSoft} strokeDasharray="2 3" strokeWidth={1.2} />
                    <HaloText x={sx(run.state.tOff) + 4} y={sy(vMax) + 12} size={10.5} color={PAL.inkSoft} anchor="start">
                      fan off
                    </HaloText>
                  </g>
                )}
              </>
            )}
          />
          <Legend
            items={[
              { label: 'this run', color: PAL.physics },
              ...(history.length ? [{ label: 'earlier runs', color: PAL.physics, faded: true }] : []),
              ...(ghost ? [{ label: GHOST_LABEL, color: PAL.inkSoft, dash: true }] : []),
            ]}
          />
          {run && !running && (
            <p className="pa-finding">
              {params.drag ? (
                <>
                  <b>With drag, the speed levels off</b> once the backward drag grows to match the thrust — then the net force is zero and the speed stops changing. That’s why a steady push in everyday life often <i>looks</i> like steady speed.
                </>
              ) : state.tOff !== undefined ? (
                <>
                  <b>Fan on → speed climbs. Fan off → speed stays put</b> at {fmt(state.v, 2)} m/s. A force changes the speed; no force, no change.
                </>
              ) : (
                <>
                  <b>A steady push gave a steady rise:</b> +{fmt(aNominal, 2)} m/s every second, all the way to {fmt(state.v, 2)} m/s. The force sets the <i>acceleration</i>, not the speed.
                </>
              )}
            </p>
          )}
        </div>
        <div className="pa-readouts" aria-label="Live readouts">
          <div className="pa-eq" aria-label={`Net force ${fmt(forces.net, 2)} newtons divided by mass ${fmt(params.m, 2)} kilograms equals acceleration ${predict ? 'unknown' : `${fmt(forces.a, 2)} metres per second squared`}`}>
            <span className="pa-eq__term">
              <small>net force</small>
              <b style={{ color: 'var(--leaf)' }}>{fmt(run ? forces.net : params.F, 2)} N</b>
            </span>
            <span className="pa-eq__op" aria-hidden="true">
              ÷
            </span>
            <span className="pa-eq__term">
              <small>mass</small>
              <b>{fmt(params.m, 2)} kg</b>
            </span>
            <span className="pa-eq__op" aria-hidden="true">
              =
            </span>
            <span className="pa-eq__term">
              <small>acceleration</small>
              <b style={{ color: 'var(--d-physics)' }}>{predict ? '?' : `${fmt(run ? forces.a : aNominal, 2)} m/s²`}</b>
            </span>
          </div>
          <Readout label="Time" value={`${fmt(state.t, 2)} s`} color="var(--ink-soft)" />
          <Readout label="Speed" value={`${fmt(state.v, 2)} m/s`} color="var(--d-physics)" />
          <Readout label="Distance" value={`${fmt(state.x, 2)} m`} color="var(--ink-soft)" />
          <Readout label="Thrust" value={`${fmt(run ? forces.thrust : 0, 2)} N`} color="var(--leaf)" />
          {params.drag && <Readout label="Drag" value={`${fmt(forces.drag, 2)} N`} color="var(--c-misconception)" />}
        </div>
      </div>
      <LiveNote text={note} />
    </div>
  );
}

function sampleV(samples: [number, number][], t: number): number | null {
  for (let i = 1; i < samples.length; i++) {
    if (samples[i][0] >= t) {
      const [t0, v0] = samples[i - 1];
      const [t1, v1] = samples[i];
      return t1 > t0 ? v0 + ((v1 - v0) * (t - t0)) / (t1 - t0) : v1;
    }
  }
  return null;
}

interface Geom {
  bodyX: number;
  bodyY: number;
  w1: number;
  w2: number;
  wy: number;
  ductX: number;
  ductW: number;
  ductCX: number;
  ductCY: number;
  ductR: number;
}

function cartGeom(cx: number, trackY: number, L: number, wheelR: number, bodyH: number, sc: number): Geom {
  const wy = trackY - wheelR;
  const bodyY = wy - bodyH * 0.55;
  const ductR = Math.max(9, 0.11 * sc);
  const ductW = Math.max(10, 0.1 * sc);
  const ductX = cx - L / 2 + 0.02 * sc;
  return {
    bodyX: cx - L / 2,
    bodyY,
    w1: cx - L * 0.3,
    w2: cx + L * 0.3,
    wy,
    ductX,
    ductW,
    ductCX: ductX + ductW / 2,
    ductCY: bodyY - Math.max(6, 0.05 * sc) - ductR,
    ductR,
  };
}

function CartOutline({ g, L, bodyH, wheelR }: { g: Geom; L: number; bodyH: number; wheelR: number }) {
  return (
    <g fill="none" stroke={PAL.inkSoft} strokeWidth={1.6} strokeDasharray="4 3">
      <rect x={g.bodyX} y={g.bodyY} width={L} height={bodyH} rx={bodyH * 0.35} />
      <rect x={g.ductX} y={g.ductCY - g.ductR} width={g.ductW} height={g.ductR * 2} rx={g.ductR * 0.25} />
      <circle cx={g.w1} cy={g.wy} r={wheelR} />
      <circle cx={g.w2} cy={g.wy} r={wheelR} />
    </g>
  );
}

export const thrustCartLab: LabDefinition = {
  id: 'lab.phys.thrust-cart',
  domain: 'physics',
  title: 'The fan cart',
  tagline: 'A steady push on a frictionless track. Does a steady push mean a steady speed?',
  misconceptionIds: ['phys.mc.force-velocity'],
  setup:
    'A cart with a fan on top sits on a frictionless track. The fan blows air backwards, so the air pushes the cart forwards with a **steady, constant force**. You can set the size of that force and the mass of the cart.',
  prediction: {
    prompt: 'While the fan keeps pushing with the same steady force, what happens to the cart’s speed?',
    options: [
      { id: 'levels-off', text: 'It quickly reaches a speed that matches the push, then stays at that speed.', correct: false, misconceptionId: 'phys.mc.force-velocity' },
      { id: 'steady-rise', text: 'It keeps increasing at a steady rate — the same gain in speed every second.', correct: true },
      { id: 'rise-fall', text: 'It rises at first, then drops off as the push gets used up.', correct: false, misconceptionId: 'phys.mc.impetus' },
    ],
  },
  observeInstructions:
    'Launch the cart and watch the speed–time graph while the fan runs. Then try a bigger force or a heavier cart — and switch the fan off partway through a run.',
  reveal:
    'The speed climbs in a straight line for as long as the fan pushes: **a constant net force causes a constant acceleration, not a constant speed** (a = F/m). Double the force and the line is twice as steep; double the mass and it is half as steep. Switch the fan off and the line goes flat — with no net force, the cart simply keeps the speed it has. In everyday life a steady push often gives a steady speed only because friction or drag pushes back just as hard, making the net force zero.',
  explainPrompt: 'Why does a steady push make the cart go faster and faster, instead of moving at one steady speed?',
  Simulation: ThrustCartSim,
};
