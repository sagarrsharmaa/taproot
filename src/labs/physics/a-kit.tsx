/**
 * Small shared toolkit for the labs-physics-a simulations: responsive measuring, reduced-motion,
 * a hand-rolled SVG line chart, vector arrows, number formatting.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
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

/** Returns a function that calls `fn` the first time only (onObserved is "call once"). */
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

/* ───────── numbers ───────── */

/** Smallest "nice" number (1, 2, 2.5, 5 × 10ⁿ) ≥ x. */
export function niceCeil(x: number): number {
  if (!(x > 0)) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(x)));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * e >= x - 1e-9) return m * e;
  return 10 * e;
}

/** Evenly spaced "nice" ticks from min to max (inclusive). */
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

/** Fixed-digit formatting that never shows "-0.00". */
export function fmt(n: number, digits = 2): string {
  const s = n.toFixed(digits);
  return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s;
}

/** Thousands separators: 9000 → "9,000". */
export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const smoothstep = (e0: number, e1: number, x: number) => {
  const u = clamp((x - e0) / (e1 - e0), 0, 1);
  return u * u * (3 - 2 * u);
};

/* ───────── palette (SVG figure content only) ───────── */

export const PAL = {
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
  fragile: '#d99a2b',
  red: '#d1495b',
  physics: '#2f6fdb',
  math: '#d9822b',
};

/* ───────── vector arrows ───────── */

/**
 * A horizontal-or-any-direction arrow. `kind="force"` draws a bold block arrow, `kind="velocity"`
 * a slim line with an open chevron — so force and velocity differ by shape, not only colour.
 */
export function Arrow({
  x1,
  y1,
  x2,
  y2,
  color,
  kind = 'force',
  width,
  opacity = 1,
  dashed = false,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  kind?: 'force' | 'velocity';
  width?: number;
  opacity?: number;
  dashed?: boolean;
}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1.5) return null;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  if (kind === 'force') {
    const w = width ?? 7;
    const head = Math.min(len * 0.6, w * 2.1);
    const hw = w * 1.25;
    const bx = x2 - ux * head;
    const by = y2 - uy * head;
    const pts = [
      [x1 + (nx * w) / 2, y1 + (ny * w) / 2],
      [bx + (nx * w) / 2, by + (ny * w) / 2],
      [bx + nx * hw, by + ny * hw],
      [x2, y2],
      [bx - nx * hw, by - ny * hw],
      [bx - (nx * w) / 2, by - (ny * w) / 2],
      [x1 - (nx * w) / 2, y1 - (ny * w) / 2],
    ];
    return (
      <polygon
        points={pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}
        fill={color}
        stroke={PAL.surface}
        strokeWidth={1.2}
        strokeLinejoin="round"
        opacity={opacity}
      />
    );
  }
  const w = width ?? 2.5;
  const head = Math.min(len * 0.5, 9);
  return (
    <g opacity={opacity} stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <line x1={x1} y1={y1} x2={x2 - ux * 1} y2={y2 - uy * 1} strokeDasharray={dashed ? '5 4' : undefined} />
      <polyline
        points={`${x2 - ux * head + nx * head * 0.62},${y2 - uy * head + ny * head * 0.62} ${x2},${y2} ${x2 - ux * head - nx * head * 0.62},${y2 - uy * head - ny * head * 0.62}`}
      />
    </g>
  );
}

/** Text with a soft paper halo so it stays legible over busy figure content. */
export function HaloText({
  x,
  y,
  children,
  size = 12,
  color = PAL.ink,
  anchor = 'middle',
  weight = 600,
  mono = false,
  halo = PAL.surface,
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
      strokeWidth={3.5}
      strokeLinejoin="round"
      paintOrder="stroke"
      fontFamily={mono ? 'var(--font-mono)' : 'var(--font-body)'}
    >
      {children}
    </text>
  );
}

/* ───────── chart ───────── */

