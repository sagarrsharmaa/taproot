/**
 * Shared toolkit for the labs-bio-a simulations (beetles, chance-vs-selection, giraffes):
 * responsive measuring, reduced motion, palette + colour ramps, a hand-rolled SVG chart,
 * legends, live region and small SVG helpers.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import './a-labs.css';

/* ───────── hooks ───────── */

/** Measures an element's content width (px) and keeps it updated. */
export function useElementWidth<T extends HTMLElement>(fallback = 720): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [w, setW] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) setW((prev) => (Math.abs(prev - next) >= 1 ? next : prev));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** Returns a function that calls `fn` the first time only. */
export function useOnce(fn: () => void): () => void {
  const done = useRef(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  return useCallback(() => {
    if (done.current) return;
    done.current = true;
    fnRef.current();
  }, []);
}

/** Forces a re-render (for animation state kept in refs). */
export function useRerender(): () => void {
  const [, set] = useState(0);
  return useCallback(() => set((n) => (n + 1) % 1_000_000), []);
}

/* ───────── numbers & easing ───────── */

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const easeInOut = (u: number) => {
  const t = clamp(u, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const easeOut = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
export const easeIn = (u: number) => Math.pow(clamp(u, 0, 1), 2);
/** 0 → 1 as x goes from e0 to e1. */
export const progress = (e0: number, e1: number, x: number) => clamp((x - e0) / (e1 - e0), 0, 1);

export function fmt(n: number, digits = 2): string {
  const s = n.toFixed(digits);
  return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s;
}
export const pct = (v: number) => `${Math.round(v * 100)}%`;

/* ───────── palette (SVG figure content only) ───────── */

export const BPAL = {
  paper: '#f6f1e7',
  surface: '#fffdf8',
  ink: '#1d2a22',
  inkSoft: '#46564c',
  muted: '#7d8a82',
  line: '#e3dccd',
  lineStrong: '#cfc5b1',
  forest: '#1f3d2b',
  leaf: '#3f8f5a',
  leafLight: '#8fd18a',
  root: '#c8924f',
  rootLight: '#e8c48a',
  soil: '#2a2017',
  soil2: '#3a2c20',
  fragile: '#d99a2b',
  purple: '#9b59b6',
  red: '#d1495b',
  gap: '#7a8a99',
  physics: '#2f6fdb',
  math: '#d9822b',
  biology: '#2a9d8f',
};

/** Colour used for "your prediction" ghosts across all three labs. */
export const GHOST = BPAL.purple;

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r: number, g: number, b: number) {
  return '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
}
/** Linear interpolation between two hex colours (in linear-light RGB, so midpoints don't go muddy). */
export function mixHex(a: string, b: string, t: number): string {
  const toLin = (c: number) => Math.pow(c / 255, 2.2);
  const toSrgb = (c: number) => 255 * Math.pow(clamp(c, 0, 1), 1 / 2.2);
  const A = hexToRgb(a).map(toLin);
  const B = hexToRgb(b).map(toLin);
  const u = clamp(t, 0, 1);
  return rgbToHex(toSrgb(lerp(A[0], B[0], u)), toSrgb(lerp(A[1], B[1], u)), toSrgb(lerp(A[2], B[2], u)));
}

/** Beetle colour ramp: 0 = leaf green → olive → 1 = bark brown (also darkens, so it reads without hue). */
const BEETLE_STOPS = ['#47975a', '#7f8f3e', '#8b7038', '#5e3f27'];
export function beetleColor(g: number): string {
  const t = clamp(g, 0, 1) * (BEETLE_STOPS.length - 1);
  const i = Math.min(BEETLE_STOPS.length - 2, Math.floor(t));
  return mixHex(BEETLE_STOPS[i], BEETLE_STOPS[i + 1], t - i);
}

/* ───────── SVG helpers ───────── */

/** Text with a soft halo so it stays legible over busy figure content. */
export function HaloText({
  x,
  y,
  children,
  size = 12,
  color = BPAL.ink,
  anchor = 'middle',
  weight = 600,
  mono = false,
  halo = BPAL.surface,
  haloWidth = 3.5,
  opacity,
}: {
  x: number;
  y: number;
  children: ReactNode;
  size?: number;
  color?: string;
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
  mono?: boolean;
  halo?: string;
  haloWidth?: number;
  opacity?: number;
}) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fontWeight={weight}
      textAnchor={anchor}
      fill={color}
      stroke={halo}
      strokeWidth={haloWidth}
      strokeLinejoin="round"
      paintOrder="stroke"
      opacity={opacity}
      fontFamily={mono ? 'var(--font-mono)' : 'var(--font-body)'}
    >
      {children}
    </text>
  );
}

