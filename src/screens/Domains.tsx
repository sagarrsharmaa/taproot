/**
 * /diagnose — choose a subject to probe. Explains the three tiers and why honest
 * confidence matters before the learner starts.
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { DOMAINS } from '../content';
import type { Domain } from '../content/schema';
import { probeItems } from '../engine';
import { ButtonLink, DOMAIN_COLOR, Pill, useDocumentTitle } from '../components/ui';
import TierSteps from '../components/probe/TierSteps';
import { DEFAULT_MAX_ITEMS, estimateMinutes, loadProbe } from '../components/probe/probeStorage';
import './domains.css';

/** Treat unfinished placeholder copy as absent rather than showing "TODO". */
function real(text: string | undefined): string | undefined {
  const t = text?.trim();
  return t && t.toUpperCase() !== 'TODO' ? t : undefined;
}

function DomainCard({ domain, index }: { domain: Domain; index: number }) {
  const accent = DOMAIN_COLOR[domain.id] ?? domain.color;
  const inProgress = useMemo(() => loadProbe(domain.id), [domain.id]);
  const questions = Math.min(DEFAULT_MAX_ITEMS, probeItems(domain).length);
  const why = real(domain.whyItMatters);
  const titleId = `dm-title-${domain.id}`;
  const answered = inProgress?.responses.length ?? 0;

  return (
    <article
      className="dm-card fade-up"
      aria-labelledby={titleId}
      style={{ '--dm-accent': accent, animationDelay: `${index * 70}ms` } as React.CSSProperties}
    >
      <div className="dm-card__band" aria-hidden="true" />
      <div className="dm-card__head">
        <span className="dm-card__emoji" aria-hidden="true">
          {domain.emoji}
        </span>
        <div className="dm-card__subject">{domain.subject}</div>
        {inProgress && (
          <Pill color="var(--leaf)" className="dm-card__resume-pill">
            In progress{answered ? ` · ${answered} answered` : ''}
          </Pill>
        )}
      </div>
      <h2 id={titleId} className="dm-card__name">
        {/* Keep "→" with the word before it so a line never starts with an arrow. */}
        {domain.name.replace(/ →/g, '\u00a0→')}
      </h2>
      <p className="dm-card__tagline">{domain.tagline}</p>
      {why && (
        <details className="dm-card__why">
          <summary>Why start here?</summary>
          <p>{why}</p>
        </details>
      )}

      <dl className="dm-card__facts">
        <div>
          <dt>Level</dt>
          <dd>{domain.gradeBand}</dd>
        </div>
        <div>
          <dt>Map</dt>
          <dd>
            {domain.concepts.length} concepts · {domain.misconceptions.length} known misconceptions
          </dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>~{estimateMinutes(questions || DEFAULT_MAX_ITEMS)} minutes{questions ? ` · up to ${questions} questions` : ''}</dd>
        </div>
      </dl>

      <div className="dm-card__cta">
        <ButtonLink to={`/diagnose/${domain.id}`} size="lg" className="dm-card__btn">
          {inProgress ? 'Resume probe' : 'Start probe'}
          <span className="sr-only">: {domain.name}</span> <span aria-hidden="true">→</span>
        </ButtonLink>
      </div>
    </article>
  );
}

export default function Domains() {
  useDocumentTitle('Choose a subject · Taproot');
  return (
    <div className="dm-page">
      <header className="dm-hero container">
        <div className="eyebrow">Diagnose</div>
        <h1 className="dm-hero__title">Where should we dig?</h1>
        <p className="dm-hero__lede">
          Pick a subject. In about eight minutes Taproot looks beneath your answers — at your reasons and how sure you are —
          to find the one or two sensible-but-mistaken ideas holding everything else up.
        </p>
      </header>

      <section className="container" aria-label="Subjects">
        <div className="dm-grid">
          {DOMAINS.map((d, i) => (
            <DomainCard key={d.id} domain={d} index={i} />
          ))}
        </div>
      </section>

      <section className="dm-how container" aria-labelledby="dm-how-title">
        <div className="dm-how__intro">
          <div className="eyebrow">Every question has three tiers</div>
          <h2 id="dm-how-title">A right answer is only the first clue.</h2>
          <p className="soft">
            A normal test stops at tier one, so a right answer reached for the wrong reason counts as “understood”.
            Taproot asks two more questions — the ones that reveal what is really going on underneath.
          </p>
        </div>
        <TierSteps headingLevel={3} />

        <div className="dm-nograde">
          <div className="dm-nograde__mark" aria-hidden="true">
            <span>A+</span>
          </div>
          <div>
            <h3 className="dm-nograde__title">There is no grade.</h3>
            <p>
              Nothing you answer here is marked, ranked or shared. That is the point: Taproot can only find your roots if your
              confidence is honest. <strong>“Just guessing”</strong> tells us a shaky idea is still forming;{' '}
              <strong>“Certain”</strong> on a mistaken idea tells us it is deeply rooted and worth repairing first. Both
              are exactly what we need to know.
            </p>
            <p className="dm-nograde__privacy">
              <span aria-hidden="true">🔒</span> Runs entirely in your browser · no account · no tracking ·{' '}
              <Link to="/evidence">how the diagnosis works</Link>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
