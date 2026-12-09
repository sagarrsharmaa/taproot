/**
 * "Two students, same score" — an interactive mini-demo of the three-tier idea.
 * Both students answer correctly. Stepping through the tiers (reason → confidence)
 * reveals that one has mastery and the other a false positive that a traditional
 * test can't see — until it breaks a week later.
 */
import { useState } from 'react';
import { Button, CLASS_META } from '../ui';
import './two-students.css';

type ClassKey = 'mastery' | 'false-positive';

interface Student {
  id: string;
  name: string;
  reason: string;
  cls: ClassKey;
  read: string;
  later: { pick: string; correct: boolean; note: string };
}

const QUESTION = { prompt: 'Which number is larger?', options: ['0.5', '0.45'], correct: '0.5' };
const LATER = { prompt: 'Which number is larger?', options: ['0.4', '0.65'] };

const STUDENTS: Student[] = [
  {
    id: 'sam',
    name: 'Sam',
    reason: '0.5 is the same as 0.50 — and 50 hundredths is more than 45 hundredths.',
    cls: 'mastery',
    read: 'Compares place value. This idea will hold up in later topics.',
    later: { pick: '0.65', correct: true, note: '65 hundredths is more than 40 hundredths.' },
  },
  {
    id: 'priya',
    name: 'Priya',
    reason: 'Shorter decimals are bigger — fewer digits means bigger pieces, like tenths beat hundredths.',
    cls: 'false-positive',
    read: 'Root found: “shorter decimals are larger.” A sensible rule borrowed from fractions (a tenth really is bigger than a hundredth), applied where it breaks.',
    later: { pick: '0.4', correct: false, note: 'Same rule, wrong answer. The hidden root finally shows.' },
  },
];

const STEPS = [
  { label: 'Answer', cta: 'Ask them why' },
  { label: 'Reason', cta: 'Ask how sure they are' },
  { label: 'Confidence', cta: 'Show Taproot’s read' },
  { label: 'Diagnosis', cta: 'Fast-forward one week' },
  { label: 'A week later', cta: 'Replay' },
] as const;

const CAPTIONS = [
  'Same answer. Same score. A traditional test stops here.',
  'Same answer — completely different thinking.',
  'Both are certain. Confidence alone can’t separate them either.',
  'Taproot separates mastery from a false positive — before it costs anything.',
  'The misconception was there all along. The grade only noticed when it broke.',
];

function Bars({ level }: { level: number }) {
  return (
    <span className="ts-bars" aria-hidden="true">
      {[1, 2, 3, 4].map((b) => (
        <i key={b} className={b <= level ? 'on' : ''} />
      ))}
    </span>
  );
}

function Options({ options }: { options: string[] }) {
  return (
    <span className="ts-question__options">
      {options.map((o, i) => (
        <span key={o} className="ts-chip">
          {o}
          {i < options.length - 1 && <span className="ts-chip__or">or</span>}
        </span>
      ))}
    </span>
  );
}

function Placeholder({ children }: { children: React.ReactNode }) {
  return <span className="ts-placeholder">{children}</span>;
}