/** Smallest "nice" step ≥ raw. */
export function niceTicks(min: number, max: number, target = 5): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / target;
  const e = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * e).find((s) => s >= raw - 1e-12) ?? 10 * e;
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + 1e-9; v += step) out.push(Math.abs(v) < 1e-12 ? 0 : +v.toFixed(10));
  return out;
}

/** Integer ticks 0..max with a friendly step (1, 2, 5, 10…), at most ~`target` of them. */
export function intTicks(max: number, target = 6): number[] {
  const step = [1, 2, 5, 10, 20, 25, 50].find((st) => max / st <= target) ?? 100;
  const out: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step) out.push(v);
  return out;
}

/* ───────── chart ───────── */

export interface ChartSeries {
  id: string;
  points: ReadonlyArray<readonly [number, number]>;
  color: string;
  width?: number;
  dash?: string;
  opacity?: number;
  /** Dot at the latest point. */
  head?: boolean;
  /** Dots at every point. */
  dots?: boolean;
  endLabel?: string;
}

export interface ChartAxis {
  min?: number;
  max: number;
  label: string;
  ticks?: number[];
  format?: (v: number) => string;
}

export type Scale = (v: number) => number;
export interface Plot {
  l: number;
  r: number;
  t: number;
  b: number;
}

