/**
 * Reliability diagram: when the engine says "70% likely", is the misconception truly held about
 * 70% of the time? Points sized by the number of cases in each bin.
 */
import { useId, useState } from 'react';
import type { CalibrationPoint } from '../../data/evaluation';
import { ChartTooltip, DataTable, HEX, fmtPct, scale, ticks, useWidth } from './chart';

export default function CalibrationChart({ bins, title, brier }: { bins: CalibrationPoint[]; title: string; brier?: number }) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(360);
  const uid = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const size = Math.min(width, 400);
  const m = { l: 58, r: 14, t: 12, b: 44 };
  const pw = size - m.l - m.r;
  const H = pw + m.t + m.b;
  const X = scale(0, 1, m.l, m.l + pw);
  const Y = scale(0, 1, m.t + pw, m.t);
  const maxN = Math.max(1, ...bins.map((b) => b.n));
  const r = (n: number) => 3.5 + 6 * Math.sqrt(n / maxN);
  const path = bins.map((b, i) => `${i ? 'L' : 'M'}${X(b.predicted).toFixed(1)} ${Y(b.observed).toFixed(1)}`).join('');
  const cur = hover !== null ? bins[hover] : null;

  return (
    <figure className="ev-chart" aria-labelledby={`${uid}-t`}>
      <figcaption id={`${uid}-t`} className="ev-chart__title">
        {title}
      </figcaption>
      <ul className="ck-legend" aria-hidden="true">
        <li>
          <svg width="18" height="10" aria-hidden="true">
            <line x1="1" y1="5" x2="17" y2="5" stroke={HEX.inkSoft} strokeWidth="1.25" strokeDasharray="4 3" />
          </svg>
          Perfect calibration
        </li>
        <li>
          <svg width="14" height="14" aria-hidden="true">
            <circle cx="7" cy="7" r="5" fill={HEX.forest} />
          </svg>
          Taproot (size = number of cases)
        </li>
      </ul>
      <div ref={wrapRef} className="ev-chart__plot">
        {bins.length ? (
          <svg
            width={size}
            height={H}
            viewBox={`0 0 ${size} ${H}`}
            role="img"
            aria-label={`${title}. ${bins.map((b) => `Predicted ${fmtPct(b.predicted)}: observed ${fmtPct(b.observed)} of ${b.n}`).join('; ')}.`}
            className="ev-chart__svg"
          >
            {ticks(0, 1, 5).map((v) => (
              <g key={v}>
                <line x1={m.l} x2={m.l + pw} y1={Y(v)} y2={Y(v)} stroke={HEX.line} />
                <line x1={X(v)} x2={X(v)} y1={m.t} y2={m.t + pw} stroke={HEX.line} />
                <text x={m.l - 8} y={Y(v) + 4} textAnchor="end" className="ck-axis">
                  {fmtPct(v)}
                </text>
                <text x={X(v)} y={m.t + pw + 18} textAnchor="middle" className="ck-axis">
                  {fmtPct(v)}
                </text>
              </g>
            ))}
            <line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke={HEX.inkSoft} strokeWidth={1.25} strokeDasharray="5 4" />
            <text x={m.l + pw / 2} y={H - 6} textAnchor="middle" className="ck-axis-title">
              Engine’s P(holds misconception)
            </text>
            <text transform={`translate(12 ${m.t + pw / 2}) rotate(-90)`} textAnchor="middle" className="ck-axis-title">
              Truly held (observed)
            </text>
            <path d={path} fill="none" stroke={HEX.forest} strokeWidth={2} strokeLinejoin="round" />
            {bins.map((b, i) => (
              <g key={b.predicted} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover((h) => (h === i ? null : h))}>
                <circle cx={X(b.predicted)} cy={Y(b.observed)} r={Math.max(12, r(b.n) + 4)} fill="transparent" />
                <circle cx={X(b.predicted)} cy={Y(b.observed)} r={r(b.n)} fill={HEX.forest} stroke={HEX.surface} strokeWidth={2} />
              </g>
            ))}
          </svg>
        ) : (
          <p className="muted">No calibration data yet.</p>
        )}
        {cur && (
          <ChartTooltip x={X(cur.predicted)} y={Y(cur.observed) + 14} width={size}>
            <div className="ck-tip__title">Engine said ≈ {fmtPct(cur.predicted)}</div>
            <div className="ck-tip__row">
              <strong>{fmtPct(cur.observed)}</strong> truly held
            </div>
            <div className="ck-tip__row ck-tip__muted">{cur.n.toLocaleString()} student × misconception cases</div>
          </ChartTooltip>
        )}
      </div>
      {typeof brier === 'number' && Number.isFinite(brier) && (
        <p className="ev-chart__note">
          Brier score <strong>{brier.toFixed(3)}</strong> (0 is perfect; lower is better).
        </p>
      )}
      <DataTable
        caption={title}
        head={['Predicted', 'Observed', 'Cases']}
        rows={bins.map((b) => [fmtPct(b.predicted), fmtPct(b.observed), b.n.toLocaleString()])}
      />
    </figure>
  );
}
