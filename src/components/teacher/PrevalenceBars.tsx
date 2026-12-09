/**
 * (c) Misconception prevalence: share of students holding each misconception (P ≥ 50% with
 * evidence), sorted, with a suggested grouping and a link to the Conflict Lab that repairs it.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { ClassAnalysis, PrevalenceRow } from './classData';
import { pct } from './classData';

export default function PrevalenceBars({ a, labExists }: { a: ClassAnalysis; labExists: (id: string) => boolean }) {
  const [showAll, setShowAll] = useState(false);
  const rows = a.prevalence;
  const active = rows.filter((r) => r.count > 0);
  const visible = showAll ? rows : active.length ? active : rows.slice(0, 3);
  const max = Math.max(0.25, ...rows.map((r) => r.share));
  const hiddenRows = rows.length - visible.length;

  return (
    <div className="td-prev">
      <ol className="td-prev__list">
        {visible.map((r, i) => (
          <Row key={r.mc.id} r={r} rank={i + 1} max={max} n={a.n} labExists={labExists} />
        ))}
      </ol>
      {hiddenRows > 0 || showAll ? (
        <button type="button" className="td-linkbtn" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
          {showAll ? 'Show only misconceptions someone holds' : `Show ${hiddenRows} more (held by no one)`}
        </button>
      ) : null}
    </div>
  );
}

function Row({ r, rank, max, n, labExists }: { r: PrevalenceRow; rank: number; max: number; n: number; labExists: (id: string) => boolean }) {
  const names = r.students.map((s) => s.s.name);
  return (
    <li className="td-prev__row">
      <div className="td-prev__head">
        <span className="td-prev__rank" aria-hidden="true">
          {rank}
        </span>
        <span className="td-prev__name">{r.mc.name}</span>
        <span className="td-prev__pct">
          <strong>{pct(r.share)}</strong>
          <span className="muted">
            {' '}
            · {r.count} of {n}
          </span>
        </span>
      </div>
      <div className="td-prev__track" aria-hidden="true">
        <span className="td-prev__fill" style={{ width: `${(r.share / max) * 100}%` }} />
      </div>
      <div className="td-prev__meta">
        <span className={`td-sugg td-sugg--${r.suggestion.kind}`}>{r.suggestion.label}</span>
        <span className="muted td-prev__probed">
          Asked about it: {r.probedCount} of {n}
        </span>
        {r.labId && labExists(r.labId) ? (
          <Link className="td-prev__lab" to={`/labs/${r.labId}`} aria-label={`Open the Conflict Lab for “${r.mc.name}”`}>
            Open lab →
          </Link>
        ) : (
          <span className="muted td-prev__nolab">Repair: bridge + teach-back</span>
        )}
      </div>
      {names.length > 0 && (
        <p className="td-prev__who">
          <span className="sr-only">Students: </span>
          {names.slice(0, 8).join(', ')}
          {names.length > 8 ? ` +${names.length - 8} more` : ''}
        </p>
      )}
    </li>
  );
}
