/**
 * EVIDENCE — /evidence (nav: "How it works")
 * The pipeline, the engine in plain language with live math, evaluation results, research
 * foundations, honest limitations and privacy-by-design.
 */
import { ButtonLink, useDocumentTitle } from '../components/ui';
import PipelineDiagram from '../components/evidence/PipelineDiagram';
import EngineExplainer from '../components/evidence/EngineExplainer';
import Evaluation, { evaluationIsPlaceholder } from '../components/evidence/Evaluation';
import { REFERENCE_GROUPS } from '../components/evidence/research';
import { prefersReducedMotion } from '../components/evidence/chart';
import '../components/evidence/chart.css';
import '../components/evidence/evidence.css';

const SECTIONS = [
  { id: 'ev-pipeline', label: 'The pipeline' },
  { id: 'ev-engine', label: 'Inside the engine' },
  { id: 'ev-results', label: 'Results' },
  { id: 'ev-research', label: 'Research' },
  { id: 'ev-limits', label: 'Limits & privacy' },
];

function jump(id: string) {
  return (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  };
}

export default function Evidence() {
  useDocumentTitle('How it works · Taproot');
  return (
    <div className="ev-page">
      <header className="ev-hero">
        <div className="container ev-hero__inner fade-up">
          <div className="eyebrow">How it works</div>
          <h1 className="ev-hero__title">
            Grades see the leaves.{' '}
            <span className="ev-hero__accent">Taproot finds the root.</span>
          </h1>
          <p className="ev-hero__lede">
            A right answer isn’t always understanding. Taproot asks <em>why</em> and <em>how sure</em>, then reasons like a careful tutor: a Bayesian network
            over the knowledge graph works out which sensible-but-wrong idea is underneath. Then it repairs that idea with methods from forty years of
            conceptual-change research.
          </p>
          <ul className="ev-hero__facts">
            <li>
              <strong>8–12</strong>
              <span>adaptive questions instead of a 30-item test</span>
            </li>
            <li>
              <strong>≈ 3 ms</strong>
              <span>per full Bayesian diagnosis, in your browser</span>
            </li>
            <li>
              <strong>0</strong>
              <span>accounts, servers or trackers</span>
            </li>
          </ul>
          <nav className="ev-jump" aria-label="On this page">
            {SECTIONS.map((s) => (
              // HashRouter: a bare "#id" would be read as a route (404 in a new tab), so point at the page itself.
              <a key={s.id} href="#/evidence" onClick={jump(s.id)}>
                {s.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <div className="container">
        <section id="ev-pipeline" className="ev-section" tabIndex={-1} aria-labelledby="ev-h-pipeline">
          <div className="ev-section__head">
            <div className="eyebrow">01 · The pipeline</div>
            <h2 id="ev-h-pipeline">Diagnose above ground, repair at the root</h2>
            <p className="soft">Eight stages, two feedback loops. Select a stage to see what it does and the research behind it.</p>
          </div>
          <PipelineDiagram />
        </section>

        <section id="ev-engine" className="ev-section" tabIndex={-1} aria-labelledby="ev-h-engine">
          <div className="ev-section__head">
            <div className="eyebrow">02 · Inside the engine</div>
            <h2 id="ev-h-engine">How a few answers become a diagnosis</h2>
            <p className="soft">
              About 2,000 lines of dependency-free TypeScript. Here it is in plain language, with the actual math alongside. The widgets compute live from the
              engine’s own parameters.
            </p>
          </div>
          <EngineExplainer />
        </section>

        <section id="ev-results" className="ev-section" tabIndex={-1} aria-labelledby="ev-h-results">
          <div className="ev-section__head">
            <div className="eyebrow">03 · Does it work?</div>
            <h2 id="ev-h-results" className="ev-h-with-badge">
              Evaluation results
              {evaluationIsPlaceholder && (
                <span className="ev-badge">Preliminary</span>
              )}
            </h2>
            <p className="soft">
              Simulated learners, each with a known hidden state, go through real Taproot sessions. Because we know the truth, we can measure how
              often the engine finds it, how fast, and whether its probabilities can be trusted.
              {evaluationIsPlaceholder && ' These numbers are preliminary until the full evaluation run replaces them.'}
            </p>
          </div>
          {evaluationIsPlaceholder && (
            <p className="ev-prelim" role="note">
              <strong>Preliminary numbers.</strong> These are placeholder values while the full evaluation (<code>npm run evaluate</code>) runs. The charts
              update automatically when the results file is regenerated.
            </p>
          )}
          <Evaluation />
        </section>

        <section id="ev-research" className="ev-section" tabIndex={-1} aria-labelledby="ev-h-research">
          <div className="ev-section__head">
            <div className="eyebrow">04 · Research foundations</div>
            <h2 id="ev-h-research">Built on what we know about how understanding changes</h2>
            <p className="soft">Every stage of Taproot is taken from a well-studied idea in science education or statistics. None of it is invented for the demo.</p>
          </div>
          <div className="ev-refs">
            {REFERENCE_GROUPS.map((g) => (
              <div key={g.title} className="ev-refs__group">
                <h3 className="ev-refs__h">{g.title}</h3>
                <ol className="ev-refs__list">
                  {g.refs.map((r) => (
                    <li key={r.key} className="ev-ref">
                      <div className="ev-ref__short">{r.short}</div>
                      <p className="ev-ref__use">{r.use}</p>
                      <p className="ev-ref__full">
                        {r.full}
                        {r.doi && (
                          <>
                            {' '}
                            <a href={`https://doi.org/${r.doi}`} target="_blank" rel="noopener noreferrer" className="ev-ref__doi">
                              doi:{r.doi}
                              <span className="sr-only"> (opens in a new tab)</span>
                            </a>
                          </>
                        )}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        <section id="ev-limits" className="ev-section" tabIndex={-1} aria-labelledby="ev-h-limits">
          <div className="ev-section__head">
            <div className="eyebrow">05 · Honest limits &amp; privacy</div>
            <h2 id="ev-h-limits">What we know, what we don’t yet, and what never leaves your device</h2>
          </div>
          <div className="ev-limits">
            <article className="ev-card ev-limit ev-limit--limits">
              <h3 className="ev-limit__h">
                <span className="ev-limit__dot" aria-hidden="true" />
                Honest limitations
              </h3>
              <ul className="ev-list">
                <li>
                  <strong>Validated on simulated learners so far.</strong> The simulator samples from the model the engine inverts, which is a best case. We also
                  stress-test it with deliberately mismatched learners (more slips and weaker misconceptions). Real students will differ in ways no simulator
                  captures.
                </li>
                <li>
                  <strong>Parameters are informed by research but not yet fitted.</strong> Misconception prevalences come from the literature. Slip, guess and
                  coupling strengths are plausible defaults until real response data lets us fit them.
                </li>
                <li>
                  <strong>Short tests have limits.</strong> 8 to 12 questions for 7 to 9 misconceptions means one or two items each. Lookalike misconceptions can
                  blur, and a confident double slip can trigger a false alarm. The repair that follows is short and confirms or clears it.
                </li>
                <li>
                  <strong>Mastery is modelled as yes/no.</strong> Partial understanding shows up only through the confidence tier and the response classes.
                </li>
                <li>
                  <strong>Free-text reasons are matched offline by patterns.</strong> Classification by Claude is optional and needs your own API key.
                </li>
              </ul>
            </article>
            <article className="ev-card ev-limit ev-limit--pilot">
              <h3 className="ev-limit__h">
                <span className="ev-limit__dot" aria-hidden="true" />
                Classroom pilot <span className="ev-limit__tag">planned</span>
              </h3>
              <ol className="ev-list ev-list--num">
                <li>
                  <strong>Validity:</strong> think-aloud interviews with about 30 students. Does Taproot’s top root match what the student actually says?
                </li>
                <li>
                  <strong>Calibration on real data:</strong> fit slip, guess and coupling parameters (EM over Gibbs samples) and re-check the reliability
                  diagram.
                </li>
                <li>
                  <strong>Learning impact:</strong> pre/post on established concept-inventory items with normalized gain (Hake, 1998). Taproot repair vs. a
                  standard review, in 2 to 4 classes per subject.
                </li>
                <li>
                  <strong>Teacher value:</strong> time to plan small groups, and whether the hidden strugglers it flags are students the teacher didn’t expect.
                </li>
              </ol>
            </article>
            <article className="ev-card ev-limit ev-limit--privacy">
              <h3 className="ev-limit__h">
                <span className="ev-limit__dot" aria-hidden="true" />
                Privacy by design
              </h3>
              <ul className="ev-list ev-list--check">
                <li>Runs entirely in the browser: no accounts, no server, no analytics, no cookies.</li>
                <li>Results live only in this browser’s local storage, and the student can delete them any time.</li>
                <li>
                  Sharing is a deliberate act: the student downloads a small file and chooses who gets it. Adding a name is optional.
                </li>
                <li>A teacher’s import is read on their own device and kept only in that tab’s memory. Reloading clears it.</li>
                <li>Optional Claude features are off by default, use your own key, and run only when you switch them on.</li>
                <li>Deterministic and auditable: the same answers always produce the same diagnosis.</li>
              </ul>
            </article>
          </div>
        </section>

        <section className="ev-cta" aria-label="Try Taproot">
          <h2 className="ev-cta__title">See it find a root</h2>
          <p className="soft">Ten minutes, three subjects, no sign-up.</p>
          <div className="ev-cta__row">
            <ButtonLink to="/diagnose" size="lg">
              Start a diagnosis
            </ButtonLink>
            <ButtonLink to="/teacher" variant="secondary" size="lg">
              Open the teacher view
            </ButtonLink>
          </div>
        </section>
      </div>
    </div>
  );
}
