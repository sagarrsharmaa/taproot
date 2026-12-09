/**
 * Five-class breakdown (stacked bar + legend that filters) and the per-question review.
 */
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Domain } from '../../content/schema';
import type { ResponseClass } from '../../engine/types';
import { CLASS_META, Figure, RichText } from '../ui';
import { CLASS_GLYPH, CLASS_MEANING, CLASS_ORDER, CONFIDENCE_WORDS, diagnosisClassCounts, plain, truncate, type ReviewRow } from './model';
import type { SavedSession } from '../../state/store';

export default function Breakdown({ rows, domain, session }: { rows: ReviewRow[]; domain: Domain; session: SavedSession }) {
  const counts = diagnosisClassCounts(session, rows);
  const total = CLASS_ORDER.reduce((s, c) => s + counts[c], 0);
  const missing = Math.max(0, total - rows.length);
  const [filter, setFilter] = useState<ResponseClass | null>(null);
  const [printing, setPrinting] = useState(false);

  // Expand every question when printing.
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

  const shown = filter ? rows.filter((r) => r.cls === filter) : rows;

  if (!total) return <p className="muted">No questions were answered in this session.</p>;

  return (
    <div className="rp-breakdown">
      <div className="rp-stack" role="img" aria-label={CLASS_ORDER.map((c) => `${CLASS_META[c].label}: ${counts[c]}`).join(', ')}>
        {CLASS_ORDER.filter((c) => counts[c] > 0).map((c) => (
          <div
            key={c}
            className={`rp-stack__seg rp-stack__seg--${c} ${filter && filter !== c ? 'is-dim' : ''}`}
            style={{ flexGrow: counts[c], background: CLASS_META[c].color }}
            title={`${CLASS_META[c].label}: ${counts[c]}`}
          >
            <span>
              {CLASS_GLYPH[c]} {counts[c]}
            </span>
          </div>
        ))}
      </div>

      <div className="rp-classes" role="group" aria-label="Filter questions by result">
        {CLASS_ORDER.map((c) => (
          <button
            key={c}
            type="button"
            className={`rp-class ${filter === c ? 'is-active' : ''}`}
            style={{ ['--cls' as string]: CLASS_META[c].color, ['--cls-wash' as string]: CLASS_META[c].wash }}
            aria-pressed={filter === c}
            disabled={counts[c] === 0}
            onClick={() => setFilter(filter === c ? null : c)}
          >
            <span className="rp-class__top">
              <span className="rp-cls-dot" style={{ background: CLASS_META[c].color }} aria-hidden="true">
                {CLASS_GLYPH[c]}
              </span>
              <span className="rp-class__label">{CLASS_META[c].label}</span>
              <span className="rp-class__count">{counts[c]}</span>
            </span>
            <span className="rp-class__meaning">{CLASS_MEANING[c]}</span>
          </button>
        ))}
      </div>

      <div className="rp-review">
        <div className="rp-review__head">
          <h3>Question by question</h3>
          <p className="muted" aria-live="polite">
            {filter ? (
              <>
                Showing {shown.length} “{CLASS_META[filter].label}” question{shown.length === 1 ? '' : 's'} ·{' '}
                <button type="button" className="rp-linkbtn" onClick={() => setFilter(null)}>
                  show all {total}
                </button>
              </>
            ) : (
              `${rows.length} question${rows.length === 1 ? '' : 's'} · open any to see your thinking next to the explanation.`
            )}
          </p>
        </div>
        {missing > 0 && (
          <p className="muted rp-review__missing">
            {missing} question{missing === 1 ? ' is' : 's are'} no longer in the question bank, so {missing === 1 ? 'it' : 'they'}{' '}
            can’t be shown here — {missing === 1 ? 'it still counts' : 'they still count'} in the scores above.
          </p>
        )}
        <ol className="rp-qlist">
          {shown.map((r) => (
            <li key={r.item.id}>
              <QuestionRow row={r} domain={domain} forceOpen={printing} />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Mark({ ok }: { ok: boolean }) {
  return (
    <span className={`rp-mark ${ok ? 'is-ok' : 'is-no'}`} aria-label={ok ? 'correct' : 'not correct'} role="img">
      {ok ? '✓' : '✕'}
    </span>
  );
}

function QuestionRow({ row, domain, forceOpen }: { row: ReviewRow; domain: Domain; forceOpen: boolean }) {
  const meta = CLASS_META[row.cls];
  const r = row.response;
  const answerOk = !!row.answer?.correct;
  const reasonOk = r.reasonId !== 'other' && !!row.reason?.correct;
  const concept = domain.concepts.find((c) => c.id === row.item.conceptId);
  const [open, setOpen] = useState(false);

  return (
    <details
      className="rp-q"
      style={{ ['--cls' as string]: meta.color, ['--cls-wash' as string]: meta.wash }}
      open={forceOpen || open}
      onToggle={(e) => {
        if (!forceOpen) setOpen((e.currentTarget as HTMLDetailsElement).open);
      }}
    >
      <summary className="rp-q__summary">
        <span className="rp-q__num">Q{row.index}</span>
        <span className="rp-q__stem">{truncate(plain(row.item.stem), 110)}</span>
        <span className="rp-q__pill">
          <span aria-hidden="true">{CLASS_GLYPH[row.cls]}</span> {meta.short}
        </span>
        <span className="rp-q__conf muted">{CONFIDENCE_WORDS[r.confidence]}</span>
      </summary>
      <div className="rp-q__body">
        {concept && <p className="rp-q__concept eyebrow">{concept.name}</p>}
        <RichText text={row.item.stem} className="rp-q__fullstem" />
        {row.item.figureSvg && <Figure svg={row.item.figureSvg} />}

        <dl className="rp-q__tiers">
          <div className="rp-q__tier">
            <dt>Your answer</dt>
            <dd>
              <Mark ok={answerOk} /> {row.answer?.text ?? <span className="muted">(not recorded)</span>}
              {!answerOk && row.correctAnswer && (
                <p className="rp-q__correct">
                  <span className="muted">Correct answer:</span> {row.correctAnswer.text}
                </p>
              )}
            </dd>
          </div>
          <div className="rp-q__tier">
            <dt>Your reason</dt>
            <dd>
              <Mark ok={reasonOk} />{' '}
              {r.reasonId === 'other' ? (
                <>
                  <q>{r.reasonText || 'Your own words'}</q> <span className="muted">(in your own words)</span>
                </>
              ) : (
                (row.reason?.text ?? <span className="muted">(not recorded)</span>)
              )}
              {!reasonOk && row.correctReason && (
                <p className="rp-q__correct">
                  <span className="muted">Strongest reason:</span> {row.correctReason.text}
                </p>
              )}
            </dd>
          </div>
          <div className="rp-q__tier">
            <dt>Confidence</dt>
            <dd>
              <span className="rp-conf" aria-hidden="true">
                {[1, 2, 3, 4].map((i) => (
                  <i key={i} className={i <= r.confidence ? 'is-on' : ''} />
                ))}
              </span>{' '}
              {CONFIDENCE_WORDS[r.confidence]}
            </dd>
          </div>
        </dl>

        <div className="rp-q__verdict">
          <strong>
            <span aria-hidden="true">{CLASS_GLYPH[row.cls]}</span> {meta.label}.
          </strong>{' '}
          {CLASS_MEANING[row.cls]}
          {row.misconception && row.cls !== 'mastery' && row.cls !== 'fragile' && (
            <>
              {' '}
              Your thinking matches a common idea: <strong>{row.misconception.name}</strong>.
            </>
          )}
        </div>
        <div className="rp-q__explain">
          <h4>Why</h4>
          <RichText text={row.item.explanation} />
        </div>
      </div>
    </details>
  );
}
