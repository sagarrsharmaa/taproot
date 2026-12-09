/**
 * LabRunner — the Conflict Lab stage machine (Predict → Observe → Confront → Explain;
 * POE: White & Gunstone 1992, conceptual change: Posner et al. 1982).
 * Reusable: the Repair flow and the standalone LabPlay screen both use it.
 */
import { Component, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ErrorInfo, type ReactNode } from 'react';
import { findMisconception } from '../../content';
import type { Misconception } from '../../content/schema';
import type { Confidence } from '../../engine/types';
import type { LabDefinition } from '../../labs/types';
import { CONFIDENCE_LEVELS } from '../ThreeTierItem';
import { Button, Card, RichText } from '../ui';
import { bareText, stripMd } from './checks';
import ExplainBox from './ExplainBox';
import Stepper from './Stepper';
import { scrollBehavior } from './motion';
import { IconArrowLeft, IconArrowRight, IconCheck, IconEye, IconFlask, IconRefresh, IconSparkle } from './icons';
import './lab-runner.css';

export type LabStage = 'predict' | 'observe' | 'confront' | 'explain';

export interface LabRunResult {
  predictionId: string;
  predictionCorrect: boolean;
  confidence: Confidence;
  explanation: string;
  /** Misconception ids still detected in the explanation when the learner moved on. */
  flagged: string[];
}

export interface LabRunnerProps {
  lab: LabDefinition;
  onComplete: (result: LabRunResult) => void;
  /** Fired once the prediction is locked in (lets the caller persist the milestone). */
  onPredict?: (p: { predictionId: string; predictionCorrect: boolean; confidence: Confidence }) => void;
  onStageChange?: (stage: LabStage) => void;
  /** Misconceptions to watch for in the explanation (defaults to the lab's own). */
  misconceptions?: Misconception[];
  /** Misconception whose key ideas are celebrated when spotted in the explanation. */
  focus?: Misconception;
  completeLabel?: string;
  /** Show the lab title header (default true). */
  showTitle?: boolean;
  /** Re-open a lab whose prediction was already locked in (e.g. after back/forward): starts at Observe. */
  resume?: { predictionId: string; confidence?: Confidence };
}

const STAGES: { id: LabStage; label: string }[] = [
  { id: 'predict', label: 'Predict' },
  { id: 'observe', label: 'Observe' },
  { id: 'confront', label: 'Compare' },
  { id: 'explain', label: 'Explain' },
];

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const STUCK_AFTER_MS = 45_000;

