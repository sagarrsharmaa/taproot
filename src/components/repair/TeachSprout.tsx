/**
 * TeachSprout — learning by teaching (protégé effect). Sprout, a curious novice, holds the
 * misconception; the learner explains until Sprout has every key idea. Sprout grows as
 * key ideas are covered. Claude powers the dialogue when available; otherwise the offline
 * engine in src/ai answers (the badge says which).
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react';
import { aiAvailable, sproutOpening, sproutReply } from '../../ai';
import type { AiSource, SproutContext, SproutResult, SproutTurn } from '../../ai/types';
import type { Domain, Misconception } from '../../content/schema';
import { Button, Pill, RichText } from '../ui';
import SproutAvatar, { GROWTH_LABELS, SproutMini, type SproutExpression, type SproutGrowth } from './SproutAvatar';
import { IconArrowRight, IconCheck, IconLeaf, IconRefresh, IconSend, IconSparkle } from './icons';
import { scrollBehavior } from './motion';
import './teach-sprout.css';

export interface TeachSproutResult {
  turns: SproutTurn[];
  source: AiSource;
  coveredKeyIdeas: string[];
}

interface TeachSproutProps {
  domain: Domain;
  misconception: Misconception;
  /** What the learner predicted / wrote in the lab, for continuity. */
  labSummary?: string;
  onComplete: (r: TeachSproutResult) => void;
  /** Optional escape hatch ("I'll teach Sprout later"), shown after a couple of turns. */
  onSkip?: () => void;
  completeLabel?: string;
}

interface Msg extends SproutTurn {
  id: number;
  /** Key idea ids newly covered by the learner message this Sprout reply answered. */
  newIdeas?: string[];
}

const MIN_THINK_MS = 650;

