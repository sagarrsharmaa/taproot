/**
 * The simulated "Demo class — Period 3": simulateClass(domain, 28, seed), computed ONCE per
 * domain (module-level cache) in a Web Worker, with a main-thread fallback (e.g. file:// builds
 * where workers are unavailable). After the first class is ready the other domains are
 * prefetched in the background so switching subjects is instant.
 */
import { useEffect, useState } from 'react';
import { DOMAINS, getDomain } from '../../content';
import { simulateClass } from '../../engine';
import type { ClassStudentRecord } from '../../engine/types';
import type { ClassRequest, ClassResponse } from './classWorker';

export const DEMO_CLASS_SIZE = 28;
export const DEMO_SEED = 7;

type Entry = { status: 'pending'; promise: Promise<ClassStudentRecord[]> } | { status: 'done'; records: ClassStudentRecord[]; ms: number } | { status: 'error'; error: string };

const cache = new Map<string, Entry>();
const waiters = new Map<string, { resolve: (r: ClassStudentRecord[]) => void; reject: (e: Error) => void }[]>();
let worker: Worker | null | undefined;

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./classWorker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (e: MessageEvent<ClassResponse>) => {
      const msg = e.data;
      const list = waiters.get(msg.domainId) ?? [];
      waiters.delete(msg.domainId);
      if (msg.ok) {
        cache.set(msg.domainId, { status: 'done', records: msg.records, ms: msg.ms });
        list.forEach((w) => w.resolve(msg.records));
      } else {
        list.forEach((w) => w.reject(new Error(msg.error)));
      }
    });
    worker.addEventListener('error', (e) => {
      // Worker failed to load or crashed: fall back to the main thread for everything pending.
      e.preventDefault();
      worker?.terminate();
      worker = null;
      const pending = [...waiters.entries()];
      waiters.clear();
      for (const [domainId, list] of pending) {
        computeOnMainThread(domainId).then(
          (r) => list.forEach((w) => w.resolve(r)),
          (err: Error) => list.forEach((w) => w.reject(err)),
        );
      }
    });
  } catch {
    worker = null;
  }
  return worker;
}

function computeOnMainThread(domainId: string): Promise<ClassStudentRecord[]> {
  return new Promise((resolve, reject) => {
    // Let the loading state paint first.
    window.setTimeout(() => {
      const domain = getDomain(domainId);
      if (!domain) return reject(new Error(`Unknown domain ${domainId}`));
      try {
        const t0 = performance.now();
        const records = simulateClass(domain, DEMO_CLASS_SIZE, DEMO_SEED);
        cache.set(domainId, { status: 'done', records, ms: performance.now() - t0 });
        resolve(records);
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    }, 30);
  });
}

/** Starts (or reuses) the simulation for a domain. */
export function loadDemoClass(domainId: string): Promise<ClassStudentRecord[]> {
  const hit = cache.get(domainId);
  if (hit?.status === 'done') return Promise.resolve(hit.records);
  if (hit?.status === 'pending') return hit.promise;
  const w = getWorker();
  const promise = w
    ? new Promise<ClassStudentRecord[]>((resolve, reject) => {
        const list = waiters.get(domainId) ?? [];
        list.push({ resolve, reject });
        waiters.set(domainId, list);
        if (list.length === 1) w.postMessage({ domainId, n: DEMO_CLASS_SIZE, seed: DEMO_SEED } satisfies ClassRequest);
      })
    : computeOnMainThread(domainId);
  const tracked = promise.catch((err: Error) => {
    cache.set(domainId, { status: 'error', error: err.message });
    throw err;
  });
  cache.set(domainId, { status: 'pending', promise: tracked });
  return tracked;
}

/** Prefetch every other domain (worker only — never blocks the main thread). */
function prefetchOthers(domainId: string) {
  if (!getWorker()) return;
  for (const d of DOMAINS) if (d.id !== domainId && !cache.has(d.id)) loadDemoClass(d.id).catch(() => undefined);
}

export type DemoState =
  | { status: 'loading' }
  | { status: 'ready'; records: ClassStudentRecord[]; ms?: number }
  | { status: 'error'; error: string };

function snapshot(domainId: string): DemoState {
  const hit = cache.get(domainId);
  if (hit?.status === 'done') return { status: 'ready', records: hit.records, ms: hit.ms };
  if (hit?.status === 'error') return { status: 'error', error: hit.error };
  return { status: 'loading' };
}

/** React hook: the demo class for a domain (null domainId = not needed right now). */
export function useDemoClass(domainId: string | null, attempt = 0): DemoState {
  const [state, setState] = useState<{ id: string | null; s: DemoState }>(() => ({ id: domainId, s: domainId ? snapshot(domainId) : { status: 'loading' } }));
  useEffect(() => {
    if (!domainId) return;
    let alive = true;
    const now = snapshot(domainId);
    setState({ id: domainId, s: now });
    if (now.status === 'ready') {
      prefetchOthers(domainId);
      return;
    }
    loadDemoClass(domainId).then(
      () => {
        if (!alive) return;
        setState({ id: domainId, s: snapshot(domainId) });
        prefetchOthers(domainId);
      },
      (err: Error) => alive && setState({ id: domainId, s: { status: 'error', error: err.message } }),
    );
    return () => {
      alive = false;
    };
  }, [domainId, attempt]);
  if (!domainId) return { status: 'loading' };
  return state.id === domainId ? state.s : snapshot(domainId);
}

/** Clears a failed entry so the UI can retry. */
export function retryDemoClass(domainId: string) {
  if (cache.get(domainId)?.status === 'error') cache.delete(domainId);
}
