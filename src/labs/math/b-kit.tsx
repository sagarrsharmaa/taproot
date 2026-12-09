/**
 * labs-math-b toolkit — shared by the scaling, stretch and balance labs.
 * Responsive measuring, reduced motion, a spring-animated value, an accessible slider,
 * number formatting and the palette (hex values for SVG figure content only).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useAnimationFrame } from '../shared/SimKit';
import './b-labs.css';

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
  gap: '#7a8a99',
  physics: '#2f6fdb',
  math: '#d9822b',
  biology: '#2a9d8f',
} as const;

/* ───────── hooks ───────── */

/** Measures an element's content width (px) and keeps it updated. */
export function useElementWidth<T extends HTMLElement>(fallback = 640): [RefObject<T | null>, number] {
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

/** Wraps a callback so it only ever fires once (onObserved is "call once"). */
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

export interface SpringOptions {
  /** Natural frequency in Hz (higher = snappier). */
  freq?: number;
  /** Damping ratio (1 = critically damped, < 1 overshoots a little). */
  damping?: number;
  /** When true the value jumps straight to the target (prefers-reduced-motion). */
  reduced?: boolean;
  /** Settling threshold in value units. */
  precision?: number;
}

export interface Spring {
  value: number;
  /** True once the value has come to rest on the current target. */
  settled: boolean;
  /** Jump to `from` and animate back to the target (used for "replay"). */
  replayFrom: (from: number) => void;
}

/**
 * A damped spring that follows `target`. Integrates with semi-implicit Euler at ≤ 1/240 s
 * sub-steps, so it is stable for any frame rate. Only runs a rAF loop while moving.
 */
export function useSpring(target: number, { freq = 1.6, damping = 0.82, reduced = false, precision = 1e-3 }: SpringOptions = {}): Spring {
  const pos = useRef(target);
  const vel = useRef(0);
  const targetRef = useRef(target);
  targetRef.current = target;
  const [value, setValue] = useState(target);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (reduced) {
      pos.current = target;
      vel.current = 0;
      setValue(target);
      setRunning(false);
      return;
    }
    if (Math.abs(pos.current - target) > precision || Math.abs(vel.current) > precision) setRunning(true);
  }, [target, reduced, precision]);

  useAnimationFrame(running, (dt) => {
    const w = 2 * Math.PI * freq;
    const n = Math.max(1, Math.ceil(dt * 240));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = w * w * (targetRef.current - pos.current) - 2 * damping * w * vel.current;
      vel.current += a * h;
      pos.current += vel.current * h;
    }
    if (Math.abs(targetRef.current - pos.current) < precision && Math.abs(vel.current) < precision * w) {
      pos.current = targetRef.current;
      vel.current = 0;
      setRunning(false);
    }
    setValue(pos.current);
  });

  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const replayFrom = useCallback((from: number) => {
    if (reducedRef.current) return;
    pos.current = from;
    vel.current = 0;
    setValue(from);
    setRunning(true);
  }, []);

  const shown = reduced ? target : value;
  return { value: shown, settled: !running && Math.abs(shown - target) < precision * 2, replayFrom };
}

/**
 * Calls `fn` once `cond` has stayed true for `ms` milliseconds (re-arms when `key` changes).
 * Used to record a trial only after the picture/ribbon/beam has come to rest.
 */
export function useWhenStable(cond: boolean, key: string, ms: number, fn: () => void) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (!cond) return;
    const t = window.setTimeout(() => fnRef.current(), ms);
    return () => window.clearTimeout(t);
  }, [cond, key, ms]);
}

/* ───────── numbers ───────── */

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** Up to `digits` decimals, trailing zeros trimmed, never "-0". */
export function num(n: number, digits = 2): string {
  const s = n.toFixed(digits);
  const t = s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  return t === '-0' ? '0' : t;
}

const FRACTION_NAMES: [number, string][] = [
  [0.25, '¼'],
  [0.5, '½'],
  [0.75, '¾'],
  [1 / 3, '⅓'],
  [2 / 3, '⅔'],
  [1.25, '1¼'],
  [1.5, '1½'],
  [1.75, '1¾'],
  [2.5, '2½'],
];

/** Friendly fraction name for common values (0.5 → "½"), else undefined. */
export function fractionName(n: number): string | undefined {
  return FRACTION_NAMES.find(([v]) => Math.abs(v - n) < 1e-6)?.[1];
}

/** "0.5" or "⅓" — decimal unless the value is a repeating fraction. */
export function niceNumber(n: number, digits = 2): string {
  if (Math.abs(n - 1 / 3) < 1e-6) return '⅓';
  if (Math.abs(n - 2 / 3) < 1e-6) return '⅔';
  return num(n, digits);
}

/* ───────── small UI pieces (styled with SimKit's classes for one consistent look) ───────── */

/**
 * Like SimKit's SimSlider, but with `aria-valuetext` so screen readers hear "times 0.5"
 * rather than a raw index, and an optional id for describing the control.
 */
export function BSlider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  display,
  valueText,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  /** Visible value next to the label. */
  display: ReactNode;
  /** Spoken value for assistive tech. */
  valueText: string;
  disabled?: boolean;
}) {
  return (
    <label className="sk-slider mb-slider">
      <span className="sk-slider__label">
        {label} <b className="mono">{display}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={valueText}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

/** A compact row of preset buttons ("chips"). */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-chips" role="group" aria-label={label}>
      <span className="sk-slider__label mb-chips__label" aria-hidden="true">
        {label}
      </span>
      <div className="mb-chips__row">{children}</div>
    </div>
  );
}

export function Chip({
  children,
  onClick,
  active,
  disabled,
  ariaLabel,
}: {
  children: ReactNode;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      className={`mb-chip ${active ? 'is-on' : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}

/** Converts a pointer event to the SVG's own x coordinate (our SVGs use a 1:1 px viewBox). */
export function svgPointX(e: { clientX: number; currentTarget: Element }, svg: SVGSVGElement | null): number {
  const el = svg ?? (e.currentTarget as Element);
  const r = el.getBoundingClientRect();
  const vb = (svg as SVGSVGElement | null)?.viewBox?.baseVal;
  const scale = vb && vb.width ? vb.width / r.width : 1;
  return (e.clientX - r.left) * scale;
}

/** Makes a string safe for use as an SVG id / url(#id) reference. */
export function safeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '');
}
