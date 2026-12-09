/**
 * TEACHER DASHBOARD — /teacher
 * "Demo class — Period 3": 28 simulated learners run through REAL adaptive diagnoses
 * (simulateClass, computed once per subject in a Web Worker), or the teacher's own class from
 * imported student export files (parsed locally, never uploaded).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DOMAINS, getDomain } from '../content';
import type { Domain, DomainId } from '../content/schema';
import { getLab } from '../labs/registry';
import type { ClassStudentRecord } from '../engine/types';
import { Button, DOMAIN_COLOR, Pill, useDocumentTitle } from '../components/ui';
import { analyzeClass, classCsv, downloadText, fromSimulated, type ClassAnalysis, type ClassStudent, type LabInfo } from '../components/teacher/classData';
import { DEMO_CLASS_SIZE, retryDemoClass, useDemoClass } from '../components/teacher/demoClass';
import { clearImported, useImported } from '../components/teacher/importStore';
import { EXPORT_FORMAT } from '../components/teacher/importer';
import ClassSummary from '../components/teacher/ClassSummary';
import GradeScatter from '../components/teacher/GradeScatter';
import StudentSpotlight from '../components/teacher/StudentSpotlight';
import PrevalenceBars from '../components/teacher/PrevalenceBars';
import ClassHeatmap, { sortStudents, type SortState } from '../components/teacher/ClassHeatmap';
import SmartGroups from '../components/teacher/SmartGroups';
import ItemAnalysis from '../components/teacher/ItemAnalysis';
import ImportPanel from '../components/teacher/ImportPanel';
import { prefersReducedMotion } from '../components/evidence/chart';
import '../components/evidence/chart.css';
import '../components/teacher/teacher.css';

type Source = 'demo' | 'imported';

const labFor = (id: string): LabInfo | undefined => {
  const lab = getLab(id);
  return lab ? { title: lab.title, tagline: lab.tagline } : { title: 'Conflict Lab' };
};
const labExists = (id: string) => !!getLab(id);

const isoDate = () => new Date().toISOString().slice(0, 10);

/** Builds a sample export bundle (an array of "taproot-session/v1" payloads) from the simulated class. */
function sampleBundle(domain: Domain, records: ClassStudentRecord[]) {
  const now = Date.now();
  return records.slice(0, 12).map((r, i) => ({
    format: EXPORT_FORMAT,
    studentName: r.student.name,
    session: {
      id: `sample_${domain.id}_${r.student.id}`,
      domainId: domain.id,
      createdAt: now - i * 90_000,
      responses: r.responses,
      diagnosis: r.diagnosis,
      repairs: {},
    },
  }));
}

