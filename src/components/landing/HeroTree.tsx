/**
 * Hero illustration: a healthy-looking plant (what a grade sees) above a ground line,
 * and below it the root system (what Taproot sees) — one root turns out to be rotten:
 * the hidden misconception. Hand-built SVG; growth animation is CSS-only and fully
 * disabled under prefers-reduced-motion (the final state is shown instead).
 */
import type { CSSProperties } from 'react';
import './hero-tree.css';

type Seg = { d: string; w: number; delay: number; dur?: number; light?: boolean };

const GROUND_Y = 252;

/** Taproot (thick → thin) and lateral roots. Delays are in seconds. */
const ROOTS: Seg[] = [
  { d: 'M240 254 C 241 290, 238 330, 240 370', w: 9, delay: 0.55, dur: 0.7 },
  { d: 'M240 370 C 242 410, 237 450, 240 488', w: 6, delay: 1.15, dur: 0.6 },
  { d: 'M240 488 C 242 512, 239 534, 241 556', w: 3.5, delay: 1.65, dur: 0.5 },
  { d: 'M240 286 C 214 294, 186 292, 158 310 S 112 344, 88 362', w: 4.5, delay: 0.85 },
  { d: 'M240 300 C 268 306, 296 302, 326 320 S 370 352, 394 362', w: 4.5, delay: 0.95 },
  { d: 'M240 392 C 264 402, 290 408, 314 430 S 350 466, 362 488', w: 3.5, delay: 1.35 },
  { d: 'M240 446 C 222 456, 204 466, 190 490', w: 2.5, delay: 1.6, dur: 0.7 },
  { d: 'M240 470 C 256 480, 270 494, 276 512', w: 2.5, delay: 1.7, dur: 0.7 },
  // rootlets
  { d: 'M158 310 C 150 324, 150 338, 140 350', w: 1.6, delay: 1.7, dur: 0.6, light: true },
  { d: 'M112 344 C 100 342, 86 346, 72 340', w: 1.6, delay: 1.85, dur: 0.6, light: true },
  { d: 'M326 320 C 334 334, 332 348, 342 360', w: 1.6, delay: 1.75, dur: 0.6, light: true },
  { d: 'M370 352 C 382 348, 396 350, 410 344', w: 1.6, delay: 1.9, dur: 0.6, light: true },
  { d: 'M314 430 C 318 446, 312 458, 316 472', w: 1.6, delay: 2.0, dur: 0.6, light: true },
  { d: 'M200 300 C 196 312, 190 320, 180 326', w: 1.6, delay: 1.5, dur: 0.5, light: true },
  { d: 'M282 304 C 286 316, 292 324, 302 330', w: 1.6, delay: 1.55, dur: 0.5, light: true },
  { d: 'M190 490 C 182 498, 180 508, 172 514', w: 1.3, delay: 2.1, dur: 0.5, light: true },
];

/** The root that turns out to hold the misconception. */
const ROT_ROOT = 'M240 352 C 214 362, 188 370, 164 392 S 124 432, 106 458';
const ROT_LETS = ['M164 392 C 154 404, 152 418, 142 428', 'M124 432 C 112 432, 100 438, 88 434'];

const NODES: [number, number][] = [
  [158, 310],
  [326, 320],
  [240, 370],
  [314, 430],
  [240, 488],
];

/** Deterministic soil specks. */
const SPECKS = (() => {
  let a = 1337;
  const rnd = () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
  return Array.from({ length: 46 }, () => ({
    x: 14 + rnd() * 452,
    y: GROUND_Y + 18 + rnd() * 296,
    r: 0.8 + rnd() * 2.4,
    o: 0.25 + rnd() * 0.5,
  }));
})();

