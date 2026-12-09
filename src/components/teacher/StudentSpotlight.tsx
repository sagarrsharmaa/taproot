/**
 * One student up close: grade vs understanding, ranked roots, how their answers split across
 * the five response classes, and — for simulated learners only — the hidden ground truth.
 */
import { forwardRef } from 'react';
import { CLASS_META, Pill } from '../ui';
import type { ResponseClass } from '../../engine/types';
import type { ClassAnalysis, StudentView } from './classData';
import { pct } from './classData';
import { STATUS_META } from './GradeScatter';
import { MarkerKey } from '../evidence/chart';

const ORDER: ResponseClass[] = ['mastery', 'fragile', 'false-positive', 'misconception', 'gap'];

const StudentSpotlight = forwardRef<HTMLElement, { a: ClassAnalysis; sv: StudentView | undefined }>(function StudentSpotlight({ a, sv }, ref) {
  if (!sv) {
    return (
      <aside ref={ref} className="td-spot td-spot--empty" aria-label="Student spotlight" tabIndex={-1}>
        <p className="muted">Pick a student on the chart or in the class table to see their roots.</p>
      </aside>
    );
  }
  const mcName = (id: string) => a.domain.misconceptions.find((m) => m.id === id)?.name ?? id;
  const conceptName = (id: string) => a.domain.concepts.find((c) => c.id === id)?.name ?? id;
  const meta = STATUS_META[sv.status];
  const total = ORDER.reduce((t, c) => t + sv.classCounts[c], 0);
  const truth = sv.s.truth;
  const measurable = new Set(a.domain.items.filter((i) => !i.transferOnly).flatMap((i) => [...i.answers, ...i.reasons].map((o) => o.misconceptionId).filter(Boolean) as string[]));
  const trueSet = truth ? truth.misconceptions.filter((id) => measurable.has(id)) : [];
  const falseAlarms = truth ? sv.held.filter((id) => !truth.misconceptions.includes(id)) : [];

  return (
    <aside ref={ref} className="td-spot" aria-labelledby="td-spot-name" tabIndex={-1}>
      <div className="td-spot__eyebrow">Student spotlight</div>
      <h3 id="td-spot-name" className="td-spot__name">
        {sv.s.name}
      </h3>
      <div className="td-spot__status">
        <MarkerKey shape={meta.shape} color={meta.color} />
        <span>{meta.label}</span>
      </div>

      <dl className="td-spot__scores">
        <div>
          <dt>Grade</dt>
          <dd>{pct(sv.trad)}</dd>
        </div>
        <div>
          <dt>Under­standing</dt>
          <dd className="td-und">{pct(sv.und)}</dd>
        </div>
        <div>
          <dt>Questions</dt>
          <dd>{sv.answered}</dd>
        </div>
      </dl>

      {total > 0 && (
        <div className="td-spot__mix">
          <div className="td-mixbar" role="img" aria-label={ORDER.filter((c) => sv.classCounts[c]).map((c) => `${CLASS_META[c].short}: ${sv.classCounts[c]}`).join(', ')}>
            {ORDER.filter((c) => sv.classCounts[c] > 0).map((c) => (
              <span key={c} style={{ flexGrow: sv.classCounts[c], background: CLASS_META[c].color }} title={`${CLASS_META[c].short}: ${sv.classCounts[c]}`} />
            ))}
          </div>
          <ul className="td-mixlegend" aria-hidden="true">
            {ORDER.filter((c) => sv.classCounts[c] > 0).map((c) => (
              <li key={c}>
                <i style={{ background: CLASS_META[c].color }} /> {CLASS_META[c].short} {sv.classCounts[c]}
              </li>
            ))}
          </ul>
        </div>
      )}

      <h4 className="td-spot__h">Roots, most important first</h4>
      {sv.roots.length ? (
        <ol className="td-spot__roots">
          {sv.roots.slice(0, 4).map((r) => (
            <li key={`${r.kind}${r.id}`}>
              <span className="td-spot__root-name">
                {r.kind === 'misconception' ? mcName(r.id) : `Gap: ${conceptName(r.id)}`}
              </span>
              <span className="td-spot__root-meta">
                {pct(r.probability)} likely{r.blocks.length ? ` · blocks ${r.blocks.length} concept${r.blocks.length === 1 ? '' : 's'}` : ''}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="soft td-spot__none">No root found — ready to extend.</p>
      )}

      {truth && (
        <div className="td-spot__truth">
          <h4 className="td-spot__h">
            Hidden ground truth <Pill color="var(--root)">simulated only</Pill>
          </h4>
          {trueSet.length || falseAlarms.length ? (
            <ul className="td-truth">
              {trueSet.map((id) => {
                const found = sv.held.includes(id);
                return (
                  <li key={id} className={found ? 'is-found' : 'is-missed'}>
                    <span className="td-truth__mark" aria-hidden="true">
                      {found ? '✓' : '○'}
                    </span>
                    <span>
                      {mcName(id)} <span className="muted">— {found ? 'found' : 'missed'}</span>
                    </span>
                  </li>
                );
              })}
              {falseAlarms.map((id) => (
                <li key={id} className="is-alarm">
                  <span className="td-truth__mark" aria-hidden="true">
                    !
                  </span>
                  <span>
                    {mcName(id)} <span className="muted">— flagged, but not truly held</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="soft td-spot__none">Truly holds no measurable misconception{sv.held.length ? '' : ' — and none was flagged'}.</p>
          )}
        </div>
      )}
      {sv.s.source === 'imported' && sv.s.fileName && (
        <p className="muted td-spot__file">
          From <span className="mono">{sv.s.fileName}</span>
          {sv.s.createdAt ? ` · ${new Date(sv.s.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
        </p>
      )}
    </aside>
  );
});

export default StudentSpotlight;
