/**
 * lab.math.balance — "Keep it level"
 * Confronts math.mc.equals-do-something. A real two-pan balance: 8 kg + 4 kg on the left,
 * a 5 kg weight and a mystery box □ on the right. The beam is a damped physical pendulum:
 *   (I₀ + Σm·L²)·θ'' = g·L·(m_R − m_L)·cos θ − M·g·d·sin θ − c·θ'
 * so it swings, settles at tan θ = L·Δm / (M·d) and rests on its end-stops when Δm is large.
 * It only comes to rest level when □ = 7. Step 2 turns the box into x and solves x + 5 = 12
 * by taking equal amounts off both pans (the beam stays level) — or off one pan (it tips).
 */
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, SimButton, SimControls, SimStage, SimToggle, useAnimationFrame } from '../shared/SimKit';
import { PAL, clamp, lerp, safeId, useElementWidth, useOnce, useReducedMotion, useSpring, useWhenStable } from './b-kit';
import { BALANCE, restAngle, settleBeam, stepBeam, type BeamState } from './b-models';

const { MAX_TILT } = BALANCE;

/* ───────── the problem ───────── */
const LEFT_BLOCKS = [8, 4];
const LEFT_TOTAL = 12;
const RIGHT_FIXED = 5;
const BOX_MAX = 20;
const ANSWER = 7;
/** Box value each prediction option claims makes the beam level. */
const PREDICTED_BOX: Record<string, number> = { a: 12, b: 17, c: 7 };

type Phase = 'find' | 'solve';
type Tilt = 'level' | 'left' | 'right';
type Action = 'start' | 'both' | 'left' | 'right';
interface SolveStep {
  n: number; // unit cubes beside x on the left
  m: number; // unit cubes on the right
  action: Action;
}
interface Flying {
  id: number;
  side: 'L' | 'R';
  slot: number;
}

const tiltOf = (mL: number, mR: number): Tilt => (mL === mR ? 'level' : mR > mL ? 'right' : 'left');

function BalanceSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const [wrapRef, measured] = useElementWidth<HTMLDivElement>();

  const predictedBox = predictionId ? PREDICTED_BOX[predictionId] : undefined;
  const initialBox = predictedBox ?? 12;

  const [phase, setPhase] = useState<Phase>('find');
  const [box, setBox] = useState(initialBox);
  const [locked, setLocked] = useState(true);
  const [trials, setTrials] = useState<{ box: number; tilt: Tilt }[]>([]);
  const [steps, setSteps] = useState<SolveStep[]>([{ n: 5, m: 12, action: 'start' }]);
  const [flying, setFlying] = useState<Flying[]>([]);
  const flyId = useRef(0);

  const cur = steps[steps.length - 1];
  const mL = phase === 'find' ? LEFT_TOTAL : ANSWER + cur.n;
  const mR = phase === 'find' ? box + RIGHT_FIXED : cur.m;
  const held = predict || (phase === 'find' && locked);
  const target = held ? 0 : restAngle(mL, mR);
  const tilt = tiltOf(mL, mR);

  /* ───────── beam dynamics (model in b-models.ts) ───────── */
  const beam = useRef<BeamState>({ theta: 0, omega: 0 });
  const [angle, setAngle] = useState(0);
  const [moving, setMoving] = useState(false);
  const heldRef = useRef(held);
  heldRef.current = held;
  const massRef = useRef({ mL, mR });
  massRef.current = { mL, mR };

  useEffect(() => {
    const b = beam.current;
    if (reduced) {
      b.theta = target;
      b.omega = 0;
      setAngle(target);
      setMoving(false);
      return;
    }
    if (Math.abs(b.theta - target) > 1e-4 || Math.abs(b.omega) > 1e-4) setMoving(true);
  }, [target, reduced]);

  useAnimationFrame(moving, (dt) => {
    const b = beam.current;
    const { mL: l, mR: r } = massRef.current;
    stepBeam(b, l, r, heldRef.current, dt);
    if (settleBeam(b, l, r, heldRef.current)) setMoving(false);
    setAngle(b.theta);
  });

  const lockAmt = useSpring(held ? 1 : 0, { reduced, freq: 2.4, damping: 1 }).value;
  const settled = !moving;

  /* ───────── evidence + the decisive trial ───────── */
  useWhenStable(!predict && phase === 'find' && !locked && settled, `${box}`, 420, () => {
    setTrials((prev) => [...prev.filter((t) => t.box !== box), { box, tilt }].slice(-6));
  });
  useWhenStable(!predict && phase === 'find' && !locked && settled && box === ANSWER, 'level', 500, observed);

  /* ───────── actions ───────── */
  const changeBox = useCallback((v: number) => setBox(clamp(Math.round(v), 0, BOX_MAX)), []);
  function release() {
    if (!locked) return;
    beam.current.theta = 0;
    beam.current.omega = 0;
    setLocked(false);
  }
  function resetFind() {
    setLocked(true);
    setBox(initialBox);
  }
  function take(action: Exclude<Action, 'start'>) {
    const n = action === 'right' ? cur.n : cur.n - 1;
    const m = action === 'left' ? cur.m : cur.m - 1;
    if (n < 0 || m < 0) return;
    if (!reduced) {
      const add: Flying[] = [];
      if (action !== 'right') add.push({ id: ++flyId.current, side: 'L', slot: cur.n - 1 });
      if (action !== 'left') add.push({ id: ++flyId.current, side: 'R', slot: cur.m - 1 });
      setFlying((f) => [...f, ...add]);
      const ids = add.map((a) => a.id);
      window.setTimeout(() => setFlying((f) => f.filter((x) => !ids.includes(x.id))), 650);
    }
    setSteps((s) => [...s, { n, m, action }]);
  }
  function undo() {
    setSteps((s) => (s.length > 1 ? s.slice(0, -1) : s));
  }
  function restartSolve() {
    setSteps([{ n: 5, m: 12, action: 'start' }]);
  }
  function switchPhase(p: Phase) {
    setPhase(p);
    if (p === 'solve') restartSolve();
  }

  const solved = phase === 'solve' && cur.n === 0 && cur.m === ANSWER;
  const unbalancedSolve = phase === 'solve' && ANSWER + cur.n !== cur.m;

  /* ───────── status text ───────── */
  const tiltWords: Record<Tilt, string> = {
    level: 'Level: both pans weigh the same',
    right: 'Right pan is heavier, so it sinks',
    left: 'Left pan is heavier, so it sinks',
  };
  let status: string;
  if (predict) status = 'The beam is held level until you make your prediction.';
  else if (phase === 'find' && locked) status = 'The beam is held level. Choose a weight for the box, then release it.';
  else if (phase === 'find') status = settled ? tiltWords[tilt] : 'Swinging…';
  else if (steps.length === 1) status = 'The box is now called x, and its weight is hidden. Each cube weighs 1 kg. Get x on its own without tipping the beam.';
  else if (solved) status = 'x is alone, and the beam is still level: x = 7.';
  else if (unbalancedSolve) status = 'Not level any more: the two sides are no longer equal.';
  else status = 'Still level: taking the same from both sides keeps them equal.';

  const W = Math.max(260, measured);

  return (
    <div className="mb-lab mb-balance" data-mode={mode}>
      <SimStage
        caption={
          <span className="mb-legend">
            <span className="mb-legend__item">{status}</span>
          </span>
        }
      >
        <div className={`mb-scene ${predict ? 'is-predict' : ''}`} ref={wrapRef}>
          <div className="mb-eqbar">
            {phase === 'find' ? (
              <FindEquation predict={predict} box={box} tilt={tilt} locked={locked} />
            ) : (
              <SolveEquation n={cur.n} m={cur.m} solved={solved} />
            )}
            {!predict && (
              <span
                className={`mb-tag ${
                  phase === 'find' && locked ? 'mb-tag--neutral' : tilt === 'level' ? 'mb-tag--good' : 'mb-tag--warn'
                }`}
              >
                {phase === 'find' && locked ? (
                  <>
                    <span aria-hidden="true">⏸</span> held level
                  </>
                ) : !settled ? (
                  <>
                    <span aria-hidden="true">↔</span> swinging
                  </>
                ) : tilt === 'level' ? (
                  <>
                    <span aria-hidden="true">⚖</span> level
                  </>
                ) : (
                  <>
                    <span aria-hidden="true">{tilt === 'right' ? '↘' : '↙'}</span> {tilt} side down
                  </>
                )}
              </span>
            )}
          </div>
          <p className="mb-sr" aria-live="polite">
            {!predict && settled ? status : ''}
          </p>
          <BalanceDrawing
            W={W}
            angle={angle}
            lockAmt={lockAmt}
            phase={phase}
            predict={predict}
            box={box}
            n={cur.n}
            m={cur.m}
            mL={mL}
            mR={mR}
            solved={solved}
            flying={flying}
            ghost={
              !predict && phase === 'find' && !locked && predictedBox !== undefined && box === predictedBox
                ? predictedBox === ANSWER
                  ? 'match'
                  : 'level'
                : undefined
            }
          />
          {predict && (
            <div className="mb-veil-slot">
              <PredictVeil>Make your prediction first</PredictVeil>
            </div>
          )}
        </div>
      </SimStage>

      <SimControls>
        <SimToggle
          label="Step"
          value={phase}
          disabled={predict}
          onChange={(v) => switchPhase(v as Phase)}
          options={[
            { value: 'find', label: '1 · Find □' },
            { value: 'solve', label: '2 · Solve x + 5 = 12' },
          ]}
        />
        {phase === 'find' && (
          <div className="mb-stepper" role="group" aria-label="Weight in the box">
            <span className="sk-slider__label" aria-hidden="true">
              Box □ weighs
            </span>
            <div className="mb-stepper__row">
              <button type="button" className="mb-step" onClick={() => changeBox(box - 1)} disabled={predict || box <= 0} aria-label="One kilogram less in the box">
                −
              </button>
              <output className="mb-stepper__value" aria-live="off">
                {predict ? '?' : box}
                <small> kg</small>
              </output>
              <button type="button" className="mb-step" onClick={() => changeBox(box + 1)} disabled={predict || box >= BOX_MAX} aria-label="One kilogram more in the box">
                +
              </button>
              <input
                className="mb-stepper__range"
                type="range"
                min={0}
                max={BOX_MAX}
                step={1}
                value={predict ? 0 : box}
                disabled={predict}
                aria-label="Box weight in kilograms"
                aria-valuetext={`${box} kilograms`}
                onChange={(e) => changeBox(Number(e.target.value))}
              />
            </div>
          </div>
        )}
      </SimControls>

      <div className="mb-row">
        {phase === 'find' ? (
          <div className="mb-actions">
            {locked ? (
              <SimButton primary onClick={release} disabled={predict}>
                ▶ Release the beam
              </SimButton>
            ) : (
              <SimButton onClick={() => setLocked(true)}>⏸ Hold it level</SimButton>
            )}
            <SimButton onClick={resetFind} disabled={predict}>
              Reset
            </SimButton>
          </div>
        ) : (
          <div className="mb-actions mb-actions--solve">
            <SimButton primary onClick={() => take('both')} disabled={cur.n <= 0 || cur.m <= 0}>
              −1 kg from both pans
            </SimButton>
            <SimButton onClick={() => take('left')} disabled={cur.n <= 0}>
              −1 kg left only
            </SimButton>
            <SimButton onClick={() => take('right')} disabled={cur.m <= 0}>
              −1 kg right only
            </SimButton>
            <SimButton onClick={undo} disabled={steps.length <= 1}>
              ↶ Undo
            </SimButton>
            <SimButton onClick={restartSolve} disabled={steps.length <= 1}>
              Start over
            </SimButton>
          </div>
        )}
      </div>

      {!predict && phase === 'find' && <FindLog trials={trials} />}
      {!predict && phase === 'solve' && <SolveLog steps={steps} />}
    </div>
  );
}

