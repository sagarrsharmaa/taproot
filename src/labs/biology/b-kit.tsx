/**
 * Small toolkit shared by the labs-bio-b simulations (replica plating, tree of life):
 * responsive measuring, reduced-motion, call-once, easing, number formatting.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import './b-labs.css';

/** Palette hex values (CONTRACTS §4) — only for SVG figure content. */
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
  soil2: '#3a2c20',
  fragile: '#d99a2b',
  misconception: '#d1495b',
  gap: '#7a8a99',
  physics: '#2f6fdb',
  math: '#d9822b',
  biology: '#2a9d8f',
} as const;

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

/** Returns a stable function that calls `fn` the first time only (onObserved is "call once"). */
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

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const easeInOut = (u: number) => {
  const x = clamp(u, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOut = (u: number) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);

const SUP: Record<string, string> = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
export const superscript = (n: number) => String(n).split('').map((c) => SUP[c] ?? c).join('');

/** 5.4e10 → "5.4 × 10¹⁰"; small numbers print plainly. */
export function fmtSci(n: number): string {
  if (!(n > 0)) return '0';
  if (n < 1e4) return Math.round(n).toLocaleString('en-US');
  const e = Math.floor(Math.log10(n));
  const m = n / Math.pow(10, e);
  return `${m.toFixed(1)} × 10${superscript(e)}`;
}

/** Plain-language version for screen readers: 5.4e10 → "about 54 billion". */
export function spokenCount(n: number): string {
  if (n >= 1e12) return `about ${Math.round(n / 1e12)} trillion`;
  if (n >= 1e9) return `about ${Math.round(n / 1e9)} billion`;
  if (n >= 1e6) return `about ${Math.round(n / 1e6)} million`;
  if (n >= 1e3) return `about ${Math.round(n / 1e3)} thousand`;
  return String(Math.round(n));
}