function StudentCard({ s, step }: { s: Student; step: number }) {
  const meta = CLASS_META[s.cls];
  const revealed = step >= 3;
  return (
    <article
      className={`ts-student ${revealed ? `is-revealed ts-student--${s.cls}` : ''}`}
      style={revealed ? ({ '--ts-accent': meta.color, '--ts-wash': meta.wash } as React.CSSProperties) : undefined}
      aria-label={`${s.name}'s responses`}
    >
      <header className="ts-student__head">
        <span className="ts-avatar" aria-hidden="true">
          {s.name[0]}
        </span>
        <span className="ts-student__name">{s.name}</span>
        <span className="ts-score">
          <span className="ts-score__label">Test score</span>
          <span className="ts-score__value">{step >= 4 ? (s.later.correct ? '2/2' : '1/2') : '1/1'}</span>
        </span>
      </header>

      <dl className="ts-rows">
        <div className="ts-row">
          <dt>
            <span className="ts-tier">1</span> Answer
          </dt>
          <dd>
            <span className="ts-answer">{QUESTION.correct}</span>
            <span className="ts-correct">
              <span aria-hidden="true">✓</span> Correct
            </span>
          </dd>
        </div>

        <div className={`ts-row ${step >= 1 ? 'is-on' : ''}`}>
          <dt>
            <span className="ts-tier">2</span> Reason
          </dt>
          <dd>{step >= 1 ? <q className="ts-reason">{s.reason}</q> : <Placeholder>A normal test never asks.</Placeholder>}</dd>
        </div>

        <div className={`ts-row ${step >= 2 ? 'is-on' : ''}`}>
          <dt>
            <span className="ts-tier">3</span> Confidence
          </dt>
          <dd>
            {step >= 2 ? (
              <span className="ts-conf">
                <Bars level={4} /> Certain
              </span>
            ) : (
              <Placeholder>A normal test never asks.</Placeholder>
            )}
          </dd>
        </div>

        {step >= 3 && (
          <div className="ts-row ts-row--verdict is-on">
            <dt>Taproot’s read</dt>
            <dd>
              <span className="ts-verdict" style={{ '--ts-accent': meta.color } as React.CSSProperties}>
                <span aria-hidden="true">{s.cls === 'mastery' ? '●' : '◆'}</span> {meta.label}
              </span>
              <span className="ts-read">{s.read}</span>
            </dd>
          </div>
        )}

        {step >= 4 && (
          <div className={`ts-row ts-row--later is-on ${s.later.correct ? 'is-right' : 'is-wrong'}`}>
            <dt>A week later</dt>
            <dd>
              <span className="ts-later">
                Picks <span className="ts-answer">{s.later.pick}</span>
                <span className={s.later.correct ? 'ts-correct' : 'ts-wrong'}>
                  <span aria-hidden="true">{s.later.correct ? '✓' : '✗'}</span> {s.later.correct ? 'Correct' : 'Incorrect'}
                </span>
              </span>
              <span className="ts-read">{s.later.note}</span>
            </dd>
          </div>
        )}
      </dl>
    </article>
  );
}

export default function TwoStudents() {
  const [step, setStep] = useState(0);
  const last = STEPS.length - 1;

  const next = () => setStep((s) => (s >= last ? 0 : s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div className="ts">
      <ol className="ts-steps" aria-label="Demo steps">
        {STEPS.map((s, i) => (
          <li key={s.label} className={`ts-step ${i < step ? 'is-done' : ''} ${i === step ? 'is-current' : ''}`} aria-current={i === step ? 'step' : undefined}>
            <span className="ts-step__dot" aria-hidden="true">
              {i < step ? '✓' : i + 1}
            </span>
            <span className="ts-step__label">{s.label}</span>
          </li>
        ))}
      </ol>

      <div className="ts-question">
        <div className="ts-question__row">
          <span className="ts-question__eyebrow">The question</span>
          <span className="ts-question__prompt">{QUESTION.prompt}</span>
          <Options options={QUESTION.options} />
        </div>
        {step >= 4 && (
          <div className="ts-question__row ts-question__row--later">
            <span className="ts-question__eyebrow">Next week’s quiz</span>
            <span className="ts-question__prompt">{LATER.prompt}</span>
            <Options options={LATER.options} />
          </div>
        )}
      </div>

      <div className="ts-grid">
        {STUDENTS.map((s) => (
          <StudentCard key={s.id} s={s} step={step} />
        ))}
      </div>

      <div className="ts-foot">
        <p className="ts-caption" aria-live="polite">
          <span key={step} className="ts-caption__text">
            {CAPTIONS[step]}
          </span>
        </p>
        <div className="ts-controls">
          {step > 0 && step < last && (
            <Button variant="ghost" size="sm" onClick={back}>
              ← Back
            </Button>
          )}
          <Button variant={step === last ? 'secondary' : 'primary'} onClick={next}>
            {STEPS[step].cta} {step === last ? <span aria-hidden="true">↺</span> : <span aria-hidden="true">→</span>}
          </Button>
        </div>
      </div>
    </div>
  );
}
