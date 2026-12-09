/**
 * Toolkit for the labs-physics-b simulations (drop tower, toss, curved exit): responsive
 * measuring, reduced motion, vector arrows, halo text, a hand-rolled SVG line chart, legend,
 * live region and small form controls. Visual language matches the other physics labs:
 * velocity = slim blue chevron arrow, force = bold red block arrow, prediction = dashed ink ghost.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import './b-labs.css';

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

/** Wraps `fn` so it only ever fires once (onObserved is "call once"). */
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

/** A unique, CSS-safe id prefix for SVG defs. */
export function useSvgId(): string {
  return useId().replace(/[^a-zA-Z0-9_-]/g, '');
}

/* ───────── numbers ───────── */

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** Fixed-digit formatting that never shows "-0.00". */
export function fmt(n: number, digits = 2): string {
  const s = n.toFixed(digits);
  return /^-0(\.0+)?$/.test(s) ? s.slice(1) : s;
}

/** Signed formatting with a real minus sign: +3.20 / −3.20 / 0.00. */
export function fmtSigned(n: number, digits = 2): string {
  const s = fmt(Math.abs(n), digits);
  if (Number(s) === 0) return s;
  return n > 0 ? `+${s}` : `−${s}`;
}

/** Smallest "nice" number ≥ x. */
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

/* ───────── palette (SVG figure content only — CONTRACTS §4) ───────── */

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
  purple: '#9b59b6',
  red: '#d1495b',
  gap: '#7a8a99',
  physics: '#2f6fdb',
  math: '#d9822b',
  biology: '#2a9d8f',
};

export const GHOST_LABEL = 'your prediction';

/* ───────── vector arrows ───────── */

/**
 * An arrow between two points. kind="force" draws a bold block arrow (forces, acceleration);
 * kind="velocity" a slim line with an open chevron — so vectors differ by shape, not only colour.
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
      <line x1={x1} y1={y1} x2={x2 - ux} y2={y2 - uy} strokeDasharray={dashed ? '5 4' : undefined} />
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
  display = false,
  halo = PAL.surface,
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
  display?: boolean;
  halo?: string;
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
      strokeWidth={3.5}
      strokeLinejoin="round"
      paintOrder="stroke"
      opacity={opacity}
      fontFamily={mono ? 'var(--font-mono)' : display ? 'var(--font-display)' : 'var(--font-body)'}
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

/** Responsive SVG line chart (measures its own width; text stays crisp at every size). */
export function BChart({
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
  empty?: ReactNode;
  overlay?: (sx: Scale, sy: Scale, plot: Plot) => ReactNode;
  underlay?: (sx: Scale, sy: Scale, plot: Plot) => ReactNode;
}) {
  const [ref, W] = useElementWidth<HTMLDivElement>(420);
  const clipId = useSvgId();
  const H = height;
  const xmin = x.min ?? 0;
  const ymin = y.min ?? 0;
  const yTicks = y.ticks ?? niceTicks(ymin, y.max, H < 140 ? 2 : H < 170 ? 3 : 4);
  const xTicks = x.ticks ?? niceTicks(xmin, x.max, W < 360 ? 4 : 6);
  const fy = y.format ?? ((v: number) => String(+v.toFixed(2)));
  const fx = x.format ?? ((v: number) => String(+v.toFixed(2)));
  const yLabelW = Math.max(...yTicks.map((t) => fy(t).length)) * 6.6 + 12;
  const plot: Plot = { l: Math.max(30, yLabelW), r: W - 10, t: 22, b: H - 22 };
  const sx: Scale = (v) => plot.l + ((v - xmin) / (x.max - xmin || 1)) * (plot.r - plot.l);
  const sy: Scale = (v) => plot.b - ((v - ymin) / (y.max - ymin || 1)) * (plot.b - plot.t);
  const hasData = series.some((s) => s.points.length > 1);
  return (
    <div ref={ref} className="pb-chart">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
        <defs>
          <clipPath id={clipId}>
            <rect x={plot.l} y={plot.t - 6} width={plot.r - plot.l + 6} height={plot.b - plot.t + 12} />
          </clipPath>
        </defs>
        <rect x={plot.l} y={plot.t} width={plot.r - plot.l} height={plot.b - plot.t} fill={PAL.surface} rx={4} />
        {yTicks.map((t) => {
          const zero = t === 0 && ymin < 0;
          return (
            <g key={`y${t}`}>
              <line x1={plot.l} x2={plot.r} y1={sy(t)} y2={sy(t)} stroke={zero ? PAL.muted : PAL.line} strokeWidth={zero ? 1.4 : 1} />
              <text x={plot.l - 6} y={sy(t) + 4} fontSize={11} textAnchor="end" fill={PAL.muted} fontFamily="var(--font-mono)">
                {fy(t)}
              </text>
            </g>
          );
        })}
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
          {cursorX !== undefined && (
            <line x1={sx(cursorX)} x2={sx(cursorX)} y1={plot.t} y2={plot.b} stroke={PAL.ink} strokeWidth={1} strokeDasharray="3 3" opacity={0.55} />
          )}
          {overlay?.(sx, sy, plot)}
        </g>
        {!hasData && empty && (
          <foreignObject x={plot.l} y={plot.t} width={plot.r - plot.l} height={plot.b - plot.t}>
            <div className="pb-chart__empty">
              <span>{empty}</span>
            </div>
          </foreignObject>
        )}
      </svg>
    </div>
  );
}

/* ───────── HTML bits ───────── */

/** Legend row rendered as HTML (shape + colour). */
export function Legend({ items }: { items: { label: string; color: string; dash?: boolean; shape?: 'line' | 'dot' | 'ring' | 'block' }[] }) {
  return (
    <ul className="pb-legend" aria-label="Legend">
      {items.map((it) => (
        <li key={it.label}>
          {it.shape === 'dot' || it.shape === 'ring' ? (
            <span
              className="pb-legend__dot"
              style={it.shape === 'dot' ? { background: it.color } : { border: `2px dashed ${it.color}`, background: 'transparent' }}
              aria-hidden="true"
            />
          ) : it.shape === 'block' ? (
            <span className="pb-legend__block" style={{ background: it.color }} aria-hidden="true" />
          ) : (
            <span className="pb-legend__swatch" style={{ borderTopColor: it.color, borderTopStyle: it.dash ? 'dashed' : 'solid' }} aria-hidden="true" />
          )}
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/** Visually hidden live region announcing what just happened. */
export function LiveNote({ text }: { text: string }) {
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {text}
    </div>
  );
}

/** A labelled checkbox switch. */
export function Check({
  label,
  checked,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <label className={`pb-check ${disabled ? 'is-disabled' : ''}`} title={hint}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="pb-check__box" aria-hidden="true" />
      <span className="pb-check__label">{label}</span>
    </label>
  );
}

/** Group of pressable chips (presets). */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="pb-chips" role="group" aria-label={label}>
      <span className="pb-chips__label">{label}</span>
      <div className="pb-chips__row">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className="pb-chip"
            aria-pressed={o.value === value}
            disabled={disabled}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Small status badge floating over the stage. */
export function Badge({ children, tone = 'ink', side = 'left' }: { children: ReactNode; tone?: 'ink' | 'leaf' | 'root'; side?: 'left' | 'right' }) {
  return <div className={`pb-badge pb-badge--${tone} ${side === 'right' ? 'pb-badge--right' : ''}`}>{children}</div>;
}
