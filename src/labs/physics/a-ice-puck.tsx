/**
 * lab.phys.ice-puck — confronts phys.mc.impetus ("motion needs a force; the push wears off").
 * Top-down rink. One shove, then the stick lets go. Friction is a slider; speed–time graph is live.
 */
import { useId, useMemo, useRef, useState } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, Readout, SimButton, SimControls, SimSlider, SimStage, useAnimationFrame } from '../shared/SimKit';
import { Arrow, HaloText, Legend, LiveNote, PAL, PaChart, clamp, fmt, niceCeil, useElementWidth, useOnce, useReducedMotion, type ChartSeries } from './a-kit';
import { PUCK, puckForces, puckGhost, puckLaunch, puckReady, simulatePuck, stepPuck, type PuckParams, type PuckState } from './a-models';

const STROBE_DT = 0.25;
const BOARD_L = -2.4;
const BOARD_R = 26.2;
const HALF_W = 3.6;
const GHOST_LABEL = 'your prediction';

interface Run {
  id: number;
  params: PuckParams;
  state: PuckState;
  samples: [number, number][];
  strobe: { t: number; x: number }[];
  nextStrobe: number;
  duration: number;
}
interface PastRun {
  id: number;
  params: PuckParams;
  points: [number, number][];
  duration: number;
}

export function surfaceName(mu: number) {
  if (mu === 0) return 'perfect ice';
  if (mu <= 0.04) return 'real ice';
  if (mu <= 0.14) return 'smooth floor';
  return 'rough floor';
}

function advance(run: Run, dt: number) {
  let rem = dt;
  while (rem > 1e-9 && run.state.phase !== 'stopped') {
    const h = Math.min(rem, 1 / 120, Math.max(1e-6, run.nextStrobe - run.state.t));
    const before = run.state.phase;
    run.state = stepPuck(run.state, h, run.params);
    rem -= h;
    if (run.state.t >= run.nextStrobe - 1e-9) {
      run.strobe.push({ t: run.nextStrobe, x: run.state.x });
      run.nextStrobe += STROBE_DT;
    }
    const last = run.samples[run.samples.length - 1];
    if (run.state.t - last[0] >= 1 / 60 - 1e-9 || run.state.phase !== before) run.samples.push([run.state.t, run.state.v]);
  }
}

function finishText(run: Run): string {
  const { state, params } = run;
  if (state.stoppedBy === 'net') {
    return params.mu === 0
      ? `Goal! On perfect ice the puck kept ${fmt(params.v0, 1)} m/s the whole way — its speed only changed when the net pushed back.`
      : `Goal! Friction slowed the puck, but it still reached the net.`;
  }
  return `Friction stopped the puck after ${fmt(state.x, 1)} m and ${fmt(state.t, 1)} s.`;
}

function IcePuckSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(760);
  const uid = useId().replace(/:/g, '');
  const [mu, setMu] = useState(0);
  const [v0, setV0] = useState(4);
  const [running, setRunning] = useState(false);
  const [, setTick] = useState(0);
  const [history, setHistory] = useState<PastRun[]>([]);
  const [note, setNote] = useState('');
  const runRef = useRef<Run | null>(null);
  const idRef = useRef(0);
  const said2s = useRef(false);

  const archive = () => {
    const prev = runRef.current;
    if (prev && prev.samples.length > 2) {
      setHistory((h) => [{ id: prev.id, params: prev.params, points: prev.samples, duration: prev.state.t }, ...h].slice(0, 3));
    }
  };

  const shove = () => {
    if (predict) return;
    archive();
    const params = { v0, mu };
    runRef.current = {
      id: ++idRef.current,
      params,
      state: puckLaunch(),
      samples: [[0, 0]],
      strobe: [{ t: 0, x: 0 }],
      nextStrobe: STROBE_DT,
      duration: simulatePuck(params).duration,
    };
    said2s.current = false;
    setRunning(true);
    setNote(`Shove! The puck leaves the stick at ${fmt(v0, 1)} metres per second on ${surfaceName(mu)}.`);
  };

  const reset = () => {
    archive();
    runRef.current = null;
    setRunning(false);
    setTick((t) => t + 1);
    setNote('Puck back on the start spot.');
  };

  useAnimationFrame(running, (dt) => {
    const run = runRef.current;
    if (!run) return;
    advance(run, dt);
    const s = run.state;
    if (run.params.mu === 0 && s.t - PUCK.shoveTime >= 2 && !said2s.current) {
      said2s.current = true;
      observed();
      setNote(`Two seconds after the stick let go, the puck is still sliding at ${fmt(s.v, 2)} metres per second.`);
    }
    if (s.phase === 'stopped') {
      setRunning(false);
      setNote(finishText(run));
    }
    setTick((t) => t + 1);
  });

  const run = runRef.current;
  const state = run?.state ?? puckReady();
  const params: PuckParams = run?.params ?? { v0, mu };
  const forces = puckForces(state, params);

  /* ── graph ── */
  const ghostApplies = params.mu === 0 && !!predictionId && puckGhost(predictionId, params.v0, 0) !== null;
  const previewDuration = useMemo(() => simulatePuck({ v0, mu }).duration, [v0, mu]);
  const tMax = niceCeil(Math.max(run?.duration ?? previewDuration, ...history.map((h) => h.duration), 3));
  const vMax = niceCeil(Math.max(params.v0, ...history.map((h) => h.params.v0), 2) * 1.12);
  const ghostEnd = run ? state.t : tMax;
  const ghostPts: [number, number][] = [];
  if (ghostApplies) {
    for (let t = 0; t <= ghostEnd + 1e-9; t += 1 / 30) {
      const g = puckGhost(predictionId, params.v0, t);
      if (!g) break;
      ghostPts.push([t, g.v]);
    }
  }
  const series: ChartSeries[] = [
    ...history.map((h, i) => ({
      id: `h${h.id}`,
      points: h.points,
      color: PAL.physics,
      width: 2,
      opacity: 0.32 - i * 0.07,
      endLabel: `μ ${fmt(h.params.mu, 2)}`,
    })),
    { id: 'ghost', points: ghostPts, color: PAL.inkSoft, width: 2.2, dash: '6 5' },
    ...(run ? [{ id: 'now', points: run.samples, color: PAL.physics, width: 3, head: running, endLabel: running ? undefined : `μ ${fmt(params.mu, 2)}` }] : []),
  ];

  const finding = (() => {
    if (!run || running) return null;
    if (run.params.mu === 0) {
      return (
        <>
          <b>
            Speed after the stick let go: {fmt(run.params.v0, 2)} m/s → still {fmt(run.params.v0, 2)} m/s.
          </b>{' '}
          No force acted, so nothing changed — until the net pushed back.
        </>
      );
    }
    const fr = run.params.mu * PUCK.mass * 9.81;
    return (
      <>
        <b>
          Friction ({fmt(fr, 2)} N, pointing backwards) brought the speed down steadily
          {run.state.stoppedBy === 'friction' ? ` to zero in ${fmt(run.state.t - PUCK.shoveTime, 1)} s` : ''}.
        </b>{' '}
        Rougher surface → bigger backward force → steeper slope.
      </>
    );
  })();

  /* ── scene geometry ── */
  // Wide screens show the whole rink; narrow screens zoom in and follow the puck.
  const padX = 6;
  const padT = 8;
  const rinkLen = BOARD_R - BOARD_L;
  const viewLen = Math.min(rinkLen, (W - 2 * padX) / 21);
  const sc = (W - 2 * padX) / viewLen;
  const follow = viewLen < rinkLen - 0.01;
  const camL = follow ? clamp(state.x - 0.36 * viewLen, BOARD_L, BOARD_R - viewLen) : BOARD_L;
  const H = Math.round(padT + 2 * HALF_W * sc + 22);
  const X = (m: number) => padX + (m - camL) * sc;
  const Y = (m: number) => padT + (m + HALF_W) * sc;
  const rp = clamp(0.33 * sc, 6, 13);
  const rpW = rp / sc;
  const corner = 2.2 * sc;
  const roughOpacity = clamp(params.mu / 0.3, 0, 1) * 0.9;
  const wide = W >= 520;
  const rulerMarks = Array.from({ length: 25 }, (_, i) => i);

  // Stick: rides with the puck during the shove, follows through, then lifts away.
  const tau = PUCK.shoveTime;
  const xRelease = 0.5 * params.v0 * tau;
  let xb: number;
  let lift = 0;
  if (state.phase === 'ready') xb = -rpW - 0.07;
  else if (state.phase === 'shove') xb = state.x - rpW - 0.07;
  else {
    const u = state.t - tau;
    const T = 0.3;
    const through = u < T ? params.v0 * (u - (u * u) / (2 * T)) : (params.v0 * T) / 2;
    xb = xRelease - rpW - 0.07 + through;
    lift = clamp((u - 0.12) / 0.4, 0, 1);
  }
  const ghost = ghostApplies ? puckGhost(predictionId, params.v0, run ? state.t : 0) : null;
  const ghostApart = ghost ? Math.abs(X(ghost.x) - X(state.x)) > rp * 3 : false;
  const inNet = state.phase === 'net' || state.stoppedBy === 'net';
  const bulge = inNet ? clamp(state.x - PUCK.goalLine - 0.15, 0, 0.6) * 0.9 : 0;
  const fLen = (F: number) => Math.min(rp * 6, (8 + 14 * Math.sqrt(F / 0.05)) * clamp(sc / 30, 0.55, 1.25));
  const px = X(state.x);
  const py = Y(0);
  const rulerStep = sc < 16 ? 8 : 4;

  const sceneLabel = `Top-down view of an ice rink. A puck sits ${fmt(state.x, 1)} metres from the start spot, moving at ${fmt(state.v, 2)} metres per second. Surface: ${surfaceName(params.mu)}.`;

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
              push from stick
            </span>
            <span className="pa-caption__item">
              <svg width="26" height="12" aria-hidden="true">
                <Arrow x1={24} y1={6} x2={2} y2={6} color={PAL.red} width={5} />
              </svg>
              friction / net
            </span>
            <span className="pa-caption__item">
              <svg width="14" height="14" aria-hidden="true">
                <circle cx={7} cy={7} r={5} fill={PAL.ink} opacity={0.2} />
              </svg>
              position every ¼ s
            </span>
            {ghostApplies && (
              <span className="pa-caption__item">
                <svg width="14" height="14" aria-hidden="true">
                  <circle cx={7} cy={7} r={5} fill="none" stroke={PAL.inkSoft} strokeWidth={1.6} strokeDasharray="3 2" />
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
              <clipPath id={`${uid}-clip`}>
                <rect x={X(BOARD_L)} y={Y(-HALF_W)} width={(BOARD_R - BOARD_L) * sc} height={2 * HALF_W * sc} rx={corner} />
              </clipPath>
              <linearGradient id={`${uid}-ice`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={PAL.physics} stopOpacity={0.04} />
                <stop offset="1" stopColor={PAL.physics} stopOpacity={0.13} />
              </linearGradient>
              <pattern id={`${uid}-rough`} width="9" height="9" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="3" r="1" fill={PAL.root} />
                <circle cx="6.5" cy="7" r="0.8" fill={PAL.soil} opacity="0.6" />
                <circle cx="7" cy="1.6" r="0.7" fill={PAL.root} opacity="0.8" />
                <path d="M0 8.5 L3 6.5" stroke={PAL.root} strokeWidth="0.6" opacity="0.7" />
              </pattern>
              <pattern id={`${uid}-mesh`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="5" stroke={PAL.inkSoft} strokeWidth="0.7" opacity="0.55" />
                <line x1="0" y1="0" x2="5" y2="0" stroke={PAL.inkSoft} strokeWidth="0.7" opacity="0.55" />
              </pattern>
              <radialGradient id={`${uid}-puck`} cx="0.38" cy="0.32" r="0.75">
                <stop offset="0" stopColor={PAL.inkSoft} />
                <stop offset="0.7" stopColor={PAL.ink} />
              </radialGradient>
            </defs>

            {/* boards shadow + ice */}
            <rect x={X(BOARD_L)} y={Y(-HALF_W) + 4} width={(BOARD_R - BOARD_L) * sc} height={2 * HALF_W * sc} rx={corner} fill={PAL.soil} opacity={0.1} />
            <rect x={X(BOARD_L)} y={Y(-HALF_W)} width={(BOARD_R - BOARD_L) * sc} height={2 * HALF_W * sc} rx={corner} fill={PAL.surface} />
            <g clipPath={`url(#${uid}-clip)`}>
              <rect x={X(BOARD_L)} y={Y(-HALF_W)} width={(BOARD_R - BOARD_L) * sc} height={2 * HALF_W * sc} fill={`url(#${uid}-ice)`} />
              {/* static sheen */}
              {[2, 9.5, 17].map((m) => (
                <polygon
                  key={m}
                  points={`${X(m)},${Y(-HALF_W)} ${X(m + 2.4)},${Y(-HALF_W)} ${X(m + 0.4)},${Y(HALF_W)} ${X(m - 2)},${Y(HALF_W)}`}
                  fill="#ffffff"
                  opacity={0.45 * (1 - roughOpacity)}
                />
              ))}
              <rect x={X(BOARD_L)} y={Y(-HALF_W)} width={(BOARD_R - BOARD_L) * sc} height={2 * HALF_W * sc} fill={`url(#${uid}-rough)`} opacity={roughOpacity} />
              {/* markings */}
              <rect x={X(12) - 0.15 * sc} y={Y(-HALF_W)} width={Math.max(2, 0.3 * sc)} height={2 * HALF_W * sc} fill={PAL.red} opacity={0.55} />
              {[7.5, 16.5].map((m) => (
                <rect key={m} x={X(m) - 0.15 * sc} y={Y(-HALF_W)} width={Math.max(2, 0.3 * sc)} height={2 * HALF_W * sc} fill={PAL.physics} opacity={0.42} />
              ))}
              <circle cx={X(12)} cy={Y(0)} r={1.5 * sc} fill="none" stroke={PAL.physics} strokeWidth={1.5} opacity={0.45} />
              {[3.6, 20.4].flatMap((cx) =>
                [-1.95, 1.95].map((cy) => (
                  <g key={`${cx}${cy}`} opacity={0.42}>
                    <circle cx={X(cx)} cy={Y(cy)} r={1.25 * sc} fill="none" stroke={PAL.red} strokeWidth={1.4} />
                    <circle cx={X(cx)} cy={Y(cy)} r={Math.max(1.5, 0.12 * sc)} fill={PAL.red} />
                  </g>
                )),
              )}
              <path
                d={`M ${X(PUCK.goalLine)} ${Y(-1.2)} A ${1.2 * sc} ${1.2 * sc} 0 0 0 ${X(PUCK.goalLine)} ${Y(1.2)} Z`}
                fill={PAL.physics}
                opacity={0.16}
              />
              <line x1={X(PUCK.goalLine)} x2={X(PUCK.goalLine)} y1={Y(-HALF_W)} y2={Y(HALF_W)} stroke={PAL.red} strokeWidth={1.5} opacity={0.65} />
              <circle cx={X(0)} cy={Y(0)} r={Math.max(2, 0.14 * sc)} fill={PAL.red} opacity={0.7} />
              {/* ruler along the bottom boards */}
              {rulerMarks.map((i) => (
                <line
                  key={i}
                  x1={X(i)}
                  x2={X(i)}
                  y1={Y(HALF_W)}
                  y2={Y(HALF_W) - (i % rulerStep === 0 ? 0.55 : 0.28) * sc}
                  stroke={PAL.ink}
                  strokeWidth={1}
                  opacity={i % rulerStep === 0 ? 0.45 : 0.25}
                />
              ))}
            </g>
            {/* goal net */}
            <g>
              <path
                d={`M ${X(PUCK.goalLine)} ${Y(-0.9)} L ${X(PUCK.goalLine + 0.75 + bulge * 0.4)} ${Y(-0.95)} Q ${X(PUCK.goalLine + 1.0 + bulge)} ${Y(0)} ${X(PUCK.goalLine + 0.75 + bulge * 0.4)} ${Y(0.95)} L ${X(PUCK.goalLine)} ${Y(0.9)} Z`}
                fill={`url(#${uid}-mesh)`}
                stroke={PAL.inkSoft}
                strokeWidth={1.2}
              />
              {[-0.9, 0.9].map((m) => (
                <circle key={m} cx={X(PUCK.goalLine)} cy={Y(m)} r={Math.max(2.2, 0.1 * sc)} fill={PAL.red} />
              ))}
            </g>
            {/* boards */}
            <rect x={X(BOARD_L)} y={Y(-HALF_W)} width={(BOARD_R - BOARD_L) * sc} height={2 * HALF_W * sc} rx={corner} fill="none" stroke={PAL.ink} strokeWidth={3} />
            <rect
              x={X(BOARD_L) + 3}
              y={Y(-HALF_W) + 3}
              width={(BOARD_R - BOARD_L) * sc - 6}
              height={2 * HALF_W * sc - 6}
              rx={Math.max(0, corner - 3)}
              fill="none"
              stroke={PAL.lineStrong}
              strokeWidth={1}
            />
            {Array.from({ length: Math.floor(24 / rulerStep) + 1 }, (_, i) => i * rulerStep).map((m) => (
              <text key={m} x={X(m)} y={Y(HALF_W) + 15} fontSize={10.5} textAnchor="middle" fill={PAL.muted} fontFamily="var(--font-mono)">
                {m === 24 ? '24 m' : m}
              </text>
            ))}

            {/* strobe trail */}
            {(run?.strobe ?? []).map((p) =>
              Math.abs(X(p.x) - px) < rp * 0.6 ? null : (
                <g key={p.t}>
                  <circle cx={X(p.x)} cy={py} r={rp * 0.82} fill={PAL.ink} opacity={0.13} />
                  {wide && Math.abs(p.t - Math.round(p.t)) < 1e-6 && p.t > 0 && (
                    <text x={X(p.x)} y={py + rp + 13} fontSize={10} textAnchor="middle" fill={PAL.muted} fontFamily="var(--font-mono)">
                      {p.t} s
                    </text>
                  )}
                </g>
              ),
            )}

            {/* prediction ghost */}
            {ghost && (
              <g>
                <circle cx={X(ghost.x)} cy={py} r={rp + 1.5} fill="none" stroke={PAL.inkSoft} strokeWidth={1.8} strokeDasharray="4 3" />
                {(ghostApart || !run) && (
                  <HaloText x={X(ghost.x) + (run ? 0 : rp * 2.2)} y={run ? py - rp - (wide ? 26 : 9) : py + rp + 15} size={10.5} color={PAL.inkSoft} anchor={run ? 'middle' : 'start'}>
                    {GHOST_LABEL}
                  </HaloText>
                )}
              </g>
            )}

            {/* stick */}
            <g opacity={1 - 0.6 * lift} transform={`translate(${-lift * 2} ${-lift * 6})`}>
              <g transform={`translate(${lift * 3} ${lift * 8})`} opacity={0.18 * (1 - lift * 0.6)}>
                <StickShape X={X} Y={Y} xb={xb} sc={sc} shadow />
              </g>
              <StickShape X={X} Y={Y} xb={xb} sc={sc} />
            </g>
            {wide && state.phase !== 'ready' && state.t - tau > 0.05 && state.t - tau < 1.4 && (
              <HaloText x={X(xb) - 0.4 * sc} y={Y(-HALF_W) + 16} size={11} color={PAL.inkSoft} anchor="start">
                stick lets go
              </HaloText>
            )}

            {/* puck */}
            <ellipse cx={px + 1.5} cy={py + rp * 0.35} rx={rp * 1.05} ry={rp * 0.9} fill={PAL.soil} opacity={0.2} />
            <circle cx={px} cy={py} r={rp} fill={`url(#${uid}-puck)`} stroke={PAL.ink} strokeWidth={1} />
            <path d={`M ${px - rp * 0.55} ${py - rp * 0.45} A ${rp * 0.7} ${rp * 0.7} 0 0 1 ${px + rp * 0.25} ${py - rp * 0.7}`} stroke="#ffffff" strokeWidth={1.4} opacity={0.35} fill="none" strokeLinecap="round" />

            {/* forces & velocity */}
            {forces.push > 0 && <Arrow x1={px + rp + 2} y1={py} x2={px + rp + 2 + fLen(forces.push)} y2={py} color={PAL.leaf} />}
            {forces.friction > 0 && state.v > 0 && state.phase === 'slide' && <Arrow x1={px - rp - 2} y1={py} x2={px - rp - 2 - fLen(forces.friction)} y2={py} color={PAL.red} />}
            {forces.netPush > 0 && <Arrow x1={px + rp + 2 + fLen(forces.netPush)} y1={py} x2={px + rp + 2} y2={py} color={PAL.red} />}
            {state.v > 0.02 && (
              <>
                <Arrow x1={px} y1={py - rp - 9} x2={px + Math.max(10, state.v * sc * 0.55)} y2={py - rp - 9} color={PAL.physics} kind="velocity" />
                {wide && (
                  <HaloText x={px + Math.max(10, state.v * sc * 0.55) + 8} y={py - rp - 5} size={11.5} color={PAL.physics} anchor="start" mono>
                    {fmt(state.v, 1)} m/s
                  </HaloText>
                )}
              </>
            )}
            {wide && state.phase === 'slide' && params.mu === 0 && state.v > 0 && (
              <HaloText x={px} y={py + rp + (state.t > 1.05 ? 27 : 16)} size={11} color={PAL.leaf}>
                net force = 0
              </HaloText>
            )}
            {state.stoppedBy === 'friction' && (
              <HaloText x={px} y={py - rp - 9} size={11.5} color={PAL.red}>
                stopped by friction
              </HaloText>
            )}
            {state.stoppedBy === 'net' && (
              <text
                className={reduced ? undefined : 'pa-goal'}
                x={X(PUCK.goalLine - 2.6)}
                y={Y(-1.6)}
                fontSize={clamp(sc * 0.9, 14, 30)}
                fontWeight={700}
                textAnchor="middle"
                fill={PAL.red}
                fontFamily="var(--font-display)"
              >
                Goal!
              </text>
            )}
          </svg>
        </div>
        {predict && <PredictVeil />}
      </SimStage>

      <SimControls>
        <div className="pa-btnrow">
          <SimButton primary onClick={shove} disabled={predict || running} title={predict ? 'Make your prediction first' : 'Give the puck one shove'}>
            {run && !running ? 'Shove again' : 'Shove'}
          </SimButton>
          <SimButton onClick={reset} disabled={predict || (!run && !running)}>
            Reset
          </SimButton>
        </div>
        <SimSlider
          label="Surface friction"
          value={mu}
          min={0}
          max={0.3}
          step={0.01}
          onChange={setMu}
          format={(v) => `μ = ${fmt(v, 2)} · ${surfaceName(v)}`}
          disabled={predict || running}
        />
        <SimSlider label="Shove strength" value={v0} min={2} max={5} step={0.5} onChange={setV0} format={(v) => `${fmt(v, 1)} m/s`} disabled={predict || running} />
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
            ariaLabel={`Graph of the puck's speed against time.${run ? ` Current speed ${fmt(state.v, 2)} metres per second at ${fmt(state.t, 1)} seconds.` : ''}`}
            height={W < 420 ? 170 : 200}
            x={{ max: tMax, label: 'time (s)' }}
            y={{ max: vMax, label: 'speed (m/s)' }}
            series={series}
            empty={predict ? 'What will the speed do after the shove?' : 'Press Shove to record the puck’s speed.'}
          />
          <Legend
            items={[
              { label: 'this run', color: PAL.physics },
              ...(history.length ? [{ label: 'earlier runs', color: PAL.physics, faded: true }] : []),
              ...(ghostApplies ? [{ label: GHOST_LABEL, color: PAL.inkSoft, dash: true }] : []),
            ]}
          />
          {finding && <p className="pa-finding">{finding}</p>}
        </div>
        <div className="pa-readouts" aria-label="Live readouts">
          <Readout label="Time" value={`${fmt(state.t, 2)} s`} color="var(--ink-soft)" />
          <Readout label="Distance" value={`${fmt(state.x, 1)} m`} color="var(--ink-soft)" />
          <Readout label="Speed" value={`${fmt(state.v, 2)} m/s`} color="var(--d-physics)" />
          <Readout label="Stick’s push" value={`${fmt(forces.push, 2)} N`} color="var(--leaf)" />
          <Readout label="Friction" value={`${fmt(forces.friction, 2)} N`} color="var(--c-misconception)" />
          <Readout label="Net force" value={`${fmt(Math.abs(forces.net), 2)} N`} color="var(--ink)" />
        </div>
      </div>
      <LiveNote text={note} />
    </div>
  );
}

function StickShape({ X, Y, xb, sc, shadow = false }: { X: (m: number) => number; Y: (m: number) => number; xb: number; sc: number; shadow?: boolean }) {
  const shaftW = Math.max(3, 0.15 * sc);
  const bladeW = Math.max(3, 0.12 * sc);
  const heel = { x: X(xb), y: Y(-0.38) };
  const end = { x: X(xb - 1.9), y: Y(-3.35) };
  const tape = { x: X(xb - 1.9 + 0.32), y: Y(-3.35 + 0.5) };
  const fill = shadow ? PAL.soil : undefined;
  return (
    <g>
      <line x1={heel.x} y1={heel.y} x2={end.x} y2={end.y} stroke={fill ?? PAL.root} strokeWidth={shaftW} strokeLinecap="round" />
      {!shadow && <line x1={tape.x} y1={tape.y} x2={end.x} y2={end.y} stroke={PAL.ink} strokeWidth={shaftW} strokeLinecap="round" />}
      <rect
        x={X(xb) - bladeW / 2}
        y={Y(-0.42)}
        width={bladeW}
        height={0.95 * sc}
        rx={bladeW / 2}
        fill={fill ?? PAL.ink}
        stroke={shadow ? 'none' : PAL.inkSoft}
        strokeWidth={0.8}
      />
    </g>
  );
}

export const icePuckLab: LabDefinition = {
  id: 'lab.phys.ice-puck',
  domain: 'physics',
  title: 'One shove on perfect ice',
  tagline: 'A single shove, then hands off. Does a moving puck need something to keep it going?',
  misconceptionIds: ['phys.mc.impetus'],
  setup:
    'A hockey stick gives a puck **one quick shove**, then lets go. You choose how rough the surface is — from perfectly frictionless ice to a rough floor — and a live graph records the puck’s speed.',
  prediction: {
    prompt: 'On perfectly frictionless ice, what happens to the puck’s speed after the stick lets go?',
    options: [
      { id: 'fades', text: 'It gradually slows down and stops, as the force from the shove wears off.', correct: false, misconceptionId: 'phys.mc.impetus' },
      { id: 'constant', text: 'It stays the same — the puck keeps sliding at a steady speed in a straight line.', correct: true },
      { id: 'stops-now', text: 'It stops almost straight away, because nothing is pushing it any more.', correct: false, misconceptionId: 'phys.mc.impetus' },
    ],
  },
  observeInstructions:
    'Shove the puck on perfect ice (friction 0) and watch the speed graph for a few seconds. Then add some friction and shove again — what changes?',
  reveal:
    'On frictionless ice the speed graph is a flat line: once the stick lets go, **no force acts on the puck, so its velocity doesn’t change** — it would slide forever. The shove didn’t load the puck with a supply of “push” that gets used up; it only changed the speed while the stick was touching. Real pucks slow down because **friction is a force** pushing backwards — the rougher the surface, the bigger that force and the steeper the drop.',
  explainPrompt: 'Why does a real puck eventually stop — and why didn’t the puck on perfect ice?',
  Simulation: IcePuckSim,
};
