/**
 * Repair — /repair/:sessionId/:misconceptionId
 * Conceptual-change repair of one root: intro → Conflict Lab (POE) → bridging analogy →
 * transfer check on fresh three-tier items → teach-back with Sprout → done.
 * Progress is persisted to the saved session at every milestone (updateRepair).
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { findMisconception } from '../content';
import type { Domain, Item, Misconception } from '../content/schema';
import type { ItemResponse } from '../engine/types';
import { getLab } from '../labs/registry';
import type { LabDefinition } from '../labs/types';
import { getSession, updateRepair, type RepairRecord, type SavedSession } from '../state/store';
import { Button, ButtonLink, Card, DOMAIN_COLOR, Pill, useDocumentTitle } from '../components/ui';
import BridgeCard, { type LabRecap } from '../components/repair/BridgeCard';
import ExplainBox from '../components/repair/ExplainBox';
import LabRunner from '../components/repair/LabRunner';
import Regrowth from '../components/repair/Regrowth';
import SproutAvatar from '../components/repair/SproutAvatar';
import Stepper, { type StepDef } from '../components/repair/Stepper';
import TeachSprout from '../components/repair/TeachSprout';
import TransferCheck, { type TransferOutcome } from '../components/repair/TransferCheck';
import { bareText, pickTransferItems } from '../components/repair/checks';
import { scrollBehavior } from '../components/repair/motion';
import {
  IconArrowLeft,
  IconArrowRight,
  IconBridge,
  IconChat,
  IconCheck,
  IconEye,
  IconFlask,
  IconLeaf,
  IconPencil,
  IconRefresh,
  IconSparkle,
} from '../components/repair/icons';
import '../components/repair/repair.css';

type Phase = 'intro' | 'lab' | 'bridge' | 'explain' | 'check' | 'teach' | 'done';

export default function Repair() {
  const { sessionId, misconceptionId } = useParams();
  const found = useMemo(() => (misconceptionId ? findMisconception(misconceptionId) : undefined), [misconceptionId]);
  const [session, setSession] = useState<SavedSession | undefined>(() => getSession(sessionId));

  useEffect(() => {
    setSession(getSession(sessionId));
  }, [sessionId]);

  // A root from another subject can't be repaired against this diagnosis (stale or hand-edited link).
  const mismatch = !!session && !!found && found.domain.id !== session.domainId;
  // Subject only: the misconception's name stays out of the tab title so it can't spoil the lab's prediction.
  useDocumentTitle(session && found && !mismatch ? `Repairing a root · ${found.domain.name} · Taproot` : 'Repair not found · Taproot');
  if (!session || !found || mismatch)
    return <RepairFallback sessionMissing={!session} mismatch={mismatch} sessionId={session?.id} misconception={found?.misconception} />;

  return (
    <RepairFlow
      key={`${session.id}/${found.misconception.id}`}
      session={session}
      onSession={setSession}
      domain={found.domain}
      misconception={found.misconception}
    />
  );
}

/* ───────────────────────────── flow ───────────────────────────── */

function resumePhase(rec: RepairRecord | undefined, lab: LabDefinition | undefined): Phase {
  if (!rec) return 'intro';
  if (rec.completedAt) return 'done';
  if (rec.transferPassed) return 'teach';
  // A fresh question that didn't land yet: resume at the bridge, so there's a clear path to try again.
  if (rec.transferPassed === false) return 'bridge';
  // Resume at the bridge: with a lab it leads to the check; without one, to the (prefilled) explain step.
  if (rec.explanation) return 'bridge';
  // A prediction was locked in but the lab not finished (back/forward, refresh): reopen the experiment.
  if (lab && rec.predictionId && lab.prediction.options.some((o) => o.id === rec.predictionId)) return 'lab';
  return 'intro';
}

interface FlowProps {
  session: SavedSession;
  onSession: (s: SavedSession) => void;
  domain: Domain;
  misconception: Misconception;
}

