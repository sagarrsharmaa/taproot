/**
 * Tiny hand-rolled chart kit shared by the Evidence page and the Teacher dashboard
 * (no chart libraries — see CONTRACTS §3). Charts render at their real pixel width
 * (ResizeObserver) so text never shrinks on phones.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';

/** Palette hex values (CONTRACTS §4) for use inside SVG figure content. */
export const HEX = {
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
  leafWash: '#e6f3e4',
  root: '#c8924f',
  rootLight: '#e8c48a',
  rootWash: '#f7ead6',
  soil: '#2a2017',
  soil2: '#3a2c20',
  soilInk: '#f3e9d8',
  mastery: '#3f8f5a',
  fragile: '#d99a2b',
  falsePositive: '#9b59b6',
  misconception: '#d1495b',
  gap: '#7a8a99',
  physics: '#2f6fdb',
  math: '#d9822b',
  biology: '#2a9d8f',
} as const;

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/** Width of an element in CSS px, kept current with ResizeObserver. */
export function useWidth<T extends HTMLElement>(fallback = 640): [RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [w, setW] = useState(fallback);
  useIsoLayoutEffect(() => {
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

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Linear scale. */
export function scale(d0: number, d1: number, r0: number, r1: number) {
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  return (v: number) => r0 + (v - d0) * k;
}

/** Evenly spaced "nice" ticks between lo and hi. */
export function ticks(lo: number, hi: number, approx = 5): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / Math.max(1, approx);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}

export const fmtPct = (v: number) => `${Math.round(v * 100)}%`;
export const fmt2 = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : '–');

/**
 * HTML tooltip positioned inside a `position: relative` chart wrapper.
 * Flips to stay within the wrapper's width.
 */
export function ChartTooltip({ x, y, width, children, id }: { x: number; y: number; width: number; children: ReactNode; id?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tw, setTw] = useState(200);
  useIsoLayoutEffect(() => {
    if (ref.current) setTw(ref.current.offsetWidth);
  });
  const left = Math.max(4, Math.min(width - tw - 4, x - tw / 2));
  const style: CSSProperties = { left, top: y };
  return (
    <div ref={ref} id={id} className="ck-tip" style={style} role="tooltip">
      {children}
    </div>
  );
}

/** A short line key for tooltips and legends. */
export function LineKey({ color, dashed = false }: { color: string; dashed?: boolean }) {
  return (
    <svg className="ck-linekey" width="18" height="10" aria-hidden="true" focusable="false">
      <line x1="1" y1="5" x2="17" y2="5" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={dashed ? '4 3' : undefined} />
    </svg>
  );
}

export type MarkerShape = 'circle' | 'square' | 'diamond' | 'triangle';

/** SVG marker centred on (x, y); `r` ≈ half-size. */
export function Marker({ shape, x, y, r, fill, stroke = HEX.surface, strokeWidth = 2 }: { shape: MarkerShape; x: number; y: number; r: number; fill: string; stroke?: string; strokeWidth?: number }) {
  const common = { fill, stroke, strokeWidth };
  switch (shape) {
    case 'square':
      return <rect x={x - r * 0.88} y={y - r * 0.88} width={r * 1.76} height={r * 1.76} rx={1.5} {...common} />;
    case 'diamond':
      return <path d={`M${x} ${y - r * 1.25}L${x + r * 1.25} ${y}L${x} ${y + r * 1.25}L${x - r * 1.25} ${y}Z`} strokeLinejoin="round" {...common} />;
    case 'triangle':
      return <path d={`M${x} ${y - r * 1.2}L${x + r * 1.1} ${y + r * 0.8}L${x - r * 1.1} ${y + r * 0.8}Z`} strokeLinejoin="round" {...common} />;
    default:
      return <circle cx={x} cy={y} r={r} {...common} />;
  }
}

/** Legend swatch rendered as a tiny SVG marker. */
export function MarkerKey({ shape, color }: { shape: MarkerShape; color: string }) {
  return (
    <svg className="ck-markerkey" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
      <Marker shape={shape} x={7} y={7} r={4.6} fill={color} stroke="none" />
    </svg>
  );
}

/** A collapsible accessible data table twin for a chart. */
export function DataTable({ caption, head, rows, summary = 'Show the numbers' }: { caption: string; head: string[]; rows: (string | number)[][]; summary?: string }) {
  return (
    <details className="ck-table">
      <summary>{summary}</summary>
      <div className="ck-table__scroll">
        <table>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      {c}
                    </th>
                  ) : (
                    <td key={j}>{c}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
