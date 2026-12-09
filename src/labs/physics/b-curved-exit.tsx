/**
 * lab.phys.curved-exit — confronts phys.mc.curved-memory and phys.mc.centrifugal.
 * Top-down view of a frictionless air table. A ball circles a peg on a string (or runs through a
 * curved tube). While attached, the string/wall pulls it inward (tension, red) and the velocity
 * (blue) is tangent. Release it anywhere: the path afterwards is a straight tangent line at constant
 * speed. The learner's predicted path (keeps curving / straight out / straight on / spirals out) is
 * drawn as a dashed ghost from the actual release point.
 */
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, Readout, SimButton, SimControls, SimSlider, SimStage, SimToggle, useAnimationFrame } from '../shared/SimKit';
import { Arrow, Badge, Check, GHOST_LABEL, HaloText, Legend, LiveNote, PAL, clamp, fmt, useElementWidth, useOnce, useReducedMotion, useSvgId } from './b-kit';
import {
  centripetalForce,
  exitPath,
  onCircle,
  radialAt,
  rayToEdge,
  tangentAt,
  type Bounds,
  type ExitPathId,
  type Vec,
} from './b-models';

type Scenario = 'string' | 'tube';
type Phase = 'idle' | 'entry' | 'circling' | 'flying' | 'gone';
type Rate = '1' | '0.25';

const MASS = 0.25; // kg
const STROBE_DT = 0.1;
const THETA_IN = -Math.PI / 2; // tube entrance at the bottom of the circle
const ENTRY_LEN = 1.15; // m of straight track before the tube
const MARK_THETA = Math.PI / 2; // release mark shown in predict mode (top of the circle)
const BALL_R = 9;
const RETIE_AFTER = 0.9; // s (wall clock) before a fresh ball is tied on

const PATH_IDS: ExitPathId[] = ['curve', 'radial', 'tangent', 'spiral'];
const PATH_NAME: Record<ExitPathId, string> = {
  tangent: 'straight on',
  curve: 'keeps curving',
  radial: 'straight out',
  spiral: 'spirals out',
};

interface Release {
  n: number;
  theta: number;
  r: number;
  scenario: Scenario;
}

const deg = (rad: number) => (rad * 180) / Math.PI;
const norm360 = (d: number) => ((d % 360) + 360) % 360;

function pathD(pts: Vec[], X: (x: number) => number, Y: (y: number) => number) {
  return pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
}

/** A point ~fraction along a polyline (by length), capped at `cap` metres, plus the local direction. */
function alongPath(pts: Vec[], fraction: number, cap: number): { p: Vec; d: Vec } {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const target = Math.min(total * fraction, cap);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (acc + seg >= target && seg > 0) {
      const u = (target - acc) / seg;
      const d = { x: (pts[i].x - pts[i - 1].x) / seg, y: (pts[i].y - pts[i - 1].y) / seg };
      return { p: { x: pts[i - 1].x + d.x * seg * u, y: pts[i - 1].y + d.y * seg * u }, d };
    }
    acc += seg;
  }
  const n = pts.length;
  return { p: pts[n - 1], d: n > 1 ? { x: pts[n - 1].x - pts[n - 2].x, y: pts[n - 1].y - pts[n - 2].y } : { x: 1, y: 0 } };
}

