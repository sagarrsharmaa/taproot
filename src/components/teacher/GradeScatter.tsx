/**
 * (b) "Grade vs. Understanding" scatter. x = traditional score, y = understanding.
 * Understanding can never exceed the grade (it needs the right answer AND the right reason),
 * so every student sits on or below the diagonal; the distance below it is the false-positive gap.
 * Keyboard: one tab stop; arrow keys move between students; Enter/Space spotlights one.
 */
import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { ChartTooltip, HEX, Marker, MarkerKey, scale, ticks, useWidth, type MarkerShape } from '../evidence/chart';
import type { ClassAnalysis, StudentStatus, StudentView } from './classData';
import { pct, PASSING_GRADE } from './classData';

export const STATUS_META: Record<StudentStatus, { label: string; short: string; color: string; shape: MarkerShape }> = {
  hidden: { label: 'Hidden struggler — grade ≥ 70%, holds a misconception', short: 'Hidden struggler', color: HEX.misconception, shape: 'diamond' },
  rooted: { label: 'Root found — and the grade shows it', short: 'Root found', color: HEX.root, shape: 'square' },
  solid: { label: 'No root found', short: 'No root found', color: HEX.leaf, shape: 'circle' },
};

interface Pt {
  sv: StudentView;
  x: number;
  y: number;
}