export default function Teacher() {
  useDocumentTitle('Teacher dashboard · Taproot');
  const [params, setParams] = useSearchParams();
  const imported = useImported();
  const [source, setSource] = useState<Source>(() => (imported.length ? 'imported' : 'demo'));
  const [attempt, setAttempt] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [sort, setSort] = useState<SortState>({ key: 'held', dir: 'desc' });
  const [selected, setSelected] = useState<string | null>(null);
  const spotRef = useRef<HTMLElement>(null);
  const importRef = useRef<HTMLDivElement>(null);

  const importedDomains = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of imported) m.set(s.domainId, (m.get(s.domainId) ?? 0) + 1);
    return m;
  }, [imported]);

  const paramDomain = getDomain(params.get('d') ?? '');
  let domain: Domain = paramDomain ?? getDomain('physics') ?? DOMAINS[0];
  if (source === 'imported' && imported.length && !importedDomains.has(domain.id)) {
    domain = DOMAINS.find((d) => importedDomains.has(d.id)) ?? domain;
  }
  const effectiveSource: Source = source === 'imported' && imported.length ? 'imported' : 'demo';
  const simulated = effectiveSource === 'demo';

  const setDomain = (id: DomainId) => {
    const next = new URLSearchParams(params);
    next.set('d', id);
    setParams(next, { replace: true });
  };

  // The demo class for this subject is always loaded (it also powers the sample download).
  const demo = useDemoClass(domain.id, attempt);
  const demoRecords = demo.status === 'ready' ? demo.records : null;
  const demoStudents = useMemo(() => (demoRecords ? fromSimulated(domain, demoRecords) : null), [demoRecords, domain]);
  const importedStudents = useMemo(() => imported.filter((s) => s.domainId === domain.id), [imported, domain]);
  const students: ClassStudent[] | null = effectiveSource === 'demo' ? demoStudents : importedStudents;

  const analysis = useMemo(() => (students ? analyzeClass(domain, students, labFor) : null), [students, domain]);
  // Keep the previous render on screen (dimmed) while the next subject is simulated.
  const last = useRef<ClassAnalysis | null>(null);
  if (analysis) last.current = analysis;
  const shown = analysis ?? last.current;
  const stale = !analysis && !!shown;

  const defaultSelected = useMemo(() => {
    if (!shown) return null;
    const hidden = [...shown.students].filter((s) => s.hidden).sort((a, b) => b.trad - b.und - (a.trad - a.und));
    return (hidden[0] ?? shown.students[0])?.s.key ?? null;
  }, [shown]);
  const selectedKey = shown && selected && shown.students.some((s) => s.s.key === selected) ? selected : defaultSelected;
  const selectedView = shown?.students.find((s) => s.s.key === selectedKey);

  const selectAndShow = useCallback((key: string) => {
    setSelected(key);
    const el = spotRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 64 || r.top > window.innerHeight - 120) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    window.setTimeout(() => el.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 350);
  }, []);
  const selectInChart = useCallback((key: string) => setSelected(key), []);

  useEffect(() => {
    if (importOpen) importRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
  }, [importOpen]);

  const exportCsv = () => {
    if (!shown) return;
    const order = sortStudents(shown.students, sort);
    const prefix = simulated ? 'taproot-demo-class' : 'taproot-class';
    downloadText(`${prefix}-${shown.domain.id}-${isoDate()}.csv`, classCsv(shown, order));
  };

  const downloadSample = () => {
    if (demo.status !== 'ready') return;
    downloadText(`taproot-sample-class-${domain.id}.json`, JSON.stringify(sampleBundle(domain, demo.records), null, 2), 'application/json');
  };

  const onImported = (all: ClassStudent[], added: ClassStudent[]) => {
    setSource('imported');
    setSelected(null);
    const first = added[0]?.domainId ?? all[0]?.domainId;
    if (first && first !== domain.id && !added.some((s) => s.domainId === domain.id)) setDomain(first as DomainId);
  };

  const sampleImported = !simulated && students ? students.filter((s) => s.key.startsWith('imp-sample_')).length : 0;
  const n = shown?.n ?? (simulated ? DEMO_CLASS_SIZE : 0);

  return (
    <div className="td-page">
      <div className="container">
        <header className="td-header fade-up">
          <div className="td-header__eyebrow eyebrow">For teachers · class dashboard</div>
          <h1 className="td-header__title">{simulated ? 'Demo class\u00a0— Period\u00a03' : 'Your class'}</h1>
          <div className="td-header__meta">
            <Pill color={DOMAIN_COLOR[domain.id]}>
              <span aria-hidden="true">{domain.emoji}</span> {domain.name}
            </Pill>
            {simulated ? (
              <Pill color="var(--root)">Simulated data</Pill>
            ) : (
              <Pill color="var(--leaf)">Imported · on this device only</Pill>
            )}
            {sampleImported > 0 && <Pill color="var(--root)">{sampleImported === n ? 'Sample files (simulated learners)' : `${sampleImported} sample files (simulated)`}</Pill>}
            <span className="muted">
              {n} student{n === 1 ? '' : 's'}
              {shown ? ` · ${shown.totalResponses} three-tier answers` : ''}
            </span>
          </div>
        </header>

        {/* One filter row above everything it scopes. */}
        <div className="td-toolbar">
          <fieldset className="td-seg" aria-label="Subject">
            <legend className="sr-only">Subject</legend>
            {DOMAINS.map((d) => {
              const count = importedDomains.get(d.id) ?? 0;
              const disabled = !simulated && count === 0;
              return (
                <label key={d.id} className={`td-seg__opt ${d.id === domain.id ? 'is-on' : ''} ${disabled ? 'is-disabled' : ''}`} style={{ '--seg': DOMAIN_COLOR[d.id] } as React.CSSProperties}>
                  <input type="radio" name="td-domain" value={d.id} checked={d.id === domain.id} disabled={disabled} onChange={() => setDomain(d.id)} />
                  <span aria-hidden="true">{d.emoji}</span>
                  <span className="td-seg__name">{d.name}</span>
                  {!simulated && <span className="td-seg__count">{count}</span>}
                </label>
              );
            })}
          </fieldset>
          <div className="td-toolbar__actions">
            {imported.length > 0 && (
              <Button variant="secondary" size="sm" onClick={() => setSource(simulated ? 'imported' : 'demo')}>
                {simulated ? `View your class (${imported.length})` : 'Back to demo class'}
              </Button>
            )}
            <Button variant={importOpen ? 'primary' : 'secondary'} size="sm" onClick={() => setImportOpen((v) => !v)} aria-expanded={importOpen} aria-controls="td-import">
              Import results
            </Button>
            <Button variant="secondary" size="sm" onClick={exportCsv} disabled={!shown || !shown.n}>
              Export CSV
            </Button>
          </div>
        </div>

        {importOpen && (
          <div id="td-import" ref={importRef} className="td-import-wrap fade-up">
            <div className="td-import-wrap__head">
              <h2 className="td-h2">Import your class</h2>
              {imported.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    clearImported();
                    setSource('demo');
                  }}
                >
                  Clear imported results
                </Button>
              )}
            </div>
            <ImportPanel
              onDone={() => {
                setImportOpen(false);
                window.setTimeout(() => {
                  const el = document.querySelector<HTMLElement>('.td-summary');
                  el?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
                }, 30);
              }}
              onImported={onImported} onSample={demo.status === 'ready' ? downloadSample : undefined} sampleLabel={`Try it: download 12 sample ${domain.name} files`} />
          </div>
        )}

        {simulated && (
          <aside className="td-banner" aria-label="About this demo class">
            <span className="td-banner__tag">Simulated</span>
            <p>
              <strong>These {DEMO_CLASS_SIZE} learners are simulated, and their names are fictional.</strong> Each one has a hidden set of misconceptions and
              took a real adaptive Taproot diagnosis. The engine never sees their true state, so this is honest, imperfect inference.{' '}
              <button type="button" className="td-linkbtn" onClick={() => setImportOpen(true)}>
                Import your own class →
              </button>
            </p>
          </aside>
        )}
        {!simulated && (
          <aside className="td-banner td-banner--real" aria-label="About this data">
            <span className="td-banner__tag">Your data</span>
            <p>
              Results from student export files you imported. They stay in this tab and disappear when you reload.{' '}
              <button type="button" className="td-linkbtn" onClick={() => setSource('demo')}>
                Back to demo class
              </button>
            </p>
          </aside>
        )}

        {!shown && demo.status === 'error' && simulated ? (
          <div className="td-loading" role="alert">
            <p>Something went wrong while simulating the class: {demo.error}</p>
            <Button
              onClick={() => {
                retryDemoClass(domain.id);
                setAttempt((x) => x + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : !shown ? (
          <Loading domain={domain} />
        ) : shown.n === 0 ? (
          <div className="td-loading">
            <p>No imported students for {domain.name} yet.</p>
          </div>
        ) : (
          <div className={`td-body ${stale ? 'is-stale' : ''}`} aria-busy={stale}>
            {stale && (
              <div className="td-stale" role="status">
                Simulating the {domain.name} class…
              </div>
            )}
            <nav className="td-jump" aria-label="Dashboard sections">
              <a href="#/teacher" onClick={jump('td-s-scatter')}>Grade vs. understanding</a>
              <a href="#/teacher" onClick={jump('td-s-roots')}>Common roots</a>
              <a href="#/teacher" onClick={jump('td-s-groups')}>Smart groups</a>
              <a href="#/teacher" onClick={jump('td-s-table')}>Class table</a>
              <a href="#/teacher" onClick={jump('td-s-items')}>Item analysis</a>
            </nav>

            <ClassSummary a={shown} simulated={simulated} />

            <section id="td-s-scatter" className="td-section" aria-labelledby="td-h-scatter">
              <div className="td-section__head">
                <h2 id="td-h-scatter" className="td-h2">
                  Grade vs. understanding
                </h2>
                <p className="soft">A grade only counts right answers. Taproot also checks the reason — and finds the students a gradebook can’t.</p>
              </div>
              <div className="td-scatter-grid">
                <div className="td-card">
                  <GradeScatter a={shown} selectedKey={selectedKey} onSelect={selectInChart} />
                </div>
                <StudentSpotlight ref={spotRef} a={shown} sv={selectedView} />
              </div>
            </section>

            <section id="td-s-roots" className="td-section" aria-labelledby="td-h-roots">
              <div className="td-section__head">
                <h2 id="td-h-roots" className="td-h2">
                  Most common roots
                </h2>
                <p className="soft">Share of students holding each misconception (P ≥ 50% with direct evidence), with a suggested way to group them.</p>
              </div>
              <div className="td-card">
                <PrevalenceBars a={shown} labExists={labExists} />
              </div>
            </section>

            <section id="td-s-groups" className="td-section" aria-labelledby="td-h-groups">
              <div className="td-section__head">
                <h2 id="td-h-groups" className="td-h2">
                  Smart groups for tomorrow
                </h2>
                <p className="soft">
                  Roots that most of the class shares become a whole-class lesson. Everyone is then grouped by their highest-ranked remaining root. Each
                  group gets a ready ~15-minute plan: Conflict Lab → bridging analogy → two transfer questions → teach-back.
                </p>
              </div>
              <SmartGroups a={shown} onSelect={selectAndShow} />
            </section>

            <section id="td-s-table" className="td-section" aria-labelledby="td-h-table">
              <div className="td-section__head td-section__head--row">
                <div>
                  <h2 id="td-h-table" className="td-h2">
                    Class table
                  </h2>
                  <p className="soft">Every student × every misconception. Sort by any column; pick a name to spotlight that student.</p>
                </div>
                <Button variant="secondary" size="sm" onClick={exportCsv}>
                  Export CSV
                </Button>
              </div>
              <div className="td-card td-card--flush">
                <ClassHeatmap a={shown} sort={sort} onSort={setSort} selectedKey={selectedKey} onSelect={selectAndShow} />
              </div>
            </section>

            <section id="td-s-items" className="td-section" aria-labelledby="td-h-items">
              <div className="td-section__head">
                <h2 id="td-h-items" className="td-h2">
                  Item analysis
                </h2>
                <p className="soft">Which questions fooled a normal test, and which surfaced misconceptions most often. Open a question to see how the class split.</p>
              </div>
              <div className="td-card">
                <ItemAnalysis a={shown} />
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

function jump(id: string) {
  return (e: React.MouseEvent) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  };
}

function Loading({ domain }: { domain: Domain }) {
  return (
    <div className="td-loading" role="status" aria-live="polite">
      <svg className="td-loading__art" viewBox="0 0 120 80" width="120" height="80" aria-hidden="true" focusable="false">
        <line x1="10" y1="30" x2="110" y2="30" stroke="var(--line-strong)" strokeWidth="1.5" />
        <path className="td-loading__root td-loading__root--a" d="M60 30 C60 45 58 55 60 74" />
        <path className="td-loading__root td-loading__root--b" d="M60 38 C52 46 42 50 30 60" />
        <path className="td-loading__root td-loading__root--c" d="M60 42 C68 50 80 54 92 64" />
        <path d="M60 30 C60 20 60 14 60 8" stroke="var(--leaf)" strokeWidth="3" strokeLinecap="round" fill="none" />
        <ellipse cx="52" cy="14" rx="8" ry="4" fill="var(--leaf-light)" transform="rotate(-25 52 14)" />
        <ellipse cx="68" cy="12" rx="8" ry="4" fill="var(--leaf)" transform="rotate(25 68 12)" />
      </svg>
      <p className="td-loading__title">Growing the demo class…</p>
      <p className="muted td-loading__sub">
        {DEMO_CLASS_SIZE} simulated learners are taking a real adaptive {domain.name} diagnosis — every answer Gibbs-sampled through the Bayesian network.
      </p>
    </div>
  );
}