/** Responsive SVG line chart (measures its own width, so text stays pixel-crisp at every size). */
export function BaChart({
  ariaLabel,
  height = 200,
  x,
  y,
  series,
  empty,
  overlay,
  underlay,
  post,
  rightPad = 12,
}: {
  ariaLabel: string;
  height?: number;
  x: ChartAxis;
  y: ChartAxis;
  series: ChartSeries[];
  empty?: ReactNode;
  overlay?: (sx: Scale, sy: Scale, plot: Plot) => ReactNode;
  underlay?: (sx: Scale, sy: Scale, plot: Plot) => ReactNode;
  /** Drawn last and unclipped (end labels that sit in the right margin). */
  post?: (sx: Scale, sy: Scale, plot: Plot) => ReactNode;
  rightPad?: number;
}) {
  const [ref, W] = useElementWidth<HTMLDivElement>(480);
  const clipId = 'bac' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const H = height;
  const xmin = x.min ?? 0;
  const ymin = y.min ?? 0;
  const yTicks = y.ticks ?? niceTicks(ymin, y.max, H < 170 ? 3 : 4);
  const xTicks = x.ticks ?? niceTicks(xmin, x.max, W < 380 ? 4 : 6);
  const fy = y.format ?? ((v: number) => String(+v.toFixed(2)));
  const fx = x.format ?? ((v: number) => String(+v.toFixed(2)));
  const yLabelW = Math.max(...yTicks.map((t) => fy(t).length)) * 6.6 + 12;
  const plot: Plot = { l: Math.max(30, yLabelW), r: W - rightPad, t: 22, b: H - 24 };
  const sx: Scale = (v) => plot.l + ((v - xmin) / (x.max - xmin || 1)) * (plot.r - plot.l);
  const sy: Scale = (v) => plot.b - ((v - ymin) / (y.max - ymin || 1)) * (plot.b - plot.t);
  const hasData = series.some((s) => s.points.length > 0);
  return (
    <div ref={ref} className="ba-chart">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        <defs>
          <clipPath id={clipId}>
            <rect x={plot.l - 6} y={plot.t - 8} width={plot.r - plot.l + 12} height={plot.b - plot.t + 14} />
          </clipPath>
        </defs>
        <rect x={plot.l} y={plot.t} width={plot.r - plot.l} height={plot.b - plot.t} fill={BPAL.surface} rx={4} />
        {yTicks.map((t) => (
          <g key={`y${t}`}>
            <line x1={plot.l} x2={plot.r} y1={sy(t)} y2={sy(t)} stroke={BPAL.line} strokeWidth={1} />
            <text x={plot.l - 6} y={sy(t) + 4} fontSize={11} textAnchor="end" fill={BPAL.muted} fontFamily="var(--font-mono)">
              {fy(t)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={`x${t}`} x={sx(t)} y={plot.b + 15} fontSize={11} textAnchor="middle" fill={BPAL.muted} fontFamily="var(--font-mono)">
            {fx(t)}
          </text>
        ))}
        <line x1={plot.l} x2={plot.r} y1={plot.b} y2={plot.b} stroke={BPAL.lineStrong} strokeWidth={1.5} />
        <line x1={plot.l} x2={plot.l} y1={plot.t} y2={plot.b} stroke={BPAL.lineStrong} strokeWidth={1.5} />
        <text x={plot.l} y={12} fontSize={11} fontWeight={650} fill={BPAL.inkSoft} fontFamily="var(--font-body)">
          {y.label}
        </text>
        <text x={plot.r} y={12} fontSize={11} fontWeight={650} textAnchor="end" fill={BPAL.inkSoft} fontFamily="var(--font-body)">
          {x.label} →
        </text>
        <g clipPath={`url(#${clipId})`}>
          {underlay?.(sx, sy, plot)}
          {series.map((s) =>
            s.points.length > 1 ? (
              <polyline
                key={s.id}
                points={s.points.map(([a, b]) => `${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join(' ')}
                fill="none"
                stroke={s.color}
                strokeWidth={s.width ?? 2.5}
                strokeDasharray={s.dash}
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={s.opacity ?? 1}
              />
            ) : null,
          )}
          {series.map((s) =>
            s.dots
              ? s.points.map(([a, b], i) => (
                  <circle key={`${s.id}-d${i}`} cx={sx(a)} cy={sy(b)} r={2.8} fill={s.color} stroke={BPAL.surface} strokeWidth={1.2} opacity={s.opacity ?? 1} />
                ))
              : null,
          )}
          {series.map((s) => {
            if (!s.head || s.points.length === 0) return null;
            const [a, b] = s.points[s.points.length - 1];
            return (
              <g key={`${s.id}-head`}>
                <circle cx={sx(a)} cy={sy(b)} r={7} fill={s.color} opacity={0.18} />
                <circle cx={sx(a)} cy={sy(b)} r={3.6} fill={s.color} stroke={BPAL.surface} strokeWidth={1.5} />
              </g>
            );
          })}
          {overlay?.(sx, sy, plot)}
        </g>
        {series.map((s) => {
          if (!s.endLabel || s.points.length < 1) return null;
          const [a, b] = s.points[s.points.length - 1];
          const px = Math.min(sx(a) + 6, plot.r + rightPad - 2);
          const anchor = sx(a) + 6 + s.endLabel.length * 6.5 > W ? 'end' : 'start';
          return (
            <HaloText key={`${s.id}-lbl`} x={anchor === 'end' ? Math.min(sx(a) - 6, W - 2) : px} y={clamp(sy(b) + 4, plot.t + 8, plot.b - 2)} size={10.5} color={s.color} anchor={anchor} weight={700}>
              {s.endLabel}
            </HaloText>
          );
        })}
        {post?.(sx, sy, plot)}
        {!hasData && empty && (
          <foreignObject x={plot.l} y={plot.t} width={Math.max(0, plot.r - plot.l)} height={Math.max(0, plot.b - plot.t)}>
            <div className="ba-chart__empty">{empty}</div>
          </foreignObject>
        )}
      </svg>
    </div>
  );
}

/** Legend row rendered as HTML (readable at any size; shape + colour, never colour alone). */
export function Legend({ items }: { items: { label: string; color: string; dash?: boolean; kind?: 'line' | 'box' | 'dot' }[] }) {
  return (
    <ul className="ba-legend" aria-label="Legend">
      {items.map((it) => (
        <li key={it.label}>
          {it.kind === 'box' ? (
            <span className="ba-legend__box" style={{ background: it.color }} aria-hidden="true" />
          ) : it.kind === 'dot' ? (
            <span className="ba-legend__dot" style={{ background: it.color }} aria-hidden="true" />
          ) : (
            <span className="ba-legend__swatch" style={{ borderTopColor: it.color, borderTopStyle: it.dash ? 'dashed' : 'solid' }} aria-hidden="true" />
          )}
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/** Visually hidden live region for announcing what just happened. */
export function LiveNote({ text }: { text: string }) {
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {text}
    </div>
  );
}

/** Segmented tabs (for multi-part labs). Arrow keys move between tabs. */
export function PartTabs<T extends string>({
  label,
  value,
  options,
  onChange,
  idBase,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; sub?: string }[];
  onChange: (v: T) => void;
  idBase: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const n = options.length;
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
    onChange(options[j].value);
    refs.current[j]?.focus();
  };
  return (
    <div className="ba-tabs" role="tablist" aria-label={label}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          id={`${idBase}-tab-${o.value}`}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          aria-controls={`${idBase}-panel`}
          tabIndex={value === o.value ? 0 : -1}
          className={`ba-tab ${value === o.value ? 'is-on' : ''}`}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => onKey(e, i)}
        >
          <span className="ba-tab__label">{o.label}</span>
          {o.sub && <span className="ba-tab__sub">{o.sub}</span>}
        </button>
      ))}
    </div>
  );
}

/** Small DNA glyph (for "genes" labels). */
export function DnaIcon({ size = 14, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false" style={{ display: 'inline-block', verticalAlign: '-2px' }}>
      <path d="M4 1c0 4 8 4 8 7s-8 3-8 7M12 1c0 4-8 4-8 7s8 3 8 7" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <path d="M5.5 3.5h5M5.5 12.5h5M6.5 6h3M6.5 10h3" stroke={color} strokeWidth={1.2} strokeLinecap="round" opacity={0.7} />
    </svg>
  );
}