export default function TeachSprout({ domain, misconception, labSummary, onComplete, onSkip, completeLabel = 'Finish' }: TeachSproutProps) {
  const ctx: SproutContext = useMemo(() => ({ domain, misconception, labSummary }), [domain, misconception, labSummary]);
  const [msgs, setMsgs] = useState<Msg[]>(() => [{ id: 0, role: 'sprout', text: sproutOpening(ctx) }]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [covered, setCovered] = useState<string[]>([]);
  const [growth, setGrowth] = useState<SproutGrowth>(0);
  const [expression, setExpression] = useState<SproutExpression>('curious');
  const [source, setSource] = useState<AiSource>(() => (aiAvailable() ? 'claude' : 'offline'));
  const [understood, setUnderstood] = useState(false);
  const [announce, setAnnounce] = useState('');
  const nextId = useRef(1);
  const relaxTimer = useRef<number | undefined>(undefined);
  const alive = useRef(true);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  const keyIdeas = misconception.keyIdeas;
  const learnerTurns = msgs.filter((m) => m.role === 'learner').length;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      window.clearTimeout(relaxTimer.current);
    };
  }, []);

  // Keep the newest message in view (inside the log on desktop; the page on mobile).
  useEffect(() => {
    const log = logRef.current;
    if (!log) return;
    const last = log.querySelector('.rpr-ts__msg:last-child, .rpr-ts__typing');
    if (log.scrollHeight > log.clientHeight + 4) log.scrollTop = log.scrollHeight;
    else if (msgs.length > 1 && last instanceof HTMLElement) last.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() });
  }, [msgs.length, pending]);

  useEffect(() => {
    if (understood) doneRef.current?.focus();
  }, [understood]);

  async function send(text: string) {
    const learnerText = text.trim();
    if (!learnerText || pending || understood) return;
    const history: SproutTurn[] = msgs.map(({ role, text: t }) => ({ role, text: t }));
    const learnerMsg: Msg = { id: nextId.current++, role: 'learner', text: learnerText };
    setMsgs((m) => [...m, learnerMsg]);
    setDraft('');
    setError(null);
    setPending(true);
    const started = performance.now();
    let result: SproutResult;
    try {
      result = await sproutReply(ctx, history, learnerText);
    } catch {
      if (!alive.current) return;
      setMsgs((m) => m.filter((x) => x.id !== learnerMsg.id));
      setDraft(learnerText);
      setPending(false);
      setError('Sprout couldn’t hear that one. Your message is back in the box — try sending it again.');
      return;
    }
    const wait = MIN_THINK_MS - (performance.now() - started);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (!alive.current) return;

    const valid = new Set(keyIdeas.map((k) => k.id));
    const nextCovered = [...new Set([...covered, ...result.coveredKeyIdeas])].filter((id) => valid.has(id));
    const fresh = nextCovered.filter((id) => !covered.includes(id));
    const nextGrowth = Math.max(growth, Math.min(4, result.growth)) as SproutGrowth;

    window.clearTimeout(relaxTimer.current);
    setMsgs((m) => [...m, { id: nextId.current++, role: 'sprout', text: result.reply, newIdeas: fresh }]);
    setCovered(nextCovered);
    setGrowth(result.understood ? 4 : nextGrowth);
    setSource(result.source);
    // delighted = an idea landed · curious = Sprout agrees but questions the evidence · confused = nothing new landed yet
    setExpression(result.understood || fresh.length ? 'delighted' : result.misconceptionDetected ? 'curious' : 'confused');
    setPending(false);
    if (fresh.length) {
      const names = keyIdeas.filter((k) => fresh.includes(k.id)).map((k) => k.statement);
      setAnnounce(`New idea taught: ${names.join('; ')}. ${nextCovered.length} of ${keyIdeas.length} ideas covered.`);
    }
    if (result.understood) {
      setUnderstood(true);
    } else {
      requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
      // Let a delighted face relax back to curious after a moment.
      if (fresh.length) {
        relaxTimer.current = window.setTimeout(() => alive.current && setExpression((e) => (e === 'delighted' ? 'curious' : e)), 2600);
      }
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(draft);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send(draft);
    }
  }

  const isClaude = source === 'claude';

  return (
    <section className={`rpr-ts ${understood ? 'is-understood' : ''}`} aria-label="Teach Sprout">
      <aside className="rpr-ts__side">
        <div className="rpr-ts__stage">
          <SproutAvatar growth={growth} expression={expression} thinking={pending} size={176} className="rpr-ts__avatar" />
          {understood && (
            <div className="rpr-ts__confetti" aria-hidden="true">
              {Array.from({ length: 14 }, (_, i) => (
                <i key={i} style={{ '--i': i } as CSSProperties} />
              ))}
            </div>
          )}
        </div>
        <p className="rpr-ts__growth-label">
          <IconLeaf size={15} /> Sprout is {GROWTH_LABELS[growth]}
        </p>

        <div className="rpr-ts__ideas">
          <div className="rpr-ts__ideas-head">
            <h2 className="rpr-ts__ideas-title">
              {understood ? 'Sprout has every idea' : `Sprout needs ${keyIdeas.length} idea${keyIdeas.length === 1 ? '' : 's'}`}
            </h2>
            <span
              className="rpr-ts__dots"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={keyIdeas.length}
              aria-valuenow={covered.length}
              aria-label="Key ideas taught"
              aria-valuetext={`${covered.length} of ${keyIdeas.length} ideas taught`}
            >
              {keyIdeas.map((k) => (
                <i key={k.id} className={covered.includes(k.id) ? 'on' : ''} />
              ))}
            </span>
          </div>
          <ol className="rpr-ts__idea-list">
            {keyIdeas.map((k, i) => {
              const on = covered.includes(k.id);
              return (
                <li key={k.id} className={on ? 'is-on' : ''}>
                  <span className="rpr-ts__idea-mark" aria-hidden="true">
                    {on ? <IconCheck size={13} strokeWidth={3.2} /> : i + 1}
                  </span>
                  {on ? <span>{k.statement}</span> : <span className="rpr-ts__idea-locked">Idea {i + 1} — not taught yet</span>}
                </li>
              );
            })}
          </ol>
        </div>
      </aside>

      <div className="rpr-ts__chat">
        <header className="rpr-ts__chat-head">
          <div>
            <h2 className="rpr-ts__chat-title">Teach Sprout</h2>
            <p className="rpr-ts__chat-sub muted">Sprout believes the everyday idea. Explain it like you would to a curious younger friend.</p>
          </div>
          <span
            title={
              isClaude
                ? 'Sprout’s replies come from Claude, using the API key saved in this browser.'
                : 'Sprout is running on Taproot’s built-in offline engine — nothing leaves your browser.'
            }
          >
            <Pill color={isClaude ? 'var(--c-false-positive)' : 'var(--c-gap)'}>
              {isClaude ? <IconSparkle size={12} /> : <span className="rpr-ts__offline-dot" aria-hidden="true" />}
              {isClaude ? 'Claude' : 'Offline'}
            </Pill>
          </span>
        </header>

        <div className="rpr-ts__log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversation with Sprout">
          {msgs.map((m) =>
            m.role === 'sprout' ? (
              <div key={m.id} className="rpr-ts__msg rpr-ts__msg--sprout">
                <SproutMini />
                <div className="rpr-ts__bubble">
                  <span className="sr-only">Sprout: </span>
                  <RichText text={m.text} />
                  {m.newIdeas && m.newIdeas.length > 0 && (
                    <span className="rpr-ts__gained">
                      <IconLeaf size={13} /> +{m.newIdeas.length} idea{m.newIdeas.length === 1 ? '' : 's'} taught
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div key={m.id} className="rpr-ts__msg rpr-ts__msg--learner">
                <div className="rpr-ts__bubble">
                  <span className="sr-only">You: </span>
                  {m.text}
                </div>
              </div>
            ),
          )}
          {pending && (
            <div className="rpr-ts__typing" role="status">
              <span className="sr-only">Sprout is thinking…</span>
              <SproutMini />
              <div className="rpr-ts__bubble rpr-ts__bubble--typing">
                <i />
                <i />
                <i />
              </div>
            </div>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>

        {error && (
          <p className="rpr-ts__error" role="alert">
            <IconRefresh size={15} /> {error}
          </p>
        )}

        {understood ? (
          <div className="rpr-ts__done fade-up" ref={doneRef} tabIndex={-1}>
            <div>
              <strong className="rpr-ts__done-title">Sprout gets it — and it bloomed!</strong>
              <p className="soft">
                You taught all {keyIdeas.length} key idea{keyIdeas.length === 1 ? '' : 's'}. Explaining an idea to someone else is one of the strongest ways to
                make it your own.
              </p>
            </div>
            <Button size="lg" onClick={() => onComplete({ turns: msgs.map(({ role, text }) => ({ role, text })), source, coveredKeyIdeas: covered })}>
              {completeLabel} <IconArrowRight size={18} />
            </Button>
          </div>
        ) : (
          <form className="rpr-ts__form" onSubmit={onSubmit}>
            <label htmlFor="rpr-ts-input" className="sr-only">
              Your explanation for Sprout
            </label>
            <textarea
              id="rpr-ts-input"
              ref={inputRef}
              className="rpr-ts__input"
              rows={2}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={learnerTurns === 0 ? 'Start teaching Sprout what really happens, and why…' : 'Reply to Sprout…'}
              aria-describedby="rpr-ts-help"
            />
            <Button type="submit" className="rpr-ts__send" disabled={!draft.trim() || pending} aria-label="Send to Sprout">
              <IconSend size={18} />
              <span className="rpr-ts__send-text">Send</span>
            </Button>
            <p id="rpr-ts-help" className="rpr-ts__help muted">
              <kbd>Enter</kbd> to send · <kbd>Shift</kbd>+<kbd>Enter</kbd> for a new line
              {onSkip && learnerTurns >= 2 && (
                <>
                  {' · '}
                  <button type="button" className="rpr-ts__skip" onClick={onSkip}>
                    I’ll teach Sprout later
                  </button>
                </>
              )}
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
