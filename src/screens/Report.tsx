/**
 * REPORT — /report/:sessionId — the "aha" screen.
 * Grade vs. understanding → the taproot tree → ranked root causes → every answer three ways
 * → calibration & strengths → what next.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { DOMAINS, getDomain } from '../content';
import type { Domain } from '../content/schema';
import { ButtonLink, Button, DOMAIN_COLOR, Pill, SectionHeader, useDocumentTitle } from '../components/ui';
import { getSession, type SavedSession } from '../state/store';
import { demoTruth, isDemoSession } from '../state/demo';
import TaprootTree from '../components/report/TaprootTree';
import GradeHero from '../components/report/GradeHero';
import RootCauses from '../components/report/RootCauses';
import Breakdown from '../components/report/Breakdown';
import Calibration from '../components/report/Calibration';
import Actions from '../components/report/Actions';
import { useDemoLauncher } from '../components/report/useDemoLauncher';
import { anchorConcept, isRenderableSession, buildReview, buildRootCauses, formatDate, gapSentence, pct, strengths, type RootCauseView } from '../components/report/model';
import { computeDepths, layoutTree } from '../components/report/treeLayout';
import '../components/report/report.css';

export default function Report() {
  const { sessionId } = useParams();
  const location = useLocation();
  // Re-read on every visit (e.g. returning from a repair) — storage is the source of truth.
  const loaded = useMemo(() => {
    void location;
    const raw = getSession(sessionId);
    if (!isRenderableSession(raw)) return undefined;
    // Learner-facing "understanding" of a concept = rooted (mastered AND not undermined by a
    // held misconception), when the engine provides it. The stored session stays untouched
    // (it is what "Export for teacher" downloads).
    const rooted = raw.diagnosis.rooted;
    const view = rooted ? { ...raw, diagnosis: { ...raw.diagnosis, concepts: { ...raw.diagnosis.concepts, ...rooted } } } : raw;
    return { raw, view };
  }, [sessionId, location]);
  const domain = loaded ? getDomain(loaded.view.domainId) : undefined;
  if (!loaded || !domain) return <ReportEmpty />;
  return <ReportView key={loaded.view.id} session={loaded.view} stored={loaded.raw} domain={domain} />;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function ReportView({ session, stored, domain }: { session: SavedSession; stored: SavedSession; domain: Domain }) {
  useDocumentTitle(`Your ${domain.name} roots · Taproot`);
  const rows = useMemo(() => buildReview(domain, session), [domain, session]);
  const layout = useMemo(() => layoutTree(domain.concepts), [domain]);
  const depths = useMemo(() => computeDepths(domain.concepts), [domain]);
  const roots = useMemo(() => buildRootCauses(domain, session, rows, depths), [domain, session, rows, depths]);
  const anchors = useMemo(() => {
    const m = new Map<string, string>();
    for (const mc of domain.misconceptions) {
      const a = anchorConcept(mc, depths);
      if (a) m.set(mc.id, a);
    }
    return m;
  }, [domain, depths]);
  const sentence = useMemo(() => gapSentence(session, rows), [session, rows]);
  const next = useMemo(() => roots.find((r) => r.repairTarget && !r.repaired), [roots]);
  const relatedLab = useMemo(() => roots.find((r) => r.relatedLabId)?.relatedLabId, [roots]);
  const allRepaired = roots.length > 0 && roots.every((r) => r.repaired);
  const strong = useMemo(() => strengths(domain, session), [domain, session]);

  const defaultSelected = useMemo(() => {
    if (roots[0]?.anchorConceptId) return roots[0].anchorConceptId;
    const sorted = [...domain.concepts].sort((a, b) => (session.diagnosis.concepts[a.id] ?? 0) - (session.diagnosis.concepts[b.id] ?? 0));
    return sorted[0]?.id ?? null;
  }, [roots, domain, session]);
  const [selectedId, setSelectedId] = useState<string | null>(defaultSelected);
  const [highlight, setHighlight] = useState<Set<string> | null>(null);
  const [pinNonce, setPinNonce] = useState(0);
  const treeRef = useRef<HTMLElement>(null);

  const scrollToTree = useCallback((focusId?: string) => {
    treeRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    if (focusId) {
      window.setTimeout(() => {
        const el = treeRef.current?.querySelector<SVGGElement>(`[data-node="${CSS.escape(focusId)}"]`);
        el?.focus({ preventScroll: true });
      }, prefersReducedMotion() ? 0 : 450);
    }
  }, []);

  const showOnTree = useCallback(
    (r: RootCauseView) => {
      if (!r.anchorConceptId) return;
      setSelectedId(r.anchorConceptId);
      setHighlight(null);
      setPinNonce((x) => x + 1);
      scrollToTree(r.anchorConceptId);
    },
    [scrollToTree],
  );

  const onHoverRoot = useCallback((r: RootCauseView | null) => {
    setHighlight(r ? new Set([...(r.anchorConceptId ? [r.anchorConceptId] : []), ...r.blocked.map((c) => c.id)]) : null);
  }, []);

  const truth = isDemoSession(session) ? demoTruth(session) : undefined;
  const n = session.diagnosis.classified.length || session.responses.length;

  return (
    <div className="rp-page">
      <div className="container">
        <header className="rp-header fade-up">
          <nav className="rp-crumbs" aria-label="Breadcrumb">
            <Link to="/sessions">My roots</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Report</span>
          </nav>
          <div className="rp-header__meta">
            <Pill color={DOMAIN_COLOR[domain.id]}>
              <span aria-hidden="true">{domain.emoji}</span> {domain.subject}
            </Pill>
            {truth && <Pill color="var(--root)">Sample learner</Pill>}
            <span className="muted">
              {formatDate(session.createdAt, true)} · {n} question{n === 1 ? '' : 's'}, chosen adaptively
            </span>
          </div>
          <h1 className="rp-header__title">
            Your <span style={{ color: `color-mix(in srgb, ${DOMAIN_COLOR[domain.id] ?? 'var(--leaf)'} 80%, var(--ink))` }}>{domain.name}</span> roots
          </h1>
        </header>

        {truth && <DemoBanner session={session} domain={domain} truth={truth.misconceptions} roots={roots} />}

        <GradeHero session={session} sentence={sentence} roots={roots} next={next} onShowTree={() => scrollToTree()} />

        <section className="rp-section rp-section--tree" id="rp-tree" ref={treeRef} aria-labelledby="rp-tree-title">
          <header className="tr-section-header">
            <div className="eyebrow">The taproot tree</div>
            <h2 id="rp-tree-title">What’s rooted — and what’s holding it back</h2>
            <div className="soft">
              Foundations grow underground; advanced ideas rise above. Each ring shows how likely you’ve mastered that idea.
              Red rot marks a misconception sitting on a root — and everything that grows from it.
            </div>
          </header>
          <TaprootTree
            domain={domain}
            session={session}
            layout={layout}
            rows={rows}
            roots={roots}
            anchors={anchors}
            selectedId={selectedId}
            onSelect={setSelectedId}
            highlight={highlight}
            pinNonce={pinNonce}
          />
        </section>

        <section className="rp-section" aria-labelledby="rp-roots-title">
          <SectionHeader eyebrow="Root causes, ranked" title={<span id="rp-roots-title">Repair these first</span>}>
            Ranked by how likely each root is × how much grows from it. Fixing a root lets everything above it grow.
          </SectionHeader>
          <RootCauses session={session} roots={roots} onShowOnTree={showOnTree} onHover={onHoverRoot} />
        </section>

        <section className="rp-section" aria-labelledby="rp-break-title">
          <SectionHeader eyebrow="Every answer, three ways" title={<span id="rp-break-title">Answer · reason · confidence</span>}>
            A right answer only counts as understanding when the reason holds up too. Tap a category to filter.
          </SectionHeader>
          <Breakdown rows={rows} domain={domain} session={session} />
        </section>

        <div className="rp-duo">
          <section className="rp-section rp-panel" aria-labelledby="rp-cal-title">
            <p className="eyebrow">Calibration</p>
            <h2 id="rp-cal-title" className="rp-panel__title">
              How well does your confidence track the truth?
            </h2>
            <Calibration bins={session.diagnosis.calibration} />
          </section>

          <section className="rp-section rp-panel" aria-labelledby="rp-str-title">
            <p className="eyebrow">Strengths</p>
            <h2 id="rp-str-title" className="rp-panel__title">
              Roots that already hold
            </h2>
            {strong.length ? (
              <>
                <p className="soft">
                  {strong.length} of {domain.concepts.length} concepts look solid (80%+ likely mastered). These are the roots
                  everything else can grow from.
                </p>
                <ul className="rp-strengths">
                  {strong.map(({ concept, p }) => (
                    <li key={concept.id}>
                      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="rp-strengths__leaf">
                        <path d="M4 20 C 4 10, 10 4, 20 4 C 20 14, 14 20, 4 20 Z" />
                        <path d="M4 20 L 14 10" className="rp-strengths__vein" />
                      </svg>
                      <span className="rp-strengths__name">{concept.name}</span>
                      <span className="rp-strengths__p">{pct(p)}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="soft">
                No concept is above 80% yet — that’s normal before a repair. As you repair roots, your strengths will appear here.
              </p>
            )}
          </section>
        </div>

        <section className="rp-next" aria-labelledby="rp-next-title">
          <div>
            <p className="eyebrow">What next</p>
            <h2 id="rp-next-title">Grow from here</h2>
            <p className="rp-next__lede">
              {next
                ? 'A repair is short and hands-on: predict what will happen, watch it happen, explain it — then teach it to Sprout.'
                : allRepaired
                  ? 'Every root here is repaired. Retake the diagnosis to see how your understanding has grown, or share this report with your teacher.'
                  : !roots.length
                    ? 'Stretch yourself: the conflict labs are the experiments that surprise most learners. Or share this report with your teacher.'
                    : 'Start with a hands-on lab on these ideas, then retake to watch your understanding grow — or share this report with your teacher.'}
            </p>
          </div>
          <Actions session={session} exportSession={stored} next={next} labTo={next || allRepaired ? undefined : relatedLab ? `/labs/${relatedLab}` : '/labs'} />
        </section>

        <p className="rp-print-foot">
          Taproot report · {domain.name} · {formatDate(session.createdAt, true)} · generated locally in this browser.
        </p>
      </div>
    </div>
  );
}

function DemoBanner({
  session,
  domain,
  truth,
  roots,
}: {
  session: SavedSession;
  domain: Domain;
  truth: string[];
  roots: RootCauseView[];
}) {
  const found = truth.filter((id) => roots.some((r) => r.cause.kind === 'misconception' && r.cause.id === id)).length;
  return (
    <aside className="rp-demo" aria-label="About this sample report">
      <div className="rp-demo__text">
        <strong>This is a sample report.</strong> A simulated learner who secretly holds {truth.length} misconceptions answered a
        real adaptive session. Taproot wasn’t told which ones — it recovered{' '}
        <strong>
          {found} of {truth.length}
        </strong>{' '}
        as root causes from the answers alone.
      </div>
      <ul className="rp-demo__list">
        {truth.map((id) => {
          const m = domain.misconceptions.find((x) => x.id === id);
          const root = roots.find((r) => r.cause.kind === 'misconception' && r.cause.id === id);
          const p = session.diagnosis.misconceptions[id] ?? 0;
          return (
            <li key={id} className={root ? 'is-found' : ''}>
              <span className="rp-demo__mark" aria-hidden="true">
                {root ? '✓' : '○'}
              </span>
              <span>
                {m?.name ?? id}{' '}
                <span className="muted">
                  — {root ? `found as Root #${root.rank}` : 'not flagged'} ({pct(p)})
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

function ReportEmpty() {
  useDocumentTitle('Report not found · Taproot');
  const { busy, error, launch } = useDemoLauncher({ replace: true });
  const first = DOMAINS[0];
  return (
    <div className="rp-page">
      <div className="container rp-empty">
        <svg className="rp-empty__art" viewBox="0 0 160 120" aria-hidden="true">
          <rect x="0" y="62" width="160" height="58" rx="10" fill="var(--soil)" />
          <path d="M80 62 v26 M80 74 l-12 10 M80 80 l12 10" stroke="var(--root-light)" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M80 62 c0-12 -6-20 -18-22 c0 12 6 20 18 22z" fill="var(--leaf)" />
          <path d="M80 62 c0-10 6-17 16-18 c0 10 -6 17 -16 18z" fill="var(--leaf-light)" />
          <circle cx="120" cy="30" r="4" fill="var(--line-strong)" />
          <circle cx="36" cy="22" r="3" fill="var(--line-strong)" />
        </svg>
        <p className="eyebrow">Report not found</p>
        <h1>We couldn’t find that report.</h1>
        <p className="soft rp-empty__lede">
          Reports live only in the browser where the diagnosis was taken — no accounts, no servers. It may have been cleared, or
          opened on another device.
        </p>
        <div className="row rp-empty__ctas">
          <Button size="lg" variant="root" onClick={() => launch(first.id)} disabled={!!busy} aria-busy={busy === first.id}>
            {busy === first.id ? 'Growing a sample…' : 'See a sample report'}
          </Button>
          <ButtonLink size="lg" variant="secondary" to="/diagnose">
            Start a diagnosis
          </ButtonLink>
        </div>
        <p className="muted rp-empty__alt">
          Or a sample in{' '}
          {DOMAINS.slice(1).map((d, i) => (
            <span key={d.id}>
              {i > 0 && ' or '}
              <button type="button" className="rp-linkbtn" onClick={() => launch(d.id)} disabled={!!busy}>
                {busy === d.id ? 'growing…' : d.name}
              </button>
            </span>
          ))}
          {' · '}
          <Link to="/sessions">My roots</Link>
        </p>
        {error && (
          <p className="rp-empty__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
