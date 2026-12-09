/**
 * / — the Landing page. Editorial, warm paper with a dark "soil" band.
 * Sections: hero · the problem (FACTS) · two students, same score · how it works ·
 * three domains · for teachers · research foundations · privacy promise.
 */
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Domain } from '../content/schema';
import { FACTS } from '../content/facts';
import { Button, ButtonLink, DOMAIN_COLOR, useDocumentTitle } from '../components/ui';
import HeroTree from '../components/landing/HeroTree';
import TwoStudents from '../components/landing/TwoStudents';
import TeacherPreview from '../components/landing/TeacherPreview';
import { IconBayes, IconLab, IconProbe, IconSprout, IconTree } from '../components/landing/StepIcons';
import './landing.css';

const STEPS: { title: string; body: string; cite: string; Icon: ComponentType }[] = [
  {
    title: 'Probe in three tiers',
    body: 'Answer, then the reason, then how sure you are. Each next question is the one that will tell Taproot the most.',
    cite: 'Three-tier tests',
    Icon: IconProbe,
  },
  {
    title: 'Bayesian diagnosis',
    body: 'A Bayesian network over a prerequisite map weighs every clue and ranks root causes by probability × how much they block.',
    cite: 'Knowledge tracing',
    Icon: IconBayes,
  },
  {
    title: 'Your Taproot tree',
    body: 'Grade vs. understanding, side by side. Foundations are roots, advanced ideas the canopy, misconceptions show as rot.',
    cite: '“Fixing this unlocks 4 concepts”',
    Icon: IconTree,
  },
  {
    title: 'Conflict Lab',
    body: 'Predict, then watch a live simulation. When the world disagrees with a sensible idea, a bridging analogy shows the way across.',
    cite: 'Predict → Observe → Explain',
    Icon: IconLab,
  },
  {
    title: 'Teach Sprout',
    body: 'Explain the idea to Sprout, a curious novice who still holds the old one. Teaching it is how you know you’ve got it.',
    cite: 'The protégé effect',
    Icon: IconSprout,
  },
];

const RESEARCH = [
  {
    year: '1982',
    name: 'Conceptual change',
    who: 'Posner, Strike, Hewson & Gertzog',
    use: 'Ideas change when they visibly fail — the heart of every Conflict Lab.',
  },
  {
    year: '1988',
    name: 'Two-tier, then three-tier diagnostic tests',
    who: 'Treagust (1988) · Caleon & Subramaniam (2010)',
    use: 'Answer, reason and confidence together expose right-answer-wrong-reason.',
  },
  {
    year: '1993',
    name: 'Bridging analogies',
    who: 'Clement',
    use: 'Start from an intuition that is already right, and build a bridge to the target idea.',
  },
  {
    year: '1995',
    name: 'Bayesian knowledge tracing',
    who: 'Corbett & Anderson',
    use: 'Treat understanding as hidden state and infer it from evidence, with honest uncertainty.',
  },
  {
    year: '2009',
    name: 'The protégé effect',
    who: 'Chase, Chin, Oppezzo & Schwartz',
    use: 'We work harder to understand when we are teaching someone else — enter Sprout.',
  },
];

const PROMISES = [
  { title: 'Runs in your browser.', body: 'The diagnosis, the labs and Sprout all work offline, on your device.' },
  { title: 'No accounts, no tracking.', body: 'No sign-up, no analytics, no ads. Ever.' },
  { title: 'Saved only on this device.', body: 'Results live in your browser’s storage, and you can clear them any time.' },
  { title: 'Shared only if you choose.', body: 'Export a file for your teacher — nothing is ever uploaded.' },
  { title: 'AI is optional.', body: 'Add your own Claude key for richer chats with Sprout. Without it, everything still works.' },
];

/*
 * Performance: the landing page is the only screen bundled eagerly, so it must not pull in
 * the full content bank (~300 KB) or the engine. Both load on demand: the domain cards fetch
 * the content chunk right away (it is below the fold, and every other route needs it next),
 * and the demo-session module loads when someone asks for a sample report.
 */
