/**
 * lab.phys.toss — confronts phys.mc.zero-velocity-zero-accel ("stopped at the top ⇒ no acceleration").
 * A ball thrown straight up (exact kinematics, no air). Live velocity arrow (shrinks, vanishes, flips)
 * and a constant acceleration arrow; v–t is a straight line through zero, a–t is flat. "Pause at the top"
 * freezes the apex; frame-stepping lets the learner peek at the velocity just before and after.
 */
import { useRef, useState } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, Readout, SimButton, SimControls, SimSlider, SimStage, SimToggle, useAnimationFrame } from '../shared/SimKit';
import {
  Arrow,
  BChart,
  Badge,
  Check,
  GHOST_LABEL,
  HaloText,
  Legend,
  LiveNote,
  PAL,
  clamp,
  fmt,
  fmtSigned,
  niceCeil,
  niceTicks,
  useElementWidth,
  useOnce,
  useSvgId,
  type ChartSeries,
} from './b-kit';
import { G, tossAt, tossFlightTime, tossGhostHangs, tossMaxHeight, tossTopTime } from './b-models';

type Phase = 'ready' | 'flying' | 'paused' | 'done';
type Rate = '1' | '0.5' | '0.25';

const STROBE_DT = 0.1;
const STEP_DT = 0.05;
const BALL_R = 11;
const ACC_COLOR = PAL.fragile;
const VEL_COLOR = PAL.physics;
const HANG_LABEL = ['if a were 0 at the top,', 'it would hang here'];

function arrowWord(v: number) {
  return Math.abs(v) < 0.005 ? '' : v > 0 ? ' ↑' : ' ↓';
}

