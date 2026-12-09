/**
 * Recovery curve: misconception-recovery F1 vs. number of questions asked, for adaptive (EIG),
 * fixed-order and random-order question selection. Crosshair + tooltip on hover/keyboard,
 * legend + direct end labels, and a data-table twin.
 */
import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { RecoveryPoint } from '../../data/evaluation';
import { ChartTooltip, DataTable, HEX, LineKey, Marker, MarkerKey, fmt2, scale, ticks, useWidth, type MarkerShape } from './chart';
import type { Policy } from './evalData';

export const POLICY_META: Record<Policy, { label: string; short: string; color: string; shape: MarkerShape; width: number }> = {
  adaptive: { label: 'Adaptive (expected information gain)', short: 'Adaptive', color: HEX.leaf, shape: 'circle', width: 2.75 },
  fixed: { label: 'Fixed order (content order, like a normal test)', short: 'Content order', color: HEX.root, shape: 'square', width: 2 },
  random: { label: 'Random order', short: 'Random', color: HEX.gap, shape: 'triangle', width: 2 },
};
const ORDER: Policy[] = ['adaptive', 'fixed', 'random'];

export default function RecoveryChart({ points, title }: { points: RecoveryPoint[]; title: string }) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(640);
  const uid = useId().replace(/:/g, '');
  const [idx, setIdx] = useState<number | null>(null);
  const pts = [...points].sort((a, b) => a.items - b.items);
  const narrow = width < 480;
  const H = narrow ? 260 : 300;
  const mt = 14;
  const mb = 44;
  const Y = scale(0, 1, H - mb, mt);
  const last = pts[pts.length - 1];
  // Selective direct end labels: each series is labelled only where it can't collide with
  // another end label (the legend always carries identity). Adaptive is the story, so it goes first.
  const labelled = new Set<Policy>();
  if (last && !narrow) {
    for (const k of ORDER) {
      const clear = ORDER.every((o) => o === k || Math.abs(Y(last[o]) - Y(last[k])) >= 15);
      if (clear) labelled.add(k);
    }
  }
  // Room for the longest end label ("Content order 0.77"): ≈ 7 px per character at the chart's value size.
  const labelRoom = Math.max(0, ...[...labelled].map((k) => 14 + (POLICY_META[k].short.length + 5) * 7));
  const m = { l: 52, r: labelled.size ? Math.max(104, labelRoom) : 16, t: mt, b: mb };
  const xMax = Math.max(1, ...pts.map((p) => p.items));
  const X = scale(0, xMax, m.l, width - m.r);

  if (!pts.length || !last) return <p className="muted">No recovery data yet.</p>;

  const line = (k: Policy) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.items).toFixed(1)} ${Y(p[k]).toFixed(1)}`).join('');

  const nearest = (clientX: number, rect: DOMRect) => {
    const x = clientX - rect.left;
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(X(pts[i].items) - x) < Math.abs(X(pts[best].items) - x)) best = i;
    return best;
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => setIdx(nearest(e.clientX, e.currentTarget.getBoundingClientRect()));
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') setIdx((i) => Math.min(pts.length - 1, (i ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, (i ?? pts.length) - 1));
    else if (e.key === 'Home') setIdx(0);
    else if (e.key === 'End') setIdx(pts.length - 1);
    else if (e.key === 'Escape') setIdx(null);
    else return;
    e.preventDefault();
  };
  const cur = idx !== null ? pts[idx] : null;
  const xt = ticks(0, xMax, narrow ? 4 : 6).filter((v) => Number.isInteger(v));

  return (
    <figure className="ev-chart" aria-labelledby={`${uid}-t`}>
      <figcaption id={`${uid}-t`} className="ev-chart__title">
        {title}
      </figcaption>
      <ul className="ck-legend" aria-hidden="true">
        {ORDER.map((k) => (
          <li key={k}>
            <LineKey color={POLICY_META[k].color} />
            <MarkerKey shape={POLICY_META[k].shape} color={POLICY_META[k].color} />
            {POLICY_META[k].label}
          </li>
        ))}
      </ul>
      <div ref={wrapRef} className="ev-chart__plot">
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          role="img"
          tabIndex={0}
          aria-label={`${title}. After ${last.items} questions: adaptive ${fmt2(last.adaptive)}, fixed order ${fmt2(last.fixed)}, random ${fmt2(last.random)}. Use left and right arrow keys to read each point.`}
          onPointerMove={onMove}
          onPointerLeave={() => setIdx(null)}
          onKeyDown={onKey}
          onBlur={() => setIdx(null)}
          className="ev-chart__svg"
        >
          {ticks(0, 1, 5).map((v) => (
            <g key={`y${v}`}>
              <line x1={m.l} x2={width - m.r} y1={Y(v)} y2={Y(v)} stroke={HEX.line} />
              <text x={m.l - 8} y={Y(v) + 4} textAnchor="end" className="ck-axis">
                {v.toFixed(1)}
              </text>
            </g>
          ))}
          {xt.map((v) => (
            <text key={`x${v}`} x={X(v)} y={H - m.b + 18} textAnchor="middle" className="ck-axis">
              {v}
            </text>
          ))}
          <line x1={m.l} x2={width - m.r} y1={Y(0)} y2={Y(0)} stroke={HEX.lineStrong} />
          <text x={(m.l + width - m.r) / 2} y={H - 6} textAnchor="middle" className="ck-axis-title">
            Questions asked
          </text>
          <text transform={`translate(12 ${(m.t + H - m.b) / 2}) rotate(-90)`} textAnchor="middle" className="ck-axis-title">
            Misconception F1
          </text>
          {/* Adaptive advantage wash */}
          <path
            d={`${line('adaptive')} ${[...pts]
              .reverse()
              .map((p) => `L${X(p.items).toFixed(1)} ${Y(p.fixed).toFixed(1)}`)
              .join('')} Z`}
            fill={HEX.leaf}
            opacity={0.09}
          />
          {[...ORDER].reverse().map((k) => (
            <path key={k} d={line(k)} fill="none" stroke={POLICY_META[k].color} strokeWidth={POLICY_META[k].width} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {[...ORDER].reverse().map((k) =>
            pts.map((p) => <Marker key={`${k}${p.items}`} shape={POLICY_META[k].shape} x={X(p.items)} y={Y(p[k])} r={k === 'adaptive' ? 4.5 : 4} fill={POLICY_META[k].color} />),
          )}
          {ORDER.filter((k) => labelled.has(k)).map((k) => (
            <text key={`e${k}`} x={X(last.items) + 10} y={Y(last[k]) + 4} className="ck-value">
              {POLICY_META[k].short} {fmt2(last[k])}
            </text>
          ))}
          {cur && <line x1={X(cur.items)} x2={X(cur.items)} y1={m.t} y2={H - m.b} stroke={HEX.inkSoft} strokeWidth={1} pointerEvents="none" />}
        </svg>
        {cur && (
          <ChartTooltip x={X(cur.items)} y={m.t + 4} width={width}>
            <div className="ck-tip__title">After {cur.items} questions</div>
            {ORDER.map((k) => (
              <div key={k} className="ck-tip__row">
                <LineKey color={POLICY_META[k].color} />
                <strong>{fmt2(cur[k])}</strong> {POLICY_META[k].short}
              </div>
            ))}
          </ChartTooltip>
        )}
      </div>
      <DataTable
        caption={title}
        head={['Questions asked', 'Adaptive', 'Fixed order', 'Random']}
        rows={pts.map((p) => [p.items, fmt2(p.adaptive), fmt2(p.fixed), fmt2(p.random)])}
      />
    </figure>
  );
}
