/**
 * SESSIONS — /sessions ("My roots"): every saved diagnosis in this browser.
 */
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { DOMAINS, getDomain } from '../content';
import type { Domain } from '../content/schema';
import { Button, ButtonLink, DOMAIN_COLOR, Pill, ProgressBar, useDocumentTitle } from '../components/ui';
import { clearAll, listSessions, type SavedSession } from '../state/store';
import { isDemoSession } from '../state/demo';
import { formatDate, isRenderableSession, pct, repairProgress } from '../components/report/model';
import { useDemoLauncher } from '../components/report/useDemoLauncher';
import '../components/report/sessions.css';

export default function Sessions() {
  useDocumentTitle('My roots · Taproot');
  const [version, setVersion] = useState(0);
  const location = useLocation();
  // Re-read on every visit and when another tab changes history.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key.startsWith('taproot.')) setVersion((v) => v + 1);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  // Read fresh on every render (cheap: a small localStorage JSON). Subscribing to the location
  // re-renders us even if a navigation away was abandoned mid-transition.
  void version;
  void location;
  const sessions = listSessions().filter((s) => isRenderableSession(s) && !!getDomain(s.domainId));
  const [confirming, setConfirming] = useState(false);
  const { busy, error, launch } = useDemoLauncher();

  const [cleared, setCleared] = useState(false);
  const clear = () => {
    clearAll();
    setConfirming(false);
    setCleared(true);
    setVersion((v) => v + 1);
  };
  // The button that had focus is gone after clearing: move focus to the empty state's heading.
  useEffect(() => {
    if (cleared) document.getElementById('ss-empty-title')?.focus();
  }, [cleared]);

  return (
    <div className="ss-page">
      <div className="container">
        <header className="ss-header">
          <div>
            <p className="eyebrow">My roots</p>
            <h1>Your diagnoses</h1>
            <p className="soft ss-header__lede">
              Every report you’ve grown, newest first. Saved only in this browser — no account, nothing uploaded.
            </p>
          </div>
          {sessions.length > 0 && (
            <ButtonLink to="/diagnose" variant="primary">
              Start a new diagnosis
            </ButtonLink>
          )}
        </header>

        {sessions.length === 0 ? (
          <EmptyState busy={busy} launch={launch} />
        ) : (
          <>
            <ol className="ss-list" aria-label="Saved diagnoses">
              {sessions.map((s) => (
                <li key={s.id}>
                  <SessionCard session={s} domain={getDomain(s.domainId)!} />
                </li>
              ))}
            </ol>

            <section className="ss-more" aria-labelledby="ss-more-title">
              <div>
                <h2 id="ss-more-title" className="ss-more__title">
                  Explore a sample learner
                </h2>
                <p className="soft">A simulated student with hidden misconceptions takes a real adaptive session.</p>
              </div>
              <DemoButtons busy={busy} launch={launch} compact />
            </section>

            <div className="ss-clear">
              {confirming ? (
                <div className="ss-confirm" role="alertdialog" aria-labelledby="ss-confirm-text">
                  <p id="ss-confirm-text">
                    Delete all {sessions.length} saved report{sessions.length === 1 ? '' : 's'} from this browser? This can’t be
                    undone.
                  </p>
                  <div className="row">
                    <Button variant="danger" size="sm" onClick={clear} autoFocus>
                      Delete history
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
                      Keep my reports
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
                  Clear history…
                </Button>
              )}
            </div>
          </>
        )}
        {error && (
          <p className="ss-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

function SessionCard({ session, domain }: { session: SavedSession; domain: Domain }) {
  const d = session.diagnosis;
  const { repaired, total } = repairProgress(session);
  const demo = isDemoSession(session);
  const trad = d.traditionalScore;
  const und = Math.min(d.understandingScore, trad);
  const roots = d.rootCauses.slice(0, 3).map((r) => ({
    key: `${r.kind}-${r.id}`,
    kind: r.kind,
    name:
      r.kind === 'misconception'
        ? (domain.misconceptions.find((m) => m.id === r.id)?.name ?? r.id)
        : (domain.concepts.find((c) => c.id === r.id)?.name ?? r.id),
    repaired: r.kind === 'misconception' && !!session.repairs[r.id]?.transferPassed,
  }));
  const titleId = `ss-${session.id}`;

  return (
    <article className="ss-card" style={{ ['--dom' as string]: DOMAIN_COLOR[domain.id] }} aria-labelledby={titleId}>
      <div className="ss-card__main">
        <div className="ss-card__top">
          <span className="ss-card__emoji" aria-hidden="true">
            {domain.emoji}
          </span>
          <div className="ss-card__titles">
            <h2 id={titleId} className="ss-card__title">
              <Link to={`/report/${session.id}`} className="ss-card__link">
                {domain.name}
              </Link>
            </h2>
            <p className="ss-card__date muted">
              {formatDate(session.createdAt, true)} · {session.responses.length} questions
            </p>
          </div>
          {demo && <Pill color="var(--root)">Sample</Pill>}
        </div>

        <div className="ss-card__roots">
          {roots.length ? (
            <>
              <span className="ss-card__label">Root causes</span>
              <ul>
                {roots.map((r, i) => (
                  <li key={r.key} className={`ss-root ss-root--${r.kind} ${r.repaired ? 'is-repaired' : ''}`}>
                    <span className="ss-root__n">#{i + 1}</span> {r.name}
                    {r.kind === 'gap' && <span className="ss-root__kind"> · foundation</span>}
                    {r.repaired && <span className="ss-root__ok"> ✓ repaired</span>}
                  </li>
                ))}
                {d.rootCauses.length > 3 && <li className="ss-root ss-root--more">+{d.rootCauses.length - 3} more</li>}
              </ul>
            </>
          ) : (
            <span className="ss-card__label">
              {d.understandingScore >= 0.8 ? 'No root causes found — healthy foundations' : 'No single root cause stood out yet'}
            </span>
          )}
        </div>
      </div>

      <div className="ss-card__scores" aria-label={`Grade ${pct(trad)}, understanding ${pct(und)}`}>
        <div className="ss-score">
          <span className="ss-score__label">Grade</span>
          <span className="ss-score__num ss-score__num--grade">{pct(trad)}</span>
        </div>
        <div className="ss-score">
          <span className="ss-score__label">Understanding</span>
          <span className="ss-score__num ss-score__num--und">{pct(und)}</span>
        </div>
        <div className="ss-card__bar" aria-hidden="true">
          <span className="ss-card__bar-und" style={{ width: `${und * 100}%` }} />
          <span className="ss-card__bar-fp" style={{ width: `${(trad - und) * 100}%` }} />
        </div>
        {total > 0 && (
          <div className="ss-card__repair">
            <span className="ss-card__label">
              {repaired} of {total} root{total === 1 ? '' : 's'} repaired
            </span>
            <ProgressBar value={repaired / total} label={`${repaired} of ${total} roots repaired`} />
          </div>
        )}
        <span className="ss-card__open" aria-hidden="true">
          Open report →
        </span>
      </div>
    </article>
  );
}

function DemoButtons({
  busy,
  launch,
  compact = false,
}: {
  busy: string | null;
  launch: (id: Domain['id']) => void;
  compact?: boolean;
}) {
  return (
    <div className={`ss-demos ${compact ? 'is-compact' : ''}`}>
      {DOMAINS.map((d) => (
        <button
          key={d.id}
          type="button"
          className="ss-demo"
          style={{ ['--dom' as string]: DOMAIN_COLOR[d.id] }}
          onClick={() => launch(d.id)}
          disabled={!!busy}
          aria-busy={busy === d.id}
        >
          <span className="ss-demo__emoji" aria-hidden="true">
            {d.emoji}
          </span>
          <span className="ss-demo__text">
            <span className="ss-demo__cta">{busy === d.id ? 'Growing a sample…' : 'Try a demo report'}</span>
            <span className="ss-demo__name">{d.name}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function EmptyState({ busy, launch }: { busy: string | null; launch: (id: Domain['id']) => void }) {
  return (
    <section className="ss-empty" aria-labelledby="ss-empty-title">
      <svg className="ss-empty__art" viewBox="0 64 320 106" aria-hidden="true">
        <defs>
          <linearGradient id="ss-soil" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#3a2c20" />
            <stop offset="1" stopColor="#2a2017" />
          </linearGradient>
        </defs>
        <rect x="0" y="86" width="320" height="84" rx="14" fill="url(#ss-soil)" />
        <path d="M0 88 Q 80 82 160 88 T 320 88 L320 94 L0 94 Z" fill="#3f8f5a" />
        <ellipse cx="160" cy="118" rx="12" ry="9" fill="#c8924f" />
        <path d="M160 110 C 160 100, 160 96, 160 88" stroke="#8fd18a" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M160 92 c0-10 -6-16 -16-17 c0 9 6 16 16 17z" fill="#3f8f5a" />
        <path d="M160 92 c0-8 5-14 13-15 c0 8 -5 14 -13 15z" fill="#8fd18a" />
        <path d="M160 126 C 158 136, 150 142, 142 150 M160 126 C 163 138, 172 144, 180 152" stroke="#e8c48a" strokeWidth="2" strokeLinecap="round" fill="none" strokeDasharray="3 4" />
        {[40, 72, 250, 284, 210, 104].map((x, i) => (
          <circle key={x} cx={x} cy={112 + ((i * 17) % 40)} r={2 + (i % 3)} fill="#5a4636" />
        ))}
      </svg>
      <h2 id="ss-empty-title" tabIndex={-1}>
        No roots mapped yet
      </h2>
      <p className="soft ss-empty__lede">
        A diagnosis takes a few minutes: pick an answer, pick your reason, say how sure you are. Taproot finds the ideas underneath —
        and shows you which one to repair first.
      </p>
      <ButtonLink to="/diagnose" size="lg" variant="primary">
        Start a diagnosis
      </ButtonLink>
      <p className="ss-empty__or">Or see a complete report right now, from a simulated learner:</p>
      <DemoButtons busy={busy} launch={launch} />
    </section>
  );
}