/** Three snapshots around the apex: 0.1 s before, at, and 0.1 s after the top. */
function TopZoom({ v0, uid }: { v0: number; uid: string }) {
  const [ref, W] = useElementWidth<HTMLDivElement>(320);
  const tTop = tossTopTime(v0);
  const snaps = [-0.1, 0, 0.1].map((dt) => ({ dt, ...tossAt(v0, tTop + dt) }));
  const H = 132;
  const kv = 26; // px per m/s
  const col = (i: number) => W * (0.18 + i * 0.32);
  return (
    <div ref={ref}>
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Zoom on the top of the flight: 0.1 s before the top the ball moves up at 0.98 m/s, at the top its velocity is 0, and 0.1 s after it moves down at 0.98 m/s. The velocity keeps changing at the same rate, so the acceleration is not zero."
      >
        <defs>
          <marker id={`${uid}-dz`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={PAL.muted} />
          </marker>
        </defs>
        <line x1={12} x2={W - 12} y1={32} y2={32} stroke={PAL.muted} strokeDasharray="3 4" strokeWidth={1} />
        {snaps.map((sn, i) => {
          const x = col(i) - 8;
          const y = 32 + (tossMaxHeight(v0) - sn.y) * 160;
          return (
            <g key={sn.dt}>
              <circle cx={x} cy={y} r={9} fill={PAL.leafLight} stroke={PAL.leaf} strokeWidth={1.4} />
              {Math.abs(sn.v) > 0.01 ? (
                <Arrow x1={x + 18} y1={y} x2={x + 18} y2={y - sn.v * kv} color={VEL_COLOR} kind="velocity" width={2.2} />
              ) : (
                <circle cx={x + 18} cy={y} r={2.5} fill={VEL_COLOR} />
              )}
              <text x={col(i)} y={88} fontSize={12} textAnchor="middle" fill={PAL.ink} fontFamily="var(--font-mono)" fontWeight={600}>
                {`${fmtSigned(sn.v, 2)} m/s`}
              </text>
              <text x={col(i)} y={104} fontSize={11} textAnchor="middle" fill={PAL.muted} fontFamily="var(--font-body)">
                {sn.dt < 0 ? '0.1 s before' : sn.dt > 0 ? '0.1 s after' : 'at the top'}
              </text>
            </g>
          );
        })}
        {[0, 1].map((i) => (
          <g key={i}>
            <line x1={col(i) + 22} x2={col(i + 1) - 22} y1={124} y2={124} stroke={PAL.muted} strokeWidth={1} markerEnd={`url(#${uid}-dz)`} />
            <text x={(col(i) + col(i + 1)) / 2} y={119} fontSize={10.5} textAnchor="middle" fill={PAL.inkSoft} fontFamily="var(--font-mono)">
              Δv −0.98
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function TossSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const observed = useOnce(onObserved);
  const uid = useSvgId();
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(520);

  const [v0, setV0] = useState(12);
  const [rate, setRate] = useState<Rate>('1');
  const [pauseTop, setPauseTop] = useState(true);
  const [phase, setPhase] = useState<Phase>('ready');
  const [note, setNote] = useState('');
  const [, setFrame] = useState(0);
  const simT = useRef(0);
  const pausedOnce = useRef(false);

  const tTop = tossTopTime(v0);
  const T = tossFlightTime(v0);
  const hMax = tossMaxHeight(v0);
  const t = simT.current;
  const s = tossAt(v0, t);
  const inFlight = phase === 'flying' || phase === 'paused';
  const pastTop = phase !== 'ready' && t >= tTop - 1e-9;
  const atTop = phase !== 'ready' && Math.abs(t - tTop) < 1e-6;
  const hangs = !predict && tossGhostHangs(predictionId);

  function check(next: number) {
    if (next >= tTop + 0.25) observed();
  }

  useAnimationFrame(phase === 'flying', (dt) => {
    const now = simT.current;
    let next = now + dt * Number(rate);
    if (pauseTop && !pausedOnce.current && now < tTop && next >= tTop) {
      simT.current = tTop;
      pausedOnce.current = true;
      setPhase('paused');
      setNote(`Paused at the top, ${fmt(hMax, 2)} m up. Velocity is 0 m/s — but the acceleration is still 9.81 m/s² downward.`);
      setFrame((n) => n + 1);
      return;
    }
    if (next >= T) {
      next = T;
      setPhase('done');
      setNote(`Landed after ${fmt(T, 2)} s, moving down at ${fmt(v0, 1)} m/s — the same speed it was thrown with.`);
    }
    simT.current = next;
    check(next);
    setFrame((n) => n + 1);
  });

  function toss() {
    simT.current = 0;
    pausedOnce.current = false;
    setNote('');
    setPhase('flying');
  }
  function reset() {
    simT.current = 0;
    pausedOnce.current = false;
    setNote('');
    setPhase('ready');
  }
  function togglePause() {
    if (phase === 'flying') setPhase('paused');
    else if (phase === 'paused') {
      pausedOnce.current = true;
      setNote('');
      setPhase('flying');
    }
  }
  function stepBy(d: number) {
    const next = clamp(simT.current + d, 0, T);
    simT.current = next;
    pausedOnce.current = true;
    check(next);
    const st = tossAt(v0, next);
    setNote(`t = ${fmt(next, 2)} s: velocity ${fmtSigned(st.v, 2)} m/s, acceleration −9.81 m/s².`);
    if (phase === 'done' && next < T) setPhase('paused');
    else if (next >= T) setPhase('done');
    setFrame((n) => n + 1);
  }

  /* ───────── geometry ───────── */
  const wide = W >= 480;
  const H = wide ? 480 : 440;
  const groundY = H - 40;
  const launchY = groundY - 54;
  const topMargin = wide ? 64 : 78;
  const hScale = hMax * 1.15;
  const scale = (launchY - topMargin) / hScale; // px per metre
  const cx = Math.round(W * (wide ? 0.5 : 0.52));
  const rulerX = wide ? 42 : 32;
  const Yp = (y: number) => launchY - y * scale;
  const ballY = phase === 'ready' ? launchY - BALL_R + 2 : Yp(s.y) - BALL_R;
  const topY = Yp(hMax) - BALL_R;
  const kv = Math.min(5, ((launchY - topMargin) * 0.32) / v0);
  const accLen = 44;
  const rulerTicks = niceTicks(0, hScale, H < 460 ? 4 : 5).filter((v) => v <= hScale);

  const strobes: number[] = [];
  if (phase !== 'ready') for (let i = 1; i * STROBE_DT < Math.min(t, T) - 1e-9; i++) strobes.push(i * STROBE_DT);

  const ghostVisible = hangs && pastTop;

  /* ───────── charts ───────── */
  const xMax = niceCeil(T * 1.02);
  const vLim = niceCeil(v0 * 1.1);
  const vSeries: ChartSeries[] = [];
  const aSeries: ChartSeries[] = [];
  if (phase !== 'ready') {
    const end = Math.min(t, T);
    vSeries.push({ id: 'v', points: [[0, v0], [end, v0 - G * end]], color: VEL_COLOR, width: 3, head: true });
    aSeries.push({ id: 'a', points: [[0, -G], [end, -G]], color: ACC_COLOR, width: 3, head: true });
    if (hangs && end > tTop) {
      vSeries.unshift({ id: 'ghost', points: [[tTop, 0], [end, 0]], color: PAL.inkSoft, width: 2, dash: '6 5' });
      aSeries.unshift({ id: 'ghost', points: [[tTop, 0], [end, 0]], color: PAL.inkSoft, width: 2, dash: '6 5' });
    }
  }

  const status =
    phase === 'ready'
      ? `Ball resting on the launcher. It will be thrown up at ${v0} m/s.`
      : `t = ${fmt(t, 2)} s, height ${fmt(s.y, 2)} m, velocity ${fmtSigned(s.v, 2)} m/s, acceleration −9.81 m/s².`;

  const scene = (
    <SimStage
      caption={
        <span className="pb-caption">
          <span>No air resistance · faint rings = position every {STROBE_DT} s · up is positive</span>
        </span>
      }
    >
      <div ref={sceneRef} className="pb-scene">
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Ball thrown straight up. ${status}`}>
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={PAL.physics} stopOpacity={0.1} />
              <stop offset="1" stopColor={PAL.physics} stopOpacity={0} />
            </linearGradient>
            <radialGradient id={`${uid}-ball`} cx="35%" cy="30%" r="75%">
              <stop offset="0" stopColor={PAL.surface} />
              <stop offset="0.35" stopColor={PAL.leafLight} />
              <stop offset="1" stopColor={PAL.leaf} />
            </radialGradient>
          </defs>
          <rect x={0} y={0} width={W} height={groundY} fill={`url(#${uid}-sky)`} />

          {/* ruler */}
          <line x1={rulerX} x2={rulerX} y1={Yp(rulerTicks[rulerTicks.length - 1])} y2={launchY} stroke={PAL.lineStrong} strokeWidth={1.5} />
          {rulerTicks.map((h) => (
            <g key={h}>
              <line x1={rulerX - 5} x2={rulerX + 4} y1={Yp(h)} y2={Yp(h)} stroke={PAL.muted} strokeWidth={1.2} />
              <text x={rulerX - 8} y={Yp(h) + 4} fontSize={11} textAnchor="end" fill={PAL.muted} fontFamily="var(--font-mono)">
                {h === 0 ? '0 m' : h}
              </text>
            </g>
          ))}

          {/* highest point */}
          <line x1={rulerX + 10} x2={W - 12} y1={topY + BALL_R} y2={topY + BALL_R} stroke={PAL.muted} strokeWidth={1} strokeDasharray="3 5" />
          <HaloText x={W - 12} y={topY + BALL_R + 15} size={11} anchor="end" color={PAL.inkSoft} weight={650}>
            {`highest point · ${fmt(hMax, 1)} m`}
          </HaloText>
          {predict && (
            <g>
              <line x1={cx - 7} x2={cx - 7} y1={launchY - 2 * BALL_R - 8} y2={topY + BALL_R + 8} stroke={PAL.muted} strokeWidth={1.4} strokeDasharray="2 5" />
              <line x1={cx + 7} x2={cx + 7} y1={launchY - 2 * BALL_R - 8} y2={topY + BALL_R + 8} stroke={PAL.muted} strokeWidth={1.4} strokeDasharray="2 5" />
              <Arrow x1={cx - 7} y1={(launchY + topY) / 2 + 14} x2={cx - 7} y2={(launchY + topY) / 2 - 14} color={PAL.muted} kind="velocity" width={1.6} />
              <Arrow x1={cx + 7} y1={(launchY + topY) / 2 - 14} x2={cx + 7} y2={(launchY + topY) / 2 + 14} color={PAL.muted} kind="velocity" width={1.6} />
              <circle cx={cx} cy={topY} r={BALL_R + 1} fill="none" stroke={PAL.inkSoft} strokeWidth={1.5} strokeDasharray="3 3" />
              <HaloText x={cx - BALL_R - 12} y={topY + 6} size={17} anchor="end" color={PAL.ink} weight={700} display>
                a = ?
              </HaloText>
              <HaloText x={cx + BALL_R + 12} y={topY + 5} size={13} anchor="start" color={VEL_COLOR} weight={650} mono>
                v = 0
              </HaloText>
            </g>
          )}

          {/* strobe rings */}
          {strobes.map((ts) => (
            <circle key={ts} cx={cx} cy={Yp(tossAt(v0, ts).y) - BALL_R} r={BALL_R} fill="none" stroke={PAL.muted} strokeWidth={1} opacity={0.45} />
          ))}

          {/* hang ghost for "a = 0 at the top" predictions */}
          {ghostVisible && (
            <g>
              <circle cx={cx} cy={topY} r={BALL_R + 1.5} fill="none" stroke={PAL.inkSoft} strokeWidth={1.8} strokeDasharray="4 3" />
              {ballY - topY > 30 && (
                <>
                  <HaloText x={cx} y={topY - BALL_R - 22} size={10.5} color={PAL.inkSoft}>
                    {HANG_LABEL[0]}
                  </HaloText>
                  <HaloText x={cx} y={topY - BALL_R - 9} size={10.5} color={PAL.inkSoft}>
                    {HANG_LABEL[1]}
                  </HaloText>
                </>
              )}
            </g>
          )}

          {/* ground + spring launcher */}
          <rect x={0} y={groundY} width={W} height={H - groundY} fill={PAL.leaf} opacity={0.16} />
          <line x1={0} x2={W} y1={groundY} y2={groundY} stroke={PAL.leaf} strokeWidth={2} opacity={0.55} />
          <g aria-hidden="true">
            <rect x={cx - 30} y={groundY - 9} width={60} height={9} rx={3} fill={PAL.inkSoft} />
            <polyline
              points={Array.from({ length: 9 }, (_, i) => {
                const y = groundY - 9 - ((groundY - 9 - (launchY + 9)) * i) / 8;
                const x = i === 0 || i === 8 ? cx : cx + (i % 2 ? -9 : 9);
                return `${x},${y.toFixed(1)}`;
              }).join(' ')}
              fill="none"
              stroke={PAL.muted}
              strokeWidth={2}
              strokeLinejoin="round"
            />
            <path
              d={`M${cx - 18},${launchY + 1} Q${cx - 16},${launchY + 10} ${cx},${launchY + 10} Q${cx + 16},${launchY + 10} ${cx + 18},${launchY + 1} Z`}
              fill={PAL.root}
              stroke={PAL.soil}
              strokeWidth={1.2}
              strokeLinejoin="round"
            />
          </g>

          {/* the ball */}
          <g>
            <circle cx={cx} cy={ballY} r={BALL_R} fill={`url(#${uid}-ball)`} stroke={PAL.leaf} strokeWidth={1} />
            <path d={`M${cx - BALL_R + 2},${ballY - 4} Q${cx},${ballY + 3} ${cx + BALL_R - 2},${ballY - 4}`} stroke={PAL.surface} strokeWidth={1.4} fill="none" opacity={0.85} />
          </g>

          {/* vectors during flight */}
          {inFlight && (
            <g>
              {Math.abs(s.v) * kv > 3 ? (
                <Arrow x1={cx + BALL_R + 9} y1={ballY} x2={cx + BALL_R + 9} y2={ballY - s.v * kv} color={VEL_COLOR} kind="velocity" width={2.8} />
              ) : (
                <circle cx={cx + BALL_R + 9} cy={ballY} r={3} fill={VEL_COLOR} />
              )}
              <HaloText
                x={cx + BALL_R + 18}
                y={Math.abs(s.v) * kv > 3 ? ballY - (s.v * kv) / 2 + 4 : ballY + 4}
                size={wide ? 12 : 11}
                anchor="start"
                color={VEL_COLOR}
                mono
                weight={700}
              >
                {wide ? `v ${fmtSigned(s.v, 1)} m/s` : `v ${fmtSigned(s.v, 1)}`}
              </HaloText>
              <Arrow x1={cx - BALL_R - 11} y1={ballY - accLen / 2} x2={cx - BALL_R - 11} y2={ballY + accLen / 2} color={ACC_COLOR} width={7} />
              <HaloText x={cx - BALL_R - 24} y={ballY + 4} size={wide ? 12 : 11} anchor="end" color={PAL.ink} mono weight={700}>
                {wide ? 'a 9.81 m/s² ↓' : 'a 9.81 ↓'}
              </HaloText>
            </g>
          )}

          {/* apex callout */}
          {atTop && (
            <g>
              <rect x={cx - (wide ? 118 : 100)} y={topY - BALL_R - 40} width={wide ? 236 : 200} height={26} rx={13} fill={PAL.ink} opacity={0.92} />
              <text x={cx} y={topY - BALL_R - 22.5} fontSize={wide ? 12.5 : 11} textAnchor="middle" fill={PAL.surface} fontFamily="var(--font-body)" fontWeight={650}>
                v = 0 m/s · but a = 9.81 m/s² ↓
              </text>
            </g>
          )}

          {/* time */}
          <text x={W - 12} y={24} fontSize={wide ? 20 : 17} textAnchor="end" fill={PAL.ink} fontFamily="var(--font-mono)" fontWeight={600}>
            {fmt(t, 2)} s
          </text>
        </svg>
        {predict && (
          <div className="pb-veil-mid">
            <PredictVeil />
          </div>
        )}
        {phase === 'paused' && <Badge tone="leaf">❚❚ {atTop ? 'Paused at the top' : `Paused · step ±${STEP_DT} s`}</Badge>}
        {phase === 'flying' && rate !== '1' && (
          <Badge>
            <span className="pb-badge__dot" /> Slow motion {rate === '0.5' ? '½' : '¼'}×
          </Badge>
        )}
      </div>
    </SimStage>
  );

  const controls = (
    <SimControls>
      <div className="pb-btnrow">
        <SimButton primary onClick={toss} disabled={predict || inFlight} title="Throw the ball straight up">
          {phase === 'done' ? '↻ Throw again' : '▶ Throw'}
        </SimButton>
        <SimButton onClick={togglePause} disabled={predict || !inFlight}>
          {phase === 'paused' ? '▶ Resume' : '❚❚ Pause'}
        </SimButton>
        <SimButton onClick={reset} disabled={predict || phase === 'ready'}>
          Reset
        </SimButton>
      </div>
      <div className="pb-btnrow" role="group" aria-label="Step through time">
        <SimButton onClick={() => stepBy(-STEP_DT)} disabled={predict || (phase !== 'paused' && phase !== 'done') || t <= 0} title="Step back 0.05 s">
          ◀ 0.05 s
        </SimButton>
        <SimButton onClick={() => stepBy(STEP_DT)} disabled={predict || phase !== 'paused'} title="Step forward 0.05 s">
          0.05 s ▶
        </SimButton>
      </div>
      <Check label="Pause at the top" checked={pauseTop} onChange={setPauseTop} disabled={predict} />
      <SimToggle
        label="Playback"
        value={rate}
        onChange={(v) => setRate(v as Rate)}
        disabled={predict}
        options={[
          { value: '1', label: '1×' },
          { value: '0.5', label: '½×' },
          { value: '0.25', label: '¼×' },
        ]}
      />
      <SimSlider label="Throw speed" value={v0} min={6} max={18} step={1} onChange={(v) => { setV0(v); if (phase === 'done') reset(); }} format={(v) => `${v} m/s`} disabled={predict || inFlight} />
    </SimControls>
  );

  const shown = inFlight ? s : null; // resting on the launcher before the throw and after the catch
  return (
    <div className="pb-lab">
      <div className={`pb-split ${predict ? 'pb-split--predict' : ''}`}>
        <div className="pb-split__main">
          {scene}
          {controls}
        </div>
        <div className="pb-split__side">
          <div className="pb-readouts">
            <Readout label="time" value={`${fmt(t, 2)} s`} color={PAL.inkSoft} />
            <Readout label="height" value={`${fmt(shown ? shown.y : 0, 2)} m`} color={PAL.leaf} />
            <Readout label="velocity" value={`${fmtSigned(shown ? shown.v : 0, 2)}${arrowWord(shown ? shown.v : 0)}`} color={VEL_COLOR} />
            <Readout label="accel." value={inFlight ? '−9.81 ↓' : '0.00'} color={ACC_COLOR} />
          </div>
          <div className="pb-card">
            <div className="pb-card__head">
              <h4 className="pb-card__title">Velocity &amp; acceleration vs. time</h4>
              <span className="pb-card__sub">up = +</span>
            </div>
            <BChart
              ariaLabel="Velocity versus time: a straight line from plus v0 down through zero to minus v0"
              height={wide ? 190 : 170}
              x={{ max: xMax, label: 'time (s)' }}
              y={{ min: -vLim, max: vLim, label: 'velocity (m/s)' }}
              series={vSeries}
              cursorX={phase !== 'ready' ? t : undefined}
              empty={predict ? 'Graphs appear once you throw.' : 'Press Throw to plot the velocity.'}
              overlay={(sx, sy, plot) =>
                phase !== 'ready' && pastTop ? (
                  <g>
                    <line x1={sx(tTop)} x2={sx(tTop)} y1={plot.t} y2={plot.b} stroke={PAL.leaf} strokeWidth={1.2} strokeDasharray="4 3" />
                    <circle cx={sx(tTop)} cy={sy(0)} r={4} fill={PAL.surface} stroke={VEL_COLOR} strokeWidth={2} />
                    <HaloText x={sx(tTop) + 7} y={plot.t + 12} size={10.5} anchor="start" color={PAL.forest}>
                      top: v = 0
                    </HaloText>
                    <HaloText x={plot.l + 6} y={plot.b - 8} size={10.5} anchor="start" color={VEL_COLOR}>
                      slope = −9.81 m/s² all the way
                    </HaloText>
                  </g>
                ) : null
              }
            />
            <BChart
              ariaLabel="Acceleration versus time: a flat line at minus 9.81 metres per second squared, including at the top"
              height={wide ? 120 : 112}
              x={{ max: xMax, label: 'time (s)' }}
              y={{ min: -12, max: 4, label: 'acceleration (m/s²)', ticks: [-10, -5, 0] }}
              series={aSeries}
              cursorX={phase !== 'ready' ? t : undefined}
              overlay={(sx, sy) =>
                phase !== 'ready' && pastTop ? (
                  <g>
                    <circle cx={sx(tTop)} cy={sy(-G)} r={4} fill={PAL.surface} stroke={ACC_COLOR} strokeWidth={2} />
                    <HaloText x={sx(tTop)} y={sy(-G) - 9} size={10.5} color={PAL.ink}>
                      at the top: still −9.81
                    </HaloText>
                  </g>
                ) : null
              }
            />
            <Legend
              items={[
                { label: 'velocity', color: VEL_COLOR },
                { label: 'acceleration', color: ACC_COLOR },
                ...(hangs ? [{ label: `${GHOST_LABEL}: a = 0 at the top`, color: PAL.inkSoft, dash: true }] : []),
              ]}
            />
          </div>
          {!predict && pastTop && (
            <div className="pb-card pb-zoom">
              <div className="pb-card__head">
                <h4 className="pb-card__title">Zoom in on the top</h4>
                <span className="pb-card__sub">velocity changes by −0.98 m/s every 0.1 s</span>
              </div>
              <TopZoom v0={v0} uid={uid} />
              <p className="pb-finding">
                The velocity never stops changing — not even at the top. Changing velocity <b>is</b> acceleration.
              </p>
            </div>
          )}
        </div>
      </div>
      <LiveNote text={note} />
    </div>
  );
}

export const tossLab: LabDefinition = {
  id: 'lab.phys.toss',
  domain: 'physics',
  title: 'Straight up, straight down',
  tagline: 'For one instant at the top, the ball is perfectly still. Is it still accelerating?',
  misconceptionIds: ['phys.mc.zero-velocity-zero-accel'],
  setup:
    'A spring launcher throws a ball **straight up** at 12 m/s (ignore air resistance). It rises, stops for an instant at its highest point, then falls back down. Arrows will show its **velocity** and its **acceleration**.',
  prediction: {
    prompt: 'At the very top — the instant the ball is not moving — what is its acceleration?',
    options: [
      { id: 'zero-stopped', text: 'Zero — for that instant it isn’t moving, so it isn’t accelerating.', correct: false, misconceptionId: 'phys.mc.zero-velocity-zero-accel' },
      { id: 'down-g', text: '9.8 m/s² downward — the same as at every other moment of the flight.', correct: true },
      { id: 'zero-balanced', text: 'Zero — the upward force from the throw and gravity exactly balance at the top.', correct: false, misconceptionId: 'phys.mc.impetus' },
    ],
  },
  observeInstructions:
    'Press **Throw** — it pauses at the top. Read the arrows, then step a few frames either side with **◀ 0.05 s** and **0.05 s ▶** and watch the velocity. Resume and look at the graphs.',
  reveal:
    'At the top the velocity is zero for an instant, but **the acceleration is 9.8 m/s² downward the whole time — including at the top**. Acceleration is how fast the velocity is *changing*, not how fast the ball is moving: a moment before the top it is still rising, a moment after it is already falling, so its velocity is changing right through that instant. Gravity never switches off, and the launcher’s push ended the moment the ball left it. If the acceleration really were zero at the top, nothing would change the velocity from zero — the ball would hang in mid-air.',
  explainPrompt: 'The ball is momentarily stopped at the top. Why isn’t its acceleration zero there?',
  Simulation: TossSim,
};
