/**
 * Dumbbell chart: how well each score tracks the learner's TRUE understanding (Pearson r with the
 * true fraction of concepts mastered) — the traditional grade vs. Taproot — per subject.
 */
import { useId } from 'react';
import { DataTable, HEX, Marker, MarkerKey, fmt2, scale, ticks, useWidth } from './chart';

export interface CorrRow {
  key: string;
  label: string;
  traditional: number;
  taproot: number;
  emphasis?: boolean;
}

export default function CorrelationChart({ rows, title }: { rows: CorrRow[]; title: string }) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(560);
  const uid = useId().replace(/:/g, '');
  const narrow = width < 480;
  const rowH = 46;
  // Left gutter for the subject names: wide enough on desktop for one line, and labels wrap
  // (up to three lines) when the chart is squeezed — they must never be clipped.
  const m = { l: narrow ? 116 : Math.min(190, Math.max(150, Math.round(width * 0.3))), r: 24, t: 10, b: 40 };
  const maxChars = Math.max(8, Math.floor((m.l - 20) / 6.9));
  const H = m.t + rows.length * rowH + m.b;
  const lo = Math.min(0, ...rows.flatMap((r) => [r.traditional, r.taproot]));
  const X = scale(lo, 1, m.l, width - m.r);
  const xt = ticks(lo, 1, narrow ? 4 : 5);

  return (
    <figure className="ev-chart" aria-labelledby={`${uid}-t`}>
      <figcaption id={`${uid}-t`} className="ev-chart__title">
        {title}
      </figcaption>
      <ul className="ck-legend" aria-hidden="true">
        <li>
          <MarkerKey shape="square" color={HEX.gap} /> Traditional grade
        </li>
        <li>
          <MarkerKey shape="circle" color={HEX.leaf} /> Taproot
        </li>
      </ul>
      <div ref={wrapRef} className="ev-chart__plot">
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          role="img"
          aria-label={`${title}. ${rows.map((r) => `${r.label}: traditional r = ${fmt2(r.traditional)}, Taproot r = ${fmt2(r.taproot)}`).join('; ')}.`}
          className="ev-chart__svg"
        >
          {xt.map((v) => (
            <g key={v}>
              <line x1={X(v)} x2={X(v)} y1={m.t} y2={H - m.b} stroke={HEX.line} />
              <text x={X(v)} y={H - m.b + 18} textAnchor="middle" className="ck-axis">
                {v.toFixed(1)}
              </text>
            </g>
          ))}
          <text x={(m.l + width - m.r) / 2} y={H - 6} textAnchor="middle" className="ck-axis-title">
            Correlation with true understanding (Pearson r)
          </text>
          {rows.map((r, i) => {
            const y = m.t + i * rowH + rowH / 2;
            const a = X(r.traditional);
            const b = X(r.taproot);
            const left = Math.min(a, b);
            const right = Math.max(a, b);
            const tradLeft = a <= b;
            return (
              <g key={r.key}>
                {i > 0 && <line x1={8} x2={width - m.r} y1={y - rowH / 2} y2={y - rowH / 2} stroke={HEX.line} opacity={0.6} />}
                <text x={m.l - 14} y={y + 4} textAnchor="end" className={r.emphasis ? 'ck-label' : 'ck-axis-title'}>
                  {wrapLabel(r.label, maxChars).map((line, li, all) => (
                    <tspan key={li} x={m.l - 14} dy={li === 0 ? `${-(all.length - 1) * 0.6}em` : '1.2em'}>
                      {line}
                    </tspan>
                  ))}
                </text>
                <line x1={left} x2={right} y1={y} y2={y} stroke={HEX.lineStrong} strokeWidth={3} strokeLinecap="round" />
                <Marker shape="square" x={a} y={y} r={5.5} fill={HEX.gap} />
                <Marker shape="circle" x={b} y={y} r={6.5} fill={HEX.leaf} />
                <text x={a + (tradLeft ? -10 : 10)} y={y + 4} textAnchor={tradLeft ? 'end' : 'start'} className="ck-value ev-corr__trad">
                  {fmt2(r.traditional)}
                </text>
                <text x={b + (tradLeft ? 11 : -11)} y={y + 4} textAnchor={tradLeft ? 'start' : 'end'} className="ck-value">
                  {fmt2(r.taproot)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <DataTable caption={title} head={['Subject', 'Traditional grade r', 'Taproot r']} rows={rows.map((r) => [r.label, fmt2(r.traditional), fmt2(r.taproot)])} />
    </figure>
  );
}

/** Greedy word-wrap into at most three lines of ~maxChars characters. */
function wrapLabel(label: string, maxChars: number): string[] {
  if (label.length <= maxChars) return [label];
  const lines: string[] = [];
  let cur = '';
  for (const word of label.split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  if (lines.length > 3) return [...lines.slice(0, 2), `${lines.slice(2).join(' ').slice(0, maxChars - 1)}…`];
  return lines;
}