/* ───────── equations (HTML, above the drawing) ───────── */

function FindEquation({ predict, box, tilt, locked }: { predict: boolean; box: number; tilt: Tilt; locked: boolean }) {
  const right = box + RIGHT_FIXED;
  const rel = predict || locked ? '=' : tilt === 'level' ? '=' : tilt === 'right' ? '<' : '>';
  const relClass = predict || locked ? '' : tilt === 'level' ? 'is-eq' : 'is-ne';
  return (
    <p className="mb-eq" aria-label={predict ? '8 plus 4 equals box plus 5' : `8 plus 4 is ${LEFT_TOTAL}; box plus 5 is ${right}`}>
      <span className="mb-eq__side">
        <span>8 + 4</span>
        <span className="mb-eq__sub">{LEFT_TOTAL} kg</span>
      </span>
      <span className={`mb-eq__rel ${relClass}`}>{rel}</span>
      <span className="mb-eq__side">
        <span>
          <span className="mb-eq__box">{predict ? '□' : box}</span> + 5
        </span>
        <span className="mb-eq__sub">{predict ? '? kg' : `${right} kg`}</span>
      </span>
    </p>
  );
}

function SolveEquation({ n, m, solved }: { n: number; m: number; solved: boolean }) {
  const level = ANSWER + n === m;
  return (
    <p className="mb-eq" aria-label={`x ${n ? `plus ${n}` : ''} ${level ? 'equals' : 'does not balance'} ${m}`}>
      <span className="mb-eq__side">
        <span>
          <span className="mb-eq__box mb-eq__box--x">x</span>
          {n > 0 && <> + {n}</>}
        </span>
        <span className="mb-eq__sub">left pan</span>
      </span>
      <span className={`mb-eq__rel ${level ? 'is-eq' : 'is-ne'}`}>{level ? '=' : '≠'}</span>
      <span className="mb-eq__side">
        <span>{m}</span>
        <span className="mb-eq__sub">right pan</span>
      </span>
      {solved && <span className="mb-eq__win">✓ solved</span>}
    </p>
  );
}

