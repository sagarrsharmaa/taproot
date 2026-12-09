/**
 * The three tiers of a Taproot question, explained. Used on the domain picker and
 * the probe intro so learners know what is coming (and why honest confidence matters).
 */
import './probe-parts.css';

const TIERS = [
  {
    n: 1,
    title: 'Answer',
    ask: '“What do you think happens?”',
    body: 'Pick the answer you think is right — the only part a normal test checks.',
    glyph: (
      <svg viewBox="0 0 48 40" aria-hidden="true">
        {[8, 20, 32].map((y, i) => (
          <g key={y}>
            <circle cx="8" cy={y} r="4.5" fill={i === 1 ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" />
            <rect x="17" y={y - 2.5} width={i === 1 ? 26 : 20} height="5" rx="2.5" fill="currentColor" opacity={i === 1 ? 0.9 : 0.3} />
          </g>
        ))}
      </svg>
    ),
  },
  {
    n: 2,
    title: 'Reason',
    ask: '“Why do you think so?”',
    body: 'Pick the reason closest to your own thinking, or write it in your words. This is where hidden ideas show up.',
    glyph: (
      <svg viewBox="0 0 48 40" aria-hidden="true">
        <path d="M6 6h36a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H20l-8 7v-7H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <rect x="10" y="12" width="26" height="4" rx="2" fill="currentColor" opacity="0.85" />
        <rect x="10" y="19.5" width="18" height="4" rx="2" fill="currentColor" opacity="0.4" />
      </svg>
    ),
  },
  {
    n: 3,
    title: 'Confidence',
    ask: '“How sure are you?”',
    body: '“Just guessing” is a perfectly good answer. Honest confidence separates a shaky idea from a firmly held one.',
    glyph: (
      <svg viewBox="0 0 48 40" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={6 + i * 10} y={30 - (i + 1) * 6} width="7" height={(i + 1) * 6 + 4} rx="2" fill="currentColor" opacity={i < 3 ? 0.9 : 0.25} />
        ))}
      </svg>
    ),
  },
];

export default function TierSteps({ compact = false, headingLevel = 3 }: { compact?: boolean; headingLevel?: 2 | 3 | 4 }) {
  const H = `h${headingLevel}` as 'h2' | 'h3' | 'h4';
  return (
    <ol className={`pb-tiers ${compact ? 'pb-tiers--compact' : ''}`} aria-label="The three tiers of every question">
      {TIERS.map((t) => (
        <li key={t.n} className={`pb-tier pb-tier--${t.n}`}>
          <div className="pb-tier__glyph">{t.glyph}</div>
          <div className="pb-tier__text">
            <div className="pb-tier__eyebrow">Tier {t.n}</div>
            <H className="pb-tier__title">
              {t.title} <span className="pb-tier__ask">{t.ask}</span>
            </H>
            <p className="pb-tier__body">{t.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