type DomainCard = Pick<Domain, 'id' | 'name' | 'subject' | 'tagline' | 'emoji' | 'gradeBand' | 'color'> & {
  misconceptionCount: number;
};
let domainCards: DomainCard[] | null = null;
function loadDomainCards(): Promise<DomainCard[]> {
  return import('../content').then(({ DOMAINS }) => {
    domainCards = DOMAINS.map((d) => ({
      id: d.id,
      name: d.name,
      subject: d.subject,
      tagline: d.tagline,
      emoji: d.emoji,
      gradeBand: d.gradeBand,
      color: d.color,
      misconceptionCount: d.misconceptions.length,
    }));
    return domainCards;
  });
}
function useDomainCards(): { cards: DomainCard[] | null; failed: boolean } {
  const [cards, setCards] = useState(domainCards);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (cards) return;
    let alive = true;
    loadDomainCards()
      .then((c) => alive && setCards(c))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [cards]);
  return { cards, failed };
}

const loadDemo = () => import('../state/demo');

/** "See a sample report": simulate a learner through a real session, then open the report. */
function useSampleReport() {
  const navigate = useNavigate();
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const open = () => {
    if (state === 'busy') return;
    setState('busy');
    // Load the engine on demand, and let the busy label paint before the simulated session runs.
    loadDemo()
      .then(
        ({ createDemoSession }) =>
          new Promise<void>((resolve, reject) => {
            window.setTimeout(() => {
              if (!alive.current) return resolve();
              try {
                const session = createDemoSession('physics');
                navigate(`/report/${session.id}`);
                resolve();
              } catch (e) {
                reject(e);
              }
            }, 40);
          }),
      )
      .catch(() => {
        if (alive.current) setState('error');
      });
  };
  /** Warm the engine chunk when someone hovers/focuses the button. */
  const prefetch = () => {
    void loadDemo().catch(() => {});
  };
  return { state, open, prefetch };
}

