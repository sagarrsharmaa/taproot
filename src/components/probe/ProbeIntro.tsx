/** The card shown before a probe starts: what will happen, the three tiers, privacy, Start. */
import { Link } from 'react-router-dom';
import type { Domain } from '../../content/schema';
import { Button, DOMAIN_COLOR } from '../ui';
import TierSteps from './TierSteps';
import { estimateMinutes } from './probeStorage';
import './probe-parts.css';

export default function ProbeIntro({
  domain,
  maxItems,
  onStart,
  busy,
}: {
  domain: Domain;
  maxItems: number;
  onStart: () => void;
  busy: boolean;
}) {
  const accent = DOMAIN_COLOR[domain.id] ?? domain.color;
  return (
    <section className="pb-intro fade-up" aria-labelledby="pb-intro-title" style={{ '--pb-accent': accent } as React.CSSProperties}>
      <div className="pb-intro__band" aria-hidden="true" />
      <div className="pb-intro__head">
        <span className="pb-intro__emoji" aria-hidden="true">
          {domain.emoji}
        </span>
        <div>
          <div className="pb-intro__eyebrow">
            {domain.subject} · {domain.gradeBand}
          </div>
          <h1 id="pb-intro-title" className="pb-intro__title">
            {domain.name}
          </h1>
        </div>
      </div>

      <p className="pb-intro__lede">
        Up to <strong>{maxItems} short questions</strong>, about <strong>{estimateMinutes(maxItems)} minutes</strong>. Taproot chooses each question from
        your earlier answers, so it can trace what's underneath as quickly as possible.
      </p>

      <TierSteps compact headingLevel={2} />

      <div className="pb-intro__notes">
        <div className="pb-intro__note">
          <span className="pb-intro__note-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M8 12h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <p>
            <strong>There is no grade.</strong> You won't see right or wrong along the way — it would nudge your later answers.
            Everything is revealed, kindly, in your report at the end.
          </p>
        </div>
        <div className="pb-intro__note">
          <span className="pb-intro__note-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
          </span>
          <p>
            <strong>Private by design.</strong> Your answers never leave this browser. No account, no tracking.
          </p>
        </div>
      </div>

      <div className="pb-intro__actions">
        <Button size="lg" onClick={onStart} disabled={busy}>
          {busy ? 'Choosing your first question…' : 'Start the probe →'}
        </Button>
        <Link to="/diagnose" className="pb-intro__switch">
          Choose a different subject
        </Link>
      </div>
    </section>
  );
}
