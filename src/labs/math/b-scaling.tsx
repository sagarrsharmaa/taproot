/**
 * lab.math.scaling — "Shrink or stretch?"
 * Confronts math.mc.mult-makes-bigger: a 12 m ribbon goes through a multiplying machine.
 * A double number line (metres above, multiplier below) makes the ×1 line the hinge:
 * multipliers left of it shrink, right of it grow. An area-model view shows 12 × 0.5 as
 * a 12-by-½ rectangle — half of the ×1 row. A ÷ mode shows the mirror image (÷ 0.5 = × 2).
 */
import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, SimButton, SimControls, SimStage, SimToggle } from '../shared/SimKit';
import {
  BSlider,
  Chip,
  ChipRow,
  PAL,
  clamp,
  fractionName,
  niceNumber,
  num,
  safeId,
  svgPointX,
  useElementWidth,
  useOnce,
  useReducedMotion,
  useSpring,
  useWhenStable,
} from './b-kit';
import { scaleVerdict, type ScaleVerdict } from './b-models';

const BASE = 12; // metres of ribbon
const MAX_K = 3;
const RULER_MAX = BASE * MAX_K; // 36 m
/** Divisors offered in ÷ mode (all keep the result on the 0–36 m ruler). */
const DIVISORS = [1 / 3, 0.4, 0.5, 0.6, 0.75, 1, 1.2, 1.5, 2, 2.5, 3];
const DIV_ONE = DIVISORS.indexOf(1);
const MULT_PRESETS = [0, 0.25, 0.5, 1, 1.5, 2, 3];
const DIV_PRESETS = [3, 2, 1, 0.5, 1 / 3];

/** Lengths each prediction option claims for 12 m × 0.5. */
const PREDICTED: Record<string, number> = { a: 24, b: 12.5, c: 6, d: 12 };

type Op = 'mul' | 'div';
type View = 'ribbon' | 'area';
type Verdict = ScaleVerdict;

interface Trial {
  key: string;
  label: string;
  factor: number;
  result: number;
  verdict: Verdict;
}

const verdictOf = scaleVerdict;

const opSymbol = (op: Op) => (op === 'mul' ? '×' : '÷');

function ScalingSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const [wrapRef, measured] = useElementWidth<HTMLDivElement>();
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = safeId(useId());

  const [op, setOp] = useState<Op>('mul');
  const [mult, setMult] = useState(1);
  const [divIdx, setDivIdx] = useState(DIV_ONE);
  const [view, setView] = useState<View>('ribbon');
  const [touched, setTouched] = useState(false);
  const [trials, setTrials] = useState<Trial[]>([]);

  const divisor = DIVISORS[divIdx];
  const factor = predict ? 1 : op === 'mul' ? mult : 1 / divisor;
  const result = BASE * factor;
  const verdict = verdictOf(factor);
  const spring = useSpring(result, { reduced, freq: 1.35, damping: 0.74, precision: 0.01 });
  const len = clamp(spring.value, 0, RULER_MAX + 1);
  const operand = op === 'mul' ? mult : divisor;
  const operandText = niceNumber(operand);
  const trialKey = `${op}:${op === 'mul' ? mult.toFixed(2) : divIdx}`;
  const predicted = !predict && op === 'mul' && predictionId ? PREDICTED[predictionId] : undefined;

  // The decisive trial: multiplying by a number below 1 and watching the ribbon come to rest.
  useEffect(() => {
    if (!predict && touched && op === 'mul' && mult < 1 - 1e-9 && spring.settled) observed();
  }, [predict, touched, op, mult, spring.settled, observed]);

  useWhenStable(!predict && touched && spring.settled, trialKey, 320, () => {
    const label = `${BASE} ${opSymbol(op)} ${operandText}`;
    setTrials((prev) => {
      const next = prev.filter((t) => t.key !== trialKey);
      next.push({ key: trialKey, label, factor, result, verdict });
      return next.slice(-6);
    });
  });

  function chooseMult(v: number) {
    setTouched(true);
    setMult(Math.round(clamp(v, 0, MAX_K) * 20) / 20);
  }
  function chooseDivIdx(i: number) {
    setTouched(true);
    setDivIdx(clamp(Math.round(i), 0, DIVISORS.length - 1));
  }
  function replay() {
    spring.replayFrom(Math.abs(result - BASE) < 1e-9 ? 0 : BASE);
  }
  function reset() {
    setOp('mul');
    setMult(1);
    setDivIdx(DIV_ONE);
  }

  /* ───────── layout ───────── */
  const W = Math.max(260, measured);
  const narrow = W < 520;
  const padL = narrow ? 16 : 28;
  const padR = narrow ? 20 : 36;
  const x0 = padL;
  const span = W - padL - padR;
  const xm = (m: number) => x0 + (m / RULER_MAX) * span;
  const xk = (k: number) => xm(k * BASE);
  const xOne = xk(1);

  // Pointer dragging on the multiplier track (the slider below is the accessible twin).
  const dragging = useRef(false);
  function setFromPointer(e: ReactPointerEvent<SVGRectElement>) {
    const k = clamp(((svgPointX(e, svgRef.current) - x0) / span) * MAX_K, 0, MAX_K);
    if (op === 'mul') chooseMult(k);
    else {
      let best = 0;
      DIVISORS.forEach((d, i) => {
        if (Math.abs(1 / d - k) < Math.abs(1 / DIVISORS[best] - k)) best = i;
      });
      chooseDivIdx(best);
    }
  }

  const eqResult = spring.settled ? num(result) : num(len, 1);
  const verdictWord = verdict === 'same' ? 'the same length' : verdict;

  return (
    <div className="mb-lab mb-scaling" data-mode={mode}>
      <SimStage
        caption={
          predict ? (
            <span>
              The machine will multiply the <b>12 m</b> ribbon by <b>0.5</b>. What length comes out?
            </span>
          ) : view === 'area' ? (
            <span className="mb-legend">
              <span className="mb-legend__item">
                <i className="mb-swatch mb-swatch--ribbon" aria-hidden="true" /> {op === 'mul' ? 'shaded: 12 × the multiplier' : 'shaded: 12 ÷ the divisor'}
              </span>
              <span className="mb-legend__item">
                <i className="mb-swatch mb-swatch--row" aria-hidden="true" /> the ×1 row: 12 whole squares
              </span>
            </span>
          ) : (
            <span className="mb-legend">
              <span className="mb-legend__item">
                <i className="mb-swatch mb-swatch--ribbon" aria-hidden="true" /> result ribbon
              </span>
              <span className="mb-legend__item">
                <i className="mb-swatch mb-swatch--dashed" aria-hidden="true" /> start (12 m)
              </span>
              <span className="mb-legend__item">
                <i className="mb-swatch mb-swatch--one" aria-hidden="true" /> ×1 line: same length
              </span>
              {predicted !== undefined && (
                <span className="mb-legend__item">
                  <i className="mb-swatch mb-swatch--ghost" aria-hidden="true" /> your prediction
                </span>
              )}
            </span>
          )
        }
      >
        <div className={`mb-scene ${predict ? 'is-predict' : ''}`} ref={wrapRef}>
          <div className="mb-eqbar">
            <p className="mb-eq" aria-hidden="true">
              <span className="mb-eq__n">12 m</span>
              <span className="mb-eq__op">{predict ? '×' : opSymbol(op)}</span>
              <span className="mb-eq__n mb-eq__n--k">{predict ? '0.5' : operandText}</span>
              <span className="mb-eq__op">=</span>
              <span className={`mb-eq__n mb-eq__n--result is-${predict ? 'unknown' : verdict}`}>{predict ? '?' : `${eqResult} m`}</span>
            </p>
            {!predict && (
              <span className={`mb-tag mb-tag--${verdict}`}>
                <span aria-hidden="true">{verdict === 'shorter' ? '↙' : verdict === 'longer' ? '↗' : '='}</span> {verdictWord}
              </span>
            )}
          </div>
          <p className="mb-sr" aria-live="polite">
            {!predict && spring.settled
              ? `${BASE} metres ${op === 'mul' ? 'times' : 'divided by'} ${operandText} equals ${num(result)} metres: ${verdictWord} ${verdict === 'same' ? 'as' : 'than'} the start.`
              : ''}
          </p>

          {view === 'ribbon' ? (
            <RibbonView
              svgRef={svgRef}
              uid={uid}
              W={W}
              narrow={narrow}
              x0={x0}
              span={span}
              xm={xm}
              xk={xk}
              xOne={xOne}
              len={len}
              factor={factor}
              op={op}
              operandText={operandText}
              predict={predict}
              predicted={predicted}
              onPointerDown={(e) => {
                if (predict) return;
                dragging.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                setFromPointer(e);
              }}
              onPointerMove={(e) => dragging.current && setFromPointer(e)}
              onPointerUp={() => (dragging.current = false)}
            />
          ) : (
            <AreaView uid={uid} W={W} narrow={narrow} len={len} factor={factor} op={op} operandText={operandText} />
          )}
          {predict && (
            <div className="mb-veil-slot">
              <PredictVeil>Make your prediction first</PredictVeil>
            </div>
          )}
        </div>
      </SimStage>

      <SimControls>
        <SimToggle
          label="Operation"
          value={op}
          disabled={predict}
          onChange={(v) => {
            setTouched(true);
            setOp(v as Op);
          }}
          options={[
            { value: 'mul', label: '× Multiply' },
            { value: 'div', label: '÷ Divide' },
          ]}
        />
        {op === 'mul' ? (
          <BSlider
            label="Multiply by"
            value={predict ? 1 : mult}
            min={0}
            max={MAX_K}
            step={0.05}
            onChange={chooseMult}
            disabled={predict}
            display={`×${num(mult)}${fractionName(mult) && !Number.isInteger(mult) ? ` (${fractionName(mult)})` : ''}`}
            valueText={`times ${num(mult)}`}
          />
        ) : (
          <BSlider
            label="Divide by"
            value={divIdx}
            min={0}
            max={DIVISORS.length - 1}
            onChange={chooseDivIdx}
            disabled={predict}
            display={`÷${niceNumber(divisor)}`}
            valueText={`divided by ${niceNumber(divisor)}`}
          />
        )}
        <SimToggle
          label="View"
          value={view}
          disabled={predict}
          onChange={(v) => setView(v as View)}
          options={[
            { value: 'ribbon', label: 'Ribbon' },
            { value: 'area', label: 'Area model' },
          ]}
        />
      </SimControls>

      <div className="mb-row">
        {op === 'mul' ? (
          <ChipRow label="Try">
            {MULT_PRESETS.map((k) => (
              <Chip key={k} onClick={() => chooseMult(k)} active={!predict && Math.abs(mult - k) < 1e-9} disabled={predict} ariaLabel={`Multiply by ${num(k)}`}>
                ×{fractionName(k) ?? num(k)}
              </Chip>
            ))}
          </ChipRow>
        ) : (
          <ChipRow label="Try">
            {DIV_PRESETS.map((d) => {
              const i = DIVISORS.findIndex((v) => Math.abs(v - d) < 1e-9);
              return (
                <Chip key={d} onClick={() => chooseDivIdx(i)} active={divIdx === i} disabled={predict} ariaLabel={`Divide by ${niceNumber(d)}`}>
                  ÷{fractionName(d) ?? niceNumber(d)}
                </Chip>
              );
            })}
          </ChipRow>
        )}
        <div className="mb-actions">
          <SimButton onClick={replay} disabled={predict} title="Run the machine again from the 12 m start">
            ↻ Replay
          </SimButton>
          <SimButton onClick={reset} disabled={predict}>
            Reset
          </SimButton>
        </div>
      </div>

      {!predict && <TrialLog trials={trials} />}
    </div>
  );
}

