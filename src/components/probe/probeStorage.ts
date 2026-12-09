/**
 * In-progress probe persistence (sessionStorage), so a refresh mid-probe resumes
 * exactly where the learner left off. The engine session is rebuilt by replaying
 * `record()` with the same seed, which keeps adaptive selection deterministic.
 *
 * Completed probes are moved to localStorage via `saveSession` (src/state/store.ts)
 * and the in-progress record is cleared.
 */
import type { Domain } from '../../content/schema';
import type { Confidence, ItemResponse } from '../../engine/types';

export interface ProbeProgressRecord {
  v: 1;
  domainId: string;
  seed: number;
  startedAt: number;
  responses: ItemResponse[];
}

const KEY = (domainId: string) => `taproot.probe.v1.${domainId}`;

const CONFIDENCES: Confidence[] = [1, 2, 3, 4];

function isResponse(r: unknown): r is ItemResponse {
  if (!r || typeof r !== 'object') return false;
  const o = r as Record<string, unknown>;
  return (
    typeof o.itemId === 'string' &&
    typeof o.answerId === 'string' &&
    typeof o.reasonId === 'string' &&
    CONFIDENCES.includes(o.confidence as Confidence)
  );
}

export function loadProbe(domainId: string): ProbeProgressRecord | undefined {
  try {
    const raw = sessionStorage.getItem(KEY(domainId));
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<ProbeProgressRecord>;
    if (parsed?.v !== 1 || parsed.domainId !== domainId || typeof parsed.seed !== 'number') return undefined;
    const responses = Array.isArray(parsed.responses) ? parsed.responses.filter(isResponse) : [];
    return {
      v: 1,
      domainId,
      seed: parsed.seed,
      startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : Date.now(),
      responses,
    };
  } catch {
    return undefined;
  }
}

export function saveProbe(record: ProbeProgressRecord): void {
  try {
    sessionStorage.setItem(KEY(record.domainId), JSON.stringify(record));
  } catch {
    /* storage unavailable (private mode / quota) — the probe still works, it just won't survive a refresh */
  }
}

export function clearProbe(domainId: string): void {
  try {
    sessionStorage.removeItem(KEY(domainId));
  } catch {
    /* ignore */
  }
}

/** Keep only responses that still refer to probe items in this domain (content may change between visits). */
export function validResponses(domain: Domain, responses: ItemResponse[]): ItemResponse[] {
  const seen = new Set<string>();
  return responses.filter((r) => {
    const item = domain.items.find((i) => i.id === r.itemId);
    if (!item || item.transferOnly || seen.has(r.itemId)) return false;
    const answerOk = item.answers.some((o) => o.id === r.answerId);
    const reasonOk = r.reasonId === 'other' || item.reasons.some((o) => o.id === r.reasonId);
    if (!answerOk || !reasonOk) return false;
    seen.add(r.itemId);
    return true;
  });
}

/** A fresh seed for a new probe. Stored with the record, so replay is deterministic. */
export function newSeed(): number {
  const buf = new Uint32Array(1);
  try {
    crypto.getRandomValues(buf);
    return (buf[0] % 2147483646) + 1;
  } catch {
    return (Date.now() % 2147483646) + 1;
  }
}

/** Engine default cap (SessionOptions.maxItems) mirrored for UI copy before a session exists. */
export const DEFAULT_MAX_ITEMS = 12;

/** Rough time estimate for UI copy: ~40 s per three-tier question (12 questions ≈ 8 minutes). */
export function estimateMinutes(questions: number): number {
  return Math.max(2, Math.round((questions * 2) / 3));
}
