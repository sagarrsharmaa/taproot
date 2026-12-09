/**
 * Helpers that turn src/data/evaluation.ts (whatever `npm run evaluate` produced) into chart-ready
 * series. Robust to any number of domains, curve points or calibration bins.
 */
import type { CalibrationPoint, DomainEvaluation, EvaluationResults, RecoveryPoint } from '../../data/evaluation';

export type Policy = 'adaptive' | 'fixed' | 'random';
export const POLICIES: Policy[] = ['adaptive', 'fixed', 'random'];

/** Linear interpolation of one policy's curve at x (clamped to the curve's range). */
export function interp(curve: RecoveryPoint[], x: number, key: Policy): number {
  const pts = [...curve].sort((a, b) => a.items - b.items);
  if (!pts.length) return NaN;
  if (x <= pts[0].items) return pts[0][key];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (x <= b.items) {
      const t = b.items === a.items ? 0 : (x - a.items) / (b.items - a.items);
      return a[key] + t * (b[key] - a[key]);
    }
  }
  return pts[pts.length - 1][key];
}

/** Mean recovery curve across domains on the union of their item counts. */
export function meanCurve(perDomain: DomainEvaluation[]): RecoveryPoint[] {
  const curves = perDomain.map((d) => d.recoveryCurve).filter((c) => c.length);
  if (!curves.length) return [];
  if (curves.length === 1) return [...curves[0]].sort((a, b) => a.items - b.items);
  const xs = [...new Set(curves.flatMap((c) => c.map((p) => p.items)))].sort((a, b) => a - b);
  return xs.map((x) => {
    const pt: RecoveryPoint = { items: x, adaptive: 0, fixed: 0, random: 0 };
    for (const k of POLICIES) pt[k] = curves.reduce((s, c) => s + interp(c, x, k), 0) / curves.length;
    return pt;
  });
}

/** Calibration bins pooled across domains (observed frequency weighted by n). */
export function pooledCalibration(perDomain: DomainEvaluation[]): CalibrationPoint[] {
  const bins = new Map<string, { predicted: number; hits: number; n: number }>();
  for (const d of perDomain) {
    for (const b of d.calibration) {
      const key = b.predicted.toFixed(2);
      const cur = bins.get(key) ?? { predicted: b.predicted, hits: 0, n: 0 };
      cur.hits += b.observed * b.n;
      cur.n += b.n;
      bins.set(key, cur);
    }
  }
  return [...bins.values()]
    .filter((b) => b.n > 0)
    .map((b) => ({ predicted: b.predicted, observed: b.hits / b.n, n: b.n }))
    .sort((a, b) => a.predicted - b.predicted);
}

/** Expected calibration error: n-weighted mean |predicted − observed|. */
export function calibrationError(bins: CalibrationPoint[]): number {
  const n = bins.reduce((s, b) => s + b.n, 0);
  return n ? bins.reduce((s, b) => s + b.n * Math.abs(b.predicted - b.observed), 0) / n : NaN;
}

export function generatedLabel(ev: EvaluationResults): string {
  const d = new Date(ev.generatedAt);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
