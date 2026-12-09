/**
 * labs-math-a toolkit: responsive measuring, reduced motion, tweens/timelines on top of SimKit's
 * useAnimationFrame, stacked fractions (SVG + HTML), a fraction picker control, and small callouts.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { useAnimationFrame } from '../shared/SimKit';
import './a-labs.css';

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
  purple: '#9b59b6',
  red: '#d1495b',
  math: '#d9822b',
  teal: '#2a9d8f',
  gap: '#7a8a99',
};

/** Fraction A / first piece / tenths. */
export const COL_A = PAL.math;
/** Fraction B / second piece / hundredths. */
export const COL_B = PAL.teal;
export const COL_GOOD = PAL.leaf;
export const COL_BAD = PAL.red;

/** Hex + alpha → rgba(), for soft washes inside SVG figures. */
export function alpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

/* ───────── numbers & easing ───────── */

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const easeInOut = (u: number) => {
  const x = clamp(u, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOut = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
export const easeOutBack = (u: number) => {
  const x = clamp(u, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
/** Progress (0…1) of a segment that starts at `start` and lasts `dur` seconds on a timeline at time t. */
export const seg = (t: number, start: number, dur: number) => (dur <= 0 ? (t >= start ? 1 : 0) : clamp((t - start) / dur, 0, 1));

/** "0.167" style — trims trailing zeros. */
export function trim(n: number, digits = 3): string {
  return String(+n.toFixed(digits));
}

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

/**
 * Smoothly tweens a fixed-length array of numbers toward `target` whenever it changes
 * (interrupt-safe: a new target starts from wherever the animation currently is).
 */
export function useTweenArray(target: number[], ms = 420, reduced = false): number[] {
  const key = target.map((v) => v.toFixed(5)).join(',');
  const cur = useRef<number[]>(target);
  const from = useRef<number[]>(target);
  const to = useRef<number[]>(target);
  const t0 = useRef(0);
  const [active, setActive] = useState(false);
  const [, force] = useState(0);
  useEffect(() => {
    const next = key.split(',').map(Number);
    const same = cur.current.length === next.length && cur.current.every((v, i) => Math.abs(v - next[i]) < 1e-6);
    if (reduced || same || cur.current.length !== next.length) {
      cur.current = next;
      to.current = next;
      setActive(false);
      force((n) => n + 1);
      return;
    }
    from.current = cur.current.slice();
    to.current = next;
    t0.current = performance.now();
    setActive(true);
  }, [key, reduced]);
  useAnimationFrame(active, () => {
    const u = Math.min(1, (performance.now() - t0.current) / ms);
    const e = easeInOut(u);
    cur.current = to.current.map((v, i) => from.current[i] + (v - from.current[i]) * e);
    if (u >= 1) setActive(false);
    force((n) => n + 1);
  });
  return cur.current;
}

/**
 * A one-shot timeline in seconds. `play()` restarts from 0; with reduced motion it jumps to the end.
 * `done` is true once t reaches `total`.
 */
export function useTimeline(total: number, reduced = false) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const tRef = useRef(0);
  const play = useCallback(() => {
    if (reduced) {
      tRef.current = total;
      setT(total);
      setPlaying(false);
      return;
    }
    tRef.current = 0;
    setT(0);
    setPlaying(true);
  }, [reduced, total]);
  const reset = useCallback(() => {
    tRef.current = 0;
    setT(0);
    setPlaying(false);
  }, []);
  const finish = useCallback(() => {
    tRef.current = total;
    setT(total);
    setPlaying(false);
  }, [total]);
  useAnimationFrame(playing, (dt) => {
    tRef.current = Math.min(total, tRef.current + dt);
    setT(tRef.current);
    if (tRef.current >= total) setPlaying(false);
  });
  return { t, playing, done: t >= total, play, reset, finish };
}

/* ───────── SVG pieces ───────── */

/** Stacked fraction for SVG. (x, y) is the centre of the fraction bar. */
export function FracText({
  x,
  y,
  n,
  d,
  size = 20,
  color = PAL.ink,
  anchor = 'middle',
  weight = 600,
  halo = false,
  opacity = 1,
}: {
  x: number;
  y: number;
  n: number | string;
  d: number | string;
  size?: number;
  color?: string;
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
  halo?: boolean;
  opacity?: number;
}) {
  const w = fracWidth(n, d, size);
  const cx = anchor === 'middle' ? x : anchor === 'start' ? x + w / 2 : x - w / 2;
  const haloProps = halo ? { stroke: PAL.surface, strokeWidth: Math.max(3, size * 0.2), strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const } : {};
  return (
    <g aria-hidden="true" opacity={opacity} className="mla-frac-svg">
      {halo && <rect x={cx - w / 2 - 3} y={y - size * 0.95} width={w + 6} height={size * 1.95} rx={4} fill={PAL.surface} opacity={0.85} />}
      <text x={cx} y={y - size * 0.16} fontSize={size} fontWeight={weight} textAnchor="middle" fill={color} fontFamily="var(--font-display)" {...haloProps}>
        {n}
      </text>
      <line x1={cx - w / 2} x2={cx + w / 2} y1={y} y2={y} stroke={color} strokeWidth={Math.max(1.4, size * 0.075)} strokeLinecap="round" />
      <text x={cx} y={y + size * 0.84} fontSize={size} fontWeight={weight} textAnchor="middle" fill={color} fontFamily="var(--font-display)" {...haloProps}>
        {d}
      </text>
    </g>
  );
}

export function fracWidth(n: number | string, d: number | string, size: number) {
  return Math.max(String(n).length, String(d).length) * size * 0.6 + size * 0.3;
}

/** Text with a soft paper halo so it stays legible over figure content. */
export function HaloText({
  x,
  y,
  children,
  size = 12,
  color = PAL.ink,
  anchor = 'middle',
  weight = 600,
  font = 'body',
  halo = PAL.surface,
  opacity = 1,
}: {
  x: number;
  y: number;
  children: ReactNode;
  size?: number;
  color?: string;
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
  font?: 'body' | 'display' | 'mono';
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
      fontFamily={font === 'display' ? 'var(--font-display)' : font === 'mono' ? 'var(--font-mono)' : 'var(--font-body)'}
    >
      {children}
    </text>
  );
}

/** Diagonal hatch pattern (so pieces differ by texture, not only colour). Put inside <defs>. */
export function Hatch({ id, color = '#ffffff', opacity = 0.32, gap = 7, width = 2 }: { id: string; color?: string; opacity?: number; gap?: number; width?: number }) {
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width={gap} height={gap} patternTransform="rotate(45)">
      <rect width={width} height={gap} fill={color} opacity={opacity} />
    </pattern>
  );
}

/* ───────── HTML pieces ───────── */

/** Inline stacked fraction for HTML text. Screen readers hear "1 over 6" via the sr-only text. */
export function Fr({ n, d, color }: { n: number | string; d: number | string; color?: string }) {
  return (
    <span className="mla-fr" style={color ? ({ '--fr': color } as CSSProperties) : undefined}>
      <span className="sr-only">
        {n}/{d}
      </span>
      <span className="mla-fr__n" aria-hidden="true">
        {n}
      </span>
      <span className="mla-fr__d" aria-hidden="true">
        {d}
      </span>
    </span>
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

/** Highlighted result line under the stage. */
export function Finding({ children, tone = 'leaf' }: { children: ReactNode; tone?: 'leaf' | 'root' | 'alert' }) {
  return (
    <div className={`mla-finding mla-finding--${tone}`}>
      <span className="mla-finding__icon" aria-hidden="true">
        {tone === 'leaf' ? '✓' : '!'}
      </span>
      <div>{children}</div>
    </div>
  );
}

function Step({ label, onClick, disabled, sign }: { label: string; onClick: () => void; disabled?: boolean; sign: '−' | '+' }) {
  return (
    <button type="button" className="mla-picker__btn" onClick={onClick} disabled={disabled} aria-label={label} title={label}>
      <span aria-hidden="true">{sign}</span>
    </button>
  );
}

/**
 * A fraction you can build: −/+ on the top number (pieces taken) and the bottom number (equal pieces).
 * Compact enough that two fit side by side on a 360px phone.
 */
export function FracPicker({
  name,
  n,
  d,
  onChange,
  minN = 0,
  maxN,
  minD = 1,
  maxD = 12,
  color = PAL.math,
  disabled,
  hint,
}: {
  /** Accessible name, e.g. "Fraction A". */
  name: string;
  n: number;
  d: number;
  onChange: (n: number, d: number) => void;
  minN?: number;
  /** Defaults to d (a fraction of one bar). */
  maxN?: number;
  minD?: number;
  maxD?: number;
  color?: string;
  disabled?: boolean;
  hint?: ReactNode;
}) {
  const topMax = Math.min(maxN ?? d, d);
  const setD = (nd: number) => {
    const dd = clamp(nd, minD, maxD);
    const capN = Math.min(maxN ?? dd, dd);
    onChange(clamp(n, minN, capN), dd);
  };
  return (
    <div className="mla-picker" role="group" aria-label={`${name}: ${n}/${d}`} style={{ '--pk': color } as CSSProperties}>
      <span className="mla-picker__name" aria-hidden="true">
        {name}
      </span>
      <div className="mla-picker__frac">
        <div className="mla-picker__row">
          <Step sign="−" label={`${name}: take fewer pieces (top number)`} onClick={() => onChange(n - 1, d)} disabled={disabled || n <= minN} />
          <output className="mla-picker__num" aria-label={`${name} top number`}>
            {n}
          </output>
          <Step sign="+" label={`${name}: take more pieces (top number)`} onClick={() => onChange(n + 1, d)} disabled={disabled || n >= topMax} />
        </div>
        <span className="mla-picker__bar" aria-hidden="true" />
        <div className="mla-picker__row">
          <Step sign="−" label={`${name}: cut into fewer pieces (bottom number)`} onClick={() => setD(d - 1)} disabled={disabled || d <= minD} />
          <output className="mla-picker__num" aria-label={`${name} bottom number`}>
            {d}
          </output>
          <Step sign="+" label={`${name}: cut into more pieces (bottom number)`} onClick={() => setD(d + 1)} disabled={disabled || d >= maxD} />
        </div>
      </div>
      {hint && <span className="mla-picker__hint">{hint}</span>}
    </div>
  );
}

/** Legend row rendered as HTML (shape + colour). */
export function Legend({ items }: { items: { label: ReactNode; color: string; kind?: 'solid' | 'hatch' | 'dash' | 'dot' }[] }) {
  return (
    <ul className="mla-legend" aria-label="Legend">
      {items.map((it, i) => (
        <li key={i}>
          <span className={`mla-legend__sw mla-legend__sw--${it.kind ?? 'solid'}`} style={{ '--sw': it.color } as CSSProperties} aria-hidden="true" />
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * Greedy label stacking: items sorted by x get the lowest level (0…levels−1) whose last label
 * ends before this one starts. Returns the level per item in the input order.
 */
export function stackLabels(items: { x: number; w: number }[], levels = 3, gap = 6): number[] {
  const order = items.map((it, i) => ({ ...it, i })).sort((p, q) => p.x - q.x);
  const ends = Array.from({ length: levels }, () => -Infinity);
  const out = new Array<number>(items.length).fill(0);
  for (const it of order) {
    const left = it.x - it.w / 2;
    let lvl = ends.findIndex((e) => e + gap <= left);
    if (lvl < 0) lvl = ends.indexOf(Math.min(...ends));
    ends[lvl] = it.x + it.w / 2;
    out[it.i] = lvl;
  }
  return out;
}
