/** "Tracing your roots…" interstitial shown while the diagnosis is computed (~1.2 s). */
import { useEffect, useState } from 'react';
import './probe-parts.css';

const STEPS = ['Weighing your reasons', 'Checking how sure you were', 'Following prerequisites down to the roots'];

const ROOTS = [
  'M100 34 C 100 60, 98 86, 100 120 S 102 150, 100 168',
  'M100 58 C 84 64, 70 62, 56 76 S 40 98, 30 108',
  'M100 66 C 116 72, 132 70, 146 86 S 162 106, 172 114',
  'M100 96 C 88 104, 76 110, 66 126 S 56 144, 52 156',
  'M100 104 C 112 112, 124 118, 134 134 S 142 150, 146 160',
  'M56 76 C 52 88, 54 98, 46 106',
  'M146 86 C 150 98, 148 108, 156 116',
];

export default function TracingRoots({ answered }: { answered: number }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), 400);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className="pb-trace fade-up" role="status" aria-live="polite" aria-label="Tracing your roots">
      <svg className="pb-trace__art" viewBox="0 0 200 180" aria-hidden="true">
        <path d="M0 34H200V162Q200 180 182 180H18Q0 180 0 162Z" fill="var(--soil)" />
        <path d="M0 34h200" stroke="var(--root-light)" strokeOpacity="0.4" strokeWidth="2" />
        <path className="pb-trace__plant" d="M100 34c0-10-6-17-16-19 0 10 6 17 16 19zM100 34c0-9 6-15 14-16 0 9-6 15-14 16z" fill="var(--leaf-light)" />
        {ROOTS.map((d, i) => (
          <path
            key={i}
            className="pb-trace__root"
            d={d}
            pathLength={1}
            stroke={i === 3 ? 'var(--c-misconception)' : 'var(--root-light)'}
            strokeWidth={i === 0 ? 4 : i < 5 ? 2.6 : 1.6}
            style={{ animationDelay: `${i * 110}ms` }}
          />
        ))}
        <circle className="pb-trace__scan" cx="100" cy="40" r="10" fill="none" stroke="var(--leaf-light)" strokeWidth="2" />
      </svg>
      {/* h2: the probe header above already carries the page h1 (the subject name). */}
      <h2 className="pb-trace__title">Tracing your roots…</h2>
      <p className="pb-trace__step" key={step}>
        {STEPS[step]}
      </p>
      <p className="pb-trace__meta">
        {answered} questions · {answered * 3} clues (answer, reason and confidence for each)
      </p>
    </div>
  );
}
