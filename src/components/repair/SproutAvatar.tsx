/**
 * Sprout — the curious novice protégé the learner teaches.
 * A hand-drawn SVG seedling with 5 growth stages and 3 expressions.
 *   growth 0 seed · 1 sprout (still wearing its seed-coat hat) · 2 two leaves · 3 small plant · 4 flowering
 * Its roots grow underground as it learns (the taproot motif).
 * Idle sway + blink; everything is disabled under prefers-reduced-motion.
 */
import { useId } from 'react';
import './sprout-avatar.css';

export type SproutGrowth = 0 | 1 | 2 | 3 | 4;
export type SproutExpression = 'curious' | 'confused' | 'delighted';

export const GROWTH_LABELS = ['a seed', 'a tiny sprout', 'a seedling with two leaves', 'a small plant', 'a flowering plant'] as const;

const INK = '#1d2a22';
const LEAF = '#3f8f5a';
const LEAF_LIGHT = '#8fd18a';
const ROOT = '#c8924f';
const ROOT_LIGHT = '#e8c48a';
const SOIL = '#2a2017';
const SURFACE = '#fffdf8';
const BLUSH = '#d1495b';
const GOLD = '#d99a2b';

interface SproutAvatarProps {
  growth?: SproutGrowth;
  expression?: SproutExpression;
  /** Eyes glance up while Sprout is "thinking" (waiting for a reply). */
  thinking?: boolean;
  /** Rendered width in px (height follows the 160×190 aspect). */
  size?: number;
  className?: string;
  /** Override the accessible label. Pass "" to hide from assistive tech (decorative). */
  label?: string;
}

/** Root paths per growth stage (taproot first, then laterals). */
const ROOTS: string[][] = [
  ['M80 147 L80 151'],
  ['M80 147 C80 151 81 154 80 158'],
  ['M80 147 C80 153 79 159 80 166', 'M80 155 C76 157 72 157 68 160', 'M80 158 C84 160 88 160 92 163'],
  [
    'M80 147 C80 156 79 165 80 174',
    'M80 153 C75 155 69 155 63 159',
    'M80 156 C85 158 91 158 97 162',
    'M80 163 C76 166 71 167 67 171',
    'M80 166 C84 169 89 170 92 174',
  ],
  [
    'M80 147 C80 158 79 170 80 183',
    'M80 152 C74 154 66 154 58 159',
    'M80 155 C86 157 94 157 103 161',
    'M80 162 C75 165 69 166 63 171',
    'M80 165 C85 168 91 169 97 174',
    'M80 172 C77 175 73 177 70 181',
    'M80 175 C83 177 86 179 88 182',
    'M60 158 C57 161 55 164 54 168',
    'M101 161 C104 164 105 167 106 170',
  ],
];

