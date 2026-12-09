/**
 * (c) Evaluation results from src/data/evaluation.ts — headline tiles, recovery curve,
 * reliability diagram and grade-vs-Taproot correlation. Shows a "Preliminary" badge while the
 * results file is still the placeholder.
 */
import { useMemo, useState } from 'react';
import { getDomain } from '../../content';
import { evaluation } from '../../data/evaluation';
import { DOMAIN_COLOR, RichText } from '../ui';
import RecoveryChart from './RecoveryChart';
import CalibrationChart from './CalibrationChart';
import CorrelationChart, { type CorrRow } from './CorrelationChart';
import { calibrationError, generatedLabel, interp, meanCurve, pooledCalibration } from './evalData';

const pct = (x: number) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '–');
const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '–');

interface Tile {
  label: string;
  value: string;
  compare?: string;
  note: string;
  tone?: 'leaf' | 'fp' | 'alert';
}

export default function Evaluation() {
  const ev = evaluation;
  const domains = ev.perDomain ?? [];
  const [sel, setSel] = useState<string>('all');
  const current = sel === 'all' ? null : domains.find((d) => d.domainId === sel) ?? null;
  const nameOf = (id: string) => getDomain(id)?.name ?? id;

  const curve = useMemo(() => (current ? [...current.recoveryCurve].sort((a, b) => a.items - b.items) : meanCurve(domains)), [current, domains]);
  const bins = useMemo(() => (current ? [...current.calibration].sort((a, b) => a.predicted - b.predicted) : pooledCalibration(domains)), [current, domains]);
  const brier = current ? current.summary.brier : domains.length ? domains.reduce((s, d) => s + d.summary.brier, 0) / domains.length : NaN;
  const at8 = (k: 'adaptive' | 'fixed') => (curve.length ? interp(curve, 8, k) : NaN);
  // Fairer baseline: a 12-item coverage-balanced fixed form (content order is a weak baseline).
  const matched = ev.robustness?.conditions.find((c) => c.id === 'matched') ?? ev.robustness?.conditions[0];
  const balancedAt8 = current
    ? matched?.perDomain.find((d) => d.domainId === current.domainId)?.f1.balanced?.[0]
    : matched?.mean.f1.balanced?.[0];
  const baselineText = (fixed: number) =>
    `vs ${f2(fixed)} in content order${balancedAt8 !== undefined ? ` · ${f2(balancedAt8)} on a balanced fixed form` : ''}`;

  const tiles: Tile[] = current
    ? [
        { label: 'F1 after 8 questions', value: f2(at8('adaptive')), compare: baselineText(at8('fixed')), note: 'Misconceptions recovered vs. the simulated learner’s true state', tone: 'leaf' },
        { label: 'Top root cause correct', value: pct(current.summary.top1RootCauseAccuracy), note: 'The #1 ranked root is one the learner truly has' },
        { label: 'Precision · recall', value: `${pct(current.summary.misconceptionPrecision)} · ${pct(current.summary.misconceptionRecall)}`, note: `Final misconception F1 ${f2(current.summary.misconceptionF1)} after ~${Math.round(current.summary.meanItemsAsked)} questions` },
        { label: 'False positives', value: pct(current.summary.falsePositiveShare), note: 'of correct answers were right for the wrong reason (simulated taught class)', tone: 'fp' },
        { label: 'Hidden strugglers', value: pct(current.summary.hiddenStrugglerShare), note: 'of learners holding a misconception still scored ≥ 70% (simulated taught class)', tone: 'alert' },
        { label: 'Concept mastery accuracy', value: pct(current.summary.conceptMasteryAccuracy), note: 'P(mastered) > 0.5 vs. truth, per concept' },
      ]
    : [
        { label: 'F1 after 8 questions', value: f2(ev.headline.f1At8Adaptive), compare: baselineText(ev.headline.f1At8Fixed), note: 'Misconceptions recovered vs. the true state, mean across subjects', tone: 'leaf' },
        { label: 'Top root cause correct', value: pct(ev.headline.top1RootCauseAccuracy), note: 'The #1 ranked root is one the learner truly has' },
        { label: 'Tracks true understanding', value: `r = ${f2(ev.headline.taprootVsTruthR)}`, compare: `vs r = ${f2(ev.headline.traditionalVsTruthR)} for the grade`, note: 'Correlation with the true fraction of concepts mastered' },
        { label: 'False positives', value: pct(ev.headline.falsePositiveShare), note: 'of correct answers were right for the wrong reason (simulated taught class)', tone: 'fp' },
        { label: 'Hidden strugglers', value: pct(ev.headline.hiddenStrugglerShare), note: 'of learners holding a misconception still scored ≥ 70% (simulated taught class)', tone: 'alert' },
      ];

  const corrRows: CorrRow[] = [
    ...(domains.length > 1 ? [{ key: 'all', label: 'All subjects', traditional: ev.headline.traditionalVsTruthR, taproot: ev.headline.taprootVsTruthR, emphasis: sel === 'all' }] : []),
    ...domains.map((d) => ({ key: d.domainId, label: nameOf(d.domainId), traditional: d.summary.traditionalVsTruthR, taproot: d.summary.taprootVsTruthR, emphasis: sel === d.domainId })),
  ];
  const scope = current ? nameOf(current.domainId) : domains.length > 1 ? 'all subjects' : domains[0] ? nameOf(domains[0].domainId) : 'all subjects';
  const generated = generatedLabel(ev);

  return (
    <div className="ev-eval">
      <div className="ev-eval__bar">
        {domains.length > 1 && (
          <div className="ev-tabs" role="radiogroup" aria-label="Subject">
            <button type="button" role="radio" aria-checked={sel === 'all'} className={`ev-tabs__btn ${sel === 'all' ? 'is-on' : ''}`} onClick={() => setSel('all')}>
              All subjects
            </button>
            {domains.map((d) => (
              <button
                key={d.domainId}
                type="button"
                role="radio"
                aria-checked={sel === d.domainId}
                className={`ev-tabs__btn ${sel === d.domainId ? 'is-on' : ''}`}
                style={{ '--tab': DOMAIN_COLOR[d.domainId] ?? 'var(--forest)' } as React.CSSProperties}
                onClick={() => setSel(d.domainId)}
              >
                {nameOf(d.domainId)}
              </button>
            ))}
          </div>
        )}
        <p className="ev-eval__config muted">
          {ev.config.studentsPerDomain > 0 ? `${ev.config.studentsPerDomain.toLocaleString()} simulated learners per subject · ` : ''}
          up to {ev.config.maxItems} questions · seed {ev.config.seed}
          {generated ? ` · generated ${generated}` : ''}
        </p>
      </div>

      <ul className="ev-tiles">
        {tiles.map((t) => (
          <li key={t.label} className={`ev-tile ${t.tone ? `ev-tile--${t.tone}` : ''}`}>
            <span className="ev-tile__label">{t.label}</span>
            <span className="ev-tile__value">{t.value}</span>
            {t.compare && <span className="ev-tile__compare">{t.compare}</span>}
            <span className="ev-tile__note">{t.note}</span>
          </li>
        ))}
      </ul>

      <div className="ev-charts">
        <div className="ev-card ev-charts__wide">
          <RecoveryChart points={curve} title={`How fast the true misconceptions are found (${scope})`} />
          <p className="ev-chart__note">
            Each simulated learner has a hidden set of misconceptions. After every question we compare the engine’s flags (P ≥ 0.5) with the truth. The shaded
            band is what choosing questions adaptively adds over a fixed test.
          </p>
        </div>
        <div className="ev-card">
          <CalibrationChart bins={bins} title={`Are the probabilities honest? (${scope})`} brier={brier} />
          {bins.length > 0 && <p className="ev-chart__note">Mean gap from the diagonal: {pct(calibrationError(bins))}.</p>}
        </div>
        <div className="ev-card">
          <CorrelationChart rows={corrRows} title="Which score tracks what students truly understand?" />
          <p className="ev-chart__note">
            Same learners, same answers. The grade counts right answers; Taproot also weighs reasons, confidence and the prerequisite graph.
          </p>
        </div>
      </div>
      {ev.config.notes && !ev.isPlaceholder && <RichText className="ev-eval__notes muted" text={ev.config.notes} />}
    </div>
  );
}

export const evaluationIsPlaceholder = !!evaluation.isPlaceholder;
