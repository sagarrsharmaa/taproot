/**
 * LabPlay — /labs/:labId. A standalone Conflict Lab run (no session), followed by the
 * bridging analogy for the lab's first misconception and a "Diagnose yourself" CTA.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { findMisconception, getDomain } from '../content';
import { LABS, getLab } from '../labs/registry';
import type { LabDefinition } from '../labs/types';
import { Button, ButtonLink, DOMAIN_COLOR, Pill, useDocumentTitle } from '../components/ui';
import BridgeCard from '../components/repair/BridgeCard';
import LabRunner, { type LabRunResult } from '../components/repair/LabRunner';
import SproutAvatar from '../components/repair/SproutAvatar';
import { scrollBehavior } from '../components/repair/motion';
import { IconArrowLeft, IconArrowRight, IconCheck, IconRefresh, IconSparkle } from '../components/repair/icons';
import '../components/repair/labs.css';
import '../components/repair/repair.css';

export default function LabPlay() {
  const { labId } = useParams();
  const lab = getLab(labId);

  useDocumentTitle(lab ? `${lab.title} · Conflict Labs · Taproot` : 'Lab not found · Taproot');

  if (!lab) {
    return (
      <div className="container rpr-fallback">
        <SproutAvatar growth={1} expression="confused" size={140} label="" />
        <span className="eyebrow">Labs</span>
        <h1>That lab hasn’t sprouted yet.</h1>
        <p className="soft">We couldn’t find a lab called “{labId}”. It may still be growing, or the link may be out of date.</p>
        <div className="rpr-fallback__actions">
          <ButtonLink to="/labs">Browse all labs</ButtonLink>
          <ButtonLink to="/diagnose" variant="secondary">
            Start a diagnosis
          </ButtonLink>
        </div>
      </div>
    );
  }
  return <LabPlayInner key={lab.id} lab={lab} />;
}

function LabPlayInner({ lab }: { lab: LabDefinition }) {
  const domain = getDomain(lab.domain);
  const first = lab.misconceptionIds.map((id) => findMisconception(id)?.misconception).find(Boolean);
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<LabRunResult | null>(null);
  const afterRef = useRef<HTMLDivElement>(null);
  const doneHeadingRef = useRef<HTMLHeadingElement>(null);
  const accent = DOMAIN_COLOR[lab.domain] ?? 'var(--leaf)';
  const more = LABS.filter((l) => l.domain === lab.domain && l.id !== lab.id).slice(0, 3);

  useEffect(() => {
    if (!result) return;
    afterRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    doneHeadingRef.current?.focus({ preventScroll: true });
  }, [result]);

  const predicted = result ? lab.prediction.options.find((o) => o.id === result.predictionId) : undefined;
  const actual = lab.prediction.options.find((o) => o.correct);

  return (
    <div className="rpr-play">
      <div className="container">
        <Link to="/labs" className="rpr-play__back">
          <IconArrowLeft size={16} /> All labs
        </Link>
        <header className="rpr-play__head">
          <Pill color={accent}>
            {domain && <span aria-hidden="true">{domain.emoji}</span>} {domain?.name ?? lab.domain} · Conflict lab
          </Pill>
          <h1>{lab.title}</h1>
          <p>{lab.tagline}</p>
        </header>

        {!result ? (
          <LabRunner key={run} lab={lab} showTitle={false} completeLabel="Finish the lab" onComplete={setResult} />
        ) : (
          <div className="rpr-play__after fade-up" ref={afterRef}>
            <div className="rpr-play__done">
              <span className="rpr-play__done-icon" aria-hidden="true">
                {result.predictionCorrect ? <IconCheck size={22} strokeWidth={3} /> : <IconSparkle size={22} />}
              </span>
              <div>
                <h2 ref={doneHeadingRef} tabIndex={-1}>
                  {result.predictionCorrect ? 'Lab complete — your prediction held.' : 'Lab complete — you found a surprise.'}
                </h2>
                <p>
                  {result.predictionCorrect
                    ? 'Now connect it to something you already trust, so the reasoning stays solid.'
                    : 'Surprises are where ideas change. Here’s a way to make sense of what you saw.'}
                </p>
              </div>
            </div>

            {first && (
              <BridgeCard
                misconception={first}
                recap={predicted && actual ? { predicted: predicted.text, actual: actual.text, correct: predicted.correct } : undefined}
              />
            )}

            <section className="rpr-play__cta" aria-labelledby="rpr-play-cta">
              <div>
                <span className="eyebrow">Diagnose yourself</span>
                <h2 id="rpr-play-cta">What other ideas are hiding under your answers?</h2>
                <p>
                  This lab tests one idea. Taproot’s three-tier diagnostic finds <em>your</em> roots across {domain?.name ?? 'the whole topic'} in about 10 minutes —
                  no account, nothing leaves your browser.
                </p>
              </div>
              <div className="rpr-play__cta-actions">
                <ButtonLink to={`/diagnose/${lab.domain}`} variant="root" size="lg">
                  Diagnose yourself <IconArrowRight size={18} />
                </ButtonLink>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setResult(null);
                    setRun((n) => n + 1);
                  }}
                >
                  <IconRefresh size={16} /> Run this lab again
                </Button>
              </div>
            </section>

            {more.length > 0 && (
              <nav className="rpr-play__more" aria-label={`More ${domain?.subject ?? ''} labs`}>
                <h3>More {domain?.subject.toLowerCase() ?? ''} labs</h3>
                <div className="row">
                  {more.map((l) => (
                    <ButtonLink key={l.id} to={`/labs/${l.id}`} variant="secondary">
                      {l.title} <IconArrowRight size={15} />
                    </ButtonLink>
                  ))}
                </div>
              </nav>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