const LEAVES: { d: string; rib: string; fill: string; origin: string; delay: number }[] = [
  {
    d: 'M240 214 C 222 214, 196 204, 178 178 C 204 176, 228 190, 240 214 Z',
    rib: 'M238 212 Q 212 200 184 181',
    fill: '#3f8f5a',
    origin: '100% 100%',
    delay: 0.45,
  },
  {
    d: 'M241 196 C 260 194, 288 184, 306 160 C 280 156, 254 170, 241 196 Z',
    rib: 'M243 194 Q 272 180 300 162',
    fill: '#8fd18a',
    origin: '0% 100%',
    delay: 0.6,
  },
  {
    d: 'M240 160 C 224 158, 202 144, 190 118 C 212 118, 232 134, 240 160 Z',
    rib: 'M238 157 Q 214 142 195 121',
    fill: '#8fd18a',
    origin: '100% 100%',
    delay: 0.75,
  },
  {
    d: 'M241 140 C 258 138, 280 124, 292 100 C 270 98, 250 114, 241 140 Z',
    rib: 'M243 137 Q 266 122 287 103',
    fill: '#3f8f5a',
    origin: '0% 100%',
    delay: 0.9,
  },
  {
    d: 'M240 108 C 230 96, 228 80, 240 62 C 252 80, 250 96, 240 108 Z',
    rib: 'M240 104 L 240 70',
    fill: '#8fd18a',
    origin: '50% 100%',
    delay: 1.05,
  },
];

const GRASS = [
  'M36 252 l -3 -10 M40 252 l 1 -13 M44 252 l 4 -9',
  'M120 249 l -3 -9 M124 249 l 1 -12 M128 249 l 4 -8',
  'M352 250 l -3 -10 M356 250 l 1 -12 M360 250 l 4 -9',
  'M436 251 l -3 -9 M440 251 l 1 -11 M444 251 l 4 -8',
  'M196 253 l -2 -7 M200 253 l 1 -9',
  'M284 252 l -1 -8 M288 252 l 3 -7',
];

const v = (props: Record<string, string | number>) => props as CSSProperties;