/* ───────── evidence logs ───────── */

function FindLog({ trials }: { trials: { box: number; tilt: Tilt }[] }) {
  if (!trials.length) return <p className="mb-hint">Each box weight you release is logged here.</p>;
  return (
    <div className="mb-log">
      <span className="sk-slider__label">Your trials</span>
      <ul className="mb-log__list">
        {trials.map((t) => (
          <li key={t.box} className={`mb-log__item ${t.tilt === 'level' ? 'is-good' : 'is-warn'}`}>
            <span className="mb-log__eq mono">□ = {t.box}</span>
            <span className="mb-log__rel mono" aria-label={`left 12 kilograms, right ${t.box + RIGHT_FIXED} kilograms`}>
              12 {t.tilt === 'level' ? '=' : t.tilt === 'right' ? '<' : '>'} {t.box + RIGHT_FIXED}
            </span>
            <span className="mb-log__verdict">{t.tilt === 'level' ? '⚖ level' : `${t.tilt === 'right' ? '↘' : '↙'} ${t.tilt} sinks`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SolveLog({ steps }: { steps: SolveStep[] }) {
  const notes: Record<Action, string> = {
    start: 'start: the beam is level',
    both: 'took 1 kg off both pans',
    left: 'took 1 kg off the left pan only',
    right: 'took 1 kg off the right pan only',
  };
  return (
    <div className="mb-log">
      <span className="sk-slider__label">Your working</span>
      <ol className="mb-steps">
        {steps.map((s, i) => {
          const level = ANSWER + s.n === s.m;
          const win = level && s.n === 0;
          return (
            <li key={i} className={win ? 'is-win' : level ? '' : 'is-bad'}>
              <span className="mb-steps__eq">
                x{s.n > 0 ? ` + ${s.n}` : ''} {level ? '=' : '≠'} {s.m}
                {win ? ' ✓' : ''}
              </span>
              <span className="mb-steps__note">
                {notes[s.action]}
                {!level && ' — the beam tipped'}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ───────── the balance ───────── */

function BalanceDrawing({
  W,
  angle,
  lockAmt,
  phase,
  predict,
  box,
  n,
  m,
  mL,
  mR,
  solved,
  flying,
  ghost,
}: {
  W: number;
  angle: number;
  lockAmt: number;
  phase: Phase;
  predict: boolean;
  box: number;
  n: number;
  m: number;
  mL: number;
  mR: number;
  solved: boolean;
  flying: Flying[];
  ghost?: 'level' | 'match';
}) {
  const uid = safeId(useId());
  const H = Math.round(clamp(W * 0.52, 290, 380));
  const cx = W / 2;
  const pivotY = 58;
  const panW = clamp(W * 0.3, 92, 190);
  const arm = Math.min(clamp(W * 0.3, 90, 250), W / 2 - 10 - panW / 2);
  const hang = clamp(H * 0.38, 104, 146);
  const baseY = H - 26;
  const deg = (angle * 180) / Math.PI;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hookL = { x: cx - arm * cos, y: pivotY - arm * sin };
  const hookR = { x: cx + arm * cos, y: pivotY + arm * sin };
  const unit = clamp((hang - 26) / BOX_MAX, 3, 5.6); // px per kg for block heights
  const cube = Math.max(9, Math.min(18, (panW - 10) / 6 - 3));
  const levelPanTop = pivotY + hang;
  const postTop = lerp(baseY, levelPanTop + 14, clamp(lockAmt, 0, 1));
  const pointerLen = Math.min(baseY - pivotY - 64, 150);

  return (
    <svg
      className="mb-svg"
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      role="img"
      aria-label={
        phase === 'find'
          ? `Pan balance. Left pan: 8 kilogram and 4 kilogram weights, ${mL} kilograms in all. Right pan: a 5 kilogram weight and the box${predict ? '' : ` holding ${box} kilograms, ${mR} in all`}. The beam is tilted ${Math.abs(deg).toFixed(0)} degrees${deg > 0.5 ? ', right side down' : deg < -0.5 ? ', left side down' : ', level'}.`
          : `Pan balance. Left pan: box x and ${n} one-kilogram cubes. Right pan: ${m} one-kilogram cubes. ${Math.abs(deg) < 0.5 ? 'The beam is level.' : 'The beam is tilted.'}`
      }
    >
      <defs>
        <linearGradient id={`${uid}-brass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={PAL.rootLight} />
          <stop offset="1" stopColor={PAL.root} />
        </linearGradient>
        <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={PAL.root} />
          <stop offset="1" stopColor={PAL.soil} />
        </linearGradient>
        <linearGradient id={`${uid}-iron`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={PAL.inkSoft} />
          <stop offset="0.45" stopColor={PAL.forest} />
          <stop offset="1" stopColor={PAL.ink} />
        </linearGradient>
      </defs>

      {/* ground shadow + base */}
      <ellipse cx={cx} cy={baseY + 16} rx={Math.min(W * 0.42, arm + panW * 0.6)} ry={6} fill={PAL.ink} opacity={0.07} />
      <path
        d={`M ${cx - 70} ${baseY + 14} L ${cx - 54} ${baseY - 2} H ${cx + 54} L ${cx + 70} ${baseY + 14} Z`}
        fill={`url(#${uid}-wood)`}
      />
      <rect x={cx - 76} y={baseY + 12} width={152} height={6} rx={3} fill={PAL.soil} />

      {/* arrest posts — they hold the pans level until release */}
      {lockAmt > 0.01 &&
        [cx - arm, cx + arm].map((px) => (
          <g key={px} opacity={clamp(lockAmt * 1.5, 0, 1)}>
            <rect x={px - 2.5} y={postTop} width={5} height={baseY + 12 - postTop} fill={PAL.inkSoft} rx={2} />
            <rect x={px - 13} y={postTop - 3} width={26} height={5} rx={2.5} fill={PAL.forest} />
          </g>
        ))}
      <rect x={cx - arm - 18} y={baseY + 10} width={36} height={8} rx={3} fill={PAL.soil} opacity={0.85} />
      <rect x={cx + arm - 18} y={baseY + 10} width={36} height={8} rx={3} fill={PAL.soil} opacity={0.85} />

      {/* pillar */}
      <rect x={cx - 6} y={pivotY + 6} width={12} height={baseY - pivotY - 6} rx={4} fill={`url(#${uid}-iron)`} />

      {/* pointer scale on a dial plate */}
      <g aria-hidden="true">
        <path
          d={(() => {
            const a = MAX_TILT + 0.07;
            const r1 = pointerLen - 10;
            const r2 = pointerLen + 18;
            const p = (r: number, t: number) => `${cx - Math.sin(t) * r} ${pivotY + Math.cos(t) * r}`;
            return `M ${p(r1, -a)} A ${r1} ${r1} 0 0 1 ${p(r1, a)} L ${p(r2, a)} A ${r2} ${r2} 0 0 0 ${p(r2, -a)} Z`;
          })()}
          fill={PAL.surface}
          stroke={PAL.lineStrong}
          strokeWidth={1.2}
        />
        {Array.from({ length: 9 }, (_, i) => {
          const a = ((i - 4) * 3.5 * Math.PI) / 180;
          const r1 = pointerLen - 2;
          const r2 = pointerLen + (i === 4 ? 10 : 6);
          return (
            <line
              key={i}
              x1={cx - Math.sin(a) * r1}
              y1={pivotY + Math.cos(a) * r1}
              x2={cx - Math.sin(a) * r2}
              y2={pivotY + Math.cos(a) * r2}
              stroke={i === 4 ? PAL.leaf : PAL.inkSoft}
              strokeWidth={i === 4 ? 3 : 1.4}
              strokeLinecap="round"
            />
          );
        })}
      </g>
      {/* pointer needle (rotates with the beam) */}
      <g transform={`rotate(${deg} ${cx} ${pivotY})`}>
        <path d={`M ${cx - 2} ${pivotY} L ${cx - 0.8} ${pivotY + pointerLen - 6} H ${cx + 0.8} L ${cx + 2} ${pivotY} Z`} fill={PAL.root} />
        <path
          d={`M ${cx - 3.5} ${pivotY + pointerLen - 8} L ${cx} ${pivotY + pointerLen + 8} L ${cx + 3.5} ${pivotY + pointerLen - 8} Z`}
          fill={predict ? PAL.muted : Math.abs(deg) < 0.4 ? PAL.leaf : PAL.red}
        />
      </g>

      {/* ghost: the level beam the learner expected */}
      {ghost === 'level' && Math.abs(deg) > 1 && (
        <g aria-hidden="true" className="mb-fade">
          <line x1={cx - arm} x2={cx + arm} y1={pivotY} y2={pivotY} stroke={PAL.ink} strokeOpacity={0.55} strokeWidth={2} strokeDasharray="5 5" />
          {/* label sits above the end that went down, where the beam is out of the way */}
          <text
            x={deg > 0 ? cx + arm : cx - arm}
            y={pivotY - 10}
            textAnchor={deg > 0 ? 'end' : 'start'}
            className="mb-svg__small"
            fill={PAL.inkSoft}
          >
            {arm < 160 ? 'you expected level' : 'your prediction: level here'}
          </text>
        </g>
      )}

      {/* pans, strings and their loads */}
      <Pan gid={uid} hook={hookL} hang={hang} panW={panW} label={phase === 'find' ? `${mL} kg` : solved ? '7 kg' : n > 0 ? `x + ${n} kg` : 'x kg'}>
        {phase === 'find' ? (
          <>
            <IronWeight gid={uid} kg={LEFT_BLOCKS[0]} x={-panW * 0.21} w={panW * 0.36} unit={unit} />
            <IronWeight gid={uid} kg={LEFT_BLOCKS[1]} x={panW * 0.21} w={panW * 0.32} unit={unit} />
          </>
        ) : (
          <>
            <MysteryBox label="x" kg={ANSWER} x={-panW * 0.22} w={panW * 0.36} unit={unit} reveal={solved} />
            <Cubes count={n} cols={3} cube={cube} x0={panW * 0.02} flying={flying.filter((f) => f.side === 'L')} />
          </>
        )}
      </Pan>
      <Pan gid={uid} hook={hookR} hang={hang} panW={panW} label={predict ? '? kg' : `${mR} kg`}>
        {phase === 'find' ? (
          <>
            <IronWeight gid={uid} kg={RIGHT_FIXED} x={-panW * 0.21} w={panW * 0.32} unit={unit} />
            <MysteryBox label={predict ? '?' : String(box)} kg={predict ? 6 : box} x={panW * 0.21} w={panW * 0.36} unit={unit} reveal={false} glyph />
          </>
        ) : (
          <Cubes count={m} cols={6} cube={cube} x0={-panW / 2 + 6} flying={flying.filter((f) => f.side === 'R')} />
        )}
      </Pan>

      {/* beam (rotates about the knife edge) */}
      <g transform={`rotate(${deg} ${cx} ${pivotY})`}>
        <path
          d={`M ${cx - arm - 6} ${pivotY - 2.5} L ${cx - 16} ${pivotY - 6} H ${cx + 16} L ${cx + arm + 6} ${pivotY - 2.5} V ${pivotY + 2.5} L ${cx + 16} ${pivotY + 6} H ${cx - 16} L ${cx - arm - 6} ${pivotY + 2.5} Z`}
          fill={PAL.forest}
        />
        <circle cx={cx - arm} cy={pivotY} r={3.5} fill={PAL.rootLight} stroke={PAL.forest} strokeWidth={1.5} />
        <circle cx={cx + arm} cy={pivotY} r={3.5} fill={PAL.rootLight} stroke={PAL.forest} strokeWidth={1.5} />
      </g>
      {/* knife edge / pivot cap */}
      <path d={`M ${cx - 11} ${pivotY + 14} L ${cx} ${pivotY - 1} L ${cx + 11} ${pivotY + 14} Z`} fill={PAL.forest} />
      <circle cx={cx} cy={pivotY} r={7} fill={`url(#${uid}-brass)`} stroke={PAL.forest} strokeWidth={2} />

      {ghost === 'match' && Math.abs(deg) < 0.5 && (
        <text x={cx} y={pivotY - 18} textAnchor="middle" className="mb-svg__small mb-fade" fill={PAL.leaf} style={{ fontWeight: 700 }}>
          level, just as you predicted
        </text>
      )}
    </svg>
  );
}

/** A pan hanging from a hook; children are drawn in pan-local coords (origin = centre of the pan's top surface). */
function Pan({ gid, hook, hang, panW, label, children }: { gid: string; hook: { x: number; y: number }; hang: number; panW: number; label: string; children: ReactNode }) {
  const top = hook.y + hang;
  const half = panW / 2;
  return (
    <g>
      <line x1={hook.x} y1={hook.y} x2={hook.x - half + 4} y2={top} stroke={PAL.inkSoft} strokeWidth={1.2} />
      <line x1={hook.x} y1={hook.y} x2={hook.x + half - 4} y2={top} stroke={PAL.inkSoft} strokeWidth={1.2} />
      <line x1={hook.x} y1={hook.y} x2={hook.x} y2={top - 2} stroke={PAL.inkSoft} strokeWidth={0.8} strokeOpacity={0.4} />
      <g transform={`translate(${hook.x}, ${top})`}>{children}</g>
      <path d={`M ${hook.x - half} ${top} Q ${hook.x} ${top + 26} ${hook.x + half} ${top} Z`} fill={`url(#${gid}-brass)`} stroke={PAL.root} strokeWidth={1} />
      <rect x={hook.x - half - 2} y={top - 1.5} width={panW + 4} height={3.5} rx={1.75} fill={PAL.root} />
      <rect x={hook.x - (label.length * 3.6 + 12)} y={top + 17} width={label.length * 7.2 + 24} height={19} rx={9.5} fill={PAL.surface} stroke={PAL.line} />
      <text x={hook.x} y={top + 30.5} textAnchor="middle" className="mb-svg__small" fill={PAL.ink} style={{ fontWeight: 700 }}>
        {label}
      </text>
    </g>
  );
}

function IronWeight({ gid, kg, x, w, unit }: { gid: string; kg: number; x: number; w: number; unit: number }) {
  const h = Math.max(16, kg * unit);
  const knobW = Math.min(14, w * 0.4);
  return (
    <g>
      <rect x={x - knobW / 2} y={-h - 6} width={knobW} height={8} rx={3} fill={PAL.forest} />
      <path d={`M ${x - w / 2} 0 L ${x - w / 2 + 3} ${-h} H ${x + w / 2 - 3} L ${x + w / 2} 0 Z`} fill={`url(#${gid}-iron)`} />
      <rect x={x - w / 2 + 4} y={-h + 2} width={w - 8} height={2} rx={1} fill={PAL.surface} opacity={0.2} />
      <text x={x} y={-h / 2 + 4.5} textAnchor="middle" className="mb-svg__block" fill={PAL.surface} style={{ fontSize: h < 22 ? 11 : 13 }}>
        {kg} kg
      </text>
    </g>
  );
}

function MysteryBox({ label, kg, x, w, unit, reveal, glyph }: { label: string; kg: number; x: number; w: number; unit: number; reveal: boolean; glyph?: boolean }) {
  const empty = kg <= 0;
  const h = Math.max(18, kg * unit);
  return (
    <g>
      <rect
        x={x - w / 2}
        y={-h}
        width={w}
        height={h}
        rx={2}
        fill={empty ? 'none' : PAL.rootLight}
        stroke={PAL.root}
        strokeWidth={1.5}
        strokeDasharray={empty ? '4 3' : undefined}
      />
      {!empty && <rect x={x - 3} y={-h} width={6} height={h} fill={PAL.root} opacity={0.35} />}
      {!empty && <path d={`M ${x - w / 2} ${-h} L ${x - w / 2 + 5} ${-h - 5} H ${x + w / 2 + 5} L ${x + w / 2} ${-h} Z`} fill={PAL.root} opacity={0.75} />}
      <g transform={`translate(${x}, ${-h / 2})`}>
        {glyph && !empty && <rect x={-13} y={-12} width={26} height={22} rx={3} fill={PAL.surface} stroke={PAL.math} strokeWidth={1.5} strokeDasharray="3 2" />}
        <text x={0} y={glyph ? 5 : 6} textAnchor="middle" className="mb-svg__block" fill={glyph ? PAL.math : PAL.soil} style={{ fontSize: glyph ? 14 : 18, fontStyle: label === 'x' ? 'italic' : undefined }}>
          {label}
        </text>
      </g>
      {reveal && (
        <g className="mb-fade">
          <rect x={x - 24} y={-h - 30} width={48} height={20} rx={10} fill={PAL.leaf} />
          <text x={x} y={-h - 16} textAnchor="middle" className="mb-svg__callout" fill={PAL.surface}>
            7 kg
          </text>
        </g>
      )}
    </g>
  );
}

function Cubes({ count, cols, cube, x0, flying }: { count: number; cols: number; cube: number; x0: number; flying: Flying[] }) {
  const gap = 3;
  const pos = (i: number) => ({ x: x0 + (i % cols) * (cube + gap), y: -(Math.floor(i / cols) + 1) * (cube + gap) + gap / 2 });
  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const p = pos(i);
        return (
          <g key={i}>
            <rect x={p.x} y={p.y} width={cube} height={cube} rx={2.5} fill={PAL.math} stroke={PAL.root} strokeWidth={1} />
            <rect x={p.x + 2} y={p.y + 2} width={cube - 4} height={2} rx={1} fill={PAL.surface} opacity={0.35} />
          </g>
        );
      })}
      {flying.map((f) => {
        const p = pos(f.slot);
        return (
          <g key={f.id} transform={`translate(${p.x}, ${p.y})`}>
            <rect className="mb-lift" x={0} y={0} width={cube} height={cube} rx={2.5} fill={PAL.math} stroke={PAL.root} strokeWidth={1} />
          </g>
        );
      })}
    </g>
  );
}

export const balanceLab: LabDefinition = {
  id: 'lab.math.balance',
  domain: 'math',
  title: 'Keep it level',
  tagline: 'What does “=” really mean? Ask a pan balance.',
  misconceptionIds: ['math.mc.equals-do-something'],
  setup:
    'A pan balance only rests **level** when both pans hold the same weight. The left pan holds an **8 kg** and a **4 kg** weight. The right pan holds a **5 kg** weight and a mystery box **□**, and you choose what the box weighs. Together they show 8 + 4 = □ + 5.',
  prediction: {
    prompt: 'Which weight in the box will make the beam rest level?',
    options: [
      { id: 'a', text: '**12 kg** — 8 + 4 makes 12, so 12 goes in the box.', correct: false, misconceptionId: 'math.mc.equals-do-something' },
      { id: 'b', text: '**17 kg** — add up all the numbers you can see.', correct: false, misconceptionId: 'math.mc.equals-do-something' },
      { id: 'c', text: '**7 kg** — then both pans hold 12 kg.', correct: true },
    ],
  },
  observeInstructions:
    'Release the beam with your box weight and watch where it settles. Change the box until the beam rests **level**. Then open **step 2** and solve x\u00a0+\u00a05\u00a0=\u00a012 by taking weights off the pans.',
  reveal:
    'The beam only rested level at **□ = 7**, because then both pans hold 12 kg; with 12 in the box the right pan held 17 kg and sank. **The equals sign means “has the same value as”**: it describes a balance between two sides, not a signal to write the answer. That is also why x\u00a0+\u00a05\u00a0=\u00a012 can be solved by taking 5 off both sides: the beam stays level the whole time, and x\u00a0=\u00a07.',
  explainPrompt: 'Why doesn’t 12 go in the box? What does the “=” tell you about the two sides?',
  Simulation: BalanceSim,
};
