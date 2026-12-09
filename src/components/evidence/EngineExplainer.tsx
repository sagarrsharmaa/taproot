/**
 * (b) "Inside the engine": plain language first, small math second, and three live widgets whose
 * numbers come straight from the engine's DEFAULT_PARAMS (see engineMath.ts / docs/ENGINE.md).
 */
import { useId, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_PARAMS } from '../../engine';
import { DOMAINS } from '../../content';
import type { Confidence } from '../../engine/types';
import { bayes, couplingChain, eig, gibbsToy, signatureLikelihoods } from './engineMath';
import { HEX, scale, useWidth } from './chart';

const CONF_WORDS: Record<Confidence, string> = { 1: 'Just guessing', 2: 'Unsure', 3: 'Fairly sure', 4: 'Certain' };
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** The largest subject's state space (for the "too many states to enumerate" sentence). */
const STATE = (() => {
  const d = [...DOMAINS].sort((a, b) => b.concepts.length + b.misconceptions.length - (a.concepts.length + a.misconceptions.length))[0];
  const concepts = d?.concepts.length ?? 14;
  const misconceptions = d?.misconceptions.length ?? 8;
  const vars = concepts + misconceptions;
  const n = 2 ** vars;
  const label = n >= 1e9 ? `${(n / 1e9).toFixed(1)} billion` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} million` : n.toLocaleString('en-US');
  return { concepts, misconceptions, vars, label };
})();

function Chapter({ n, title, plain, math, children }: { n: number; title: string; plain: ReactNode; math: ReactNode; children?: ReactNode }) {
  return (
    <article className="ev-chap">
      <div className="ev-chap__text">
        <div className="ev-chap__num" aria-hidden="true">
          {n}
        </div>
        <h3 className="ev-chap__title">{title}</h3>
        <div className="ev-chap__plain">{plain}</div>
        <div className="ev-math" role="group" aria-label={`The math: ${title}`}>
          <div className="ev-math__label">The math</div>
          {math}
        </div>
      </div>
      {children && <div className="ev-chap__widget">{children}</div>}
    </article>
  );
}

export default function EngineExplainer() {
  const p = DEFAULT_PARAMS;
  return (
    <div className="ev-engine">
      <Chapter
        n={1}
        title="A map of what depends on what"
        plain={
          <>
            <p>
              Each subject is a <strong>prerequisite graph</strong>: fractions before ratios, velocity before acceleration. For every concept the engine keeps a
              hidden yes/no: <em>has this learner mastered it?</em> A concept is likely mastered only if its prerequisites are. That’s a{' '}
              <strong>noisy-AND</strong>, “noisy” because people sometimes get there anyway.
            </p>
          </>
        }
        math={
          <p className="ev-math__eq">
            P(<var>M</var>
            <sub>c</sub> = 1 | prerequisites) = <span className="ev-math__case">{p.pRoot.toFixed(2)}</span> if <var>c</var> has none ·{' '}
            <span className="ev-math__case">{p.pBase.toFixed(2)}</span> if all are mastered · <span className="ev-math__case">{p.pLeak.toFixed(2)}</span>{' '}
            otherwise (the “leak”)
          </p>
        }
      />

      <Chapter
        n={2}
        title="One sensible idea, many symptoms"
        plain={
          <p>
            Misconceptions are hidden variables too, and each one <strong>blocks</strong> the concepts it competes with. One idea like “motion needs a force”
            pulls down several concepts at once, so it is often the simplest explanation for a cluster of wrong answers. That’s how Taproot tells a root apart
            from scattered gaps.
          </p>
        }
        math={
          <p className="ev-math__eq">
            P(<var>M</var>
            <sub>c</sub> = 1 | …) × <span className="ev-math__case">κ = {p.mcPenalty}</span> when a misconception that blocks <var>c</var> is held. Prior for each
            misconception <var>m</var>: P(<var>H</var>
            <sub>m</sub> = 1) = its research-based prevalence.
          </p>
        }
      >
        <CouplingWidget />
      </Chapter>

      <Chapter
        n={3}
        title="Reading a three-tier answer"
        plain={
          <p>
            For each answer the engine asks: how likely is <em>this exact response</em> (answer, reason <em>and</em> confidence) if the learner holds the
            misconception, compared with if they’re guessing or if they know it? Misconceptions are held <em>confidently</em>, so confidence carries real weight.
          </p>
        }
        math={
          <p className="ev-math__eq">
            P(response | state) = λ · P<sub>mc</sub>(answer) P<sub>mc</sub>(reason) ψ<sub>mc</sub>(confidence) + (1 − λ) · P<sub>know</sub>(…) ψ
            <sub>know</sub>(…), with <span className="ev-math__case">λ = {p.lambda}</span>, slip {p.slip}, lapse {p.lapse}.
          </p>
        }
      >
        <LikelihoodWidget />
      </Chapter>

      <Chapter
        n={4}
        title="Thinking with samples (Gibbs)"
        plain={
          <p>
            With {STATE.concepts} concepts and {STATE.misconceptions} misconceptions there are 2<sup>{STATE.vars}</sup> ≈ {STATE.label} possible learner states,
            too many to check one by one. So the engine{' '}
            <strong>samples</strong>: it revisits one hidden variable at a time and redraws it given everything else. Four independent chains, 500 kept sweeps
            each, in about 3 ms. The same answers always give the same diagnosis.
          </p>
        }
        math={
          <p className="ev-math__eq">
            P(<var>v</var> = 1 | rest) = σ(Δ<sub>v</sub>), Δ<sub>v</sub> = log P(<var>v</var>=1, rest, answers) − log P(<var>v</var>=0, rest, answers). Validated
            against exact enumeration: every marginal within 0.03.
          </p>
        }
      >
        <GibbsWidget />
      </Chapter>

      <Chapter
        n={5}
        title="Asking the most useful next question"
        plain={
          <p>
            Before each question the engine imagines every possible response and how much each would shrink its uncertainty. It asks the question with the
            highest <strong>expected information gain</strong>, and stops when no question is worth more than 0.03 bits. Usually that takes 8 to 12 questions
            instead of a 30-item test.
          </p>
        }
        math={
          <p className="ev-math__eq">
            EIG(<var>i</var>) = Σ<sub>v</sub> w<sub>v</sub> [ H(P(<var>v</var>)) − Σ<sub>o</sub> P(<var>o</var>) H(P(<var>v</var> | <var>o</var>)) ],
            misconceptions weighted 1.5×.
          </p>
        }
      >
        <EigWidget />
      </Chapter>

      <Chapter
        n={6}
        title="Ranking the roots"
        plain={
          <p>
            A root cause is a misconception with direct evidence, or the <em>deepest</em> missing concept whose own prerequisites are in place. Roots are ranked
            by probability × reach, so the one that unlocks the most is fixed first.
          </p>
        }
        math={
          <p className="ev-math__eq">
            score = P(root) × (1 + |concepts it blocks downstream|). Only causes with P ≥ 0.5 are reported, and never from the prior alone.
          </p>
        }
      />
    </div>
  );
}

// ---------------------------------------------------------------------------

function CouplingWidget() {
  const [held, setHeld] = useState(true);
  const without = couplingChain(false);
  const withMc = couplingChain(true);
  const rows = held ? withMc : without;
  return (
    <div className="ev-widget">
      <div className="ev-widget__head">
        <span className="ev-widget__tag">Try it</span>
        <label className="ev-switch">
          <input type="checkbox" role="switch" checked={held} onChange={(e) => setHeld(e.target.checked)} />
          <span className="ev-switch__track" aria-hidden="true">
            <span className="ev-switch__thumb" />
          </span>
          <span>Learner holds “motion needs a force”</span>
        </label>
      </div>
      <ul className="ev-bars" aria-label="Probability each concept is mastered">
        {rows.map((r, i) => (
          <li key={r.name}>
            <span className="ev-bars__name">
              {r.name}
              {r.blocked && <span className="ev-bars__blk"> blocked</span>}
              {!r.blocked && <span className="ev-bars__down"> downstream</span>}
            </span>
            <span className="ev-bars__track">
              <span className="ev-bars__ghost" style={{ width: pct(without[i].p) }} aria-hidden="true" />
              <span className={`ev-bars__fill ${held ? 'is-hit' : ''}`} style={{ width: pct(r.p) }} />
            </span>
            <span className="ev-bars__val">{pct(r.p)}</span>
          </li>
        ))}
      </ul>
      <p className="ev-widget__note">
        P(mastered) for a short chain, assuming every other prerequisite is mastered. The faint bar shows the value without the misconception. One idea
        pulls down three concepts, including one it doesn’t block directly.
      </p>
    </div>
  );
}

function LikelihoodWidget() {
  const [k, setK] = useState<Confidence>(4);
  const [prior, setPrior] = useState(0.5);
  const id = useId();
  const l = signatureLikelihoods(k);
  const lr = l.holds / l.guessing;
  const post = bayes(prior, l.holds, l.guessing);
  const verdict = lr >= 5 ? 'Strong evidence' : lr >= 1.5 ? 'Weak evidence' : lr > 0.9 ? 'Almost no evidence' : 'Reads as a guess, not a misconception';
  return (
    <div className="ev-widget">
      <div className="ev-widget__head">
        <span className="ev-widget__tag">Try it</span>
        <span className="ev-widget__q">A learner picks the misconception’s answer <em>and</em> its reason. How sure did they say they were?</span>
      </div>
      <div className="ev-conf" role="radiogroup" aria-label="Stated confidence">
        {([1, 2, 3, 4] as Confidence[]).map((c) => (
          <button key={c} type="button" role="radio" aria-checked={k === c} className={`ev-conf__btn ${k === c ? 'is-on' : ''}`} onClick={() => setK(c)}>
            {CONF_WORDS[c]}
          </button>
        ))}
      </div>
      <div className="ev-lr">
        <div className="ev-lr__big">
          <span className="ev-lr__num">{lr >= 10 ? lr.toFixed(0) : lr.toFixed(1)}×</span>
          <span className="ev-lr__txt">
            more likely if they <strong>hold</strong> the misconception than if they’re guessing. <span className="ev-lr__verdict">{verdict}.</span>
          </span>
        </div>
        <dl className="ev-lr__table">
          <div>
            <dt>Holds it</dt>
            <dd>{l.holds.toFixed(3)}</dd>
          </div>
          <div>
            <dt>Guessing</dt>
            <dd>{l.guessing.toFixed(3)}</dd>
          </div>
          <div>
            <dt>Knows it</dt>
            <dd>{l.knows.toFixed(4)}</dd>
          </div>
        </dl>
      </div>
      <div className="ev-update">
        <label htmlFor={`${id}-prior`} className="ev-update__label">
          Belief before: <strong>{pct(prior)}</strong>
        </label>
        <input id={`${id}-prior`} type="range" min={0.05} max={0.95} step={0.05} value={prior} onChange={(e) => setPrior(Number(e.target.value))} className="ev-range" />
        <div className="ev-update__meter" aria-hidden="true">
          <span className="ev-update__before" style={{ left: pct(prior) }} />
          <span className="ev-update__fill" style={{ width: pct(post) }} />
        </div>
        <p className="ev-update__after" aria-live="polite">
          After this one answer: <strong>{pct(post)}</strong> that they hold the misconception.
        </p>
      </div>
      <p className="ev-widget__note">3-option item, misconception tagged on both tiers; probabilities from the engine’s default parameters.</p>
    </div>
  );
}

function GibbsWidget() {
  const [wrapRef, width] = useWidth<HTMLDivElement>(420);
  const sweeps = 400;
  const { exact, raw, runs } = useMemo(() => gibbsToy(4, sweeps, 0.3, 2), []);
  const H = 190;
  const m = { l: 34, r: 12, t: 12, b: 28 };
  const X = scale(1, sweeps, m.l, width - m.r);
  const Y = scale(0, 1, H - m.b, m.t);
  const colors = [HEX.leaf, HEX.root, HEX.physics, HEX.falsePositive];
  const path = (arr: number[]) => arr.map((v, i) => `${i ? 'L' : 'M'}${X(i + 1).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const rb = runs.reduce((a, r) => a + r[r.length - 1], 0) / runs.length;
  return (
    <div className="ev-widget">
      <div className="ev-widget__head">
        <span className="ev-widget__tag">Live</span>
        <span className="ev-widget__q">Four Gibbs chains on a toy network: one misconception, one concept, one unsure misconception answer.</span>
      </div>
      <ul className="ck-legend ev-gibbs__legend" aria-hidden="true">
        <li>
          <svg width="18" height="10">
            <line x1="1" y1="5" x2="17" y2="5" stroke={HEX.ink} strokeWidth="1.5" strokeDasharray="4 3" />
          </svg>
          Exact answer (by enumeration): {pct(exact)}
        </li>
        <li>
          {colors.map((c) => (
            <svg key={c} width="12" height="10">
              <line x1="1" y1="5" x2="11" y2="5" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          ))}
          4 chains
        </li>
      </ul>
      <div ref={wrapRef} className="ev-gibbs">
        <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={`Four chains start at 0 or 1 and converge on the exact answer, ${pct(exact)}.`}>
          {[0, 0.5, 1].map((v) => (
            <g key={v}>
              <line x1={m.l} x2={width - m.r} y1={Y(v)} y2={Y(v)} stroke={HEX.line} />
              <text x={m.l - 6} y={Y(v) + 4} textAnchor="end" className="ck-axis">
                {v}
              </text>
            </g>
          ))}
          {[1, 100, 200, 300, 400].map((v) => (
            <text key={v} x={X(v)} y={H - 8} textAnchor="middle" className="ck-axis">
              {v}
            </text>
          ))}
          <line x1={m.l} x2={width - m.r} y1={Y(exact)} y2={Y(exact)} stroke={HEX.ink} strokeWidth={1.5} strokeDasharray="5 4" />
          {raw.map((r, i) => (
            <path key={i} d={path(r)} fill="none" stroke={colors[i]} strokeWidth={1.75} strokeLinejoin="round" opacity={0.9} />
          ))}
        </svg>
      </div>
      <p className="ev-widget__note">
        Running share of samples that hold the misconception, by sweep. Every chain, whatever its start, settles on the exact posterior. Averaging the conditional probabilities instead of
        the 0/1 draws (Rao–Blackwellisation) gives {pct(rb)} with far less noise, and that is what the engine reports.
      </p>
    </div>
  );
}

function EigWidget() {
  const [prior, setPrior] = useState(0.5);
  const id = useId();
  const a = eig(prior, 0.8, 0.08);
  const b = eig(prior, 0.45, 0.3);
  const max = 1;
  const stop = Math.max(a, b) < 0.03;
  return (
    <div className="ev-widget">
      <div className="ev-widget__head">
        <span className="ev-widget__tag">Try it</span>
        <span className="ev-widget__q">Two candidate questions. Which one should Taproot ask?</span>
      </div>
      <label htmlFor={`${id}-p`} className="ev-update__label">
        Current belief the learner holds the misconception: <strong>{pct(prior)}</strong>
      </label>
      <input id={`${id}-p`} type="range" min={0.01} max={0.99} step={0.01} value={prior} onChange={(e) => setPrior(Number(e.target.value))} className="ev-range" />
      <ul className="ev-eig">
        <li className={a >= b ? 'is-best' : ''}>
          <div className="ev-eig__name">
            <strong>Question A</strong>: a sharp trap. Holders fall for it 80% of the time, others 8%.
          </div>
          <div className="ev-eig__row">
            <span className="ev-eig__track">
              <span style={{ width: `${(a / max) * 100}%` }} />
            </span>
            <span className="ev-eig__val">{a.toFixed(2)} bits</span>
          </div>
        </li>
        <li className={b > a ? 'is-best' : ''}>
          <div className="ev-eig__name">
            <strong>Question B</strong>: a vague one. 45% vs 30%.
          </div>
          <div className="ev-eig__row">
            <span className="ev-eig__track">
              <span style={{ width: `${(b / max) * 100}%` }} />
            </span>
            <span className="ev-eig__val">{b.toFixed(2)} bits</span>
          </div>
        </li>
      </ul>
      <p className="ev-update__after" aria-live="polite">
        {stop ? (
          <>
            Neither is worth asking (below 0.03 bits). The engine is already sure, so <strong>it stops here</strong>.
          </>
        ) : (
          <>
            Taproot asks <strong>Question {a >= b ? 'A' : 'B'}</strong>. Drag the belief towards 0% or 100% and watch the value of asking anything shrink.
          </>
        )}
      </p>
    </div>
  );
}
