/**
 * lab.math.stretch — "Same shape, bigger picture"
 * Confronts math.mc.additive-proportion: a 4 × 6 cm photo is resized to 6 cm wide and the
 * learner picks the height. Adding 2 cm (8 cm) visibly squashes the round sun and Sprout's
 * face; multiplying by 1.5 (9 cm) keeps every circle round. A height-vs-width graph shows
 * that same-shape sizes lie on one line through (0, 0) while "add the same" sizes do not,
 * and a ratio table puts the +2 and ×1.5 descriptions side by side.
 */
import { useEffect, useId, useState } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, SimButton, SimControls, SimStage, SimToggle } from '../shared/SimKit';
import { BSlider, Chip, ChipRow, PAL, clamp, num, safeId, useElementWidth, useOnce, useReducedMotion, useSpring, useWhenStable } from './b-kit';
import { circleDistortion, shapeVerdict, type ShapeVerdict } from './b-models';

const OW = 4; // original width, cm
const OH = 6; // original height, cm
const RATIO = OH / OW; // 1.5
const WIDTHS = [2, 6, 8];
const H_MIN = 1;
const H_MAX = 13;
const GX_MAX = 10;
const GY_MAX = 14;

/** Heights each prediction option claims (for the dashed ghost). */
const PREDICTED: Record<string, number[]> = { a: [8], b: [9], c: [8, 9] };

type Verdict = ShapeVerdict;

interface Print {
  key: string;
  w: number;
  h: number;
  verdict: Verdict;
}

const verdictOf = shapeVerdict;

const verdictText: Record<Verdict, string> = {
  same: 'Same shape',
  taller: 'Stretched taller',
  wider: 'Squashed shorter',
};

function StretchSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const [wrapRef, measured] = useElementWidth<HTMLDivElement>();
  const uid = safeId(useId());

  const [w, setW] = useState(6);
  const [h, setH] = useState(6);
  const [grid, setGrid] = useState<'plain' | 'grid'>('plain');
  const [touched, setTouched] = useState(false);
  const [prints, setPrints] = useState<Print[]>([]);
  const [seen, setSeen] = useState<Set<string>>(() => new Set());

  const sw = useSpring(predict ? OW : w, { reduced, freq: 1.5, damping: 0.8, precision: 0.002 });
  const sh = useSpring(predict ? OH : h, { reduced, freq: 1.5, damping: 0.8, precision: 0.002 });
  const settled = sw.settled && sh.settled;
  const verdict = verdictOf(w, h);
  const key = `${w}x${h}`;
  const predictedHs = !predict && predictionId ? PREDICTED[predictionId] ?? [] : [];

  useWhenStable(!predict && touched && settled, key, 380, () => {
    setSeen((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
    setPrints((prev) => {
      const next = prev.filter((p) => p.key !== key);
      next.push({ key, w, h, verdict });
      return next.slice(-6);
    });
  });

  // Decisive trial: the learner has seen both the "add 2" print (6 × 8) and the "× 1.5" print (6 × 9).
  useEffect(() => {
    if (!predict && seen.has('6x8') && seen.has('6x9')) observed();
  }, [predict, seen, observed]);

  function chooseH(v: number) {
    setTouched(true);
    setH(clamp(Math.round(v * 2) / 2, H_MIN, H_MAX));
  }
  function chooseW(v: number) {
    setTouched(true);
    setW(v);
  }
  function replay() {
    sw.replayFrom(OW);
    sh.replayFrom(OH);
  }
  function reset() {
    setW(6);
    setH(6);
  }

  const addH = OH + (w - OW);
  const mulH = RATIO * w;
  const factorW = w / OW;
  const factorH = h / OH;

  /* ───────── layout ───────── */
  const W = Math.max(260, measured);
  const wide = W >= 560;
  const gap = wide ? 20 : 0;
  const panelW = wide ? (W - gap) / 2 : W;
  const panelH = wide ? clamp(panelW * 0.74, 270, 360) : clamp(panelW * 0.86, 250, 330);
  const graphX = wide ? panelW + gap : 0;
  const graphY = wide ? 0 : panelH + 10;
  const H = wide ? panelH : panelH * 2 + 10;

  return (
    <div className="mb-lab mb-stretch" data-mode={mode}>
      <SimStage
        caption={
          predict ? (
            <span>
              The photo must become <b>6 cm wide</b> and keep exactly the same shape. How tall should it be?
            </span>
          ) : (
            <span className="mb-legend">
              <span className="mb-legend__item">
                <i className="mb-swatch mb-swatch--line" aria-hidden="true" /> same shape as 4 × 6 (height = 1.5 × width)
              </span>
              <span className="mb-legend__item">
                <i className="mb-swatch mb-swatch--addline" aria-hidden="true" /> “add the same amount” sizes
              </span>
              {predictedHs.length > 0 && (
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
              <span className="mb-eq__n">4 × 6</span>
              <span className="mb-eq__op">→</span>
              <span className="mb-eq__n mb-eq__n--k">
                {predict ? '6' : num(w)} × {predict ? '?' : num(h)}
              </span>
              <span className="mb-eq__op mb-eq__unit">cm</span>
            </p>
            {!predict && (
              <span className={`mb-tag ${verdict === 'same' ? 'mb-tag--good' : 'mb-tag--warn'}`}>
                <span aria-hidden="true">{verdict === 'same' ? '✓' : '≠'}</span> {verdictText[verdict]}
              </span>
            )}
          </div>
          <p className="mb-sr" aria-live="polite">
            {!predict && touched && settled
              ? `${num(w)} by ${num(h)} centimetres: ${verdictText[verdict]}. Height divided by width is ${num(h / w)}; the original is 1.5.`
              : ''}
          </p>
          <svg
            className="mb-svg"
            viewBox={`0 0 ${W} ${H}`}
            width={W}
            height={H}
            role="img"
            aria-label={
              predict
                ? 'A 4 by 6 centimetre photo of a sun, a tree and Sprout, next to an empty 6 centimetre wide frame whose height is unknown, and a height-versus-width graph with the original size plotted at (4, 6).'
                : `The photo resized to ${num(w)} by ${num(h)} centimetres, next to the original 4 by 6. ${verdictText[verdict]}. On the graph, same-shape sizes lie on a straight line through zero.`
            }
          >
            <defs>
              <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={PAL.physics} stopOpacity={0.24} />
                <stop offset="1" stopColor={PAL.physics} stopOpacity={0.06} />
              </linearGradient>
              <clipPath id={`${uid}-clip`} clipPathUnits="userSpaceOnUse">
                <rect x={2} y={2} width={36} height={56} />
              </clipPath>
            </defs>
            <PicturesPanel
              uid={uid}
              x={0}
              y={0}
              pw={panelW}
              ph={panelH}
              w={sw.value}
              h={sh.value}
              predict={predict}
              grid={grid === 'grid'}
              predictedHs={w === 6 ? predictedHs : []}
              targetW={predict ? 6 : w}
            />
            <GraphPanel
              x={graphX}
              y={graphY}
              pw={panelW}
              ph={panelH}
              w={sw.value}
              h={sh.value}
              predict={predict}
              prints={prints}
              predictedHs={predictedHs}
            />
          </svg>
          {predict && (
            <div className="mb-veil-slot">
              <PredictVeil>Make your prediction first</PredictVeil>
            </div>
          )}
        </div>
      </SimStage>

      <SimControls>
        <BSlider
          label="New height"
          value={predict ? 6 : h}
          min={H_MIN}
          max={H_MAX}
          step={0.5}
          onChange={chooseH}
          disabled={predict}
          display={predict ? '? cm' : `${num(h)} cm`}
          valueText={`${num(h)} centimetres`}
        />
        <SimToggle
          label="Overlay"
          value={grid}
          disabled={predict}
          onChange={(v) => setGrid(v as 'plain' | 'grid')}
          options={[
            { value: 'plain', label: 'Photo' },
            { value: 'grid', label: '1 cm squares' },
          ]}
        />
      </SimControls>

      <div className="mb-row">
        {!predict && (
        <ChipRow label="Try a height">
          <Chip onClick={() => chooseH(addH)} active={!predict && h === addH} disabled={predict} ariaLabel={`${num(addH)} centimetres: ${w >= OW ? 'add' : 'take away'} ${num(Math.abs(w - OW))}`}>
            <span className="mb-chip__main">{num(addH)} cm</span> <span className="mb-chip__sub">{w >= OW ? '+' : '−'}{num(Math.abs(w - OW))}</span>
          </Chip>
          <Chip onClick={() => chooseH(mulH)} active={!predict && h === mulH} disabled={predict} ariaLabel={`${num(mulH)} centimetres: times ${num(factorW)}`}>
            <span className="mb-chip__main">{num(mulH)} cm</span> <span className="mb-chip__sub">×{num(factorW)}</span>
          </Chip>
        </ChipRow>
        )}
        <ChipRow label="New width">
          {WIDTHS.map((v) => (
            <Chip key={v} onClick={() => chooseW(v)} active={!predict && w === v} disabled={predict} ariaLabel={`New width ${v} centimetres`}>
              {v} cm
            </Chip>
          ))}
        </ChipRow>
        <div className="mb-actions">
          <SimButton onClick={replay} disabled={predict} title="Watch the resize again from 4 × 6">
            ↻ Replay
          </SimButton>
          <SimButton onClick={reset} disabled={predict}>
            Reset
          </SimButton>
        </div>
      </div>

      {!predict && (
      <div className="mb-panels mb-panels--stretch">
        <div className="mb-table-wrap">
          <span className="sk-slider__label mb-panel-label" aria-hidden="true">
            Ratio table
          </span>
          <table className="mb-table">
            <caption className="mb-sr">Ratio table: original and resized sizes</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="mb-sr">Measure</span>
                </th>
                <th scope="col">Original</th>
                <th scope="col">Resized</th>
                <th scope="col">Change</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Width</th>
                <td className="mono">4 cm</td>
                <td className="mono">{predict ? '6' : num(w)} cm</td>
                <td>
                  <span className="mb-factor">
                    <b>×{num(predict ? 1.5 : factorW)}</b>
                    <span>
                      {(predict ? 2 : w - OW) >= 0 ? '+' : '−'}
                      {num(Math.abs(predict ? 2 : w - OW))} cm
                    </span>
                  </span>
                </td>
              </tr>
              <tr>
                <th scope="row">Height</th>
                <td className="mono">6 cm</td>
                <td className="mono">{predict ? '?' : `${num(h)} cm`}</td>
                <td>
                  {predict ? (
                    '?'
                  ) : (
                    <span className="mb-factor">
                      <b className={Math.abs(factorH - factorW) < 1e-9 ? 'is-match' : 'is-off'}>×{num(factorH)}</b>
                      <span>
                        {h - OH >= 0 ? '+' : '−'}
                        {num(Math.abs(h - OH))} cm
                      </span>
                    </span>
                  )}
                </td>
              </tr>
              <tr>
                <th scope="row">Height ÷ width</th>
                <td className="mono">1.5</td>
                <td className={`mono ${predict ? '' : verdict === 'same' ? 'is-match' : 'is-off'}`}>{predict ? '?' : num(h / w)}</td>
                <td>{predict ? '' : verdict === 'same' ? '✓ same shape' : '≠ shape changed'}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <Prints prints={prints} uid={uid} />
      </div>
      )}
    </div>
  );
}

/* ───────── the photo (drawn in a 40 × 60 box = 4 × 6 cm at 10 units/cm) ───────── */

function Photo({ uid, grid }: { uid: string; grid: boolean }) {
  const ns = { vectorEffect: 'non-scaling-stroke' as const };
  return (
    <>
      <rect x={0} y={0} width={40} height={60} fill={PAL.surface} />
      <g clipPath={`url(#${uid}-clip)`}>
        <rect x={0} y={0} width={40} height={60} fill={`url(#${uid}-sky)`} />
        <circle cx={29} cy={12.5} r={8} fill={PAL.rootLight} opacity={0.45} />
        <circle cx={29} cy={12.5} r={5.2} fill={PAL.fragile} />
        <path d="M0 37 Q 11 28 22 33 T 40 30 V 60 H 0 Z" fill={PAL.leafLight} />
        <rect x={9.3} y={26} width={1.6} height={10} fill={PAL.root} />
        <circle cx={10.1} cy={23.5} r={5.4} fill={PAL.leaf} />
        <circle cx={8.6} cy={22} r={1.8} fill={PAL.leafLight} opacity={0.55} />
        <path d="M0 47 Q 20 40 40 46 V 60 H 0 Z" fill={PAL.leaf} />
        {/* Sprout */}
        <path d="M25 36.2 Q 22.2 32.6 19.6 34 Q 22 37.2 25 36.2 Z" fill={PAL.leafLight} stroke={PAL.forest} strokeWidth={0.8} {...ns} />
        <path d="M25 36.2 Q 27.8 32 30.6 33.4 Q 28.4 37 25 36.2 Z" fill={PAL.leafLight} stroke={PAL.forest} strokeWidth={0.8} {...ns} />
        <circle cx={25} cy={43.5} r={6.6} fill={PAL.surface} stroke={PAL.forest} strokeWidth={1.2} {...ns} />
        <circle cx={22.7} cy={42.6} r={0.95} fill={PAL.ink} />
        <circle cx={27.3} cy={42.6} r={0.95} fill={PAL.ink} />
        <path d="M22.6 45.6 Q 25 47.6 27.4 45.6" fill="none" stroke={PAL.ink} strokeWidth={1} strokeLinecap="round" {...ns} />
        <circle cx={21.4} cy={45} r={1} fill={PAL.red} opacity={0.35} />
        <circle cx={28.6} cy={45} r={1} fill={PAL.red} opacity={0.35} />
        {grid && (
          <g stroke={PAL.surface} strokeOpacity={0.85} strokeWidth={1} {...ns}>
            {[10, 20, 30].map((x) => (
              <line key={`v${x}`} x1={x} x2={x} y1={0} y2={60} {...ns} />
            ))}
            {[10, 20, 30, 40, 50].map((y) => (
              <line key={`h${y}`} x1={0} x2={40} y1={y} y2={y} {...ns} />
            ))}
          </g>
        )}
      </g>
      <rect x={2} y={2} width={36} height={56} fill="none" stroke={PAL.ink} strokeOpacity={0.12} strokeWidth={1} {...ns} />
      <rect x={0} y={0} width={40} height={60} fill="none" stroke={PAL.lineStrong} strokeWidth={1} {...ns} />
    </>
  );
}

function PicturesPanel({
  uid,
  x,
  y,
  pw,
  ph,
  w,
  h,
  predict,
  grid,
  predictedHs,
  targetW,
}: {
  uid: string;
  x: number;
  y: number;
  pw: number;
  ph: number;
  w: number;
  h: number;
  predict: boolean;
  grid: boolean;
  predictedHs: number[];
  targetW: number;
}) {
  const top = 30;
  const bottomPad = 34;
  const left = 14;
  const arrowGap = Math.min(52, pw * 0.12);
  const s = Math.min((ph - top - bottomPad) / H_MAX, (pw - left * 2 - arrowGap - 14) / (OW + 8));
  const base = y + ph - bottomPad;
  const ox = x + left;
  const rx = ox + OW * s + arrowGap;
  const ww = Math.max(0.2, w) * s;
  const hh = Math.max(0.2, h) * s;
  const sx = ww / 40;
  const sy = hh / 60;

  return (
    <g>
      <rect x={x} y={y} width={pw} height={ph} rx={14} fill={PAL.surface} fillOpacity={0.55} stroke={PAL.line} />
      <text x={x + 14} y={y + 20} className="mb-svg__tag" fill={PAL.muted}>
        Photos (to scale)
      </text>
      {/* cutting mat: a faint 1 cm grid, aligned with the photos */}
      <g aria-hidden="true" stroke={PAL.lineStrong} strokeOpacity={0.35} strokeWidth={0.75}>
        {Array.from({ length: Math.floor((x + pw - 8 - (x + 8)) / s) + 2 }, (_, i) => {
          const gx = ox + (i - Math.floor((ox - x - 8) / s)) * s;
          return gx > x + 8 && gx < x + pw - 8 ? <line key={`v${i}`} x1={gx} x2={gx} y1={y + top} y2={base} /> : null;
        })}
        {Array.from({ length: Math.floor((base - y - top) / s) + 1 }, (_, j) => (
          <line key={`h${j}`} x1={x + 8} x2={x + pw - 8} y1={base - j * s} y2={base - j * s} />
        ))}
      </g>
      {!predict && <SunMeter x={x + pw - 14} y={y + 20} w={w} h={h} />}
      {/* table line */}
      <line x1={x + 8} x2={x + pw - 8} y1={base} y2={base} stroke={PAL.lineStrong} strokeWidth={1.5} />

      {/* original */}
      <g>
        <rect x={ox + 2} y={base - OH * s + 3} width={OW * s} height={OH * s} rx={1} fill={PAL.ink} opacity={0.08} />
        <g transform={`translate(${ox}, ${base - OH * s}) scale(${(OW * s) / 40}, ${(OH * s) / 60})`}>
          <Photo uid={uid} grid={grid && !predict} />
        </g>
        <text x={ox + (OW * s) / 2} y={base + 16} textAnchor="middle" className="mb-svg__small" fill={PAL.inkSoft}>
          4 cm
        </text>
        <text x={ox + (OW * s) / 2} y={base + 29} textAnchor="middle" className="mb-svg__tag" fill={PAL.muted}>
          original
        </text>
      </g>

      {/* arrow */}
      <g aria-hidden="true" transform={`translate(${ox + OW * s + arrowGap / 2}, ${base - OH * s * 0.5})`}>
        <path d="M -12 0 H 10 M 5 -5 L 11 0 L 5 5" fill="none" stroke={PAL.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {predict ? (
        <g>
          <rect x={rx} y={y + top} width={targetW * s} height={base - y - top} fill={PAL.math} fillOpacity={0.05} stroke={PAL.math} strokeDasharray="5 5" strokeWidth={1.5} rx={2} />
          <text x={rx + (targetW * s) / 2} y={base - (base - y - top) / 2 + 12} textAnchor="middle" className="mb-svg__big" fill={PAL.math} style={{ fontSize: 40 }}>
            ?
          </text>
          <text x={rx + (targetW * s) / 2} y={base + 16} textAnchor="middle" className="mb-svg__small" fill={PAL.inkSoft}>
            6 cm
          </text>
          <text x={rx + (targetW * s) / 2} y={base + 29} textAnchor="middle" className="mb-svg__tag" fill={PAL.muted}>
            resized
          </text>
        </g>
      ) : (
        <g>
          {/* prediction ghosts */}
          {predictedHs.map((ph2) => (
            <g key={ph2} className="mb-fade" aria-hidden="true">
              <rect x={rx} y={base - ph2 * s} width={6 * s} height={ph2 * s} fill="none" stroke={PAL.ink} strokeOpacity={0.6} strokeWidth={1.5} strokeDasharray="3 4" />
              <text x={rx + 6 * s + 6} y={base - ph2 * s + 4} className="mb-svg__small" fill={PAL.inkSoft}>
                your {num(ph2)} cm
              </text>
            </g>
          ))}
          <rect x={rx + 3} y={base - hh + 4} width={ww} height={hh} rx={1} fill={PAL.ink} opacity={0.1} />
          <g transform={`translate(${rx}, ${base - hh}) scale(${sx}, ${sy})`}>
            <Photo uid={uid} grid={grid} />
          </g>
          {/* height dimension */}
          <g aria-hidden="true">
            <line x1={rx + ww + 8} x2={rx + ww + 8} y1={base - hh} y2={base} stroke={PAL.math} strokeWidth={1.5} />
            <line x1={rx + ww + 4} x2={rx + ww + 12} y1={base - hh} y2={base - hh} stroke={PAL.math} strokeWidth={1.5} />
            <text
              x={rx + ww + 14}
              y={base - hh / 2 + 5}
              className="mb-svg__value"
              fill={PAL.math}
              stroke={PAL.surface}
              strokeWidth={4}
              paintOrder="stroke"
              strokeLinejoin="round"
            >
              {num(h, 1)} cm
            </text>
          </g>
          <text x={rx + ww / 2} y={base + 16} textAnchor="middle" className="mb-svg__small" fill={PAL.inkSoft}>
            {num(w, 1)} cm
          </text>
          <text x={rx + ww / 2} y={base + 29} textAnchor="middle" className="mb-svg__tag" fill={PAL.muted}>
            resized
          </text>
        </g>
      )}
    </g>
  );
}

/** "sun is 13% wider than tall" — a numeric check on the round things in the photo. */
function SunMeter({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const d = circleDistortion(w, Math.max(0.01, h)); // horizontal ÷ vertical stretch
  const pct = Math.round((d >= 1 ? d - 1 : 1 / d - 1) * 100);
  const round = pct === 0;
  return (
    <text x={x} y={y} textAnchor="end" className="mb-svg__small" fill={round ? PAL.leaf : PAL.red} style={{ fontWeight: 700 }}>
      {round ? '✓ sun is still round' : `sun is ${pct}% ${d > 1 ? 'wider than tall' : 'taller than wide'}`}
    </text>
  );
}

/* ───────── graph: height vs width ───────── */

function GraphPanel({
  x,
  y,
  pw,
  ph,
  w,
  h,
  predict,
  prints,
  predictedHs,
}: {
  x: number;
  y: number;
  pw: number;
  ph: number;
  w: number;
  h: number;
  predict: boolean;
  prints: Print[];
  predictedHs: number[];
}) {
  const mL = 40;
  const mR = 16;
  const mT = 30;
  const mB = 34;
  const gx0 = x + mL;
  const gy0 = y + ph - mB;
  const gw = pw - mL - mR;
  const gh = ph - mT - mB;
  const X = (v: number) => gx0 + (v / GX_MAX) * gw;
  const Y = (v: number) => gy0 - (v / GY_MAX) * gh;
  const narrowG = gw < 260;
  const ticksX = [0, 2, 4, 6, 8, 10];
  const ticksY = narrowG ? [0, 4, 8, 12] : [0, 2, 4, 6, 8, 10, 12, 14];
  const lineEndW = GY_MAX / RATIO; // where height = 1.5 × width leaves the chart
  const cw = clamp(w, 0, GX_MAX);
  const ch = clamp(h, 0, GY_MAX);

  return (
    <g>
      <rect x={x} y={y} width={pw} height={ph} rx={14} fill={PAL.surface} fillOpacity={0.55} stroke={PAL.line} />
      <text x={x + 14} y={y + 20} className="mb-svg__tag" fill={PAL.muted}>
        Height ↑ vs. width → (cm)
      </text>
      {/* grid */}
      <g aria-hidden="true">
        {Array.from({ length: GX_MAX + 1 }, (_, i) => (
          <line key={`gx${i}`} x1={X(i)} x2={X(i)} y1={Y(0)} y2={Y(GY_MAX)} stroke={PAL.line} strokeWidth={1} />
        ))}
        {Array.from({ length: GY_MAX + 1 }, (_, i) => (
          <line key={`gy${i}`} x1={X(0)} x2={X(GX_MAX)} y1={Y(i)} y2={Y(i)} stroke={PAL.line} strokeWidth={1} />
        ))}
        <line x1={X(0)} x2={X(GX_MAX)} y1={Y(0)} y2={Y(0)} stroke={PAL.inkSoft} strokeWidth={1.5} />
        <line x1={X(0)} x2={X(0)} y1={Y(0)} y2={Y(GY_MAX)} stroke={PAL.inkSoft} strokeWidth={1.5} />
        {ticksX.map((t) => (
          <text key={`tx${t}`} x={X(t)} y={Y(0) + 15} textAnchor="middle" className="mb-svg__tick" fill={PAL.muted}>
            {t}
          </text>
        ))}
        {ticksY.map((t) => (
          <text key={`ty${t}`} x={X(0) - 7} y={Y(t) + 4} textAnchor="end" className="mb-svg__tick" fill={PAL.muted}>
            {t}
          </text>
        ))}
        <text x={X(GX_MAX)} y={Y(0) + 29} textAnchor="end" className="mb-svg__small" fill={PAL.inkSoft}>
          width →
        </text>
      </g>

      {/* original's rectangle from the origin: its corner is the plotted point */}
      <rect x={X(0)} y={Y(OH)} width={X(OW) - X(0)} height={Y(0) - Y(OH)} fill={PAL.ink} fillOpacity={0.04} stroke={PAL.ink} strokeOpacity={0.35} strokeDasharray="2 3" />

      {predict ? (
        <g aria-hidden="true">
          <line x1={X(6)} x2={X(6)} y1={Y(0)} y2={Y(GY_MAX)} stroke={PAL.math} strokeWidth={1.5} strokeDasharray="5 5" />
          <text x={X(6) + 6} y={Y(GY_MAX) + 14} className="mb-svg__value" fill={PAL.math}>
            {narrowG ? 'height ?' : 'width 6 → height ?'}
          </text>
        </g>
      ) : (
        <g>
          {/* add-the-same line: h = w + 2 */}
          <line x1={X(0)} y1={Y(2)} x2={X(GX_MAX)} y2={Y(GX_MAX + 2)} stroke={PAL.red} strokeWidth={2} strokeDasharray="6 5" />
          <circle cx={X(0)} cy={Y(2)} r={4} fill={PAL.surface} stroke={PAL.red} strokeWidth={2} />
          <line x1={X(0) + 6} y1={Y(2) - 6} x2={X(0) + 10} y2={Y(10.9)} stroke={PAL.red} strokeWidth={1} strokeDasharray="2 3" />
          <text x={X(0) + 12} y={Y(11.8)} className="mb-svg__small" fill={PAL.red} stroke={PAL.surface} strokeWidth={4} paintOrder="stroke" strokeLinejoin="round">
            <tspan x={X(0) + 12}>{narrowG ? '0 wide,' : 'a photo 0 cm wide'}</tspan>
            <tspan x={X(0) + 12} dy={14}>
              {narrowG ? '2 tall?' : 'but 2 cm tall?'}
            </tspan>
          </text>
          {/* same-shape line through the origin: h = 1.5 w */}
          <line x1={X(0)} y1={Y(0)} x2={X(lineEndW)} y2={Y(GY_MAX)} stroke={PAL.leaf} strokeWidth={3} strokeLinecap="round" />
          {[2, 4, 6, 8].map((v) => (
            <circle key={v} cx={X(v)} cy={Y(v * RATIO)} r={3.5} fill={PAL.surface} stroke={PAL.leaf} strokeWidth={2} />
          ))}
          <text
            x={X(lineEndW) - 6}
            y={Y(GY_MAX) + 14}
            textAnchor="end"
            className="mb-svg__small"
            fill={PAL.leaf}
            stroke={PAL.surface}
            strokeWidth={4}
            paintOrder="stroke"
            strokeLinejoin="round"
            style={{ fontWeight: 700 }}
          >
            same shape
          </text>

          {/* prediction ghosts */}
          {predictedHs.map((v) => (
            <circle key={v} cx={X(6)} cy={Y(v)} r={7} fill="none" stroke={PAL.ink} strokeOpacity={0.6} strokeWidth={1.5} strokeDasharray="3 3" className="mb-fade" />
          ))}

          {/* past prints */}
          {prints.map((p) =>
            p.verdict === 'same' ? (
              <circle key={p.key} cx={X(p.w)} cy={Y(p.h)} r={4.5} fill={PAL.leaf} />
            ) : (
              <g key={p.key} transform={`translate(${X(p.w)}, ${Y(p.h)})`} stroke={PAL.red} strokeWidth={2.5} strokeLinecap="round">
                <line x1={-4} y1={-4} x2={4} y2={4} />
                <line x1={-4} y1={4} x2={4} y2={-4} />
              </g>
            ),
          )}

          {/* current size: rectangle from origin + its corner */}
          <rect x={X(0)} y={Y(ch)} width={X(cw) - X(0)} height={Y(0) - Y(ch)} fill={PAL.math} fillOpacity={0.07} stroke={PAL.math} strokeOpacity={0.6} strokeWidth={1.2} />
          <line x1={X(0)} y1={Y(0)} x2={X(cw)} y2={Y(ch)} stroke={PAL.math} strokeWidth={1.2} strokeDasharray="2 3" />
          <circle cx={X(cw)} cy={Y(ch)} r={7} fill={PAL.math} stroke={PAL.surface} strokeWidth={2.5} />
          <text
            x={X(cw) + 11}
            y={Y(ch) + 4}
            className="mb-svg__small"
            fill={PAL.ink}
            stroke={PAL.surface}
            strokeWidth={4}
            paintOrder="stroke"
            strokeLinejoin="round"
            style={{ fontWeight: 700 }}
          >
            ({num(w, 1)}, {num(h, 1)})
          </text>
        </g>
      )}

      {/* original point */}
      <circle cx={X(OW)} cy={Y(OH)} r={5} fill={PAL.ink} />
      <text
        x={X(OW) - 9}
        y={Y(OH) + 4}
        textAnchor="end"
        className="mb-svg__small"
        fill={PAL.ink}
        stroke={PAL.surface}
        strokeWidth={4}
        paintOrder="stroke"
        strokeLinejoin="round"
      >
        (4, 6)
      </text>
    </g>
  );
}

/* ───────── contact sheet of prints ───────── */

function Prints({ prints, uid }: { prints: Print[]; uid: string }) {
  if (!prints.length) return <p className="mb-hint">Every size you settle on is printed here, so you can compare the shapes side by side.</p>;
  const s = 8; // px per cm
  return (
    <div className="mb-prints">
      <span className="sk-slider__label">Your prints</span>
      <ul className="mb-prints__list">
        {prints.map((p) => (
          <li key={p.key} className={`mb-print ${p.verdict === 'same' ? 'is-good' : 'is-warn'}`}>
            {/* reuses the gradient + clip defined in the main stage SVG */}
            <svg width={p.w * s} height={p.h * s} viewBox={`0 0 ${p.w * s} ${p.h * s}`} aria-hidden="true">
              <g transform={`scale(${(p.w * s) / 40}, ${(p.h * s) / 60})`}>
                <Photo uid={uid} grid={false} />
              </g>
            </svg>
            <span className="mb-print__label">
              {num(p.w)} × {num(p.h)}
            </span>
            <span className="mb-print__verdict">
              {p.verdict === 'same' ? '✓ ' : '≠ '}
              {verdictText[p.verdict]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const stretchLab: LabDefinition = {
  id: 'lab.math.stretch',
  domain: 'math',
  title: 'Same shape, bigger picture',
  tagline: 'Resize a photo without squashing anyone’s face. Do you add, or multiply?',
  misconceptionIds: ['math.mc.additive-proportion'],
  setup:
    'A photo is **4 cm wide and 6 cm tall**. You need a copy that is **6 cm wide**, and it must keep exactly the same shape: no stretching, no squashing. Look closely at the round sun and at Sprout’s face.',
  prediction: {
    prompt: 'How tall should the 6 cm wide copy be?',
    options: [
      { id: 'a', text: '**8 cm** — the width grew by 2 cm, so add 2 cm to the height too.', correct: false, misconceptionId: 'math.mc.additive-proportion' },
      { id: 'b', text: '**9 cm** — the width became 1½ times as wide, so the height must become 1½ times as tall.', correct: true },
      { id: 'c', text: '**Either 8 cm or 9 cm** — as long as both sides grow, the shape stays the same.', correct: false, misconceptionId: 'math.mc.additive-proportion' },
    ],
  },
  observeInstructions:
    'Make the copy **8 cm** tall, then **9 cm** tall, and compare the sun and Sprout’s face each time. Watch where each size lands on the graph, then try the other widths.',
  reveal:
    'At 8 cm the sun and Sprout’s face were squashed into ovals: adding 2 cm is half of the width but only a third of the height, so the sides grew by different amounts *relative to their size*. **Keeping the same shape means multiplying both sides by the same factor**: 4 → 6 is ×1.5, so 6 → 9. Every same-shape size sits on one straight line through (0, 0); the “add 2” sizes miss it, and would even give a picture 0 cm wide and 2 cm tall.',
  explainPrompt: 'Why does adding 2 cm to both sides change the shape, while multiplying both sides by 1.5 keeps it?',
  Simulation: StretchSim,
};
