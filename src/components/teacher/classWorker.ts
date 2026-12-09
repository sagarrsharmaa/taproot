/**
 * Web Worker: runs simulateClass() off the main thread so the dashboard stays responsive while
 * 28 simulated learners go through real adaptive diagnoses (Gibbs sampling + EIG selection).
 */
import { getDomain } from '../../content';
import { simulateClass } from '../../engine';
import type { ClassStudentRecord } from '../../engine/types';

export interface ClassRequest {
  domainId: string;
  n: number;
  seed: number;
}

export type ClassResponse =
  | { domainId: string; ok: true; records: ClassStudentRecord[]; ms: number }
  | { domainId: string; ok: false; error: string };

const ctx = self as unknown as {
  addEventListener(type: 'message', fn: (e: MessageEvent<ClassRequest>) => void): void;
  postMessage(msg: ClassResponse): void;
};

ctx.addEventListener('message', (e) => {
  const { domainId, n, seed } = e.data;
  const domain = getDomain(domainId);
  if (!domain) {
    ctx.postMessage({ domainId, ok: false, error: `Unknown domain ${domainId}` });
    return;
  }
  try {
    const t0 = performance.now();
    const records = simulateClass(domain, n, seed);
    ctx.postMessage({ domainId, ok: true, records, ms: performance.now() - t0 });
  } catch (err) {
    ctx.postMessage({ domainId, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});
