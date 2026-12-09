/**
 * Calibration: confidence vs. accuracy, against the ideal diagonal, in plain words.
 */
import type { CalibrationBin } from '../../engine/types';
import { pct, summarizeCalibration } from './model';

const VW = 400;
const VH = 260;
const PAD = { l: 46, r: 18, t: 22, b: 56 };

export default function Calibration({ bins }: { bins: CalibrationBin[] }) {
  const s = summarizeCalibration(bins);
  const pw = VW - PAD.l - PAD.r;
  const ph = VH - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (pw * (i + 0.5)) / 4;
  const y = (v: number) => PAD.t + ph * (1 - v);
  const used = s.bins.map((b, i) => ({ ...b, i })).filter((b) => b.n > 0);
  const radius = (n: number) => 5 + Math.min(7, Math.sqrt(n) * 2.2);
  /** Value label above the dot — or below it when it would leave the plot at the top. */
  const labelY = (acc: number, n: number) => {
    const above = y(acc) - (radius(n) + 5);
    return above < PAD.t + 4 ? y(acc) + radius(n) + 14 : above;
  };
  const tone = (acc: number, ideal: number) => (acc < ideal - 0.15 ? '#d1495b' : acc > ideal + 0.15 ? '#d99a2b' : '#3f8f5a');

  return (
    <div className="rp-calib">
      <svg
        className="rp-calib__svg"
        viewBox={`0 0 ${VW} ${VH}`}
        role="img"
        aria-label={`Calibration chart. ${s.sentence} ${s.bins
          .filter((b) => b.n)
          .map((b) => `${b.label}: ${pct(b.accuracy)} fully right of ${b.n}`)
          .join('; ')}.`}
      >
        {/* Over/under-confident zones */}
        <path
          d={`M${x(0)} ${y(0.25)} L${x(3)} ${y(1)} L${x(3)} ${y(0)} L${x(0)} ${y(0)} Z`}
          fill="#d1495b"
          opacity="0.09"
        />
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={VW - PAD.r} y1={y(v)} y2={y(v)} stroke="#e3dccd" strokeWidth="1" />
            <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" className="rp-calib__tick">
              {Math.round(v * 100)}%
            </text>
          </g>
        ))}

        {/* Ideal diagonal */}
        <line x1={x(0)} y1={y(0.25)} x2={x(3)} y2={y(1)} stroke="#46564c" strokeWidth="1.5" strokeDasharray="5 5" />

        {/* You */}
        {used.length > 1 && (
          <polyline
            points={used.map((b) => `${x(b.i)},${y(b.accuracy)}`).join(' ')}
            fill="none"
            stroke="#1f3d2b"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        {used.map((b) => (
          <g key={b.confidence}>
            <circle
              cx={x(b.i)}
              cy={y(b.accuracy)}
              r={radius(b.n)}
              fill={tone(b.accuracy, b.ideal)}
              stroke="#fffdf8"
              strokeWidth="2.5"
            />
            <text
              x={x(b.i)}
              y={labelY(b.accuracy, b.n)}
              textAnchor="middle"
              className="rp-calib__val"
            >
              {pct(b.accuracy)}
            </text>
          </g>
        ))}

        {/* X axis labels */}
        {s.bins.map((b, i) => (
          <g key={b.confidence}>
            <text x={x(i)} y={VH - PAD.b + 20} textAnchor="middle" className="rp-calib__xl">
              {b.label}
            </text>
            <text x={x(i)} y={VH - PAD.b + 36} textAnchor="middle" className="rp-calib__n">
              {b.n ? `${b.n} answer${b.n === 1 ? '' : 's'}` : '—'}
            </text>
          </g>
        ))}
      </svg>

      {/* The wrapper (not the table) is visually hidden: a hidden table can still widen the page. */}
      <div className="sr-only">
        <table>
          <caption>Confidence versus accuracy</caption>
          <thead>
            <tr>
              <th scope="col">Confidence</th>
              <th scope="col">Answers</th>
              <th scope="col">Fully right</th>
              <th scope="col">Ideal</th>
            </tr>
          </thead>
          <tbody>
            {s.bins.map((b) => (
              <tr key={b.confidence}>
                <th scope="row">{b.label}</th>
                <td>{b.n}</td>
                <td>{b.n ? pct(b.accuracy) : '—'}</td>
                <td>{pct(b.ideal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="rp-calib__legend" aria-hidden="true">
        <li>
          <i className="rp-calib__k rp-calib__k--ideal" /> Perfectly calibrated
        </li>
        <li>
          <i className="rp-calib__k rp-calib__k--zone" /> Overconfident zone — more sure than right
        </li>
        <li>
          <i className="rp-calib__k rp-calib__k--you" /> You (bigger dot = more answers)
        </li>
      </ul>

      <p className="rp-calib__sentence">{s.sentence}</p>
      {s.advice && <p className="soft rp-calib__advice">{s.advice}</p>}
    </div>
  );
}