/* ───────── ribbon view: double number line ───────── */

function RibbonView({
  svgRef,
  uid,
  W,
  narrow,
  x0,
  span,
  xm,
  xk,
  xOne,
  len,
  factor,
  op,
  operandText,
  predict,
  predicted,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  svgRef: RefObject<SVGSVGElement | null>;
  uid: string;
  W: number;
  narrow: boolean;
  x0: number;
  span: number;
  xm: (m: number) => number;
  xk: (k: number) => number;
  xOne: number;
  len: number;
  factor: number;
  op: Op;
  operandText: string;
  predict: boolean;
  predicted?: number;
  onPointerDown: (e: ReactPointerEvent<SVGRectElement>) => void;
  onPointerMove: (e: ReactPointerEvent<SVGRectElement>) => void;
  onPointerUp: () => void;
}) {
  const rulerY = 40;
  const startY = 56;
  const startH = 14;
  const ribY = narrow ? 94 : 86;
  const ribH = narrow ? 22 : 28;
  const ghostLabelY = ribY + ribH + 18;
  const trackY = narrow ? 176 : 174;
  const H = predict ? ribY + ribH + 34 : trackY + 70;
  const xEnd = xm(len);
  const notch = Math.min(9, Math.max(0, xEnd - x0) * 0.5);
  const knobX = xk(clamp(factor, 0, MAX_K));
  const labelEvery = narrow ? 12 : 6;
  const kLabels = narrow ? [0, 0.5, 1, 2, 3] : [0, 0.5, 1, 1.5, 2, 2.5, 3];
  const ghostX = predicted !== undefined ? xm(predicted) : 0;

  const ribbonPath = `M ${x0} ${ribY} L ${xEnd} ${ribY} L ${xEnd - notch} ${ribY + ribH / 2} L ${xEnd} ${ribY + ribH} L ${x0} ${ribY + ribH} Z`;
  const valueLabelX = clamp(xEnd, x0 + 22, W - 26);
  const callout = op === 'mul' ? `×${operandText}` : `÷${operandText} = ×${niceNumber(factor)}`;
  const calloutW = callout.length * 7.4 + 16;
  const calloutX = clamp(knobX, x0 + calloutW / 2 - 6, W - calloutW / 2 - 4);

  return (
    <svg
      ref={svgRef}
      className="mb-svg"
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      role="img"
      aria-label={
        predict
          ? 'A 12 metre ribbon above a ruler from 0 to 36 metres. Set to times 1, the machine gives back 12 metres.'
          : `Double number line. The ribbon is ${num(len, 1)} metres; the multiplier is ${num(factor)}. The times-1 line sits at 12 metres: multipliers below 1 shrink the ribbon, above 1 stretch it.`
      }
    >
      <defs>
        <linearGradient id={`${uid}-rib`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={PAL.fragile} />
          <stop offset="0.55" stopColor={PAL.math} />
          <stop offset="1" stopColor={PAL.root} />
        </linearGradient>
        <pattern id={`${uid}-weave`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="8" stroke={PAL.surface} strokeWidth="1.4" strokeOpacity="0.16" />
        </pattern>
      </defs>

      {/* ×1 line — the hinge between shrinking and growing */}
      <g aria-hidden="true">
        <rect x={xOne - 1.5} y={rulerY - 1} width={3} height={(predict ? ribY + ribH + 14 : trackY + 12) - rulerY} rx={1.5} fill={PAL.root} opacity={0.9} />
        <text x={xOne} y={rulerY - 24} textAnchor="middle" className="mb-svg__tag" fill={PAL.root}>
          ×1 line
        </text>
      </g>

      {/* ruler, metres */}
      <g aria-hidden="true">
        <line x1={x0} x2={x0 + span} y1={rulerY} y2={rulerY} stroke={PAL.lineStrong} strokeWidth={1.5} />
        {Array.from({ length: RULER_MAX + 1 }, (_, m) => {
          const major = m % 3 === 0;
          const labelled = m % labelEvery === 0;
          return (
            <g key={m}>
              <line x1={xm(m)} x2={xm(m)} y1={rulerY} y2={rulerY + (labelled ? 8 : major ? 6 : 3)} stroke={labelled ? PAL.inkSoft : PAL.lineStrong} strokeWidth={1} />
              {labelled && (
                <text x={xm(m)} y={rulerY - 6} textAnchor="middle" className={`mb-svg__tick ${m === BASE ? 'is-strong' : ''}`} fill={m === BASE ? PAL.root : PAL.muted}>
                  {m}
                  {m === RULER_MAX ? ' m' : ''}
                </text>
              )}
            </g>
          );
        })}
      </g>

      {/* start ribbon (12 m), dashed */}
      <g aria-hidden="true">
        <rect x={x0} y={startY} width={xm(BASE) - x0} height={startH} rx={3} fill={PAL.math} fillOpacity={0.08} stroke={PAL.math} strokeOpacity={0.7} strokeDasharray="5 4" />
        <text x={x0 + 6} y={startY + startH - 3.5} className="mb-svg__small" fill={PAL.inkSoft}>
          start: 12 m
        </text>
      </g>

      {/* prediction ghost */}
      {predicted !== undefined && (
        <g aria-hidden="true" className="mb-fade">
          <rect x={x0} y={ribY - 3} width={ghostX - x0} height={ribH + 6} rx={4} fill="none" stroke={PAL.ink} strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="3 4" />
          <line x1={ghostX} x2={ghostX} y1={ribY - 6} y2={ghostLabelY - 10} stroke={PAL.ink} strokeOpacity={0.55} strokeDasharray="2 3" />
          <text x={clamp(ghostX, x0 + 70, W - 70)} y={ghostLabelY} textAnchor="middle" className="mb-svg__small" fill={PAL.inkSoft}>
            your prediction for ×0.5: {num(predicted, 1)} m
          </text>
        </g>
      )}

      {/* result ribbon */}
      <g>
        <rect x={x0 - 7} y={ribY - 4} width={9} height={ribH + 8} rx={3} fill={PAL.forest} />
        {xEnd - x0 > 0.5 && (
          <>
            <path d={ribbonPath} fill={`url(#${uid}-rib)`} />
            <path d={ribbonPath} fill={`url(#${uid}-weave)`} />
            <rect x={x0} y={ribY + 3} width={Math.max(0, xEnd - x0 - notch - 2)} height={3} rx={1.5} fill={PAL.surface} opacity={0.35} />
          </>
        )}
        <text
          x={valueLabelX}
          y={ribY - 7}
          textAnchor="middle"
          className="mb-svg__value"
          fill={predict ? PAL.inkSoft : PAL.ink}
          stroke={PAL.paper}
          strokeWidth={5}
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {num(len, 1)} m
        </text>
      </g>

      {/* the thread linking multiplier to length */}
      {!predict && <line x1={knobX} y1={trackY - 12} x2={xEnd - notch / 2} y2={ribY + ribH + 2} stroke={PAL.math} strokeWidth={1.5} strokeDasharray="1 4" strokeLinecap="round" aria-hidden="true" />}

      {predict && (
        <text x={xOne + 10} y={ribY + ribH / 2 + 4} className="mb-svg__small" fill={PAL.inkSoft} aria-hidden="true">
          {narrow ? '×1 gives back 12 m' : 'set to ×1, the machine gives back exactly 12 m'}
        </text>
      )}

      {/* multiplier track (observe only: lined up with the ruler, it is a double number line) */}
      {!predict && (
      <g aria-hidden="true">
        {!predict && (
          <>
            <rect x={x0} y={trackY - 17} width={xOne - x0} height={34} rx={8} fill={PAL.gap} fillOpacity={0.12} />
            <rect x={xOne} y={trackY - 17} width={xk(MAX_K) - xOne} height={34} rx={8} fill={PAL.leaf} fillOpacity={0.1} />
          </>
        )}
        <line x1={x0} x2={xk(MAX_K)} y1={trackY} y2={trackY} stroke={PAL.inkSoft} strokeWidth={3} strokeLinecap="round" />
        {Array.from({ length: MAX_K * 4 + 1 }, (_, i) => {
          const k = i / 4;
          const labelled = kLabels.some((v) => Math.abs(v - k) < 1e-9);
          return (
            <g key={i}>
              <line x1={xk(k)} x2={xk(k)} y1={trackY - (labelled ? 6 : 3)} y2={trackY + (labelled ? 6 : 3)} stroke={k === 1 ? PAL.root : PAL.inkSoft} strokeWidth={k === 1 ? 2.5 : 1} />
              {labelled && (
                <text x={xk(k)} y={trackY + 22} textAnchor="middle" className={`mb-svg__tick ${k === 1 ? 'is-strong' : ''}`} fill={k === 1 ? PAL.root : PAL.inkSoft}>
                  ×{fractionName(k) ?? num(k)}
                </text>
              )}
            </g>
          );
        })}
        {!narrow && factor < 2.3 && (
          <text x={xk(MAX_K)} y={trackY - 24} textAnchor="end" className="mb-svg__small" fill={PAL.muted}>
            multiplier
          </text>
        )}
        {!predict && (
          <>
            <text x={(x0 + xOne) / 2} y={trackY + 42} textAnchor="middle" className="mb-svg__zone" fill={PAL.inkSoft}>
              {narrow ? 'below 1: shrinks' : 'less than 1 → shrinks'}
            </text>
            <text x={(xOne + xk(MAX_K)) / 2} y={trackY + 42} textAnchor="middle" className="mb-svg__zone" fill={PAL.leaf}>
              {narrow ? 'above 1: grows' : 'more than 1 → grows'}
            </text>
          </>
        )}
      </g>
      )}

      {/* knob */}
      {!predict && (
      <g aria-hidden="true" className="mb-knob">
        <circle cx={knobX} cy={trackY} r={11} fill={PAL.surface} stroke={predict ? PAL.muted : PAL.math} strokeWidth={3} />
        <circle cx={knobX} cy={trackY} r={4} fill={predict ? PAL.muted : PAL.math} />
        {!predict && (
          <g transform={`translate(${calloutX}, ${trackY - 34})`}>
            <rect x={-calloutW / 2} y={-11} width={calloutW} height={20} rx={10} fill={PAL.math} />
            <text x={0} y={3.5} textAnchor="middle" className="mb-svg__callout" fill={PAL.surface}>
              {callout}
            </text>
          </g>
        )}
      </g>
      )}

      {/* drag surface for the multiplier (pointer only; the slider is the keyboard control) */}
      {!predict && (
        <rect
          x={x0 - 12}
          y={trackY - 26}
          width={span + 24}
          height={52}
          fill="transparent"
          className="mb-drag"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-hidden="true"
        />
      )}
    </svg>
  );
}

/* ───────── area model view ───────── */

function AreaView({ uid, W, narrow, len, factor, op, operandText }: { uid: string; W: number; narrow: boolean; len: number; factor: number; op: Op; operandText: string }) {
  const twoCol = W >= 600;
  const gutter = narrow ? 28 : 40;
  const s = twoCol ? Math.min((W * 0.58 - gutter) / 12, 46) : Math.min((W - gutter - 12) / 12, 30);
  const gx = gutter;
  const gy = 22;
  const gw = s * 12;
  const gh = s * MAX_K;
  const bottom = gy + gh;
  const k = clamp(len / BASE, 0, MAX_K + 0.1);
  const shadeH = Math.max(0, k * s);
  const area = BASE * clamp(k, 0, MAX_K);
  const exactArea = BASE * factor;
  const compare = factor < 1 - 1e-9 ? 'less than the 12 squares in the ×1 row' : factor > 1 + 1e-9 ? 'more than the 12 squares in the ×1 row' : 'exactly the 12 squares of the ×1 row';
  const eqLeft = op === 'mul' ? `12 × ${operandText}` : `12 ÷ ${operandText}`;

  // Text column: to the right of the grid when there is room, otherwise underneath.
  const tx = twoCol ? gx + gw + 56 : gx;
  const tw = twoCol ? W - tx - 12 : W - gx - 12;
  const ty = twoCol ? gy + 8 : bottom + 48;
  const ps = Math.min(16, (tw - 11 * 3) / 12);
  const stripY = ty + (twoCol ? (op === 'div' ? 106 : 88) : op === 'div' ? 70 : 52);
  const full = Math.floor(area + 1e-6);
  const part = area - full;
  const rowsShown = Math.max(1, Math.ceil(area / 12 - 1e-6));
  const H = Math.max(bottom + 34, stripY + MAX_K * (ps + 3) + 8);

  return (
    <svg
      className="mb-svg"
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      role="img"
      aria-label={`Area model: a rectangle 12 squares long and ${num(factor)} of a square tall has an area of ${num(exactArea)} squares, ${compare}.`}
    >
      <defs>
        <linearGradient id={`${uid}-area`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={PAL.fragile} stopOpacity={0.88} />
          <stop offset="1" stopColor={PAL.math} />
        </linearGradient>
      </defs>
      {/* grid of unit squares */}
      <g aria-hidden="true">
        {Array.from({ length: MAX_K }, (_, r) =>
          Array.from({ length: 12 }, (_, c) => (
            <rect key={`${r}-${c}`} x={gx + c * s} y={gy + r * s} width={s} height={s} fill={PAL.surface} stroke={PAL.line} strokeWidth={1} />
          )),
        )}
      </g>
      {/* the shaded 12-by-k rectangle */}
      <rect x={gx} y={bottom - shadeH} width={gw} height={shadeH} fill={`url(#${uid}-area)`} />
      <g aria-hidden="true">
        {Array.from({ length: 11 }, (_, c) => (
          <line key={c} x1={gx + (c + 1) * s} x2={gx + (c + 1) * s} y1={bottom - shadeH} y2={bottom} stroke={PAL.surface} strokeWidth={1.5} strokeOpacity={0.9} />
        ))}
        {Array.from({ length: MAX_K - 1 }, (_, r) =>
          (r + 1) * s < shadeH ? <line key={`r${r}`} x1={gx} x2={gx + gw} y1={bottom - (r + 1) * s} y2={bottom - (r + 1) * s} stroke={PAL.surface} strokeWidth={1.5} strokeOpacity={0.9} /> : null,
        )}
        {/* ×1 row outline */}
        <rect x={gx} y={bottom - s} width={gw} height={s} fill="none" stroke={PAL.root} strokeWidth={2.5} rx={2} />
        {Array.from({ length: MAX_K + 1 }, (_, r) => (
          <text key={r} x={gx - 7} y={bottom - r * s + 4} textAnchor="end" className={`mb-svg__tick ${r === 1 ? 'is-strong' : ''}`} fill={r === 1 ? PAL.root : PAL.muted}>
            ×{r}
          </text>
        ))}
        <text x={gx + gw} y={gy - 8} textAnchor="end" className="mb-svg__small" fill={PAL.root} style={{ fontWeight: 700 }}>
          ×1 row = 12 squares
        </text>
        <text x={gx} y={bottom + 17} className="mb-svg__small" fill={PAL.inkSoft}>
          12 squares along × {num(factor)} of a square up
        </text>
        {twoCol && shadeH > 2 && (
          <g>
            <path d={`M ${gx + gw + 8} ${bottom} h 5 V ${bottom - shadeH} h -5`} fill="none" stroke={PAL.math} strokeWidth={1.5} />
            <text x={gx + gw + 17} y={bottom - shadeH / 2 + 4} className="mb-svg__tick" fill={PAL.math}>
              {num(factor)}
            </text>
          </g>
        )}
      </g>

      {/* the result, in words and as packed whole squares */}
      <g>
        {twoCol && (
          <text x={tx} y={ty + 4} className="mb-svg__tag" fill={PAL.muted}>
            Shaded area
          </text>
        )}
        <text x={tx} y={ty + (twoCol ? 34 : 4)} className="mb-svg__big" fill={PAL.ink} style={{ fontSize: twoCol ? 26 : 20 }}>
          {eqLeft} = {num(exactArea)}
          <tspan className="mb-svg__small" fill={PAL.inkSoft} dx={6}>
            square{Math.abs(exactArea - 1) < 1e-9 ? '' : 's'}
          </tspan>
        </text>
        {op === 'div' && (
          <text x={tx} y={ty + (twoCol ? 56 : 24)} className="mb-svg__small" fill={PAL.math} style={{ fontWeight: 700 }}>
            dividing by {operandText} = multiplying by {niceNumber(factor)}
          </text>
        )}
        <text x={tx} y={ty + (twoCol ? 56 : 24) + (op === 'div' ? 18 : 0)} className="mb-svg__small" fill={factor < 1 - 1e-9 ? PAL.gap : factor > 1 + 1e-9 ? PAL.leaf : PAL.root} style={{ fontWeight: 700 }}>
          {compare}
        </text>
        <text x={tx} y={stripY - 9} className="mb-svg__small" fill={PAL.muted}>
          packed into whole squares:
        </text>
        <g aria-hidden="true">
          {Array.from({ length: rowsShown }, (_, r) =>
            Array.from({ length: 12 }, (_, c) => {
              const idx = r * 12 + c;
              const fill = idx < full ? 1 : idx === full ? part : 0;
              const x = tx + c * (ps + 3);
              const y = stripY + r * (ps + 3);
              return (
                <g key={idx}>
                  <rect x={x} y={y} width={ps} height={ps} rx={2} fill={PAL.surface} stroke={r === 0 ? PAL.root : PAL.lineStrong} strokeOpacity={r === 0 ? 0.7 : 1} />
                  {fill > 0.001 && <rect x={x} y={y} width={ps * fill} height={ps} rx={2} fill={PAL.math} />}
                </g>
              );
            }),
          )}
        </g>
      </g>
    </svg>
  );
}

/* ───────── trial log ───────── */

function TrialLog({ trials }: { trials: Trial[] }) {
  if (!trials.length) return <p className="mb-hint">Each setting you try is logged here, so you can compare them.</p>;
  return (
    <div className="mb-log" aria-label="Your trials">
      <span className="sk-slider__label">Your trials</span>
      <ul className="mb-log__list">
        {trials.map((t) => (
          <li key={t.key} className={`mb-log__item is-${t.verdict}`}>
            <span className="mb-log__eq mono">
              {t.label} = {num(t.result)} m
            </span>
            <svg className="mb-log__bar" viewBox="0 0 72 10" width={72} height={10} aria-hidden="true">
              <rect x={0} y={3} width={72} height={4} rx={2} fill={PAL.line} />
              <rect x={0} y={2} width={(clamp(t.result, 0, RULER_MAX) / RULER_MAX) * 72} height={6} rx={3} fill={PAL.math} />
              <rect x={23} y={0} width={2} height={10} fill={PAL.root} />
            </svg>
            <span className="mb-log__verdict">{t.verdict === 'same' ? 'same' : t.verdict}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const scalingLab: LabDefinition = {
  id: 'lab.math.scaling',
  domain: 'math',
  title: 'Shrink or stretch?',
  tagline: 'Can multiplying ever make something smaller? Feed a ribbon through the machine and find out.',
  misconceptionIds: ['math.mc.mult-makes-bigger'],
  setup:
    'A **12 m** ribbon goes into a machine that *multiplies* its length by whatever number you dial in. Set to ×1, the machine gives back exactly 12 m: the same length it started with.',
  prediction: {
    prompt: 'The machine is set to × 0.5. How long is the ribbon that comes out?',
    options: [
      { id: 'a', text: '**24 m** — multiplying makes it longer.', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
      { id: 'b', text: '**12.5 m** — just a little longer, because 0.5 is small.', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
      { id: 'c', text: '**6 m** — it comes out shorter.', correct: true },
      { id: 'd', text: '**12 m** — it stays the same; only dividing can make it shorter.', correct: false, misconceptionId: 'math.mc.mult-makes-bigger' },
    ],
  },
  observeInstructions:
    'Set the machine to **×0.5** and watch the ribbon. Then sweep the multiplier from 0 to 3 and watch what happens as it crosses the ×1 line. Try the area model, and try ÷0.5 too.',
  reveal:
    'The ribbon came out **6 m**, because 12 × 0.5 means "half of 12". **Multiplying by a number less than 1 makes things smaller, multiplying by exactly 1 keeps them the same, and only multiplying by a number greater than 1 makes them bigger.** "Multiplying makes bigger" works for the whole numbers we meet first, then stops working below the ×1 line. Division mirrors it: 12 ÷ 0.5 = 24.',
  explainPrompt: 'Why did multiplying by 0.5 make the ribbon shorter? Use the ×1 line in your explanation.',
  Simulation: ScalingSim,
};
