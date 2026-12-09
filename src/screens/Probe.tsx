/**
 * /diagnose/:domainId — the three-tier diagnostic probe.
 *
 * Flow: intro → [question → warm acknowledgement]* → "Tracing your roots…" → /report/:id
 *
 * - Items come from the engine's adaptive `session.nextItem()`; every response goes
 *   through `session.record()`.
 * - NO correctness feedback is shown during the probe (it would bias later answers).
 * - In-progress responses live in sessionStorage; a refresh rebuilds the session by
 *   replaying `record()` with the same seed, so selection stays deterministic.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DOMAINS, getDomain } from '../content';
import type { Domain, Item } from '../content/schema';
import { createSession, probeItems } from '../engine';
import type { DiagnosticSession, ItemResponse, SessionProgress } from '../engine/types';
import ThreeTierItem from '../components/ThreeTierItem';
import { Button, ButtonLink, Card, DOMAIN_COLOR, useDocumentTitle } from '../components/ui';
import ProbeHeader from '../components/probe/ProbeHeader';
import ProbeIntro from '../components/probe/ProbeIntro';
import ProbeAck, { ackFor, type AckMessage } from '../components/probe/ProbeAck';
import TracingRoots from '../components/probe/TracingRoots';
import {
  clearProbe,
  DEFAULT_MAX_ITEMS,
  loadProbe,
  newSeed,
  saveProbe,
  validResponses,
} from '../components/probe/probeStorage';
import { newId, saveSession, type SavedSession } from '../state/store';
import './probe.css';

/** How long the warm acknowledgement stays up between questions. */
const ACK_MS = 950;
/** Shorter acknowledgement before the final "tracing" step. */
const ACK_LAST_MS = 550;
/** Minimum duration of the "Tracing your roots…" interstitial. */
const TRACE_MS = 1200;

type Phase =
  | { kind: 'intro' }
  | { kind: 'resuming' }
  | { kind: 'question'; item: Item }
  | { kind: 'ack'; message: AckMessage }
  | { kind: 'tracing' }
  | { kind: 'empty' }
  | { kind: 'error' };