/** Keeps a crashing simulation from taking the whole repair down. */
class SimBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_e: Error, _info: ErrorInfo) {
    this.props.onFail();
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="rpr-lab__simfail" role="status">
          <IconFlask size={22} />
          <div>
            <strong>This experiment hit a snag.</strong>
            <p className="soft">You can still continue — we'll describe what happens instead.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function LabRunner({
  lab,
  onComplete,
  onPredict,
  onStageChange,
  misconceptions,
  focus,
  completeLabel = 'Continue',
  showTitle = true,
  resume,
}: LabRunnerProps) {
  const [initial] = useState(() => {
    const ok = !!resume && lab.prediction.options.some((o) => o.id === resume.predictionId);
    return { stage: (ok ? 'observe' : 'predict') as LabStage, predictionId: ok ? resume?.predictionId : undefined, confidence: ok ? resume?.confidence : undefined };
  });
  const [stage, setStage] = useState<LabStage>(initial.stage);
  const [predictionId, setPredictionId] = useState<string | undefined>(initial.predictionId);
  const [confidence, setConfidence] = useState<Confidence | undefined>(initial.confidence);
  const [observed, setObserved] = useState(false);
  const [simFailed, setSimFailed] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [observeRun, setObserveRun] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const lastStage = useRef<LabStage>(initial.stage);

  const Sim = lab.Simulation;
  const options = lab.prediction.options;
  const correct = options.find((o) => o.correct);
  const predicted = options.find((o) => o.id === predictionId);
  const predictionCorrect = !!predicted?.correct;
  const stageIndex = STAGES.findIndex((s) => s.id === stage);

  const watch = useMemo(() => {
    if (misconceptions?.length) return misconceptions;
    const ids = new Set([...lab.misconceptionIds, ...(predicted?.misconceptionId ? [predicted.misconceptionId] : [])]);
    return [...ids].map((id) => findMisconception(id)?.misconception).filter((m): m is Misconception => !!m);
  }, [misconceptions, lab.misconceptionIds, predicted?.misconceptionId]);
  const focusMc = focus ?? watch[0];

  // Move focus + scroll to the new stage (not on first mount).
  useEffect(() => {
    if (lastStage.current === stage) return; // first mount (and StrictMode re-runs)
    lastStage.current = stage;
    onStageChange?.(stage);
    rootRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    headingRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // If a simulation never reports an observation, offer a way forward after a while.
  useEffect(() => {
    if (stage !== 'observe' || observed) return;
    setStuck(false);
    const t = window.setTimeout(() => setStuck(true), STUCK_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [stage, observed, observeRun]);

  const handleObserved = useCallback(() => setObserved(true), []);
  const noop = useCallback(() => {}, []);
  const handleSimFail = useCallback(() => setSimFailed(true), []);

  function lockIn() {
    if (!predictionId || !confidence) return;
    onPredict?.({ predictionId, predictionCorrect, confidence });
    setStage('observe');
  }

  const canLock = !!predictionId && !!confidence;
  /** Stage headings sit under the lab title (h2) when shown, otherwise directly under the page h1. */
  const H = (showTitle ? 'h3' : 'h2') as 'h2' | 'h3';
  const Sub = (showTitle ? 'h4' : 'h3') as 'h3' | 'h4';
  const confLabel = CONFIDENCE_LEVELS.find((c) => c.value === confidence)?.label.toLowerCase();

  return (
    <section className="rpr-lab" ref={rootRef} aria-label={`Conflict lab: ${lab.title}`}>
      {showTitle && (
        <header className="rpr-lab__title">
          <span className="eyebrow">Conflict lab</span>
          <h2>{lab.title}</h2>
        </header>
      )}
      <Stepper steps={STAGES} current={stageIndex} label="Lab progress" />

      {/* ───────────── PREDICT ───────────── */}
      {stage === 'predict' && (
        <div className="rpr-lab__stage fade-up" key="predict">
          <H ref={headingRef} tabIndex={-1} className="rpr-lab__heading">
            <span className="rpr-lab__heading-icon" aria-hidden="true">
              <IconSparkle size={18} />
            </span>
            Make a prediction
          </H>
          <div className="rpr-lab__setup">
            <RichText text={lab.setup} />
          </div>
          <div className="rpr-lab__predict-grid">
            <div className="rpr-lab__sim">
              <SimBoundary onFail={handleSimFail}>
                <Sim key="predict" mode="predict" onObserved={noop} predictionId={predictionId} />
              </SimBoundary>
            </div>
            <div className="rpr-lab__predict-panel">
              <fieldset className="rpr-lab__fieldset">
                <legend className="rpr-lab__legend">{lab.prediction.prompt}</legend>
                <div className="rpr-lab__options">
                  {options.map((o, i) => (
                    <label key={o.id} className={`rpr-lab__option ${predictionId === o.id ? 'is-selected' : ''}`}>
                      <input
                        type="radio"
                        name={`${lab.id}-prediction`}
                        value={o.id}
                        checked={predictionId === o.id}
                        onChange={() => setPredictionId(o.id)}
                      />
                      <span className="rpr-lab__letter" aria-hidden="true">
                        {predictionId === o.id ? <IconCheck size={14} strokeWidth={3} /> : LETTERS[i]}
                      </span>
                      <span className="rpr-lab__option-text">
                        <RichText text={o.text} />
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className={`rpr-lab__fieldset rpr-lab__conf ${predictionId ? '' : 'is-waiting'}`}>
                <legend className="rpr-lab__legend rpr-lab__legend--sm">How sure are you?</legend>
                <div className="rpr-lab__conf-row">
                  {CONFIDENCE_LEVELS.map((c) => (
                    <label key={c.value} className={`rpr-lab__conf-chip ${confidence === c.value ? 'is-selected' : ''}`} title={c.hint}>
                      <input
                        type="radio"
                        name={`${lab.id}-confidence`}
                        value={c.value}
                        checked={confidence === c.value}
                        onChange={() => setConfidence(c.value)}
                      />
                      <span className="rpr-lab__bars" aria-hidden="true">
                        {[1, 2, 3, 4].map((b) => (
                          <i key={b} className={b <= c.value ? 'on' : ''} />
                        ))}
                      </span>
                      <span>{c.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="rpr-lab__actions">
                <Button size="lg" onClick={lockIn} disabled={!canLock}>
                  Lock in my prediction <IconArrowRight size={18} />
                </Button>
                <p className="rpr-lab__note muted">
                  {!predictionId
                    ? 'Pick what you think will happen. Go with your gut.'
                    : !confidence
                      ? 'One tap: how sure are you?'
                      : "Once it's locked in, it's a real prediction — that's what makes the experiment count."}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ───────────── OBSERVE ───────────── */}
      {stage === 'observe' && (
        <div className="rpr-lab__stage fade-up" key="observe">
          <H ref={headingRef} tabIndex={-1} className="rpr-lab__heading">
            <span className="rpr-lab__heading-icon" aria-hidden="true">
              <IconFlask size={18} />
            </span>
            Run the experiment
          </H>
          {predicted && (
            <p className="rpr-lab__your-pred">
              <span className="rpr-lab__your-pred-tag">Your prediction</span>
              <span className="rpr-lab__your-pred-text">{stripMd(predicted.text)}</span>
            </p>
          )}
          <div className="rpr-lab__instructions">
            <IconEye size={20} />
            <RichText text={lab.observeInstructions} />
          </div>
          <div className="rpr-lab__sim rpr-lab__sim--wide">
            <SimBoundary onFail={handleSimFail}>
              <Sim key={`observe-${observeRun}`} mode="observe" onObserved={handleObserved} predictionId={predictionId} />
            </SimBoundary>
          </div>
          <div className="rpr-lab__actions rpr-lab__actions--split">
            <p className={`rpr-lab__status ${observed ? 'is-done' : ''}`} role="status" aria-live="polite">
              {observed ? (
                <>
                  <IconCheck size={16} strokeWidth={3} /> You saw it happen. Compare it with your prediction when you're ready.
                </>
              ) : simFailed ? (
                'The simulation stopped — you can still continue.'
              ) : (
                'Run the experiment to unlock the next step. Replay it as often as you like.'
              )}
            </p>
            <div className="row">
              {!observed && (stuck || simFailed) && (
                <Button variant="ghost" onClick={() => setStage('confront')}>
                  Continue anyway
                </Button>
              )}
              <Button size="lg" onClick={() => setStage('confront')} disabled={!observed}>
                Compare with my prediction <IconArrowRight size={18} />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ───────────── CONFRONT ───────────── */}
      {stage === 'confront' && predicted && (
        <div className="rpr-lab__stage fade-up" key="confront">
          <div className={`rpr-lab__verdict ${predictionCorrect ? 'is-held' : 'is-surprise'}`}>
            <div className="rpr-lab__burst" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} style={{ '--i': i } as CSSProperties} />
              ))}
              <span className="rpr-lab__burst-core">{predictionCorrect ? <IconCheck size={26} strokeWidth={3} /> : <IconSparkle size={26} />}</span>
            </div>
            <div>
              <span className="eyebrow">{predictionCorrect ? 'Your prediction held' : 'Surprise!'}</span>
              <H ref={headingRef} tabIndex={-1} className="rpr-lab__verdict-title">
                {predictionCorrect ? 'Your prediction held — now let’s make sure the reasoning is solid.' : 'Surprise is where learning starts.'}
              </H>
              {predictionCorrect ? (
                <p className="soft">
                  {confidence && confidence <= 2
                    ? 'You weren’t sure, but your instinct was good. '
                    : 'Nicely predicted. '}
                  A right answer can still rest on a shaky reason — that’s exactly what an ordinary test can’t see. Read why it happened, then put it in your own
                  words.
                </p>
              ) : (
                <p className="soft">
                  Your prediction made sense — it’s what everyday experience suggests, and lots of people predict the same thing. The experiment disagreed, so
                  you’ve just found the exact spot where that idea stops working.
                  {confidence && confidence >= 3 && <> You were {confLabel}, which makes this moment even more valuable: confident ideas are the hardest ones to see.</>}
                </p>
              )}
            </div>
          </div>

          <div className="rpr-lab__compare">
            <div className={`rpr-lab__compare-card rpr-lab__compare-card--you ${predictionCorrect ? 'is-match' : 'is-miss'}`}>
              <span className="rpr-lab__compare-label">You predicted</span>
              <div className="rpr-lab__compare-text">
                <RichText text={predicted.text} />
              </div>
              <span className="rpr-lab__compare-meta">
                {predictionCorrect ? <IconCheck size={14} strokeWidth={3} /> : <IconSparkle size={14} />}
                {predictionCorrect ? 'Matches the result' : 'A surprise'}
                {confLabel && <> · you were {confLabel}</>}
              </span>
            </div>
            <div className="rpr-lab__compare-arrow" aria-hidden="true">
              {predictionCorrect ? '=' : '≠'}
            </div>
            <div className="rpr-lab__compare-card rpr-lab__compare-card--saw">
              <span className="rpr-lab__compare-label">The experiment showed</span>
              <div className="rpr-lab__compare-text">
                <RichText text={correct?.text ?? ''} />
              </div>
              <span className="rpr-lab__compare-meta">
                <IconEye size={14} /> Seen in the experiment
              </span>
            </div>
          </div>

          <Card className="rpr-lab__reveal">
            <Sub className="rpr-lab__reveal-title">
              <IconFlask size={18} /> What happened — and why
            </Sub>
            <RichText text={lab.reveal} />
          </Card>

          <div className="rpr-lab__actions rpr-lab__actions--split">
            <Button
              variant="ghost"
              onClick={() => {
                setObserveRun((n) => n + 1);
                setStage('observe');
              }}
            >
              <IconRefresh size={17} /> Watch it again
            </Button>
            <Button size="lg" onClick={() => setStage('explain')}>
              Explain it in my words <IconArrowRight size={18} />
            </Button>
          </div>
        </div>
      )}

      {/* ───────────── EXPLAIN ───────────── */}
      {stage === 'explain' && predicted && (
        <div className="rpr-lab__stage fade-up" key="explain">
          <H ref={headingRef} tabIndex={-1} className="rpr-lab__heading">
            <span className="rpr-lab__heading-icon" aria-hidden="true">
              <IconSparkle size={18} />
            </span>
            Explain it in your own words
          </H>
          <p className="rpr-lab__recap">
            {predictionCorrect ? (
              <>
                You predicted <strong>{bareText(predicted.text)}</strong> — and that’s what the experiment showed.
              </>
            ) : (
              <>
                You predicted <strong>{bareText(predicted.text)}</strong>; the experiment showed <strong>{bareText(correct?.text ?? '')}</strong>.
              </>
            )}
          </p>
          <ExplainBox
            prompt={lab.explainPrompt}
            watch={watch}
            focus={focusMc}
            evidence={correct ? ensurePeriod(stripMd(correct.text)) : undefined}
            onRevisit={() => setStage('confront')}
            revisitLabel="Re-read what happened"
            doneLabel={completeLabel}
            headingLevel={showTitle ? 4 : 3}
            onDone={(r) =>
              onComplete({
                predictionId: predicted.id,
                predictionCorrect,
                confidence: confidence ?? 2,
                explanation: r.explanation,
                flagged: r.flagged,
              })
            }
          />
          <div className="rpr-lab__back">
            <Button variant="ghost" size="sm" onClick={() => setStage('confront')}>
              <IconArrowLeft size={15} /> Back
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function ensurePeriod(s: string) {
  return /[.!?]$/.test(s) ? s : `${s}.`;
}
