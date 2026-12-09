/**
 * (e) Smart groups: students clustered by their top root cause into ≤ 5 groups, each with a
 * ready-to-run ~15-minute mini-lesson (Conflict Lab → bridge → 2 transfer questions → exit ticket).
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pill, RichText } from '../ui';
import type { ClassAnalysis, SmartGroup } from './classData';
import { plain } from './classData';
import { STATUS_META } from './GradeScatter';
import { MarkerKey } from '../evidence/chart';

const KIND_META: Record<SmartGroup['kind'], { label: string; color: string }> = {
  whole: { label: 'Whole class · start here', color: 'var(--forest)' },
  misconception: { label: 'Misconception', color: 'var(--c-misconception)' },
  gap: { label: 'Foundation gap', color: 'var(--c-gap)' },
  mixed: { label: '1-on-1', color: 'var(--root)' },
  extend: { label: 'Extension', color: 'var(--leaf)' },
};

export default function SmartGroups({ a, onSelect }: { a: ClassAnalysis; onSelect: (key: string) => void }) {
  if (!a.groups.length && !a.wholeClass.length) return <p className="soft">No students yet.</p>;
  return (
    <div className="td-groups-wrap">
      {a.wholeClass.length > 0 && (
        <ol className="td-groups td-groups--whole" aria-label="Whole-class lessons">
          {a.wholeClass.map((g, i) => (
            <GroupCard key={g.key} g={g} index={i} label={String(i + 1)} onSelect={onSelect} domainName={a.domain.name} compactMembers />
          ))}
        </ol>
      )}
      {a.groups.length > 0 && (
        <>
          {a.wholeClass.length > 0 && <h3 className="td-groups__then">Then split into small groups</h3>}
          <ol className="td-groups" aria-label="Small groups">
            {a.groups.map((g, i) => (
              <GroupCard key={g.key} g={g} index={i} label={String.fromCharCode(65 + i)} onSelect={onSelect} domainName={a.domain.name} />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function planText(g: SmartGroup, domainName: string): string {
  const lines = [`${domainName} — Group: ${g.title} (${g.members.length} students)`, `Students: ${g.members.map((m) => m.s.name).join(', ')}`, ''];
  for (const st of g.plan) {
    lines.push(`${st.minutes} min · ${st.title}`);
    lines.push(`  ${st.body}`);
    st.items?.forEach((it, i) => lines.push(`  Q${i + 1}. ${plain(it.stem)}`));
  }
  return lines.join('\n');
}

function GroupCard({
  g,
  index,
  label,
  onSelect,
  domainName,
  compactMembers = false,
}: {
  g: SmartGroup;
  index: number;
  label: string;
  onSelect: (key: string) => void;
  domainName: string;
  compactMembers?: boolean;
}) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [showAll, setShowAll] = useState(false);
  const members = compactMembers && !showAll ? g.members.slice(0, 10) : g.members;
  const headingId = `td-group-${g.kind === 'whole' ? 'w' : 'g'}${index}`;
  const km = KIND_META[g.kind];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(planText(g, domainName));
      setCopied('ok');
    } catch {
      setCopied('fail');
    }
    window.setTimeout(() => setCopied('idle'), 2400);
  };
  const minutes = g.plan.length ? g.plan[g.plan.length - 1].minutes.split('–').pop() : undefined;

  return (
    <li className={`td-group td-group--${g.kind}`} aria-labelledby={headingId}>
      <header className="td-group__head">
        <div className="td-group__badges">
          <span className="td-group__num" aria-hidden="true">
            {label}
          </span>
          <Pill color={km.color}>{km.label}</Pill>
          <span className="muted td-group__count">
            {g.members.length} student{g.members.length === 1 ? '' : 's'}
            {minutes ? ` · ~${minutes} min` : ''}
          </span>
        </div>
        <h3 id={headingId} className="td-group__title">
          <span className="sr-only">{g.kind === 'whole' ? `Whole-class lesson ${label}` : `Group ${label}`}: </span>
          {g.title}
        </h3>
        <p className="soft td-group__why">{g.why}</p>
      </header>
      <ul className="td-chips" aria-label="Students in this group">
        {members.map((m) => (
          <li key={m.s.key}>
            <button type="button" className="td-chip" onClick={() => onSelect(m.s.key)}>
              <MarkerKey shape={STATUS_META[m.status].shape} color={STATUS_META[m.status].color} />
              {m.s.name}
              {m.hidden && <span className="sr-only"> (hidden struggler)</span>}
            </button>
          </li>
        ))}
        {members.length < g.members.length && (
          <li>
            <button type="button" className="td-chip td-chip--more" onClick={() => setShowAll(true)}>
              +{g.members.length - members.length} more
            </button>
          </li>
        )}
      </ul>
      <ol className="td-plan" aria-label="Mini-lesson plan">
        {g.plan.map((st, i) => (
          <li key={i} className="td-plan__step">
            <span className="td-plan__min">{st.minutes}′</span>
            <div className="td-plan__body">
              <div className="td-plan__title">
                {st.title}
                {st.to && (
                  <Link to={st.to} className="td-plan__link">
                    {st.toLabel ?? 'Open'} →
                  </Link>
                )}
              </div>
              <p className="td-plan__text">{st.body}</p>
              {st.items && st.items.length > 0 && (
                <details className="td-plan__qs">
                  <summary>
                    Show the {st.items.length} question{st.items.length === 1 ? '' : 's'}
                  </summary>
                  <ol>
                    {st.items.map((it) => (
                      <li key={it.id}>
                        <RichText text={it.stem} />
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="td-group__foot">
        <button type="button" className="td-linkbtn" onClick={copy}>
          Copy plan
        </button>
        <span className="muted td-group__copied" role="status" aria-live="polite">
          {copied === 'ok' ? 'Copied to clipboard' : copied === 'fail' ? 'Couldn’t copy — select the text instead' : ''}
        </span>
      </div>
    </li>
  );
}