function Face({ expression, thinking }: { expression: SproutExpression; thinking: boolean }) {
  const look = thinking ? 'translate(1.6 -2.2)' : undefined;
  if (expression === 'delighted') {
    return (
      <g className="rpr-sa__face">
        <path d="M63 118 q5.5 -7.5 11 0" stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <path d="M86 118 q5.5 -7.5 11 0" stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <circle cx="61" cy="127" r="5.5" fill={BLUSH} opacity="0.32" />
        <circle cx="99" cy="127" r="5.5" fill={BLUSH} opacity="0.32" />
        <path d="M70.5 125.5 q9.5 11 19 0 q-9.5 3 -19 0 Z" fill={INK} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M75.5 131.4 q4.5 3.4 9 0 q-4.5 -1.6 -9 0 Z" fill={BLUSH} />
      </g>
    );
  }
  if (expression === 'confused') {
    return (
      <g className="rpr-sa__face">
        <g className="rpr-sa__eyes" transform={look}>
          <circle cx="69" cy="117" r="4.6" fill={INK} />
          <circle cx="70.4" cy="115.4" r="1.4" fill={SURFACE} />
          <ellipse cx="91" cy="117.5" rx="3.6" ry="3" fill={INK} />
          <circle cx="92" cy="116.4" r="1.1" fill={SURFACE} />
        </g>
        <path d="M62.5 106.5 q6 -4.5 12 -1.5" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M86 108.5 q5.5 1.5 11 -0.5" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <circle cx="61" cy="127" r="5" fill={BLUSH} opacity="0.16" />
        <circle cx="99" cy="127" r="5" fill={BLUSH} opacity="0.16" />
        <path d="M71 131 q2.25 -3 4.5 0 t4.5 0 t4.5 0 t4.5 0" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path className="rpr-sa__drop" d="M113 94 q4.5 6.5 0 10 q-4.5 -3.5 0 -10 Z" fill="#2f6fdb" opacity="0.5" />
      </g>
    );
  }
  // curious
  return (
    <g className="rpr-sa__face">
      <g className="rpr-sa__eyes" transform={look}>
        <circle cx="69" cy="117" r="4.8" fill={INK} />
        <circle cx="70.5" cy="115.3" r="1.6" fill={SURFACE} />
        <circle cx="91" cy="117" r="4.8" fill={INK} />
        <circle cx="92.5" cy="115.3" r="1.6" fill={SURFACE} />
      </g>
      <path d="M63 107.5 q5.5 -2.5 11 -0.5" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M85.5 105 q6 -5 11.5 -1.5" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <circle cx="61" cy="127" r="5" fill={BLUSH} opacity="0.18" />
      <circle cx="99" cy="127" r="5" fill={BLUSH} opacity="0.18" />
      <ellipse cx="80" cy="130" rx="3" ry="3.6" fill={INK} />
    </g>
  );
}

function Leaf({ d, vein, className }: { d: string; vein: string; className: string }) {
  return (
    <g className={className}>
      <path d={d} fill={LEAF} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
      <path d={vein} stroke={LEAF_LIGHT} strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.9" />
    </g>
  );
}