export default function Probe() {
  const { domainId = '' } = useParams();
  const domain = getDomain(domainId);
  if (!domain) return <UnknownDomain id={domainId} />;
  // Keyed so switching domains fully resets the probe state.
  return <ProbeRun key={domain.id} domain={domain} />;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function safeProgress(s: DiagnosticSession, fallbackMax: number): SessionProgress {
  const p = s.progress();
  const max = Number.isFinite(p.max) && p.max > 0 ? p.max : fallbackMax;
  const certainty = Number.isFinite(p.certainty) ? Math.max(0, Math.min(1, p.certainty)) : 0;
  return { answered: s.responses.length, max, certainty };
}

/** Next adaptive item, or null when the probe is done (with defensive guards). */
function computeNext(s: DiagnosticSession): Item | null {
  const p = s.progress();
  if (p.max > 0 && s.responses.length >= p.max) return null;
  const next = s.nextItem();
  if (!next) return null;
  if (s.responses.some((r) => r.itemId === next.id)) return null;
  return next;
}

function ProbeRun({ domain }: { domain: Domain }) {
  const navigate = useNavigate();
  const totalItems = probeItems(domain).length;
  const maxGuess = Math.max(1, Math.min(DEFAULT_MAX_ITEMS, totalItems));

  const sessionRef = useRef<DiagnosticSession | null>(null);
  const metaRef = useRef<{ seed: number; startedAt: number } | null>(null);
  const timers = useRef<number[]>([]);
  const finishingRef = useRef(false);
  const questionHeadingRef = useRef<HTMLHeadingElement>(null);

  const [phase, setPhase] = useState<Phase>(() =>
    loadProbe(domain.id) ? { kind: 'resuming' } : totalItems === 0 ? { kind: 'empty' } : { kind: 'intro' },
  );
  const [progress, setProgress] = useState<SessionProgress>({ answered: 0, max: maxGuess, certainty: 0 });
  const [resumedCount, setResumedCount] = useState(0);
  const [starting, setStarting] = useState(false);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  const clearTimers = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);

  // Cancel pending work on unmount (also runs on StrictMode's simulated remount).
  useEffect(
    () => () => {
      clearTimers();
      finishingRef.current = false;
    },
    [clearTimers],
  );

  // Tab title while probing.
  useEffect(() => {
    const prev = document.title;
    document.title = `${domain.name} probe · Taproot`;
    return () => {
      document.title = prev;
    };
  }, [domain.name]);

  const persist = useCallback(() => {
    const s = sessionRef.current;
    const m = metaRef.current;
    if (!s || !m) return;
    saveProbe({ v: 1, domainId: domain.id, seed: m.seed, startedAt: m.startedAt, responses: [...s.responses] });
  }, [domain.id]);

  const fail = useCallback(() => {
    finishingRef.current = false;
    setStarting(false);
    setPhase({ kind: 'error' });
  }, []);

  const finish = useCallback(
    (s: DiagnosticSession) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      setPhase({ kind: 'tracing' });
      const t0 = performance.now();
      // Let the interstitial paint before the (potentially heavy) diagnosis runs.
      later(() => {
        try {
          const saved: SavedSession = {
            id: newId(),
            domainId: domain.id,
            createdAt: Date.now(),
            responses: [...s.responses],
            diagnosis: s.diagnosis(),
            repairs: {},
          };
          saveSession(saved);
          clearProbe(domain.id);
          const wait = Math.max(0, TRACE_MS - (performance.now() - t0));
          later(() => navigate(`/report/${saved.id}`, { replace: true }), wait);
        } catch {
          fail();
        }
      }, 80);
    },
    [domain.id, fail, later, navigate],
  );

  /** Rebuild the engine session from sessionStorage (refresh / "try again"). */
  const resume = useCallback(() => {
    const stored = loadProbe(domain.id);
    if (!stored) {
      setPhase(totalItems === 0 ? { kind: 'empty' } : { kind: 'intro' });
      return;
    }
    later(() => {
      try {
        const responses = validResponses(domain, stored.responses);
        const s = createSession(domain, { seed: stored.seed });
        for (const r of responses) s.record(r);
        sessionRef.current = s;
        metaRef.current = { seed: stored.seed, startedAt: stored.startedAt };
        persist();
        setResumedCount(responses.length);
        setProgress(safeProgress(s, maxGuess));
        const next = computeNext(s);
        if (next) setPhase({ kind: 'question', item: next });
        else if (responses.length > 0) finish(s);
        else {
          clearProbe(domain.id);
          setPhase({ kind: 'empty' });
        }
      } catch {
        fail();
      }
    }, 20);
  }, [domain, fail, finish, later, maxGuess, persist, totalItems]);

  // Resume an in-progress probe after a refresh.
  useEffect(() => {
    if (phase.kind === 'resuming') resume();
    // Only on mount: `phase` is read from the initial state on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = () => {
    setStarting(true);
    later(() => {
      try {
        const seed = newSeed();
        const s = createSession(domain, { seed });
        sessionRef.current = s;
        metaRef.current = { seed, startedAt: Date.now() };
        persist();
        const next = computeNext(s);
        setProgress(safeProgress(s, maxGuess));
        if (next) setPhase({ kind: 'question', item: next });
        else {
          clearProbe(domain.id);
          setPhase({ kind: 'empty' });
        }
        setStarting(false);
      } catch {
        fail();
      }
    }, 30);
  };

  const handleSubmit = (response: ItemResponse) => {
    const s = sessionRef.current;
    if (!s || phase.kind !== 'question') return;
    try {
      s.record(response);
    } catch {
      fail();
      return;
    }
    persist();
    const answered = s.responses.length;
    const shownAt = performance.now();
    setResumedCount(0);
    setProgress((p) => ({ ...p, answered }));
    setPhase({ kind: 'ack', message: ackFor(answered, progress.max, response.confidence) });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    // The acknowledgement masks the engine's adaptive selection work.
    later(() => {
      let next: Item | null;
      try {
        next = computeNext(s);
        setProgress(safeProgress(s, maxGuess));
      } catch {
        fail();
        return;
      }
      const elapsed = performance.now() - shownAt;
      if (next) {
        const item = next;
        later(() => setPhase({ kind: 'question', item }), Math.max(0, ACK_MS - elapsed));
      } else {
        later(() => finish(s), Math.max(0, ACK_LAST_MS - elapsed));
      }
    }, 60);
  };

  const restart = () => {
    clearTimers();
    finishingRef.current = false;
    clearProbe(domain.id);
    sessionRef.current = null;
    metaRef.current = null;
    setResumedCount(0);
    setStarting(false);
    setProgress({ answered: 0, max: maxGuess, certainty: 0 });
    setPhase(totalItems === 0 ? { kind: 'empty' } : { kind: 'intro' });
    window.scrollTo({ top: 0 });
  };

  // Move focus to the new question for keyboard and screen-reader users.
  const currentItemId = phase.kind === 'question' ? phase.item.id : null;
  useEffect(() => {
    if (!currentItemId) return;
    window.scrollTo({ top: 0 });
    questionHeadingRef.current?.focus({ preventScroll: true });
  }, [currentItemId]);

  const running = phase.kind === 'question' || phase.kind === 'ack' || phase.kind === 'tracing' || phase.kind === 'error';
  const accent = DOMAIN_COLOR[domain.id] ?? domain.color;

  return (
    <div className="pb-page container" style={{ '--pb-accent': accent } as React.CSSProperties}>
      {phase.kind === 'intro' && <ProbeIntro domain={domain} maxItems={maxGuess} onStart={start} busy={starting} />}

      {phase.kind === 'resuming' && (
        <>
          <h1 className="sr-only">{domain.name} probe</h1>
          <p className="pb-resuming" role="status">
            Picking up where you left off…
          </p>
        </>
      )}

      {phase.kind === 'empty' && (
        <Card className="pb-notice fade-up">
          <span className="pb-notice__emoji" aria-hidden="true">
            {domain.emoji}
          </span>
          <div className="eyebrow">Still growing</div>
          <h1 className="pb-notice__title">{domain.name} questions are still being written.</h1>
          <p className="soft">Check back soon — or dig into another subject in the meantime.</p>
          <div className="row">
            <ButtonLink to="/diagnose">Choose another subject</ButtonLink>
          </div>
        </Card>
      )}

      {running && (
        <>
          <ProbeHeader domain={domain} progress={progress} onRestart={restart} canRestart={phase.kind !== 'tracing'} />

          {resumedCount > 0 && phase.kind === 'question' && (
            <div className="pb-welcome fade-up" role="status">
              <strong>Welcome back.</strong> Your {resumedCount} {resumedCount === 1 ? 'answer was' : 'answers were'} kept —
              picking up where you left off.
            </div>
          )}

          {phase.kind === 'question' && (
            <div className="pb-question">
              <h2 className="sr-only" tabIndex={-1} ref={questionHeadingRef}>
                Question {progress.answered + 1} of up to {progress.max}
              </h2>
              <ThreeTierItem
                key={phase.item.id}
                item={phase.item}
                domain={domain}
                index={progress.answered + 1}
                total={progress.max}
                submitLabel={progress.answered + 1 >= progress.max ? 'Submit & trace my roots' : 'Submit answer'}
                onSubmit={handleSubmit}
              />
              <p className="pb-question__foot">
                <span aria-hidden="true">🔒</span> No right or wrong is shown until the end — just answer as you really think.
              </p>
            </div>
          )}

          {phase.kind === 'ack' && <ProbeAck message={phase.message} />}

          {phase.kind === 'tracing' && <TracingRoots answered={progress.answered} />}

          {phase.kind === 'error' && (
            <Card className="pb-notice fade-up" role="alert">
              <div className="eyebrow">A tangle in the roots</div>
              <h2 className="pb-notice__title">Something went wrong on our side.</h2>
              <p className="soft">
                Your answers so far are saved in this browser. Try again to pick up where you left off, or start fresh.
              </p>
              <div className="row">
                <Button onClick={resume}>Try again</Button>
                <Button variant="secondary" onClick={restart}>
                  Start over
                </Button>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function UnknownDomain({ id }: { id: string }) {
  useDocumentTitle('Subject not found · Taproot');
  return (
    <div className="pb-page container">
      <Card className="pb-notice fade-up">
        <span className="pb-notice__emoji" aria-hidden="true">
          🌱
        </span>
        <div className="eyebrow">No roots here</div>
        <h1 className="pb-notice__title">
          We couldn't find a subject called <span className="pb-notice__id">“{id || 'nothing'}”</span>.
        </h1>
        <p className="soft">Taproot currently digs into three subjects. Pick one to start your probe:</p>
        <ul className="pb-notice__list">
          {DOMAINS.map((d) => (
            <li key={d.id}>
              <Link
                to={`/diagnose/${d.id}`}
                className="pb-notice__domain"
                style={{ '--pb-accent': DOMAIN_COLOR[d.id] ?? d.color } as React.CSSProperties}
              >
                <span className="pb-notice__domain-emoji" aria-hidden="true">
                  {d.emoji}
                </span>
                <span>
                  <span className="pb-notice__domain-name">{d.name}</span>
                  <span className="pb-notice__domain-subject">{d.subject}</span>
                </span>
                <span className="pb-notice__arrow" aria-hidden="true">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