/** Compass dial showing the direction of the velocity. */
function Dial({ heading, turning, hidden = false }: { heading: number; turning: boolean; hidden?: boolean }) {
  const c = 56;
  const r = 44;
  const rad = (-heading * Math.PI) / 180;
  const tip = { x: c + Math.cos(rad) * (r - 8), y: c + Math.sin(rad) * (r - 8) };
  const tail = { x: c - Math.cos(rad) * 12, y: c - Math.sin(rad) * 12 };
  return (
    <div className="pb-dial">
      <svg viewBox="0 0 112 112" role="img" aria-label={hidden ? 'Direction of travel dial (starts with the experiment)' : `Direction of travel ${fmt(norm360(heading), 0)} degrees, ${turning ? 'turning' : 'not turning'}`}>
        <circle cx={c} cy={c} r={r} fill={PAL.surface} stroke={turning || hidden ? PAL.lineStrong : PAL.leaf} strokeWidth={turning || hidden ? 1.5 : 2.5} />
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i / 24) * Math.PI * 2;
          const long = i % 6 === 0;
          return (
            <line
              key={i}
              x1={c + Math.cos(a) * (r - 2)}
              y1={c + Math.sin(a) * (r - 2)}
              x2={c + Math.cos(a) * (r - (long ? 8 : 5))}
              y2={c + Math.sin(a) * (r - (long ? 8 : 5))}
              stroke={PAL.muted}
              strokeWidth={long ? 1.4 : 0.9}
            />
          );
        })}
        {!hidden && (
          <>
            <line x1={tail.x} y1={tail.y} x2={tip.x} y2={tip.y} stroke={PAL.physics} strokeWidth={3} strokeLinecap="round" />
            <Arrow x1={c} y1={c} x2={tip.x} y2={tip.y} color={PAL.physics} kind="velocity" width={3} />
          </>
        )}
        <circle cx={c} cy={c} r={3.5} fill={PAL.ink} />
      </svg>
    </div>
  );
}

function CurvedExitSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const uid = useSvgId();
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(600);

  const [scenario, setScenario] = useState<Scenario>('string');
  const [speed, setSpeed] = useState(3);
  const [radius, setRadius] = useState(1);
  const [tubeDeg, setTubeDeg] = useState(180);
  const [rate, setRate] = useState<Rate>('1');
  const [frozen, setFrozen] = useState(() => reduced && !predict);
  const [showAll, setShowAll] = useState(false);
  const [phase, setPhase] = useState<Phase>('circling');
  const [releases, setReleases] = useState<Release[]>([]);
  const [note, setNote] = useState('');
  const [, setFrame] = useState(0);
  const sim = useRef({ theta: MARK_THETA - 1.1, tau: 0, entryS: 0, wait: 0, relTheta: 0, relR: 1 });
  const countRef = useRef(0);

  const omega = speed / radius;
  const tension = centripetalForce(MASS, speed, radius);
  const thetaOut = THETA_IN + (tubeDeg * Math.PI) / 180;
  const S = sim.current;
  const last = releases[releases.length - 1];

  /* ───────── geometry ───────── */
  const wide = W >= 560;
  const H = Math.round(wide ? clamp(W * 0.6, 340, 480) : clamp(W * 0.98, 300, 430));
  const pad = 14;
  const halfH = 2.1;
  const sc = (H / 2 - pad) / halfH;
  const halfW = (W / 2 - pad) / sc;
  const bounds: Bounds = { minX: -halfW, maxX: halfW, minY: -halfH, maxY: halfH };
  const C: Vec = { x: 0, y: 0 };
  const X = (x: number) => W / 2 + x * sc;
  const Yp = (y: number) => H / 2 - y * sc;

  /* ───────── simulation ───────── */
  function doRelease(theta: number) {
    const n = ++countRef.current;
    S.relTheta = theta;
    S.relR = radius;
    S.tau = 0;
    setReleases((rs) => [...rs.slice(-6), { n, theta, r: radius, scenario }]);
    setPhase('flying');
    setNote(
      scenario === 'string'
        ? `String released at ${fmt(norm360(deg(theta)), 0)}°. The ball moves off in a straight line at ${fmt(speed, 1)} m/s.`
        : `The ball left the tube and moves in a straight line at ${fmt(speed, 1)} m/s.`,
    );
  }

  const animate = !predict ? !frozen && phase !== 'idle' && !(scenario === 'tube' && phase === 'gone') : !reduced;
  useAnimationFrame(animate, (dt) => {
    const h = dt * Number(rate);
    if (predict) {
      S.theta += omega * dt;
      setFrame((f) => f + 1);
      return;
    }
    if (phase === 'entry') {
      S.entryS += speed * h;
      if (S.entryS >= ENTRY_LEN) {
        S.theta = THETA_IN + (S.entryS - ENTRY_LEN) / radius;
        setPhase('circling');
      }
    } else if (phase === 'circling') {
      S.theta += omega * h;
      if (scenario === 'tube' && S.theta >= thetaOut) {
        const extra = (S.theta - thetaOut) / omega;
        doRelease(thetaOut);
        S.tau = extra;
      }
    } else if (phase === 'flying') {
      S.tau += h;
      if (S.tau >= 0.6) observed();
      const p0 = onCircle(C, S.relR, S.relTheta);
      const d = tangentAt(S.relTheta);
      if (S.tau * speed > rayToEdge(p0, d, bounds) + (BALL_R + 2) / sc) {
        observed();
        S.wait = 0;
        setPhase('gone');
      }
    } else if (phase === 'gone' && scenario === 'string') {
      S.wait += dt;
      if (S.wait >= RETIE_AFTER) {
        S.theta = S.relTheta;
        setPhase('circling');
      }
    }
    setFrame((f) => f + 1);
  });

  function release() {
    if (predict || scenario !== 'string' || phase !== 'circling') return;
    doRelease(S.theta);
    setFrozen(false);
  }
  function launch() {
    if (predict || scenario !== 'tube') return;
    S.entryS = 0;
    S.tau = 0;
    setNote('');
    setFrozen(false);
    setPhase('entry');
  }
  function reset(next: Scenario = scenario) {
    S.tau = 0;
    S.entryS = 0;
    S.wait = 0;
    countRef.current = 0;
    setReleases([]);
    setNote('');
    if (next === 'string') {
      S.theta = MARK_THETA - 1.1;
      setPhase('circling');
    } else {
      setPhase('idle');
    }
  }
  function changeScenario(v: string) {
    const next = v as Scenario;
    setScenario(next);
    reset(next);
  }
  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (scenario === 'string') release();
      else if (phase === 'idle' || phase === 'gone') launch();
    }
  }

  /* ───────── current ball state ───────── */
  let pos: Vec;
  let vel: Vec;
  let attached = false;
  let visible = true;
  if (predict) {
    const th = reduced ? MARK_THETA - 0.9 : S.theta;
    pos = onCircle(C, radius, th);
    vel = tangentAt(th);
    attached = true;
  } else if (phase === 'idle' || phase === 'entry') {
    const start = onCircle(C, radius, THETA_IN);
    const d = tangentAt(THETA_IN);
    const s = phase === 'idle' ? 0 : Math.min(S.entryS, ENTRY_LEN);
    pos = { x: start.x - d.x * (ENTRY_LEN - s), y: start.y - d.y * (ENTRY_LEN - s) };
    vel = d;
  } else if (phase === 'circling') {
    pos = onCircle(C, radius, S.theta);
    vel = tangentAt(S.theta);
    attached = true;
  } else {
    const p0 = onCircle(C, S.relR, S.relTheta);
    const d = tangentAt(S.relTheta);
    pos = { x: p0.x + d.x * speed * S.tau, y: p0.y + d.y * speed * S.tau };
    vel = d;
    visible = phase === 'flying';
  }
  const moving = !predict && phase !== 'idle';
  const heading = deg(Math.atan2(vel.y, vel.x));
  const turning = attached && moving;

  /* ───────── derived drawing data ───────── */
  const markTheta = scenario === 'tube' ? thetaOut : MARK_THETA;
  const releaseTheta = last ? last.theta : markTheta;
  const releaseR = last ? last.r : radius;
  const ghostId = PATH_IDS.includes(predictionId as ExitPathId) ? (predictionId as ExitPathId) : undefined;
  const showGhostPaths = predict || !!last;
  const candidatePaths = useMemo(
    () => PATH_IDS.map((id) => ({ id, pts: exitPath(id, C, releaseR, releaseTheta, bounds) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [releaseR, releaseTheta, halfW],
  );
  const vLen = speed * sc * 0.2;
  const tLen = clamp(tension * 11 * (sc / 74), 14, 0.78 * radius * sc);

  const relPos = last ? onCircle(C, last.r, last.theta) : null;
  const strobes: Vec[] = [];
  const lastDone = !!last && phase !== 'flying'; // last flight finished: show its whole path
  if (relPos && last) {
    const d = tangentAt(last.theta);
    const maxT = lastDone ? Infinity : S.tau;
    for (let t = STROBE_DT; t <= maxT + 1e-9; t += STROBE_DT) {
      const p = { x: relPos.x + d.x * speed * t, y: relPos.y + d.y * speed * t };
      if (p.x < bounds.minX || p.x > bounds.maxX || p.y < bounds.minY || p.y > bounds.maxY) break;
      strobes.push(p);
    }
  }

  // Slack string after release: free end recoils to the peg over ~0.35 s.
  const recoil = phase === 'flying' ? clamp(S.tau / 0.35, 0, 1) : 1;
  const slackEnd = relPos ? { x: relPos.x * (1 - recoil) * 0.9, y: relPos.y * (1 - recoil) * 0.9 } : C;

  const tubeW = Math.max(0.17, 15 / sc);
  const tubeArc = (rr: number) => {
    const a0 = THETA_IN;
    const a1 = thetaOut;
    const p0 = onCircle(C, rr, a0);
    const p1 = onCircle(C, rr, a1);
    const large = a1 - a0 > Math.PI ? 1 : 0;
    return `M${X(p0.x)},${Yp(p0.y)} A${rr * sc},${rr * sc} 0 ${large} 0 ${X(p1.x)},${Yp(p1.y)}`;
  };
  const entryStart = (() => {
    const s0 = onCircle(C, radius, THETA_IN);
    const d = tangentAt(THETA_IN);
    return { x: s0.x - d.x * ENTRY_LEN, y: s0.y - d.y * ENTRY_LEN };
  })();

  const status = predict
    ? `A ball circles a peg on a string, ${fmt(radius, 1)} m long, at ${fmt(speed, 1)} m/s. Candidate paths after release are drawn from the marked point.`
    : phase === 'circling'
      ? scenario === 'string'
        ? `Ball circling at ${fmt(speed, 1)} m/s; string tension ${fmt(tension, 2)} newtons. Press Space or Release to let go.`
        : `Ball running through the curved tube; the wall pushes it inward with ${fmt(tension, 2)} newtons.`
      : phase === 'flying'
        ? `Released: moving in a straight line at ${fmt(speed, 1)} m/s, no force acting.`
        : phase === 'gone'
          ? `The ball has left the table along a straight line.${scenario === 'tube' ? ' Press Space to launch again.' : ''}`
          : 'Ball ready at the tube launcher. Press Space or Launch to fire it into the tube.';

  /* ───────── render ───────── */
  const scene = (
    <SimStage
      caption={
        <span className="pb-caption">
          <span>Seen from above · frictionless air table · grid = 25 cm{!predict && scenario === 'string' ? ' · tap the table or press Space to release' : ''}</span>
        </span>
      }
    >
      <div ref={sceneRef} className={`pb-scene ${!predict && (scenario === 'string' || phase === 'idle' || phase === 'gone') ? 'pb-scene--clickable' : ''}`}>
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          role={predict ? 'img' : 'button'}
          aria-label={`Air table seen from above. ${status}`}
          tabIndex={predict ? undefined : 0}
          onKeyDown={predict ? undefined : onKey}
          onPointerDown={
            predict ? undefined : scenario === 'string' ? release : () => (phase === 'idle' || phase === 'gone' ? launch() : undefined)
          }
        >
          <defs>
            <pattern id={`${uid}-holes`} width={0.25 * sc} height={0.25 * sc} patternUnits="userSpaceOnUse" x={W / 2} y={H / 2}>
              <circle cx={0.125 * sc} cy={0.125 * sc} r={1.1} fill={PAL.lineStrong} />
            </pattern>
            <radialGradient id={`${uid}-ball`} cx="35%" cy="30%" r="75%">
              <stop offset="0" stopColor={PAL.leafLight} />
              <stop offset="0.5" stopColor={PAL.leaf} />
              <stop offset="1" stopColor={PAL.forest} />
            </radialGradient>
          </defs>

          {/* table */}
          <rect x={4} y={4} width={W - 8} height={H - 8} rx={16} fill={PAL.surface} stroke={PAL.lineStrong} strokeWidth={5} />
          <rect x={8} y={8} width={W - 16} height={H - 16} rx={12} fill={`url(#${uid}-holes)`} />

          {/* past release paths (the tangent "star") */}
          {releases.slice(0, -1).map((r) => {
            const p0 = onCircle(C, r.r, r.theta);
            const d = tangentAt(r.theta);
            const L = rayToEdge(p0, d, bounds);
            return (
              <g key={r.n} opacity={0.5}>
                <line x1={X(p0.x)} y1={Yp(p0.y)} x2={X(p0.x + d.x * L)} y2={Yp(p0.y + d.y * L)} stroke={PAL.physics} strokeWidth={1.4} />
                <circle cx={X(p0.x)} cy={Yp(p0.y)} r={3} fill={PAL.physics} />
              </g>
            );
          })}

          {/* circle guide or tube */}
          {scenario === 'string' ? (
            <circle cx={X(0)} cy={Yp(0)} r={radius * sc} fill="none" stroke={PAL.muted} strokeWidth={1.2} strokeDasharray="3 5" opacity={0.7} />
          ) : (
            <g aria-hidden="true">
              <line x1={X(entryStart.x)} y1={Yp(entryStart.y)} x2={X(0)} y2={Yp(-radius)} stroke={PAL.lineStrong} strokeWidth={tubeW * sc + 6} strokeLinecap="round" opacity={0.45} />
              <path d={tubeArc(radius)} fill="none" stroke={PAL.inkSoft} strokeWidth={tubeW * sc + 6} strokeLinecap="butt" />
              <path d={tubeArc(radius)} fill="none" stroke={PAL.paper} strokeWidth={tubeW * sc} strokeLinecap="butt" />
              <path d={tubeArc(radius)} fill="none" stroke={PAL.surface} strokeWidth={2} strokeDasharray="1 7" opacity={0.9} />
              <rect x={X(entryStart.x) - 16} y={Yp(entryStart.y) - 9} width={14} height={18} rx={3} fill={PAL.root} stroke={PAL.soil} strokeWidth={1} />
              <HaloText x={X(0)} y={Yp(0) + 4} size={11} color={PAL.muted} weight={600}>
                curved tube
              </HaloText>
            </g>
          )}

          {/* candidate / predicted paths */}
          {showGhostPaths &&
            candidatePaths.map(({ id, pts }) => {
              const mine = id === ghostId;
              const show = predict || showAll || mine;
              if (!show || pts.length < 2) return null;
              const lab = alongPath(pts, id === 'radial' ? 0.85 : 0.6, id === 'spiral' ? 3.2 : 2.2);
              const nx = -lab.d.y;
              const ny = lab.d.x;
              const side = id === 'curve' || id === 'radial' ? 1 : -1;
              const lx = X(lab.p.x + nx * side * (14 / sc));
              const ly = Yp(lab.p.y + ny * side * (14 / sc));
              const emph = mine && (predict || !showAll);
              const text = mine && !predict ? `${GHOST_LABEL}: ${PATH_NAME[id]}` : PATH_NAME[id];
              const fs = wide ? 12 : 10.5;
              const halfText = text.length * fs * 0.29 + 6;
              return (
                <g key={id} opacity={predict ? (ghostId && !mine ? 0.55 : 0.9) : mine ? 0.9 : 0.55}>
                  <path
                    d={pathD(pts, X, Yp)}
                    fill="none"
                    stroke={PAL.inkSoft}
                    strokeWidth={emph ? 2.4 : 1.6}
                    strokeDasharray={emph ? '7 5' : '4 5'}
                    strokeLinecap="round"
                  />
                  <HaloText x={clamp(lx, halfText + 8, W - halfText - 8)} y={clamp(ly + 4, 20, H - 12)} size={fs} color={PAL.ink} weight={mine ? 700 : 600}>
                    {text}
                  </HaloText>
                </g>
              );
            })}

          {/* release mark (predict) */}
          {predict && (
            <g>
              <circle cx={X(onCircle(C, radius, markTheta).x)} cy={Yp(onCircle(C, radius, markTheta).y)} r={BALL_R + 4} fill="none" stroke={PAL.red} strokeWidth={1.6} strokeDasharray="2 3" />
              <HaloText x={X(onCircle(C, radius, markTheta).x)} y={Yp(onCircle(C, radius, markTheta).y) + BALL_R + 20} size={11} color={PAL.red} weight={700}>
                ✂ string cut here
              </HaloText>
            </g>
          )}

          {/* actual straight path + strobes */}
          {relPos && last && (
            <g>
              {(() => {
                const d = tangentAt(last.theta);
                const L = lastDone ? rayToEdge(relPos, d, bounds) : speed * S.tau;
                return <line x1={X(relPos.x)} y1={Yp(relPos.y)} x2={X(relPos.x + d.x * L)} y2={Yp(relPos.y + d.y * L)} stroke={PAL.physics} strokeWidth={2.2} opacity={0.75} />;
              })()}
              {strobes.map((p, i) => (
                <circle key={i} cx={X(p.x)} cy={Yp(p.y)} r={BALL_R} fill="none" stroke={PAL.forest} strokeWidth={1} opacity={0.3} />
              ))}
            </g>
          )}
          {relPos && last && (
            <g>
              <circle cx={X(relPos.x)} cy={Yp(relPos.y)} r={4} fill={PAL.surface} stroke={PAL.red} strokeWidth={2} />
              {(

                <HaloText
                  x={X(relPos.x + radialAt(last.theta).x * (22 / sc))}
                  y={Yp(relPos.y + radialAt(last.theta).y * (22 / sc)) + 4}
                  size={10.5}
                  color={PAL.red}
                  weight={700}
                >
                  {scenario === 'string' ? 'released' : 'exit'}
                </HaloText>
              )}
            </g>
          )}

          {/* peg + string */}
          {scenario === 'string' && (
            <g>
              {attached && visible && <line x1={X(0)} y1={Yp(0)} x2={X(pos.x)} y2={Yp(pos.y)} stroke={PAL.root} strokeWidth={2} />}
              {!attached && !predict && (
                <path
                  d={`M${X(0)},${Yp(0)} Q${X(slackEnd.x * 0.5 + 0.08)},${Yp(slackEnd.y * 0.5 - 0.1)} ${X(slackEnd.x)},${Yp(slackEnd.y)}`}
                  stroke={PAL.root}
                  strokeWidth={2}
                  fill="none"
                />
              )}
              <circle cx={X(0)} cy={Yp(0)} r={8} fill={PAL.inkSoft} />
              <circle cx={X(0)} cy={Yp(0)} r={3.2} fill={PAL.surface} />
            </g>
          )}

          {/* ball + vectors */}
          {visible && (
            <g>
              <circle cx={X(pos.x)} cy={Yp(pos.y)} r={BALL_R} fill={`url(#${uid}-ball)`} stroke={PAL.forest} strokeWidth={1} />
              {!predict && moving && (
                <Arrow x1={X(pos.x)} y1={Yp(pos.y)} x2={X(pos.x) + vel.x * vLen} y2={Yp(pos.y) - vel.y * vLen} color={PAL.physics} kind="velocity" width={2.6} />
              )}
              {!predict && turning && (
                <Arrow
                  x1={X(pos.x) + (-pos.x / radius) * (BALL_R + 2)}
                  y1={Yp(pos.y) - (-pos.y / radius) * (BALL_R + 2)}
                  x2={X(pos.x) + (-pos.x / radius) * (BALL_R + 2 + tLen)}
                  y2={Yp(pos.y) - (-pos.y / radius) * (BALL_R + 2 + tLen)}
                  color={PAL.red}
                  width={6}
                />
              )}
              {!predict && moving && (
                <HaloText x={X(pos.x) + vel.x * (vLen + 14)} y={Yp(pos.y) - vel.y * (vLen + 14) + 4} size={11} color={PAL.physics} weight={700} mono>
                  v
                </HaloText>
              )}
              {!predict && phase === 'flying' && S.tau < 1.4 && (
                <HaloText x={X(pos.x)} y={Yp(pos.y) - BALL_R - 10} size={10.5} color={PAL.ink} weight={650}>
                  no force
                </HaloText>
              )}
            </g>
          )}
        </svg>
        {predict && (
          <div className="pb-veil-mid pb-veil-mid--low">
            <PredictVeil />
          </div>
        )}
        {!predict && frozen && (
          <Badge tone="leaf">❚❚ Swing paused — drag the ball position, then release</Badge>
        )}
        {!predict && !frozen && rate === '0.25' && (phase === 'circling' || phase === 'flying' || phase === 'entry') && (
          <Badge>
            <span className="pb-badge__dot" /> Slow motion ¼×
          </Badge>
        )}
      </div>
    </SimStage>
  );

  const angleNow = norm360(deg(S.theta));
  const controls = (
    <SimControls>
      <div className="pb-btnrow">
        {scenario === 'string' ? (
          <>
            <SimButton primary onClick={release} disabled={predict || phase !== 'circling'} title="Let go of the string (Space)">
              ✂ Release
            </SimButton>
            <SimButton onClick={() => setFrozen((f) => !f)} disabled={predict || phase !== 'circling'}>
              {frozen ? '▶ Swing' : '❚❚ Pause swing'}
            </SimButton>
          </>
        ) : (
          <SimButton primary onClick={launch} disabled={predict || (phase !== 'idle' && phase !== 'gone')} title="Fire the ball into the tube">
            {phase === 'gone' ? '↻ Launch again' : '▶ Launch'}
          </SimButton>
        )}
        <SimButton onClick={() => reset()} disabled={predict}>
          Reset
        </SimButton>
      </div>
      <SimToggle
        label="Set-up"
        value={scenario}
        onChange={changeScenario}
        disabled={predict || phase === 'flying' || phase === 'entry'}
        options={[
          { value: 'string', label: 'Ball on a string' },
          { value: 'tube', label: 'Curved tube' },
        ]}
      />
      <SimToggle
        label="Playback"
        value={rate}
        onChange={(v) => setRate(v as Rate)}
        disabled={predict}
        options={[
          { value: '1', label: '1×' },
          { value: '0.25', label: '¼×' },
        ]}
      />
      <Check label="Show all four predictions" checked={showAll} onChange={setShowAll} disabled={predict} />
      {scenario === 'string' && frozen && !predict && (
        <SimSlider
          label="Ball position"
          value={Math.round(angleNow)}
          min={0}
          max={359}
          step={1}
          onChange={(v) => {
            S.theta = (v * Math.PI) / 180;
            setFrame((f) => f + 1);
          }}
          format={(v) => `${v}°`}
          disabled={phase !== 'circling'}
        />
      )}
      <SimSlider label="Speed" value={speed} min={1.5} max={5} step={0.5} onChange={setSpeed} format={(v) => `${fmt(v, 1)} m/s`} disabled={predict || phase === 'flying' || phase === 'entry'} />
      <SimSlider label="Radius" value={radius} min={0.6} max={1.4} step={0.1} onChange={(v) => { setRadius(v); if (scenario === 'tube') reset(); }} format={(v) => `${fmt(v, 1)} m`} disabled={predict || phase === 'flying' || phase === 'entry'} />
      {scenario === 'tube' && (
        <SimSlider label="Tube length" value={tubeDeg} min={90} max={270} step={15} onChange={(v) => { setTubeDeg(v); reset(); }} format={(v) => `${v}°`} disabled={predict || phase === 'entry' || phase === 'circling' || phase === 'flying'} />
      )}
    </SimControls>
  );

  const pull = turning ? tension : 0;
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
              <h4 className="pb-card__title">Direction of travel</h4>
              <span className="pb-card__sub">ball mass {MASS} kg</span>
            </div>
            <div className="pb-dialrow">
              <Dial heading={heading} turning={turning} hidden={predict} />
              <div className="pb-readouts pb-readouts--2">
                <Readout label="speed" value={`${fmt(moving || predict ? speed : 0, 1)} m/s`} color={PAL.physics} />
                <Readout label="inward pull" value={predict ? '—' : `${fmt(pull, 2)} N`} color={PAL.red} />
                <Readout label="turning" value={predict ? '—' : `${fmt(turning ? deg(omega) : 0, 0)}°/s`} color={PAL.inkSoft} />
                <Readout label="direction" value={predict ? '—' : `${fmt(norm360(heading), 0)}°`} color={PAL.leaf} />
              </div>
            </div>
            <p className="pb-finding">
              {predict
                ? 'Make your prediction to start the experiment.'
                : turning
                  ? <>The {scenario === 'string' ? 'string' : 'tube wall'} pulls the ball <b>inward</b> ({fmt(tension, 2)} N), so its direction keeps changing.</>
                  : phase === 'flying' || phase === 'gone'
                    ? <>No pull, so <b>the direction stops changing</b>: {fmt(norm360(heading), 0)}° from release until it leaves the table.</>
                    : 'Launch the ball into the tube.'}
            </p>
          </div>
          <div className="pb-card">
            <div className="pb-card__head">
              <h4 className="pb-card__title">Release log</h4>
              <span className="pb-card__sub">turning after release</span>
            </div>
            {releases.length === 0 ? (
              <p className="pb-finding">{predict ? 'Releases will be recorded here.' : scenario === 'string' ? 'Release the ball — try several different points on the circle.' : 'Launch the ball and watch where it goes after the tube.'}</p>
            ) : (
              <ol className="pb-log">
                {releases
                  .slice()
                  .reverse()
                  .slice(0, 4)
                  .map((r) => (
                    <li key={r.n}>
                      <span className="pb-log__n">#{r.n}</span>
                      <span>
                        {r.scenario === 'string' ? 'released' : 'tube exit'} at {fmt(norm360(deg(r.theta)), 0)}°
                      </span>
                      <b>turned 0.0°</b>
                    </li>
                  ))}
              </ol>
            )}
            <Legend
              items={[
                { label: 'velocity', color: PAL.physics },
                { label: 'pull (tension)', color: PAL.red, shape: 'block' },
                ...(ghostId ? [{ label: GHOST_LABEL, color: PAL.inkSoft, dash: true }] : []),
              ]}
            />
          </div>
        </div>
      </div>
      <LiveNote text={note} />
    </div>
  );
}

export const curvedExitLab: LabDefinition = {
  id: 'lab.phys.curved-exit',
  domain: 'physics',
  title: 'Let go of the string',
  tagline: 'A ball whirls round on a string. The instant you let go, which way does it fly?',
  misconceptionIds: ['phys.mc.curved-memory', 'phys.mc.centrifugal'],
  setup:
    'Seen from above: a ball on a frictionless air table is tied to a peg and whirls round in a circle at a steady speed. At the marked point the **string is cut**. Four possible paths are drawn from that point.',
  prediction: {
    prompt: 'Which path does the ball take after the string is cut?',
    options: [
      { id: 'curve', text: '**Keeps curving** — it carries on round for a while, gradually straightening out.', correct: false, misconceptionId: 'phys.mc.curved-memory' },
      { id: 'radial', text: '**Straight out** — it flies directly away from the peg.', correct: false, misconceptionId: 'phys.mc.centrifugal' },
      { id: 'tangent', text: '**Straight on** — in a straight line, in the direction it was moving at that instant.', correct: true },
      { id: 'spiral', text: '**Spirals out** — it is flung outward while still circling the peg.', correct: false, misconceptionId: 'phys.mc.centrifugal' },
    ],
  },
  observeInstructions:
    'Press **Release** (or tap the table) at any point — try several different points. Then switch to **Curved tube** and see what the ball does when it leaves the tube.',
  reveal:
    'Every time, the ball leaves along a **straight line in the direction it was moving at that instant — a tangent to the circle**. While it circled, the string was pulling it **inward**, constantly turning its velocity; nothing was pushing it outward. Cut the string and that inward pull disappears, so nothing changes its speed or direction any more. A ball doesn’t “remember” a curve — and the outward fling you feel when you swing something is really your hand pulling inward to keep it turning.',
  explainPrompt: 'Why does the ball go off in a straight line along the tangent — not straight out, and not still curving?',
  Simulation: CurvedExitSim,
};
