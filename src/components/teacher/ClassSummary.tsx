/**
 * (a) Class summary: average grade vs average understanding, hidden strugglers,
 * and the share of "correct" answers that were false positives.
 */
import type { ClassAnalysis } from './classData';
import { pct, PASSING_GRADE } from './classData';

export default function ClassSummary({ a, simulated }: { a: ClassAnalysis; simulated: boolean }) {
  const gap = Math.max(0, a.avgTrad - a.avgUnd);
  const tc = a.truthCheck;
  return (
    <section className="td-summary" aria-labelledby="td-summary-h">
      <h2 id="td-summary-h" className="sr-only">
        Class summary
      </h2>
      <p className="td-summary__lede">
        On a normal test this class averages <strong>{pct(a.avgTrad)}</strong>. Only <strong className="td-und">{pct(a.avgUnd)}</strong> of answers rested on the
        right reason{gap >= 0.005 ? <> — {article(Math.round(gap * 100))} <strong>{Math.round(gap * 100)}-point</strong> gap a gradebook can’t see.</> : '.'}
      </p>
      <ul className="td-tiles">
        <li className="td-tile">
          <span className="td-tile__label">Average grade</span>
          <span className="td-tile__value">{pct(a.avgTrad)}</span>
          <span className="td-tile__note">Tier-1 answers right — what a multiple-choice test reports</span>
          <span className="td-tile__meter" aria-hidden="true">
            <span style={{ width: pct(a.avgTrad) }} className="td-tile__fill td-tile__fill--grade" />
          </span>
        </li>
        <li className="td-tile">
          <span className="td-tile__label">Average understanding</span>
          <span className="td-tile__value td-und">{pct(a.avgUnd)}</span>
          <span className="td-tile__note">Right answer <em>and</em> right reason</span>
          <span className="td-tile__meter" aria-hidden="true">
            <span style={{ width: pct(a.avgUnd) }} className="td-tile__fill td-tile__fill--und" />
          </span>
        </li>
        <li className="td-tile td-tile--alert">
          <span className="td-tile__label">Hidden strugglers</span>
          <span className="td-tile__value">
            {a.hiddenCount}
            <span className="td-tile__of"> of {a.n}</span>
          </span>
          <span className="td-tile__note">
            Grade ≥ {Math.round(PASSING_GRADE * 100)}% but holding at least one misconception (P ≥ 50%, with evidence)
          </span>
        </li>
        <li className="td-tile td-tile--fp">
          <span className="td-tile__label">False positives</span>
          <span className="td-tile__value">{pct(a.fpShare)}</span>
          <span className="td-tile__note">
            of correct answers were right for the wrong reason ({a.fpCount} of {a.correctCount})
          </span>
        </li>
      </ul>
      {simulated && tc && (
        <p className="td-honesty">
          <span className="td-honesty__tag">Honesty check</span>
          <span>
            The engine never sees the simulated learners’ true misconceptions. Compared with that hidden truth it recovered{' '}
            <strong>
              {tc.truePositives} of {tc.truePositives + tc.falseNegatives}
            </strong>{' '}
            ({pct(tc.recall)} recall), and <strong>{pct(tc.precision)}</strong> of its flags were right. {tc.exactStudents} of {a.n} students were
            diagnosed exactly.
          </span>
        </p>
      )}
    </section>
  );
}

/** "a" / "an" before a spoken number (an 8, an 11, an 18, an 80…). */
function article(n: number): string {
  return /^(8|11|18)/.test(String(n)) && !/^1[0-79]\d/.test(String(n)) ? 'an' : 'a';
}