function PlantTop({ growth }: { growth: SproutGrowth }) {
  if (growth === 0) {
    // the seed's crack, with the faintest hint of green peeking out
    return (
      <g>
        <path d="M71 94.5 l3.5 4.2 l3.6 -4.4 l3.6 4.4 l3.6 -4.2" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M78 96.5 q1.6 -3.4 3.4 0" stroke={LEAF_LIGHT} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (growth === 1) {
    return (
      <g>
        <path d="M82 92 C82 83 78.5 77 83 72 C87 68 92.5 70.5 89.5 76" stroke={LEAF} strokeWidth="3.2" fill="none" strokeLinecap="round" />
        <path d="M89.5 76 C93 70.5 99 70.5 101 74 C97 78 92.5 78.5 89.5 76 Z" fill={LEAF_LIGHT} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        {/* seed-coat hat, still stuck on */}
        <path d="M57 103 C56.5 89.5 69 82.5 81.5 83.5 C89.5 84.2 95 87.4 96.5 91 C84 89.5 69.5 93.5 57 103 Z" fill={ROOT} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
        <path d="M64 95 C70 90 77 88 84 87.5" stroke={ROOT_LIGHT} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  const stemTop = growth === 2 ? 72 : growth === 3 ? 48 : 38;
  return (
    <g>
      <path d={`M80 92 C80.5 ${92 - (92 - stemTop) * 0.35} 81.5 ${92 - (92 - stemTop) * 0.7} 80 ${stemTop}`} stroke={LEAF} strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <Leaf
        className="rpr-sa__leaf rpr-sa__leaf--l"
        d={growth === 2 ? 'M80 75 C72 62.5 57.5 61 49.5 68.5 C56.5 78.5 71 80.5 80 75 Z' : 'M80 79 C71 65 54 63.5 45 72 C53 83 70 85 80 79 Z'}
        vein={growth === 2 ? 'M79 74.5 C70 70.5 62 69.5 55 69.5' : 'M79 78.5 C69 74 59.5 72.5 51 72.5'}
      />
      <Leaf
        className="rpr-sa__leaf rpr-sa__leaf--r"
        d={growth === 2 ? 'M80 75 C88 62.5 102.5 61 110.5 68.5 C103.5 78.5 89 80.5 80 75 Z' : 'M80 79 C89 65 106 63.5 115 72 C107 83 90 85 80 79 Z'}
        vein={growth === 2 ? 'M81 74.5 C90 70.5 98 69.5 105 69.5' : 'M81 78.5 C91 74 100.5 72.5 109 72.5'}
      />
      {growth >= 3 && (
        <>
          <Leaf className="rpr-sa__leaf rpr-sa__leaf--l2" d="M80 62 C75 52.5 65.5 51.5 60 56.5 C65 63 74 65 80 62 Z" vein="M79 61.5 C73.5 59 68.5 57.5 64 57" />
          <Leaf className="rpr-sa__leaf rpr-sa__leaf--r2" d="M80 62 C85 52.5 94.5 51.5 100 56.5 C95 63 86 65 80 62 Z" vein="M81 61.5 C86.5 59 91.5 57.5 96 57" />
        </>
      )}
      {growth === 3 && <path d="M80 49 C75.5 43 77.5 37.5 80 35 C82.5 37.5 84.5 43 80 49 Z" fill={LEAF_LIGHT} stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />}
      {growth === 4 && (
        <g className="rpr-sa__flower">
          {Array.from({ length: 8 }, (_, k) => (
            <ellipse key={k} cx="80" cy="19.5" rx="4.8" ry="9.2" transform={`rotate(${k * 45} 80 31)`} fill={SURFACE} stroke={INK} strokeWidth="1.7" />
          ))}
          <circle cx="80" cy="31" r="6.6" fill={GOLD} stroke={INK} strokeWidth="1.8" />
          <circle cx="78" cy="29.5" r="1" fill={ROOT} />
          <circle cx="82" cy="31.5" r="1" fill={ROOT} />
          <circle cx="79" cy="33" r="0.9" fill={ROOT} />
        </g>
      )}
    </g>
  );
}

function Spark({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <path
      className="rpr-sa__spark"
      style={{ animationDelay: `${delay}ms` }}
      d={`M${x} ${y - 6 * s} Q${x + 1.2 * s} ${y - 1.2 * s} ${x + 6 * s} ${y} Q${x + 1.2 * s} ${y + 1.2 * s} ${x} ${y + 6 * s} Q${x - 1.2 * s} ${y + 1.2 * s} ${x - 6 * s} ${y} Q${x - 1.2 * s} ${y - 1.2 * s} ${x} ${y - 6 * s} Z`}
      fill={GOLD}
    />
  );
}

export default function SproutAvatar({ growth = 0, expression = 'curious', thinking = false, size = 150, className = '', label }: SproutAvatarProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const sketchId = `rpr-sketch-${uid}`;
  const g = Math.max(0, Math.min(4, growth)) as SproutGrowth;
  const seed = g === 0;
  const aria = label ?? `Sprout, ${GROWTH_LABELS[g]}, looking ${expression === 'delighted' ? 'delighted' : expression}`;
  const decorative = label === '';

  return (
    <svg
      className={`rpr-sa rpr-sa--${expression} ${thinking ? 'is-thinking' : ''} ${className}`}
      width={size}
      height={(size * 190) / 160}
      viewBox="0 0 160 190"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : aria}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      <defs>
        {/* gentle wobble so outlines feel hand-drawn */}
        <filter id={sketchId} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>

      {/* soil cross-section */}
      <path d="M8 147 C42 141.5 118 141.5 152 147 L152 177 C152 184 147 189 140 189 L20 189 C13 189 8 184 8 177 Z" fill={SOIL} />
      <path d="M8 147 C42 141.5 118 141.5 152 147" stroke="#4a3a2a" strokeWidth="2" fill="none" />
      <g fill="#7d8a82" opacity="0.45">
        <ellipse cx="30" cy="167" rx="3.2" ry="2.2" />
        <ellipse cx="126" cy="174" rx="2.6" ry="1.8" />
        <ellipse cx="116" cy="157" rx="1.8" ry="1.3" />
        <ellipse cx="42" cy="181" rx="2.2" ry="1.5" />
        <ellipse cx="139" cy="160" rx="1.6" ry="1.2" />
      </g>
      <path d="M22 145.5 l2.2 -6.5 l2.2 6.5 M27 145 l1.6 -4.4 l1.6 4.4 M131 145 l2 -5.6 l2 5.6" stroke={LEAF} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />

      {/* roots grow as Sprout learns */}
      <g key={`roots-${g}`} className="rpr-sa__roots" stroke={ROOT_LIGHT} fill="none" strokeLinecap="round">
        {ROOTS[g].map((d, i) => (
          <path key={i} d={d} pathLength={1} strokeWidth={i === 0 ? 3.2 : 2.1} style={{ animationDelay: `${i * 90}ms` }} />
        ))}
      </g>

      <ellipse cx="80" cy="146.5" rx="27" ry="3.2" fill={INK} opacity="0.28" />

      <g className="rpr-sa__sway">
        <g className="rpr-sa__tilt" filter={`url(#${sketchId})`}>
          <g key={`top-${g}`} className="rpr-sa__grow">
            <PlantTop growth={g} />
          </g>
          {/* body */}
          <path
            d="M80 90 C99 89 110.5 102 110.5 118.5 C110.5 135.5 97.5 146.5 80 146.5 C62 146.5 49.5 135.5 49.5 118.5 C49.5 102 61 91 80 90 Z"
            fill={seed ? ROOT : LEAF_LIGHT}
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M100.5 103 C107 112 107 128 98 138" stroke={seed ? '#a87538' : LEAF} strokeWidth="3.4" fill="none" strokeLinecap="round" opacity="0.35" />
          <ellipse cx="72" cy="127" rx="15" ry="11" fill={seed ? ROOT_LIGHT : SURFACE} opacity={seed ? 0.45 : 0.28} />
          <g key={expression} className="rpr-sa__pop">
            <Face expression={expression} thinking={thinking} />
          </g>
        </g>
      </g>

      {expression === 'curious' && (
        <text className="rpr-sa__q" x="122" y="88" fontFamily="Fraunces Variable, Georgia, serif" fontWeight="700" fontSize="22" fill={LEAF}>
          ?
        </text>
      )}
      {expression === 'confused' && (
        <path className="rpr-sa__q" d="M118 82 c6 -6 14 -1 10 5 c-3 4 -9 2 -7 -2" stroke="#7d8a82" strokeWidth="2" fill="none" strokeLinecap="round" />
      )}
      {expression === 'delighted' && (
        <g>
          <Spark x={36} y={96} s={1} />
          <Spark x={126} y={84} s={1.2} delay={300} />
          <Spark x={132} y={118} s={0.8} delay={650} />
          <Spark x={28} y={124} s={0.7} delay={900} />
        </g>
      )}
    </svg>
  );
}

/** Tiny static Sprout head for chat bubbles. */
export function SproutMini({ size = 34 }: { size?: number }) {
  return (
    <svg className="rpr-sa-mini" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="19" fill="#e6f3e4" />
      <path d="M20 15 C20 12 20.4 10 20 8" stroke={LEAF} strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M20 10 C17 6 12 6 10 8.5 C12.5 11.5 17 12 20 10 Z" fill={LEAF} stroke={INK} strokeWidth="1.1" />
      <path d="M20 10 C23 6 28 6 30 8.5 C27.5 11.5 23 12 20 10 Z" fill={LEAF} stroke={INK} strokeWidth="1.1" />
      <ellipse cx="20" cy="25" rx="11" ry="10.5" fill={LEAF_LIGHT} stroke={INK} strokeWidth="1.4" />
      <circle cx="16" cy="24" r="1.7" fill={INK} />
      <circle cx="24" cy="24" r="1.7" fill={INK} />
      <path d="M17.5 28.5 q2.5 2.2 5 0" stroke={INK} strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <circle cx="13.5" cy="28" r="1.8" fill={BLUSH} opacity="0.25" />
      <circle cx="26.5" cy="28" r="1.8" fill={BLUSH} opacity="0.25" />
    </svg>
  );
}