export default function Landing() {
  useDocumentTitle('Taproot — find the root of what you don’t understand');
  const sample = useSampleReport();
  const busy = sample.state === 'busy';
  const domains = useDomainCards();

  return (
    <div className="lp">
      {/* ================= HERO ================= */}
      <section className="lp-hero" aria-labelledby="lp-hero-title">
        <div className="container lp-hero__inner">
          <div className="lp-hero__copy">
            <p className="lp-kicker">
              <span className="lp-kicker__dot" aria-hidden="true" />
              Misconception diagnostics · grades 4 to college
            </p>
            <h1 id="lp-hero-title" className="lp-hero__title">
              <span className="lp-hero__line">Grades show the leaves.</span>{' '}
              <span className="lp-hero__line lp-hero__line--deep">
                Taproot finds the <em className="lp-hero__roots">roots</em>.
              </span>
            </h1>
            <p className="lp-hero__sub">
              A student can pick the right answer for the wrong reason — and a test marks it correct. Taproot asks{' '}
              <strong>why</strong> and <strong>how sure</strong>, traces each answer down to the sensible-but-mistaken idea
              underneath, and helps you repair it.
            </p>
            <div className="lp-hero__ctas">
              <ButtonLink to="/diagnose" size="lg">
                Find my roots <span aria-hidden="true">→</span>
              </ButtonLink>
              <Button
                variant="secondary"
                size="lg"
                onClick={sample.open}
                onPointerEnter={sample.prefetch}
                onFocus={sample.prefetch}
                aria-busy={busy}
                aria-disabled={busy}
              >
                {busy ? 'Growing a sample report…' : 'See a sample report'}
              </Button>
            </div>
            {sample.state === 'error' && (
              <p className="lp-hero__error" role="alert">
                The sample report couldn't be grown just now. Try again, or start your own probe.
              </p>
            )}
            <ul className="lp-hero__meta" aria-label="At a glance">
              <li>~8 minutes</li>
              <li>No account</li>
              <li>No grade</li>
              <li>Runs in your browser</li>
            </ul>
          </div>
          <div className="lp-hero__art">
            <HeroTree />
          </div>
        </div>
      </section>

      {/* ================= THE PROBLEM (soil band) ================= */}
      <section className="lp-soil" aria-labelledby="lp-problem-title">
        <svg className="lp-soil__edge" viewBox="0 0 1440 56" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 34 C 180 14, 360 46, 560 30 S 900 8, 1100 26 S 1340 44, 1440 24 V56 H0 Z" fill="var(--soil)" />
        </svg>
        <div className="container lp-soil__inner">
          <div className="lp-soil__head">
            <p className="lp-eyebrow lp-eyebrow--soil">The problem</p>
            <h2 id="lp-problem-title" className="lp-soil__title">
              Grades keep rising. Understanding isn't keeping up.
            </h2>
            <p className="lp-soil__lede">
              Report cards count how often students land on the right answer. They can't see <em>why</em> — so sensible but
              mistaken ideas survive for years beneath good grades, until the topics built on top of them give way.
            </p>
          </div>

          <ul className="lp-facts">
            {FACTS.map((f) => (
              <li key={f.id} className="lp-fact">
                <div className="lp-fact__value">{f.value}</div>
                <p className="lp-fact__claim">{f.claim}</p>
                <p className="lp-fact__source">
                  <span className="sr-only">Source: </span>
                  {f.url ? (
                    <a href={f.url} target="_blank" rel="noreferrer noopener">
                      {f.source}
                    </a>
                  ) : (
                    f.source
                  )}
                </p>
              </li>
            ))}
          </ul>

          <div className="lp-soil__insight">
            <svg className="lp-soil__insight-art" viewBox="0 0 64 64" aria-hidden="true">
              <path d="M32 4v56M32 22l-14 10M32 30l14 9M32 42l-10 9" stroke="var(--root-light)" strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d="M32 30l14 9" stroke="var(--c-misconception)" strokeWidth="4" strokeLinecap="round" />
            </svg>
            <p>
              <strong>Misconceptions are roots, not leaves.</strong> One idea — “motion needs a force,” “longer decimals are
              bigger,” “animals change because they need to” — quietly feeds dozens of later topics. Re-teaching the
              leaves doesn't reach it. Finding the root does.
            </p>
          </div>
        </div>
      </section>

      {/* ================= TWO STUDENTS ================= */}
      <section className="lp-section container" aria-labelledby="lp-two-title">
        <header className="lp-head lp-head--center">
          <p className="lp-eyebrow">Try it · two students, same score</p>
          <h2 id="lp-two-title" className="lp-head__title">
            A test can't tell these two apart. Taproot can.
          </h2>
          <p className="lp-head__lede">Both answered correctly. Step through the two tiers a normal test skips.</p>
        </header>
        <TwoStudents />
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section className="lp-section lp-how" aria-labelledby="lp-how-title">
        <div className="container">
          <header className="lp-head">
            <p className="lp-eyebrow">How it works</p>
            <h2 id="lp-how-title" className="lp-head__title">
              From a right answer to the real root — and back up again.
            </h2>
          </header>
          <ol className="lp-steps">
            {STEPS.map(({ title, body, cite, Icon }, i) => (
              <li key={title} className="lp-step">
                <div className="lp-step__icon">
                  <Icon />
                </div>
                <div className="lp-step__num" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </div>
                <h3 className="lp-step__title">{title}</h3>
                <p className="lp-step__body">{body}</p>
                <p className="lp-step__cite">{cite}</p>
              </li>
            ))}
          </ol>
          <p className="lp-how__more">
            <Link to="/evidence">Read how the diagnosis works, and how well it does →</Link>
          </p>
        </div>
      </section>

      {/* ================= DOMAINS ================= */}
      <section className="lp-section container" aria-labelledby="lp-domains-title">
        <header className="lp-head">
          <p className="lp-eyebrow">Three places to dig</p>
          <h2 id="lp-domains-title" className="lp-head__title">
            Start where understanding most often breaks.
          </h2>
        </header>
        {domains.failed ? (
          <p className="lp-domains__fallback">
            <Link to="/diagnose">Choose a subject to start a probe →</Link>
          </p>
        ) : (
          <ul className="lp-domains" aria-busy={!domains.cards}>
            {domains.cards
              ? domains.cards.map((d) => (
                  <li key={d.id}>
                    <Link
                      to={`/diagnose/${d.id}`}
                      className="lp-domain"
                      style={{ '--lp-accent': DOMAIN_COLOR[d.id] ?? d.color } as React.CSSProperties}
                    >
                      <span className="lp-domain__top">
                        <span className="lp-domain__emoji" aria-hidden="true">
                          {d.emoji}
                        </span>
                        <span className="lp-domain__subject">{d.subject}</span>
                      </span>
                      <h3 className="lp-domain__name">{d.name}</h3>
                      <p className="lp-domain__tagline">{d.tagline}</p>
                      <span className="lp-domain__meta">
                        {d.misconceptionCount} known misconceptions · {d.gradeBand}
                      </span>
                      <span className="lp-domain__go">
                        Start probe <span aria-hidden="true">→</span>
                      </span>
                    </Link>
                  </li>
                ))
              : [0, 1, 2].map((i) => (
                  <li key={i} aria-hidden="true">
                    <span className="lp-domain lp-domain--placeholder" />
                  </li>
                ))}
          </ul>
        )}
      </section>

      {/* ================= FOR TEACHERS ================= */}
      <section className="lp-section container" aria-labelledby="lp-teacher-title">
        <div className="lp-teacher">
          <div className="lp-teacher__copy">
            <p className="lp-eyebrow">For teachers</p>
            <h2 id="lp-teacher-title" className="lp-head__title">
              See the roots of a whole class.
            </h2>
            <p className="lp-head__lede">
              A gradebook says who is behind. Taproot says <em>why</em> — and which students are quietly struggling behind
              good grades.
            </p>
            <ul className="lp-ticks">
              <li>Misconception prevalence across your class</li>
              <li>
                <strong>Hidden strugglers:</strong> good grades, confident misconceptions
              </li>
              <li>Groups by shared root cause, ready for small-group repair</li>
              <li>Item analysis: which questions expose which ideas</li>
            </ul>
            <div className="lp-teacher__cta">
              <ButtonLink to="/teacher" variant="primary">
                Open the teacher dashboard <span aria-hidden="true">→</span>
              </ButtonLink>
            </div>
            <p className="lp-small">Students export a file; you import it on your own computer. No server, no accounts.</p>
          </div>
          <TeacherPreview />
        </div>
      </section>

      {/* ================= RESEARCH ================= */}
      <section className="lp-research" aria-labelledby="lp-research-title">
        <div className="container">
          <header className="lp-research__head">
            <div>
              <p className="lp-eyebrow">Research foundations</p>
              <h2 id="lp-research-title" className="lp-head__title">
                Built on four decades of learning science.
              </h2>
            </div>
            <Link to="/evidence" className="lp-research__link">
              See the evidence &amp; our evaluation <span aria-hidden="true">→</span>
            </Link>
          </header>
          <ol className="lp-research__list">
            {RESEARCH.map((r) => (
              <li key={r.name} className="lp-ref">
                <span className="lp-ref__year">{r.year}</span>
                <span className="lp-ref__name">{r.name}</span>
                <span className="lp-ref__who">{r.who}</span>
                <span className="lp-ref__use">{r.use}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ================= PRIVACY + CLOSING ================= */}
      <section className="lp-section container" aria-labelledby="lp-privacy-title">
        <div className="lp-privacy">
          <div className="lp-privacy__seal" aria-hidden="true">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="56" fill="var(--leaf-wash)" stroke="var(--leaf)" strokeWidth="2" strokeDasharray="4 6" />
              <rect x="38" y="54" width="44" height="34" rx="8" fill="var(--forest)" />
              <path d="M46 54v-8a14 14 0 0 1 28 0v8" fill="none" stroke="var(--forest)" strokeWidth="6" />
              <path d="M60 80V68M60 72c-4 0-7-3-7-7 4 0 7 3 7 7zM60 70c0-4 3-6 6-6 0 4-3 6-6 6z" stroke="var(--leaf-light)" strokeWidth="2" fill="var(--leaf-light)" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="lp-privacy__copy">
            <p className="lp-eyebrow">Privacy promise</p>
            <h2 id="lp-privacy-title" className="lp-head__title">
              Your roots stay yours.
            </h2>
            <ul className="lp-privacy__list">
              {PROMISES.map((p) => (
                <li key={p.title}>
                  <strong>{p.title}</strong> {p.body}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="lp-final">
          <div>
            <h2 className="lp-final__title">Eight minutes to find what's underneath.</h2>
            <p className="lp-final__sub">No grade. No account. Just the roots — and a way to repair them.</p>
          </div>
          <div className="lp-final__ctas">
            <ButtonLink to="/diagnose" size="lg" variant="root">
              Find my roots <span aria-hidden="true">→</span>
            </ButtonLink>
            <Button
              variant="secondary"
              size="lg"
              onClick={sample.open}
              onPointerEnter={sample.prefetch}
              onFocus={sample.prefetch}
              aria-busy={busy}
              aria-disabled={busy}
            >
              {busy ? 'Growing a sample…' : 'See a sample report'}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