export default function GradeScatter({
  a,
  selectedKey,
  onSelect,
}: {
  a: ClassAnalysis;
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(640);
  const uid = useId().replace(/:/g, '');
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [focusIdx, setFocusIdx] = useState(0);
  const [kbFocus, setKbFocus] = useState(false);

  const narrow = width < 520;
  const H = narrow ? Math.round(Math.max(300, width * 0.95)) : Math.round(Math.max(300, Math.min(460, width * 0.68)));
  const m = { l: 58, r: 14, t: 14, b: narrow ? 42 : 48 };
  const pw = Math.max(10, width - m.l - m.r);
  const ph = H - m.t - m.b;
  const X = scale(0, 1, m.l, m.l + pw);
  const Y = scale(0, 1, m.t + ph, m.t);

  // Order for keyboard navigation: left→right, then top→bottom.
  const ordered = useMemo(() => [...a.students].sort((p, q) => p.trad - q.trad || q.und - p.und || p.s.name.localeCompare(q.s.name)), [a.students]);

  // Nudge students with identical scores apart on a small golden-angle spiral.
  const pts: Pt[] = useMemo(() => {
    const groups = new Map<string, StudentView[]>();
    for (const sv of ordered) {
      const k = `${Math.round(sv.trad * 1000)}|${Math.round(sv.und * 1000)}`;
      const g = groups.get(k);
      if (g) g.push(sv);
      else groups.set(k, [sv]);
    }
    const out: Pt[] = [];
    for (const g of groups.values()) {
      g.forEach((sv, i) => {
        const r = i === 0 ? 0 : 7.5 * Math.sqrt(i);
        const ang = i * 2.399963;
        // Keep nudged points inside the plot (a point at 100% must not spill past the frame).
        const x = Math.max(m.l + 4, Math.min(m.l + pw - 4, X(sv.trad) + r * Math.cos(ang)));
        const y = Math.max(m.t + 4, Math.min(m.t + ph - 4, Y(sv.und) + r * Math.sin(ang)));
        out.push({ sv, x, y });
      });
    }
    const pos = new Map(out.map((p) => [p.sv.s.key, p]));
    return ordered.map((sv) => pos.get(sv.s.key)!);
  }, [ordered, width, H]);

  const xt = ticks(0, 1, narrow ? 4 : 5);
  const tipKey = hoverKey ?? (kbFocus ? pts[focusIdx]?.sv.s.key : null);
  const tip = tipKey ? pts.find((p) => p.sv.s.key === tipKey) : undefined;
  const diagAngle = (-Math.atan2(ph, pw) * 180) / Math.PI;
  const passX = X(PASSING_GRADE);
  const passY = Y(PASSING_GRADE);

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!pts.length) return;
    let next = focusIdx;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = Math.min(pts.length - 1, focusIdx + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = Math.max(0, focusIdx - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = pts.length - 1;
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(pts[focusIdx].sv.s.key);
      return;
    } else return;
    e.preventDefault();
    setFocusIdx(next);
    setKbFocus(true);
  };

  const counts = { hidden: 0, rooted: 0, solid: 0 } as Record<StudentStatus, number>;
  for (const sv of a.students) counts[sv.status] += 1;
  const focused = pts[focusIdx];

  return (
    <figure className="td-scatter" aria-labelledby={`${uid}-cap`}>
      <div className="td-scatter__legend" aria-hidden="true">
        {(['hidden', 'rooted', 'solid'] as StudentStatus[]).map((s) => (
          <span key={s} className="td-legend__item">
            <MarkerKey shape={STATUS_META[s].shape} color={STATUS_META[s].color} />
            {STATUS_META[s].short} <span className="muted">({counts[s]})</span>
          </span>
        ))}
      </div>
      <div ref={wrapRef} className="td-scatter__plot">
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          role="listbox"
          aria-roledescription="scatter plot"
          aria-label={`Grade versus understanding for ${a.n} students; ${counts.hidden} hidden strugglers. Arrow keys move between students, Enter spotlights one.`}
          aria-activedescendant={pts.length ? `${uid}-pt-${focusIdx}` : undefined}
          tabIndex={0}
          onKeyDown={onKey}
          onFocus={() => setKbFocus(true)}
          onBlur={() => setKbFocus(false)}
          className="td-scatter__svg"
        >
          <defs>
            <pattern id={`${uid}-hatch`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="7" stroke={HEX.line} strokeWidth="2" />
            </pattern>
          </defs>
          {/* Quadrant washes */}
          <rect x={passX} y={Y(0.7)} width={X(1) - passX} height={Y(0) - Y(0.7)} fill={HEX.misconception} opacity={0.05} />
          <rect x={passX} y={Y(1)} width={X(1) - passX} height={Y(0.7) - Y(1)} fill={HEX.leaf} opacity={0.06} />
          {/* Impossible region above the diagonal */}
          <path d={`M${X(0)} ${Y(0)} L${X(1)} ${Y(1)} L${X(0)} ${Y(1)} Z`} fill={`url(#${uid}-hatch)`} opacity={0.9} />
          {/* Grid */}
          {xt.map((v) => (
            <g key={`gx${v}`}>
              <line x1={X(v)} x2={X(v)} y1={m.t} y2={m.t + ph} stroke={HEX.line} strokeWidth={1} opacity={0.7} />
              <line x1={m.l} x2={m.l + pw} y1={Y(v)} y2={Y(v)} stroke={HEX.line} strokeWidth={1} opacity={0.7} />
              <text x={X(v)} y={m.t + ph + 18} textAnchor="middle" className="ck-axis">
                {Math.round(v * 100)}%
              </text>
              <text x={m.l - 8} y={Y(v) + 4} textAnchor="end" className="ck-axis">
                {Math.round(v * 100)}%
              </text>
            </g>
          ))}
          {/* Thresholds */}
          <line x1={passX} x2={passX} y1={m.t} y2={m.t + ph} stroke={HEX.inkSoft} strokeWidth={1} opacity={0.55} />
          <line x1={m.l} x2={m.l + pw} y1={passY} y2={passY} stroke={HEX.inkSoft} strokeWidth={1} opacity={0.55} />
          {/* Diagonal */}
          <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke={HEX.inkSoft} strokeWidth={1.25} />
          {!narrow && (
          <text
            className="ck-note ck-halo"
            transform={`translate(${X(0.5) - 6} ${Y(0.5) - 6}) rotate(${diagAngle})`}
            textAnchor="middle"
          >
            grade = understanding
          </text>
          )}
          {/* Region labels */}
          <text x={X(0.03)} y={Y(0.93)} className="ck-region ck-halo" textAnchor="start">
            {narrow ? 'Not possible' : 'Not possible: understanding'}
          </text>
          {!narrow && (
            <text x={X(0.03)} y={Y(0.93) + 15} className="ck-region ck-halo" textAnchor="start">
              can’t exceed the grade
            </text>
          )}
          {/* Anchored to the right edge so the label never clips on narrow screens. */}
          <text x={X(1) - 8} y={Y(1) + 16} className="ck-quad ck-quad--good ck-halo" textAnchor="end">
            Solid roots
          </text>
          <text x={X(1) - 8} y={Y(0) - 10} className="ck-quad ck-quad--bad ck-halo" textAnchor="end">
            {narrow ? 'Hides gaps' : 'Grade hides gaps'}
          </text>
          <text x={X(0) + 8} y={Y(0) - 10} className="ck-quad ck-quad--neutral ck-halo" textAnchor="start">
            {narrow ? 'Struggle' : 'Visible struggle'}
          </text>
          {/* Axis titles */}
          <text x={m.l + pw / 2} y={H - 6} textAnchor="middle" className="ck-axis-title">
            {narrow ? 'Traditional grade →' : 'Traditional grade (answers right) →'}
          </text>
          <text transform={`translate(12 ${m.t + ph / 2}) rotate(-90)`} textAnchor="middle" className="ck-axis-title">
            {narrow ? 'Understanding →' : 'Understanding (answer + reason right) →'}
          </text>
          {/* Points */}
          <g>
            {pts.map((p, i) => {
              const meta = STATUS_META[p.sv.status];
              const sel = p.sv.s.key === selectedKey;
              const active = p.sv.s.key === tipKey;
              return (
                <g
                  key={p.sv.s.key}
                  id={`${uid}-pt-${i}`}
                  role="option"
                  aria-selected={sel}
                  aria-label={pointLabel(p.sv, a)}
                  className={`td-pt ${sel ? 'is-selected' : ''} ${active ? 'is-active' : ''}`}
                  onPointerEnter={() => setHoverKey(p.sv.s.key)}
                  onPointerLeave={() => setHoverKey((k) => (k === p.sv.s.key ? null : k))}
                  onClick={() => {
                    setFocusIdx(i);
                    onSelect(p.sv.s.key);
                  }}
                >
                  <circle cx={p.x} cy={p.y} r={12} fill="transparent" />
                  {(sel || active) && <circle cx={p.x} cy={p.y} r={10.5} fill="none" stroke={HEX.ink} strokeWidth={1.5} />}
                  <Marker shape={meta.shape} x={p.x} y={p.y} r={p.sv.status === 'hidden' ? 6 : 5} fill={meta.color} />
                </g>
              );
            })}
          </g>
          {/* Keyboard focus ring */}
          {kbFocus && focused && <circle cx={focused.x} cy={focused.y} r={14} fill="none" stroke={HEX.leaf} strokeWidth={3} opacity={0.6} pointerEvents="none" />}
          {/* Selected label */}
          {(() => {
            const p = pts.find((q) => q.sv.s.key === selectedKey);
            if (!p) return null;
            const right = p.x < m.l + pw - 110;
            return (
              <text x={p.x + (right ? 14 : -14)} y={p.y + 4} textAnchor={right ? 'start' : 'end'} className="ck-label ck-halo">
                {p.sv.s.name}
              </text>
            );
          })()}
        </svg>
        {tip && (
          <ChartTooltip x={tip.x} y={tip.y + 16} width={width}>
            <div className="ck-tip__title">
              <MarkerKey shape={STATUS_META[tip.sv.status].shape} color={STATUS_META[tip.sv.status].color} /> {tip.sv.s.name}
            </div>
            <div className="ck-tip__row">
              <strong>{pct(tip.sv.trad)}</strong> grade · <strong>{pct(tip.sv.und)}</strong> understanding
            </div>
            {tip.sv.falsePositives > 0 && (
              <div className="ck-tip__row">
                <strong>{tip.sv.falsePositives}</strong> right answer{tip.sv.falsePositives === 1 ? '' : 's'} for the wrong reason
              </div>
            )}
            {tip.sv.held.length > 0 ? (
              <div className="ck-tip__row ck-tip__muted">
                Holds: {tip.sv.held
                  .slice(0, 3)
                  .map((id) => a.domain.misconceptions.find((mm) => mm.id === id)?.name ?? id)
                  .join(' · ')}
              </div>
            ) : (
              <div className="ck-tip__row ck-tip__muted">No misconception found</div>
            )}
            <div className="ck-tip__hint">{hoverKey ? 'Click' : 'Press Enter'} to spotlight</div>
          </ChartTooltip>
        )}
      </div>
      <figcaption id={`${uid}-cap`} className="td-figcap">
        Each dot is a student. Distance <em>below</em> the diagonal = answers that were right for the wrong reason. Students with identical scores are nudged
        apart slightly.
      </figcaption>
    </figure>
  );
}

function pointLabel(sv: StudentView, a: ClassAnalysis): string {
  const held = sv.held.map((id) => a.domain.misconceptions.find((m) => m.id === id)?.name ?? id);
  return `${sv.s.name}: grade ${pct(sv.trad)}, understanding ${pct(sv.und)}. ${STATUS_META[sv.status].short}.${held.length ? ` Holds ${held.join(', ')}.` : ''}`;
}
