/**
 * Ranked root-cause cards: what to repair first and why.
 */
import { ButtonLink, Button, CLASS_META, Pill, RichText } from '../ui';
import { CLASS_GLYPH, hasText, pct, plain, truncate, type RootCauseView } from './model';
import type { SavedSession } from '../../state/store';

interface Props {
  session: SavedSession;
  roots: RootCauseView[];
  onShowOnTree: (root: RootCauseView) => void;
  onHover: (root: RootCauseView | null) => void;
}

export default function RootCauses({ session, roots, onShowOnTree, onHover }: Props) {
  if (!roots.length) {
    const cls = session.diagnosis.classified;
    const shaky = cls.filter((c) => c.cls === 'fragile').length;
    const notYet = cls.filter((c) => c.cls === 'gap' || c.cls === 'misconception' || c.cls === 'false-positive').length;
    const allSolid = cls.length > 0 && shaky === 0 && notYet === 0;
    return (
      <div className="rp-roots-empty tr-card tr-card--leaf">
        <h3>{allSolid ? 'No root causes — every root held' : 'No root causes stood out'}</h3>
        <p className="soft">
          {allSolid
            ? 'Every answer came with the right reason, and you were sure of it. Taproot found no misconception or missing foundation to repair. Want to stretch further? The conflict labs are the experiments that surprise most learners — see whether your ideas hold up.'
            : shaky > 0
              ? `Taproot didn’t find a misconception or missing foundation likely enough to call a root cause. Your ${shaky} “Right, but shaky” answer${shaky === 1 ? ' is' : 's are'} the next place${shaky === 1 ? '' : 's'} to deepen — see them below.`
              : 'Taproot didn’t find a misconception or missing foundation likely enough to call a root cause. The answers marked below are the next places to look — a retake will sharpen the picture.'}
        </p>
        <div className="row">
          {allSolid ? (
            <ButtonLink variant="primary" to="/labs">
              Explore the conflict labs
            </ButtonLink>
          ) : null}
          <ButtonLink variant="secondary" to={`/diagnose/${session.domainId}`}>
            {allSolid ? 'Retake to confirm' : 'Retake the diagnosis'}
          </ButtonLink>
        </div>
      </div>
    );
  }
  const next = roots.find((x) => x.repairTarget && !x.repaired);
  return (
    <ol className="rp-roots">
      {roots.map((r) => {
        const isNext = r === next;
        return (
        <li key={`${r.cause.kind}-${r.cause.id}`}>
          <article
            className={`rp-root ${r.rank === 1 ? 'is-top' : ''} ${r.repaired ? 'is-repaired' : ''} rp-root--${r.cause.kind}`}
            aria-labelledby={`rp-root-${r.rank}`}
            onMouseEnter={() => onHover(r)}
            onMouseLeave={() => onHover(null)}
          >
            <header className="rp-root__head">
              <div className="rp-root__rank" aria-hidden="true">
                <span>Root</span>
                <strong>#{r.rank}</strong>
              </div>
              <div className="rp-root__titles">
                <p className="rp-root__kind">
                  {r.cause.kind === 'misconception' ? 'Misconception' : 'Missing foundation'}
                  <span className="sr-only">, root cause number {r.rank}</span>
                </p>
                <h3 id={`rp-root-${r.rank}`} className="rp-root__title">
                  {r.title}
                </h3>
              </div>
              <div className="rp-root__status">
                {r.repaired ? (
                  <Pill color="var(--c-mastery)">Repaired ✓</Pill>
                ) : r.repairStarted ? (
                  <Pill color="var(--c-fragile)">Repair in progress</Pill>
                ) : r.cause.kind === 'gap' ? (
                  <Pill color="var(--c-gap)">Foundation to grow</Pill>
                ) : (
                  <Pill color="var(--c-misconception)">Needs repair</Pill>
                )}
              </div>
            </header>

            {r.misconception && hasText(r.misconception.studentVoice) && (
              <blockquote className="rp-root__voice">
                <p>{r.misconception.studentVoice}</p>
                <footer className="muted">— how this idea often sounds</footer>
              </blockquote>
            )}
            {r.misconception && hasText(r.misconception.explanation) && (
              <RichText className="rp-root__why soft" text={r.misconception.explanation} />
            )}
            {!r.misconception && r.concept && (
              <div className="rp-root__why soft">
                {hasText(r.concept.summary) && <RichText text={r.concept.summary} />}
                <p>
                  This isn’t one tangled idea — it’s a foundation that hasn’t formed yet. Everything that grows from it wobbles, so
                  it’s worth strengthening first.
                </p>
              </div>
            )}

            <div className="rp-root__grid">
              <div className="rp-root__prob">
                <span className="rp-root__label">How likely</span>
                <span className="rp-root__pnum">{pct(r.cause.probability)}</span>
                <span className="rp-root__pbar" aria-hidden="true">
                  <span style={{ width: `${Math.round(r.cause.probability * 100)}%` }} />
                </span>
              </div>
              <div className="rp-root__blocks">
                <span className="rp-root__label">
                  Blocks {r.blocked.length} concept{r.blocked.length === 1 ? '' : 's'}
                </span>
                <ul className="rp-chips" aria-label="Blocked concepts">
                  {r.blocked.map((c) => (
                    <li key={c.id} className="rp-chip rp-chip--static">
                      {c.name}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {r.evidence.length > 0 && (
              <details className="rp-root__evidence">
                <summary>
                  Evidence from {r.evidence.length} question{r.evidence.length === 1 ? '' : 's'}
                </summary>
                <ul>
                  {r.evidence.map((e) => (
                    <li key={e.item.id}>
                      <span className="rp-cls-dot" style={{ background: CLASS_META[e.cls].color }} aria-hidden="true">
                        {CLASS_GLYPH[e.cls]}
                      </span>
                      <span>
                        <strong>Q{e.index}.</strong> {truncate(plain(e.item.stem), 120)}{' '}
                        <span className="muted">— {CLASS_META[e.cls].label}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <footer className="rp-root__actions">
              {r.repairTarget ? (
                <ButtonLink
                  variant={r.repaired ? 'secondary' : isNext ? 'root' : 'primary'}
                  to={`/repair/${session.id}/${r.repairTarget}`}
                >
                  {r.repaired ? 'Revisit this repair' : r.cause.kind === 'gap' ? 'Repair the closest idea' : 'Repair this root'}
                </ButtonLink>
              ) : r.relatedLabId ? (
                <ButtonLink variant={isNext || r.rank === 1 ? 'root' : 'primary'} to={`/labs/${r.relatedLabId}`}>
                  Explore a related lab
                </ButtonLink>
              ) : (
                <ButtonLink variant="secondary" to={`/diagnose/${session.domainId}`}>
                  Retake the diagnosis
                </ButtonLink>
              )}
              {r.anchorConceptId && (
                <Button variant="ghost" onClick={() => onShowOnTree(r)}>
                  Show on tree
                </Button>
              )}
            </footer>
          </article>
        </li>
        );
      })}
    </ol>
  );
}
