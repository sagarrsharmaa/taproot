/**
 * Hero: "Grade vs. Understanding" — the traditional score next to Taproot's understanding
 * score, with the gap made visible (the gap is exactly the false positives).
 */
import { ButtonLink, Button } from '../ui';
import { headlineCounts, pct, type RootCauseView } from './model';
import type { SavedSession } from '../../state/store';

interface Props {
  session: SavedSession;
  sentence: string;
  roots: RootCauseView[];
  /** Next root to repair (first unrepaired with a repair target). */
  next?: RootCauseView;
  onShowTree: () => void;
}

export default function GradeHero({ session, sentence, roots, next, onShowTree }: Props) {
  const d = session.diagnosis;
  const { n, correct, understood } = headlineCounts(session);
  const trad = d.traditionalScore;
  const und = Math.min(d.understandingScore, trad);
  const gap = Math.max(0, trad - und);
  const gapPts = Math.round(trad * 100) - Math.round(und * 100);
  const top = roots[0];
  const repairedN = roots.filter((r) => r.repaired).length;

  return (
    <section className="rp-hero" aria-labelledby="rp-hero-title">
      <div className="rp-hero__head">
        <p className="eyebrow">Grade vs. understanding</p>
        <h2 id="rp-hero-title" className="rp-hero__title">
          {gapPts > 0 ? (
            <>
              Your grade says <span className="rp-hero__t-grade">{pct(trad)}</span>. Your roots say{' '}
              <span className="rp-hero__t-und">{pct(und)}</span>.
            </>
          ) : n > 0 && correct === n ? (
            <>Every answer rooted — your grade and your understanding agree.</>
          ) : trad >= 0.6 ? (
            <>Your grade and your understanding agree.</>
          ) : (
            <>Your grade and your understanding agree — and point to the roots worth growing.</>
          )}
        </h2>
      </div>

      <div className="rp-hero__stats">
        <div className="rp-stat rp-stat--grade">
          <div className="rp-stat__label">A traditional test would report</div>
          <div className="rp-stat__numwrap">
            <span className="rp-stat__num">{pct(trad)}</span>
            <svg className="rp-stat__pen" viewBox="0 0 200 110" aria-hidden="true" preserveAspectRatio="none">
              <path d="M30 58 C 26 22, 120 8, 168 30 C 200 46, 186 92, 104 98 C 40 103, 12 80, 22 52 C 28 36, 60 22, 96 18" />
            </svg>
          </div>
          <div className="rp-stat__sub">
            {correct} of {n} answers marked right
          </div>
        </div>

        <div className="rp-hero__vs" aria-hidden="true">
          vs
        </div>

        <div className="rp-stat rp-stat--und">
          <div className="rp-stat__label">Taproot finds you understand</div>
          <div className="rp-stat__numwrap">
            <span className="rp-stat__num">{pct(und)}</span>
          </div>
          <div className="rp-stat__sub">
            {understood} of {n} with the right answer <em>and</em> the right reason
          </div>
        </div>
      </div>

      <div className="rp-gapbar" aria-hidden="true">
        <div className="rp-gapbar__track">
          <div className="rp-gapbar__und" style={{ width: `${und * 100}%` }} />
          <div className="rp-gapbar__fp" style={{ width: `${gap * 100}%` }} />
        </div>
        <div className="rp-gapbar__keys">
          <span>
            <i className="rp-key rp-key--und" /> Understood · {pct(und)}
          </span>
          {gap > 0.001 && (
            <span>
              <i className="rp-key rp-key--fp" /> Right answer, wrong reason · {gapPts} pts
            </span>
          )}
          <span>
            <i className="rp-key rp-key--rest" /> Not yet · {pct(1 - trad)}
          </span>
        </div>
      </div>

      <p className="rp-hero__sentence">{sentence}</p>

      {top ? (
        <div className="rp-hero__next">
          <p className="soft">
            Taproot traced it to{' '}
            {roots.length === 1 ? (
              <>
                one root: <strong>{top.title}</strong>
              </>
            ) : (
              <>
                {roots.length} roots, led by <strong>{top.title}</strong>
              </>
            )}
            {top.blocked.length > 0 && (
              <>
                {' '}
                — repairing it frees up {top.blocked.length} concept{top.blocked.length === 1 ? '' : 's'}
              </>
            )}
            .
          </p>
          <div className="row">
            {repairedN > 0 && (
              <span className="rp-hero__progress">
                <span aria-hidden="true">✓</span> {repairedN} of {roots.length} root{roots.length === 1 ? '' : 's'} repaired
              </span>
            )}
            {next?.repairTarget && (
              <ButtonLink variant="root" to={`/repair/${session.id}/${next.repairTarget}`}>
                Repair root #{next.rank}
              </ButtonLink>
            )}
            <Button variant="secondary" onClick={onShowTree}>
              See your taproot tree
            </Button>
          </div>
        </div>
      ) : (
        <div className="rp-hero__next">
          <p className="soft">
            {n > 0 && understood === n
              ? 'Nothing to repair: Taproot found no misconception and no missing foundation. Your roots are healthy.'
              : trad >= 0.8
                ? 'No root causes stood out — your foundations look healthy.'
                : 'No single root cause stood out yet — the answers below show where to grow next.'}
          </p>
          <div className="row">
            {n > 0 && understood === n && (
              <ButtonLink variant="root" to="/labs">
                Test yourself in a lab
              </ButtonLink>
            )}
            <Button variant="secondary" onClick={onShowTree}>
              See your taproot tree
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