export default function HeroTree() {
  return (
    <svg className="ht" viewBox="0 0 480 580" role="img" aria-labelledby="ht-title ht-desc">
      <title id="ht-title">What a grade sees, and what Taproot sees</title>
      <desc id="ht-desc">
        Above the ground, a healthy-looking plant carries a quiz score of 9 out of 10. Below the ground, its root system
        spreads out — and one root is glowing red with rot: a hidden misconception that the score cannot show.
      </desc>
      <defs>
        <filter id="ht-glow-filter" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <linearGradient id="ht-soil-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a2c20" />
          <stop offset="0.35" stopColor="#2a2017" />
          <stop offset="1" stopColor="#211910" />
        </linearGradient>
      </defs>

      {/* ---------- Above ground: what a grade sees ---------- */}
      <text className="ht-label ht-label--sky" x="22" y="34">
        What a grade sees
      </text>

      <g className="ht-plant">
        <path className="ht-grow ht-stem" d="M240 252 C 238 220, 243 180, 240 140 S 239 100, 240 70" pathLength={1} style={v({ '--d': '0.15s', '--dur': '0.9s' })} />
        {LEAVES.map((l, i) => (
          <g key={i} className="ht-leaf" style={v({ '--d': `${l.delay}s`, transformOrigin: l.origin })}>
            <path d={l.d} fill={l.fill} />
            <path d={l.rib} stroke="#1f3d2b" strokeOpacity="0.35" strokeWidth="1.2" fill="none" strokeLinecap="round" />
          </g>
        ))}
      </g>

      {/* Quiz score tag */}
      <g className="ht-tag">
        <path d="M296 116 C 300 104, 312 96, 326 92" fill="none" stroke="#7d8a82" strokeWidth="1.4" strokeDasharray="3 4" />
        <g transform="rotate(-4 394 66)">
          <rect x="322" y="30" width="144" height="76" rx="12" fill="#fffdf8" stroke="#e3dccd" strokeWidth="1.5" />
          <text className="ht-tag__eyebrow" x="338" y="52">
            Quiz score
          </text>
          <text className="ht-tag__score" x="338" y="88">
            9/10
          </text>
          <circle cx="442" cy="74" r="13" fill="#e6f3e4" />
          <path d="M435 74 l5 5 l9 -10" fill="none" stroke="#3f8f5a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>

      {/* ---------- Ground & soil ---------- */}
      <path
        d={`M0 ${GROUND_Y} C 60 244, 120 258, 180 250 S 300 244, 360 252 S 450 256, 480 248 V 556 Q 480 580 456 580 H 24 Q 0 580 0 556 Z`}
        fill="url(#ht-soil-grad)"
      />
      <path
        d={`M0 ${GROUND_Y} C 60 244, 120 258, 180 250 S 300 244, 360 252 S 450 256, 480 248`}
        fill="none"
        stroke="#c8924f"
        strokeOpacity="0.55"
        strokeWidth="2"
      />
      <g className="ht-grass" stroke="#3f8f5a" strokeWidth="2" strokeLinecap="round" fill="none">
        {GRASS.map((g, i) => (
          <path key={i} d={g} />
        ))}
      </g>
      <g aria-hidden="true">
        {SPECKS.map((s, i) => (
          <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.r.toFixed(1)} fill="#c8924f" opacity={(s.o * 0.35).toFixed(2)} />
        ))}
      </g>

      {/* ---------- Roots ---------- */}
      <g fill="none" strokeLinecap="round">
        {ROOTS.map((r, i) => (
          <path
            key={i}
            className="ht-grow"
            d={r.d}
            pathLength={1}
            stroke={r.light ? '#e8c48a' : '#c8924f'}
            strokeOpacity={r.light ? 0.75 : 1}
            strokeWidth={r.w}
            style={v({ '--d': `${r.delay}s`, ...(r.dur ? { '--dur': `${r.dur}s` } : {}) })}
          />
        ))}

        {/* The root that looks fine at first… */}
        <path className="ht-grow" d={ROT_ROOT} pathLength={1} stroke="#c8924f" strokeWidth={4.5} style={v({ '--d': '1.1s' })} />
        {ROT_LETS.map((d, i) => (
          <path key={i} className="ht-grow" d={d} pathLength={1} stroke="#e8c48a" strokeOpacity={0.75} strokeWidth={1.6} style={v({ '--d': `${1.8 + i * 0.1}s`, '--dur': '0.6s' })} />
        ))}

        {/* …until Taproot reveals the rot. */}
        <g className="ht-rot">
          <g className="ht-rot__halo" filter="url(#ht-glow-filter)">
            <path d={ROT_ROOT} stroke="#d1495b" strokeWidth={16} />
            {ROT_LETS.map((d, i) => (
              <path key={i} d={d} stroke="#d1495b" strokeWidth={8} />
            ))}
          </g>
          <path d={ROT_ROOT} stroke="#d1495b" strokeWidth={5} />
          {ROT_LETS.map((d, i) => (
            <path key={i} d={d} stroke="#d1495b" strokeWidth={2} />
          ))}
          {[
            [196, 368, 1.9],
            [150, 408, 2.2],
            [118, 442, 1.6],
          ].map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#2a2017" opacity="0.6" />
          ))}
        </g>
      </g>

      {/* Concept junctions (the prerequisite graph) */}
      <g className="ht-nodes">
        {NODES.map(([x, y], i) => (
          <circle key={i} className="ht-node" cx={x} cy={y} r={4.5} fill="#e8c48a" stroke="#2a2017" strokeWidth="2" style={v({ '--d': `${1.9 + i * 0.08}s` })} />
        ))}
        <circle className="ht-node ht-node--rot" cx={164} cy={392} r={5.5} fill="#d1495b" stroke="#2a2017" strokeWidth="2" style={v({ '--d': '2.45s' })} />
      </g>

      {/* Drawn after the roots, with a soil halo, so a root never strikes through it. */}
      <text className="ht-label ht-label--soil ht-label--halo" x="22" y="284">
        What Taproot sees
      </text>

      {/* Rot annotation */}
      <g className="ht-callout">
        <path d="M104 466 C 100 482, 92 494, 84 506" fill="none" stroke="#f3e9d8" strokeOpacity="0.6" strokeWidth="1.4" strokeDasharray="3 4" />
        <text className="ht-callout__title" x="20" y="530">
          Hidden misconception
        </text>
        <text className="ht-callout__sub" x="20" y="551">
          right answers, wrong reason
        </text>
      </g>
    </svg>
  );
}