function RepairFlow({ session, onSession, domain, misconception }: FlowProps) {
  const lab = getLab(misconception.labId);
  const record: RepairRecord | undefined = session.repairs?.[misconception.id];
  const [phase, setPhase] = useState<Phase>(() => resumePhase(record, lab));
  const lastPhase = useRef<Phase>(phase);
  const [resumed, setResumed] = useState(() => phase !== 'intro');
  const [labRun, setLabRun] = useState(0);
  /** Only the first, resumed lab run reopens the locked-in prediction; any fresh run starts at Predict. */
  const [labResume, setLabResume] = useState(() => (phase === 'lab' && record?.predictionId ? { predictionId: record.predictionId } : undefined));
  const topRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Transfer check state
  const pool = useMemo(
    () => pickTransferItems(domain, misconception, session.responses.map((r) => r.itemId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [domain, misconception, session.id],
  );
  const [attempt, setAttempt] = useState(0);
  const [attemptItems, setAttemptItems] = useState<Item[]>([]);
  const [checkOutcome, setCheckOutcome] = useState<TransferOutcome[] | null>(null);
  const usedIds = useRef<Set<string>>(new Set());
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);

  const steps: StepDef[] = lab
    ? [
        { id: 'lab', label: 'Test the idea' },
        { id: 'bridge', label: 'Bridge' },
        { id: 'check', label: 'Fresh question' },
        { id: 'teach', label: 'Teach Sprout' },
      ]
    : [
        { id: 'bridge', label: 'Bridge' },
        { id: 'explain', label: 'Explain' },
        { id: 'check', label: 'Fresh question' },
        { id: 'teach', label: 'Teach Sprout' },
      ];
  const stepIndex = phase === 'intro' ? 0 : phase === 'done' ? steps.length : Math.max(0, steps.findIndex((s) => s.id === phase));
  const revealed = !(phase === 'intro' || phase === 'lab');

  function persist(patch: Omit<RepairRecord, 'misconceptionId'>) {
    const s = updateRepair(session.id, { misconceptionId: misconception.id, ...patch });
    if (s) onSession(s);
  }

  // Scroll to top + focus the heading on phase change (not on first render).
  useEffect(() => {
    if (lastPhase.current === phase) return; // first mount (and StrictMode re-runs)
    lastPhase.current = phase;
    topRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    headingRef.current?.focus({ preventScroll: true });
  }, [phase]);

  // The check's last "See how it went" button disappears with the questions: bring the outcome card
  // into view from its top and move focus to its heading (keyboard and screen-reader users).
  useEffect(() => {
    if (!checkOutcome) return;
    topRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    resultHeadingRef.current?.focus({ preventScroll: true });
  }, [checkOutcome]);

  function go(p: Phase) {
    setResumed(false);
    setLabResume(undefined);
    setPhase(p);
  }

  function startCheck(retry = false) {
    let items: Item[];
    if (!retry) {
      usedIds.current = new Set();
      // Prefer questions this learner hasn't already answered in an earlier visit.
      const answered = new Set((getSession(session.id)?.repairs?.[misconception.id]?.transferResponses ?? []).map((r) => r.itemId));
      const unseen = pool.filter((it) => !answered.has(it.id));
      const src = unseen.length ? unseen : pool;
      items = src.slice(0, src.length >= 3 ? 2 : 1);
    } else {
      const unused = pool.filter((it) => !usedIds.current.has(it.id));
      items = unused.length ? [unused[0]] : pool.length ? [pool[attempt % pool.length]] : [];
    }
    items.forEach((it) => usedIds.current.add(it.id));
    setAttemptItems(items);
    setCheckOutcome(null);
    setAttempt((a) => (retry ? a + 1 : 0));
    if (phase === 'check') {
      // already on this phase: the effect won't fire, so bring the new question into view
      topRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    }
    go('check');
  }

  function onTransferResponse(o: TransferOutcome) {
    const prev = getSession(session.id)?.repairs?.[misconception.id]?.transferResponses ?? [];
    persist({ transferResponses: [...prev, o.response] });
  }

  function onTransferFinish(outcomes: TransferOutcome[]) {
    const passed = outcomes.length > 0 && outcomes.every((o) => o.grade.passed);
    persist({ transferPassed: passed });
    setCheckOutcome(outcomes);
  }

  function finish(taught: boolean) {
    persist(taught ? { taughtSprout: true, completedAt: Date.now() } : { completedAt: Date.now() });
    go('done');
  }

  function startOver() {
    setLabRun((n) => n + 1);
    setCheckOutcome(null);
    setAttempt(0);
    go('intro');
  }

  const labRecap: LabRecap | undefined = useMemo(() => {
    if (!lab || !record?.predictionId) return undefined;
    const pred = lab.prediction.options.find((o) => o.id === record.predictionId);
    const actual = lab.prediction.options.find((o) => o.correct);
    if (!pred || !actual) return undefined;
    return { predicted: pred.text, actual: actual.text, correct: pred.correct };
  }, [lab, record?.predictionId]);

  const labSummary = useMemo(() => {
    const parts: string[] = [];
    if (labRecap) {
      parts.push(
        `In the lab the learner predicted "${bareText(labRecap.predicted)}" (${labRecap.correct ? 'correct' : 'a common, sensible wrong prediction'}); the experiment showed "${bareText(labRecap.actual)}".`,
      );
    }
    if (record?.explanation) parts.push(`Their own explanation afterwards: "${record.explanation}"`);
    return parts.join(' ') || undefined;
  }, [labRecap, record?.explanation]);

  const accent = DOMAIN_COLOR[domain.id] ?? 'var(--leaf)';

  return (
    <div className="rpr-flow" style={{ '--rpr-accent': accent } as CSSProperties}>
      <div className="container">
        <div className="rpr-flow__top" ref={topRef}>
          <Link to={`/report/${session.id}`} className="rpr-flow__back">
            <IconArrowLeft size={16} /> Your report
          </Link>
          <div className="rpr-flow__trail">
            <Stepper variant="trail" steps={steps} current={stepIndex} label="Repair progress" />
          </div>
        </div>

        <header className="rpr-flow__head">
          <div className="rpr-flow__eyebrow">
            <Pill color={accent}>
              <span aria-hidden="true">{domain.emoji}</span> {domain.name}
            </Pill>
            <span className="eyebrow">Repairing a root</span>
          </div>
          <h1 ref={headingRef} tabIndex={-1} className="rpr-flow__title">
            {phase === 'done' ? misconception.name : revealed ? misconception.name : lab ? 'Let’s test an idea' : 'Let’s look closely at an idea'}
          </h1>
        </header>

        {resumed && phase !== 'intro' && (
          <div className="rpr-flow__resume fade-up" role="status">
            <IconLeaf size={18} />
            <span>
              {phase !== 'done'
                ? 'Welcome back — we kept your progress and picked up where you left off.'
                : record?.transferPassed
                  ? 'You’ve already repaired this root. Here’s your summary.'
                  : 'Welcome back — here’s where this repair stands. Everything you did is saved.'}
            </span>
            <Button variant="ghost" size="sm" onClick={startOver}>
              <IconRefresh size={15} /> {phase !== 'done' ? 'Start over' : record?.transferPassed ? 'Repair it again' : 'Try it again'}
            </Button>
          </div>
        )}

        {/* ── INTRO ── */}
        {phase === 'intro' && (
          <section className="rpr-intro fade-up" aria-label="Introduction">
            <div className="rpr-intro__text">
              <p className="rpr-intro__lead">
                {lab
                  ? 'Somewhere under your answers is an idea that works most of the time — and then quietly breaks. Instead of telling you which one, let’s put it to the test.'
                  : 'Some ideas work perfectly in everyday life and then quietly break in specific cases. Let’s look at one together: where it comes from, where it stops working, and what works better.'}
              </p>
              <ol className="rpr-intro__steps">
                {(lab
                  ? [
                      { icon: <IconSparkle size={18} />, t: 'Predict', d: 'Commit to what you think will happen.' },
                      { icon: <IconFlask size={18} />, t: 'Experiment', d: 'Run it yourself and watch closely.' },
                      { icon: <IconBridge size={18} />, t: 'Make sense of it', d: 'Explain it, then connect it to what you know.' },
                      { icon: <IconChat size={18} />, t: 'Teach Sprout', d: 'The best test of an idea: teach it.' },
                    ]
                  : [
                      { icon: <IconBridge size={18} />, t: 'Bridge', d: 'Start from an intuition you already trust.' },
                      { icon: <IconPencil size={18} />, t: 'Explain', d: 'Put the idea into your own words.' },
                      { icon: <IconEye size={18} />, t: 'Fresh question', d: 'Try it in a new situation.' },
                      { icon: <IconChat size={18} />, t: 'Teach Sprout', d: 'The best test of an idea: teach it.' },
                    ]
                ).map((s, i) => (
                  <li key={s.t} style={{ animationDelay: `${120 + i * 80}ms` }}>
                    <span className="rpr-intro__step-icon" aria-hidden="true">
                      {s.icon}
                    </span>
                    <span>
                      <strong>{s.t}</strong>
                      <span className="soft">{s.d}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="rpr-intro__cta">
                <Button size="lg" onClick={() => go(lab ? 'lab' : 'bridge')}>
                  {lab ? 'Start the experiment' : 'Let’s begin'} <IconArrowRight size={18} />
                </Button>
                <span className="muted">About {lab ? 8 : 6} minutes · nothing here is graded</span>
              </div>
            </div>
            <div className="rpr-intro__sprout" aria-hidden="true">
              <div className="rpr-intro__speech">I’m Sprout! I’ll need your help at the end.</div>
              <SproutAvatar growth={0} expression="curious" size={170} label="" />
            </div>
          </section>
        )}

        {/* ── LAB ── */}
        {phase === 'lab' && lab && (
          <div className="rpr-flow__panel fade-up">
            <LabRunner
              key={labRun}
              lab={lab}
              resume={labResume}
              focus={misconception}
              misconceptions={labWatchList(lab, misconception)}
              completeLabel="On to the bridge"
              onPredict={(p) => persist({ predictionId: p.predictionId, predictionCorrect: p.predictionCorrect })}
              onComplete={(r) => {
                persist({ predictionId: r.predictionId, predictionCorrect: r.predictionCorrect, explanation: r.explanation });
                go('bridge');
              }}
            />
          </div>
        )}

        {/* ── BRIDGE ── */}
        {phase === 'bridge' && (
          <div className="rpr-flow__panel fade-up">
            <BridgeCard misconception={misconception} recap={labRecap} />
            <div className="rpr-flow__actions">
              {lab && (
                <Button variant="ghost" onClick={() => { setLabRun((n) => n + 1); go('lab'); }}>
                  <IconFlask size={17} /> Run the lab again
                </Button>
              )}
              <Button size="lg" onClick={() => (lab ? startCheck() : go('explain'))}>
                {lab ? 'Try a fresh question' : 'Put it in my own words'} <IconArrowRight size={18} />
              </Button>
            </div>
          </div>
        )}

        {/* ── EXPLAIN (no-lab path) ── */}
        {phase === 'explain' && (
          <div className="rpr-flow__panel rpr-flow__narrow fade-up">
            <Card className="rpr-flow__explain-card">
              <ExplainBox
                prompt={`In your own words: why doesn’t “${misconception.studentVoice.replace(/[.!?]$/, '')}” always hold — and what’s a better way to think about it?`}
                watch={[misconception]}
                focus={misconception}
                onRevisit={() => go('bridge')}
                revisitLabel="Re-read the bridge"
                doneLabel="Try a fresh question"
                headingLevel={2}
                initial={record?.explanation ?? ''}
                onDone={(r) => {
                  persist({ explanation: r.explanation });
                  startCheck();
                }}
              />
            </Card>
          </div>
        )}

        {/* ── CHECK ── */}
        {phase === 'check' && (
          <div className="rpr-flow__panel rpr-flow__narrow fade-up">
            {attemptItems.length === 0 ? (
              <Card className="rpr-flow__note">
                <h2 className="rpr-flow__h2">No fresh question for this root yet</h2>
                <p className="soft">We don’t have an unseen question on this idea right now, so let’s go straight to the strongest test of all: teaching it.</p>
                <div className="rpr-flow__actions">
                  <Button size="lg" onClick={() => go('teach')}>
                    Teach Sprout <IconArrowRight size={18} />
                  </Button>
                </div>
              </Card>
            ) : checkOutcome === null ? (
              <>
                <div className="rpr-flow__intro-line">
                  <span className="rpr-flow__intro-icon" aria-hidden="true">
                    <IconEye size={18} />
                  </span>
                  <p>
                    <strong>{attempt === 0 ? 'A fresh question.' : 'One more, from a new angle.'}</strong> Different situation, same idea — this is how we know it has taken
                    root rather than just being memorized. Pick an answer, the reason that matches your thinking, and how sure you are.
                  </p>
                </div>
                <TransferCheck key={`${attempt}-${attemptItems.map((i) => i.id).join()}`} domain={domain} items={attemptItems} onResponse={onTransferResponse} onFinish={onTransferFinish} />
              </>
            ) : checkOutcome.every((o) => o.grade.passed) ? (
              <Card tone="leaf" className="rpr-flow__result fade-up">
                <span className="rpr-flow__result-icon" aria-hidden="true">
                  <IconCheck size={26} strokeWidth={3} />
                </span>
                <h2 ref={resultHeadingRef} tabIndex={-1} className="rpr-flow__h2">
                  The new idea held up
                </h2>
                <p className="soft">
                  {checkOutcome.length > 1 ? `All ${checkOutcome.length} fresh questions` : 'A brand-new question'}, right answer <em>and</em> right reason. One last step makes
                  it stick: teach it to someone who still believes the old idea.
                </p>
                <div className="rpr-flow__actions">
                  <Button size="lg" onClick={() => go('teach')}>
                    Teach Sprout <IconArrowRight size={18} />
                  </Button>
                </div>
              </Card>
            ) : (
              <Card tone="root" className="rpr-flow__result fade-up">
                <span className="rpr-flow__result-icon rpr-flow__result-icon--root" aria-hidden="true">
                  <IconLeaf size={24} />
                </span>
                <h2 ref={resultHeadingRef} tabIndex={-1} className="rpr-flow__h2">
                  Not quite rooted yet — and that’s normal
                </h2>
                <p className="soft">
                  Ideas that have worked for years don’t let go after one experiment. Research on conceptual change finds it usually takes a few encounters. Pick
                  whatever would help most:
                </p>
                <div className="rpr-flow__retry">
                  {lab && (
                    <button type="button" className="rpr-flow__retry-opt" onClick={() => { setLabRun((n) => n + 1); go('lab'); }}>
                      <IconFlask size={20} />
                      <span>
                        <strong>Revisit the lab</strong>
                        <span className="soft">Run the experiment again and watch for the key moment.</span>
                      </span>
                    </button>
                  )}
                  <button type="button" className="rpr-flow__retry-opt" onClick={() => go('bridge')}>
                    <IconBridge size={20} />
                    <span>
                      <strong>Re-read the bridge</strong>
                      <span className="soft">Start again from the intuition you already trust.</span>
                    </span>
                  </button>
                  <button type="button" className="rpr-flow__retry-opt" onClick={() => startCheck(true)}>
                    <IconRefresh size={20} />
                    <span>
                      <strong>{pool.some((it) => !usedIds.current.has(it.id)) ? 'Try a different question' : 'Try the question again'}</strong>
                      <span className="soft">A second chance with what you just read.</span>
                    </span>
                  </button>
                  <button type="button" className="rpr-flow__retry-opt" onClick={() => go('teach')}>
                    <IconChat size={20} />
                    <span>
                      <strong>Teach Sprout anyway</strong>
                      <span className="soft">Explaining it out loud often makes it click.</span>
                    </span>
                  </button>
                </div>
              </Card>
            )}
          </div>
        )}

        {/* ── TEACH ── */}
        {phase === 'teach' && (
          <div className="rpr-flow__panel fade-up">
            <p className="rpr-flow__teach-lead">
              Meet <strong>Sprout</strong>. Sprout believes the everyday idea — just like lots of us once did. Teach it what you’ve discovered; Sprout grows with every key
              idea you get across.
            </p>
            <TeachSprout domain={domain} misconception={misconception} labSummary={labSummary} completeLabel="Finish the repair" onComplete={() => finish(true)} onSkip={() => finish(false)} />
          </div>
        )}

        {/* ── DONE ── */}
        {phase === 'done' && <DoneSummary session={session} misconception={misconception} lab={lab} labRecap={labRecap} onTeach={() => go('teach')} />}
      </div>
    </div>
  );
}

function labWatchList(lab: LabDefinition, misconception: Misconception): Misconception[] {
  const out = [misconception];
  for (const id of lab.misconceptionIds) {
    const m = findMisconception(id)?.misconception;
    if (m && !out.some((x) => x.id === m.id)) out.push(m);
  }
  return out;
}

/* ───────────────────────────── done ───────────────────────────── */

function DoneSummary({
  session,
  misconception,
  lab,
  labRecap,
  onTeach,
}: {
  session: SavedSession;
  misconception: Misconception;
  lab?: LabDefinition;
  labRecap?: LabRecap;
  /** Re-open the teach-back step (offered when the fresh question held but Sprout was skipped). */
  onTeach: () => void;
}) {
  const rec = session.repairs?.[misconception.id];
  // "Repaired" means exactly what the report and My roots show: the fresh question held up.
  const passed = !!rec?.transferPassed;
  const healed = passed && !!rec?.taughtSprout;
  const idea = `“${bareText(misconception.studentVoice)}”`;
  const tested = lab ? `You tested ${idea}, saw where it breaks` : `You looked closely at ${idea}, saw where it breaks`;
  const next = session.diagnosis.rootCauses
    .filter((rc) => rc.kind === 'misconception' && rc.id !== misconception.id && !session.repairs?.[rc.id]?.completedAt)
    .map((rc) => findMisconception(rc.id)?.misconception)
    .find((m): m is Misconception => !!m);
  const responses: ItemResponse[] = rec?.transferResponses ?? [];

  const tiles = [
    lab && {
      key: 'lab',
      icon: <IconFlask size={18} />,
      title: 'Conflict lab',
      ok: !!rec?.predictionId,
      text: rec?.predictionId
        ? rec.predictionCorrect
          ? 'Your prediction held — and you explained why.'
          : 'You found a surprise — the exact spot where the old idea breaks.'
        : 'Skipped this time.',
    },
    {
      key: 'explain',
      icon: <IconPencil size={18} />,
      title: 'Your explanation',
      ok: !!rec?.explanation,
      text: rec?.explanation ? `“${truncate(rec.explanation, 140)}”` : 'Not written yet.',
    },
    {
      key: 'check',
      icon: <IconEye size={18} />,
      title: 'Fresh question',
      ok: !!rec?.transferPassed,
      text: rec?.transferPassed
        ? 'Right answer and right reason in a new situation.'
        : responses.length
          ? 'Still growing — worth another look in a day or two.'
          : 'No fresh question this time.',
    },
    {
      key: 'teach',
      icon: <IconChat size={18} />,
      title: 'Taught Sprout',
      ok: !!rec?.taughtSprout,
      text: rec?.taughtSprout ? 'Sprout understood every key idea — and bloomed.' : 'Sprout is still waiting for you.',
    },
  ].filter(Boolean) as { key: string; icon: ReactNode; title: string; ok: boolean; text: string }[];

  return (
    <section className="rpr-done fade-up" aria-label="Repair summary">
      <div className="rpr-done__hero">
        <div className="rpr-done__art">
          <Regrowth healed={passed} />
        </div>
        <div className="rpr-done__copy">
          <span className="eyebrow">{passed ? 'Root repaired' : 'Root regrowing'}</span>
          <h2 className="rpr-done__title">{healed ? 'You grew a stronger root.' : passed ? 'The new idea held up.' : 'New growth is underway.'}</h2>
          <p className="soft">
            {healed
              ? `${tested}, used the better idea on a fresh question, and taught it to Sprout. That’s conceptual change — not just a right answer.`
              : passed
                ? `${tested}, and used the better idea on a fresh question. Teaching it to Sprout is the step that makes it stick — Sprout is waiting whenever you are.`
                : 'Repairs like this often take more than one visit — that’s how deep roots work. Everything you did is saved, so you can come back any time.'}
          </p>
          {labRecap && (
            <p className="rpr-done__recap muted">
              Lab: you predicted “{bareText(labRecap.predicted)}”; the experiment showed “{bareText(labRecap.actual)}”.
            </p>
          )}
        </div>
      </div>

      <ul className="rpr-done__tiles">
        {tiles.map((t) => (
          <li key={t.key} className={`rpr-done__tile ${t.ok ? 'is-ok' : 'is-open'}`}>
            <span className="rpr-done__tile-icon" aria-hidden="true">
              {t.icon}
              {t.ok && (
                <span className="rpr-done__tile-check">
                  <IconCheck size={10} strokeWidth={3.5} />
                </span>
              )}
            </span>
            <div>
              <strong>
                {t.title}
                <span className="sr-only">{t.ok ? ' (done)' : ' (not done yet)'}</span>
              </strong>
              <p>{t.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="rpr-done__actions">
        <ButtonLink to={`/report/${session.id}`} size="lg">
          <IconArrowLeft size={18} /> Back to my report
        </ButtonLink>
        {passed && !rec?.taughtSprout && (
          <Button variant="secondary" size="lg" onClick={onTeach}>
            <IconChat size={18} /> Teach Sprout now
          </Button>
        )}
        {next && (
          <ButtonLink to={`/repair/${session.id}/${next.id}`} variant="root" size="lg">
            Next root: {truncate(next.name, 38)} <IconArrowRight size={18} />
          </ButtonLink>
        )}
        <ButtonLink to="/labs" variant="ghost">
          Explore all labs
        </ButtonLink>
      </div>
    </section>
  );
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}

/* ───────────────────────────── fallback ───────────────────────────── */

function RepairFallback({
  sessionMissing,
  mismatch = false,
  sessionId,
  misconception,
}: {
  sessionMissing: boolean;
  mismatch?: boolean;
  sessionId?: string;
  misconception?: Misconception;
}) {
  const lab = getLab(misconception?.labId);
  return (
    <div className="container rpr-fallback">
      <SproutAvatar growth={1} expression="confused" size={150} label="" />
      <span className="eyebrow">Repair</span>
      <h1>
        {!misconception
          ? 'We couldn’t find that root.'
          : mismatch
            ? 'That root isn’t part of this diagnosis.'
            : 'We couldn’t find that diagnosis on this device.'}
      </h1>
      <p className="soft">
        {!misconception
          ? 'The link may be out of date. Your saved diagnoses are listed under “My roots”.'
          : mismatch
            ? 'It belongs to a different subject, so there is nothing to repair here. Your report lists the roots this diagnosis found.'
            : sessionMissing
              ? 'Taproot keeps everything in this browser only, so a diagnosis from another device (or a cleared browser) won’t show up here.'
              : 'Something went missing.'}
        {misconception && lab ? ' You can still try the experiment on its own.' : ''}
      </p>
      <div className="rpr-fallback__actions">
        {mismatch && sessionId ? <ButtonLink to={`/report/${sessionId}`}>Back to the report</ButtonLink> : <ButtonLink to="/sessions">My roots</ButtonLink>}
        <ButtonLink to="/diagnose" variant="secondary">
          Start a diagnosis
        </ButtonLink>
        {lab && (
          <ButtonLink to={`/labs/${lab.id}`} variant="ghost">
            Try the lab: {lab.title}
          </ButtonLink>
        )}
      </div>
    </div>
  );
}