export interface ChartSeries {
  id: string;
  points: ReadonlyArray<readonly [number, number]>;
  color: string;
  width?: number;
  dash?: string;
  opacity?: number;
  /** Draw a glowing dot at the latest point. */
  head?: boolean;
  /** Small label drawn at the end of the line. */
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

/** Responsive SVG line chart (measures its own width, pixel-crisp text at every size). */
export function PaChart({
  ariaLabel,
  height = 190,
  x,
  y,
  series,
  cursorX,
  empty,
  overlay,
  underlay,
}: {
  ariaLabel: string;
  height?: number;
  x: ChartAxis;
  y: ChartAxis;
  series: ChartSeries[];
  cursorX?: number;
  /** Shown in the plot area when no series has data. */
  empty?: ReactNode;
  overlay?: (sx: Scale, sy: Scale, plot: { l: number; r: number; t: number; b: number }) => ReactNode;
  underlay?: (sx: Scale, sy: Scale, plot: { l: number; r: number; t: number; b: number }) => ReactNode;
}) {
  const [ref, W] = useElementWidth<HTMLDivElement>(480);
  const clipId = useId().replace(/:/g, '');
  const H = height;
  const xmin = x.min ?? 0;
  const ymin = y.min ?? 0;
  const yTicks = y.ticks ?? niceTicks(ymin, y.max, H < 170 ? 3 : 4);
  const xTicks = x.ticks ?? niceTicks(xmin, x.max, W < 380 ? 4 : 6);
  const fy = y.format ?? ((v: number) => String(+v.toFixed(2)));
  const fx = x.format ?? ((v: number) => String(+v.toFixed(2)));
  const yLabelW = Math.max(...yTicks.map((t) => fy(t).length)) * 6.6 + 12;
  const plot = { l: Math.max(30, yLabelW), r: W - 12, t: 22, b: H - 24 };
  const sx: Scale = (v) => plot.l + ((v - xmin) / (x.max - xmin || 1)) * (plot.r - plot.l);
  const sy: Scale = (v) => plot.b - ((v - ymin) / (y.max - ymin || 1)) * (plot.b - plot.t);
  const hasData = series.some((s) => s.points.length > 1);
  return (
    <div ref={ref} className="pa-chart">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        <defs>
          <clipPath id={clipId}>
            <rect x={plot.l} y={plot.t - 6} width={plot.r - plot.l + 6} height={plot.b - plot.t + 6} />
          </clipPath>
        </defs>
        <rect x={plot.l} y={plot.t} width={plot.r - plot.l} height={plot.b - plot.t} fill={PAL.surface} rx={4} />
        {yTicks.map((t) => (
          <g key={`y${t}`}>
            <line x1={plot.l} x2={plot.r} y1={sy(t)} y2={sy(t)} stroke={t === 0 && ymin < 0 ? PAL.lineStrong : PAL.line} strokeWidth={t === 0 && ymin < 0 ? 1.5 : 1} />
            <text x={plot.l - 6} y={sy(t) + 4} fontSize={11} textAnchor="end" fill={PAL.muted} fontFamily="var(--font-mono)">
              {fy(t)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <g key={`x${t}`}>
            <line x1={sx(t)} x2={sx(t)} y1={plot.t} y2={plot.b} stroke={PAL.line} strokeWidth={1} opacity={0.7} />
            <text x={sx(t)} y={plot.b + 15} fontSize={11} textAnchor="middle" fill={PAL.muted} fontFamily="var(--font-mono)">
              {fx(t)}
            </text>
          </g>
        ))}
        <line x1={plot.l} x2={plot.r} y1={plot.b} y2={plot.b} stroke={PAL.lineStrong} strokeWidth={1.5} />
        <line x1={plot.l} x2={plot.l} y1={plot.t} y2={plot.b} stroke={PAL.lineStrong} strokeWidth={1.5} />
        <text x={plot.l} y={12} fontSize={11} fontWeight={650} fill={PAL.inkSoft} fontFamily="var(--font-body)">
          {y.label}
        </text>
        <text x={plot.r} y={12} fontSize={11} fontWeight={650} textAnchor="end" fill={PAL.inkSoft} fontFamily="var(--font-body)">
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
          {series.map((s) => {
            if (!s.head || s.points.length === 0) return null;
            const [a, b] = s.points[s.points.length - 1];
            return (
              <g key={`${s.id}-head`}>
                <circle cx={sx(a)} cy={sy(b)} r={7} fill={s.color} opacity={0.18} />
                <circle cx={sx(a)} cy={sy(b)} r={3.6} fill={s.color} stroke={PAL.surface} strokeWidth={1.5} />
              </g>
            );
          })}
          {cursorX !== undefined && <line x1={sx(cursorX)} x2={sx(cursorX)} y1={plot.t} y2={plot.b} stroke={PAL.ink} strokeWidth={1} strokeDasharray="3 3" opacity={0.6} />}
          {overlay?.(sx, sy, plot)}
        </g>
        {series.map((s) => {
          if (!s.endLabel || s.points.length < 2) return null;
          const [a, b] = s.points[s.points.length - 1];
          const px = Math.min(sx(a), plot.r - 4);
          return (
            <HaloText key={`${s.id}-lbl`} x={px} y={clamp(sy(b) - 7, plot.t + 10, plot.b - 4)} size={10.5} color={s.color} anchor="end" weight={650}>
              {s.endLabel}
            </HaloText>
          );
        })}
        {!hasData && empty && (
          <foreignObject x={plot.l} y={plot.t} width={plot.r - plot.l} height={plot.b - plot.t}>
            <div className="pa-chart__empty">{empty}</div>
          </foreignObject>
        )}
      </svg>
    </div>
  );
}

/** Legend row rendered as HTML (readable at any size; shape + colour). */
export function Legend({ items }: { items: { label: string; color: string; dash?: boolean; faded?: boolean }[] }) {
  return (
    <ul className="pa-legend" aria-label="Legend">
      {items.map((it) => (
        <li key={it.label}>
          <span
            className="pa-legend__swatch"
            style={{ borderTopColor: it.color, borderTopStyle: it.dash ? 'dashed' : 'solid', opacity: it.faded ? 0.5 : 1 }}
            aria-hidden="true"
          />
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/** Visually hidden live region for announcing what just happened in the simulation. */
export function LiveNote({ text }: { text: string }) {
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {text}
    </div>
  );
}
